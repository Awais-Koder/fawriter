import { Router } from 'express'
import { resolve, dirname, extname, basename, join, isAbsolute } from 'path'
import { existsSync, mkdirSync } from 'fs'
import { readdir, readFile, writeFile, stat, mkdir } from 'fs/promises'
import matter from 'gray-matter'
import {
  readDocument, writeDocument, readAnyDocument, supportedExt,
  MARKDOWN_EXTS, SUPPORTED_EXTS,
} from '../lib/documents.js'
import { markdownToText, markdownToDocx, markdownToPdf } from '../lib/convert.js'

/** Directories skipped during a system-wide document search. */
const SKIP_DIRS = new Set([
  'node_modules', 'Library', 'AppData', '$RECYCLE.BIN', 'System Volume Information',
  'proc', 'sys', 'dev', 'run', 'snap', '.git', '.cache', '.local', '.npm', '.config',
])
const SEARCH_MAX_DEPTH = 7
const SEARCH_MAX_RESULTS = 200
const SEARCH_MAX_DIRS = 4000
const SEARCH_TIME_MS = 4000

const EXPORT_FORMATS = {
  md: '.md',
  txt: '.txt',
  docx: '.docx',
  pdf: '.pdf',
}

function uniquePath(dir, base, ext, protectPath) {
  let candidate = join(dir, `${base}${ext}`)
  let n = 2
  while (existsSync(candidate) && resolve(candidate) !== protectPath) {
    candidate = join(dir, `${base} (${n})${ext}`)
    n += 1
  }
  return candidate
}

/**
 * @param {{ markOwnWrite: Function, updateWatcher: Function }} liveSync
 */
