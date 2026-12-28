import { readFile, writeFile, stat } from 'fs/promises'
import { extname, basename } from 'path'
import matter from 'gray-matter'
import { docxToMarkdown, pdfToText } from './convert.js'

/** File types the app can find, open and edit. */
export const MARKDOWN_EXTS = ['.md', '.markdown']
export const EDITABLE_EXTS = ['.md', '.markdown', '.txt']
export const IMPORT_EXTS = ['.docx', '.pdf']
export const SUPPORTED_EXTS = [...EDITABLE_EXTS, ...IMPORT_EXTS]

/** Return the lowercase extension if supported, else ''. */
export function supportedExt(filePath) {
  const ext = extname(filePath).toLowerCase()
  return SUPPORTED_EXTS.includes(ext) ? ext : ''
}

/** Ensure required frontmatter fields exist; fills defaults if missing. */
export function ensureFrontmatter(data) {
  const now = new Date().toISOString()
  if (!data.title) data.title = 'Untitled'
  if (!data.created) data.created = now
  // modified is always refreshed on write, but seed it on first read if absent
  if (!data.modified) data.modified = now
  return data
}

/** Default frontmatter for files that do not have YAML (txt, docx, pdf). */
function derivedFrontmatter(filePath, stats) {
  const title = basename(filePath, extname(filePath))
  return {
    title,
    created: stats?.birthtime?.toISOString?.() || new Date().toISOString(),
    modified: stats?.mtime?.toISOString?.() || new Date().toISOString(),
  }
}

/** Read a .md file and return { frontmatter, body, hadAllFields }. */
export async function readDocument(filePath) {
  const raw = await readFile(filePath, 'utf8')
  const { data, content } = matter(raw)
  const hadAllFields = !!(data.title && data.created && data.modified)
  const frontmatter = ensureFrontmatter({ ...data })
  return { frontmatter, body: content, hadAllFields }
}

/** Serialize and write { frontmatter, body } back to disk. */
export async function writeDocument(filePath, frontmatter, body) {
  const output = matter.stringify(body, frontmatter)
  await writeFile(filePath, output, 'utf8')
}

/**
 * Read any supported document.
 * kind: 'markdown' (has YAML frontmatter), 'text' (plain .txt), 'imported' (.docx / .pdf, read-only).
 */
export async function readAnyDocument(filePath) {
  const ext = supportedExt(filePath)
  if (!ext) {
    const err = new Error(`Unsupported file type: ${extname(filePath) || '(none)'}`)
    err.code = 'ENOTSUP'
    throw err
  }

  if (MARKDOWN_EXTS.includes(ext)) {
    const { frontmatter, body, hadAllFields } = await readDocument(filePath)
    return { frontmatter, body, kind: 'markdown', format: ext.slice(1), hadAllFields }
  }

  if (ext === '.txt') {
    const [raw, stats] = await Promise.all([readFile(filePath, 'utf8'), stat(filePath)])
    return {
      frontmatter: derivedFrontmatter(filePath, stats),
      body: raw,
      kind: 'text',
      format: 'txt',
      hadAllFields: true, // never rewrite plain text files on open
    }
  }

  const buffer = await readFile(filePath)
  const stats = await stat(filePath)
  const body = ext === '.docx'
    ? await docxToMarkdown(buffer)
    : await pdfToText(buffer)
  return {
    frontmatter: derivedFrontmatter(filePath, stats),
    body,
    kind: 'imported',
    format: ext.slice(1),
    hadAllFields: true,
  }
}
