// Helpers for editing a folder on the user's own computer with the browser
// File System Access API (Chrome / Edge). Files are read and written directly
// in the browser — nothing is uploaded to the server.

export const LOCAL_DOC_EXTS = ['.md', '.markdown', '.txt']

interface PickerWindow {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>
}

export function supportsLocalFolders(): boolean {
  return typeof window !== 'undefined'
    && typeof (window as unknown as PickerWindow).showDirectoryPicker === 'function'
}

/** Open the browser folder picker with read/write access. */
export async function pickLocalFolder(): Promise<FileSystemDirectoryHandle> {
  const win = window as unknown as PickerWindow
  if (!win.showDirectoryPicker) {
    throw new Error('This browser cannot open local folders. Use Chrome or Edge.')
  }
  return win.showDirectoryPicker({ mode: 'readwrite' })
}

export function isLocalDocName(name: string): boolean {
  const lower = name.toLowerCase()
  return LOCAL_DOC_EXTS.some(ext => lower.endsWith(ext))
}

export function isMarkdownName(name: string): boolean {
  const lower = name.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.markdown')
}

export function formatBadge(name: string): string {
  return isMarkdownName(name) ? 'MD' : 'TXT'
}

export interface LocalDirListing {
  dirs: FileSystemDirectoryHandle[]
  files: FileSystemFileHandle[]
}

// Runtime Chrome/Edge directory handles are async iterable; older TS DOM
// typings do not declare `values()`, so describe it locally.
interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  values(): AsyncIterableIterator<FileSystemHandle>
}

/** List subfolders and Markdown/text files in one directory. */
export async function listLocalDir(dir: FileSystemDirectoryHandle): Promise<LocalDirListing> {
  const dirs: FileSystemDirectoryHandle[] = []
  const files: FileSystemFileHandle[] = []

  for await (const entry of (dir as IterableDirectoryHandle).values()) {
    if (entry.kind === 'directory') {
      dirs.push(entry as FileSystemDirectoryHandle)
    } else if (entry.kind === 'file' && isLocalDocName(entry.name)) {
      files.push(entry as FileSystemFileHandle)
    }
  }

  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  dirs.sort(byName)
  files.sort(byName)

  return { dirs, files }
}

export async function readLocalFile(handle: FileSystemFileHandle): Promise<string> {
  const file = await handle.getFile()
  return file.text()
}

export async function writeLocalFile(handle: FileSystemFileHandle, text: string): Promise<void> {
  const writable = await handle.createWritable()
  try {
    await writable.write(text)
    await writable.close()
  } catch (e) {
    try { await writable.abort() } catch { /* ignore */ }
    throw e
  }
}

/**
 * Split a leading YAML frontmatter block from markdown so the editor only shows
 * the document body. The original block is kept (prefix) and written back as-is.
 */
export function splitFrontmatter(raw: string): { prefix: string; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
  if (!m || !/^[A-Za-z0-9_-]+[ \t]*:/m.test(m[1])) {
    return { prefix: '', body: raw }
  }
  return { prefix: m[0], body: raw.slice(m[0].length) }
}