export function createDocumentRoutes(liveSync) {
  const router = Router()
  const { markOwnWrite, updateWatcher } = liveSync

  // GET /api/document?file=/abs/path/to/file
  router.get('/document', async (req, res) => {
    const filePath = req.query.file
    if (!filePath) return res.status(400).json({ error: 'file query param is required' })

    try {
      const { frontmatter, body, kind, format, hadAllFields } = await readAnyDocument(filePath)

      if (kind === 'markdown' && !hadAllFields) {
        markOwnWrite(filePath)
        await writeDocument(filePath, frontmatter, body)
      }

      updateWatcher(filePath)
      res.json({ frontmatter, body, kind, format })
    } catch (err) {
      if (err.code === 'ENOENT') {
        return res.status(404).json({ error: `File not found: ${filePath}` })
      }
      if (err.code === 'ENOTSUP') {
        return res.status(415).json({ error: err.message })
      }
      res.status(500).json({ error: err.message })
    }
  })

  // PUT /api/document
  router.put('/document', async (req, res) => {
    const { file, frontmatter, body } = req.body
    if (!file) return res.status(400).json({ error: 'file is required' })
    if (!frontmatter) return res.status(400).json({ error: 'frontmatter is required' })
    if (body == null) return res.status(400).json({ error: 'body is required' })

    const ext = extname(file).toLowerCase()
    const edited = new Date().toISOString()

    try {
      if (MARKDOWN_EXTS.includes(ext) || ext === '') {
        const updated = { ...frontmatter, modified: edited }
        markOwnWrite(file)
        await writeDocument(file, updated, body)
        updateWatcher(file)
        return res.json({ frontmatter: updated, kind: 'markdown' })
      }

      if (ext === '.txt') {
        markOwnWrite(file)
        await writeFile(file, body, 'utf8')
        updateWatcher(file)
        return res.json({ frontmatter: { ...frontmatter, modified: edited }, kind: 'text' })
      }

      return res.status(400).json({
        error: `${ext} files are imported as read-only. Use Export to save your changes as a new file.`,
      })
    } catch (err) {
      if (err.code === 'ENOENT') {
        return res.status(404).json({ error: `File not found: ${file}` })
      }
      res.status(500).json({ error: err.message })
    }
  })

  // POST /api/document/new
  router.post('/document/new', async (req, res) => {
    const { dir, filename } = req.body
    if (!dir) return res.status(400).json({ error: 'dir is required' })
    if (!filename) return res.status(400).json({ error: 'filename is required' })

    const rawExt = extname(filename).toLowerCase()
    const isTxt = rawExt === '.txt'
    const name = isTxt || rawExt === '.md' ? filename : `${filename}.md`
    const filePath = resolve(dir, name)

    if (existsSync(filePath)) {
      return res.status(409).json({ error: `File already exists: ${filePath}` })
    }

    const now = new Date().toISOString()
    const frontmatter = {
      title: filename.replace(/\.(md|txt)$/i, ''),
      created: now,
      modified: now,
    }

    try {
      mkdirSync(dir, { recursive: true })
      if (isTxt) await writeFile(filePath, '', 'utf8')
      else await writeDocument(filePath, frontmatter, '')
      res.status(201).json({ file: filePath, frontmatter })
    } catch (err) {
      res.status(500).json({ error: err.message })
    }
  })

  // GET /api/browse?dir=/abs/path — list folders and supported documents
  router.get('/browse', async (req, res) => {
    let dir = req.query.dir

    if (!dir) {
      if (process.env.DATA_FILE) {
        dir = dirname(resolve(process.env.DATA_FILE))
      } else {
        dir = process.env.HOME || process.env.USERPROFILE || '/'
      }
    }

    try {
      const entries = await readdir(dir, { withFileTypes: true })
      const dirs = entries
        .filter(e => e.isDirectory() && !e.name.startsWith('.'))
        .map(e => e.name)
        .sort((a, b) => a.localeCompare(b))
      const files = entries
        .filter(e => e.isFile() && !e.name.startsWith('.') && SUPPORTED_EXTS.includes(extname(e.name).toLowerCase()))
        .map(e => e.name)
        .sort((a, b) => a.localeCompare(b))
      res.json({ dir, dirs, files })
    } catch (err) {
      if (err.code === 'ENOENT') {
        return res.status(404).json({ error: `Directory not found: ${dir}` })
      }
      res.status(500).json({ error: err.message })
    }
  })

  // GET /api/search?q=name&dir=/optional/start/folder — find documents in the system
  router.get('/search', async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase()
    if (!q) return res.status(400).json({ error: 'q query param is required' })

    let root = req.query.dir
    if (!root) {
      root = process.env.DATA_FILE
        ? dirname(resolve(process.env.DATA_FILE))
        : (process.env.HOME || process.env.USERPROFILE || '/')
    }
    root = resolve(root)
    if (!isAbsolute(root) || !existsSync(root)) {
      return res.status(404).json({ error: `Folder not found: ${root}` })
    }

    const results = []
    let dirsVisited = 0
    let truncated = false
    const startedAt = Date.now()

    async function walk(dir, depth) {
      if (truncated || depth > SEARCH_MAX_DEPTH) return
      if (dirsVisited >= SEARCH_MAX_DIRS || Date.now() - startedAt > SEARCH_TIME_MS) {
        truncated = true
        return
      }
      dirsVisited += 1

      let entries
      try {
        entries = await readdir(dir, { withFileTypes: true })
      } catch {
        return
      }

      for (const e of entries) {
        if (truncated) return
        if (e.name.startsWith('.')) continue
        const full = join(dir, e.name)
        if (e.isDirectory()) {
          if (SKIP_DIRS.has(e.name)) continue
          // Do not descend into system mounts or huge hidden-ish trees
          await walk(full, depth + 1)
        } else if (e.isFile()) {
          const ext = extname(e.name).toLowerCase()
          if (!SUPPORTED_EXTS.includes(ext)) continue
          if (!full.toLowerCase().includes(q)) continue
          if (results.length >= SEARCH_MAX_RESULTS) {
            truncated = true
            return
          }
          let modified = ''
          let size = 0
          try {
            const s = await stat(full)
            modified = s.mtime.toISOString()
            size = s.size
          } catch { /* keep defaults */ }
          results.push({
            path: full,
            name: e.name,
            dir,
            ext: ext.slice(1),
            modified,
            size,
          })
        }
      }
    }

    try {
      await walk(root, 0)
      results.sort((a, b) => b.modified.localeCompare(a.modified))
      res.json({ root, results, truncated })
    } catch (err) {
      res.status(500).json({ error: err.message })
    }
  })

  // POST /api/export — save the current document in a chosen format
  // body: { file?, directory?, filename?, title?, format, body, frontmatter? }
  router.post('/export', async (req, res) => {
    const { file, directory, filename, title, format, body, frontmatter } = req.body || {}

    if (!Object.prototype.hasOwnProperty.call(EXPORT_FORMATS, format)) {
      return res.status(400).json({ error: `Unsupported format: ${format}. Use md, txt, docx or pdf.` })
    }
    if (typeof body !== 'string') {
      return res.status(400).json({ error: 'body is required' })
    }

    let dir = directory
    if (!dir) {
      if (file) dir = dirname(resolve(file))
      else if (process.env.DATA_FILE) dir = dirname(resolve(process.env.DATA_FILE))
      else dir = process.env.HOME || process.env.USERPROFILE || '/'
    }
    if (typeof dir !== 'string' || !isAbsolute(dir)) {
      return res.status(400).json({ error: 'directory must be an absolute path' })
    }
    dir = resolve(dir)

    const ext = EXPORT_FORMATS[format]
    const fallbackBase = file ? basename(file, extname(file)) : 'document'
    let base = String(filename || title || fallbackBase).trim()
    base = base.replace(/\.(md|markdown|txt|docx|pdf)$/i, '')
    base = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/^\.+/, '').trim()
    if (!base) base = 'document'

    const protectPath = file && extname(file).toLowerCase() === ext ? resolve(file) : null
    const target = uniquePath(dir, base, ext, protectPath)
    const docTitle = title || (frontmatter && frontmatter.title) || base

    try {
      await mkdir(dir, { recursive: true })
      let output
      let encoding = 'utf8'
      if (format === 'md') {
        const fm = {
          title: docTitle,
          created: frontmatter?.created || new Date().toISOString(),
          modified: new Date().toISOString(),
          ...(frontmatter || {}),
        }
        output = matter.stringify(body, fm)
      } else if (format === 'txt') {
        output = markdownToText(body)
      } else if (format === 'docx') {
        output = await markdownToDocx(body, docTitle)
        encoding = null
      } else {
        output = await markdownToPdf(body, docTitle)
        encoding = null
      }
      if (encoding) await writeFile(target, output, encoding)
      else await writeFile(target, output)

      if (file && resolve(target) === resolve(file)) markOwnWrite(target)
      if (file && resolve(target) === resolve(file)) updateWatcher(target)

      res.json({ ok: true, file: target, format, directory: dir })
    } catch (err) {
      res.status(500).json({ error: `Export failed: ${err.message}` })
    }
  })

  return router
}
