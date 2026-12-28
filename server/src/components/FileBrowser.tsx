import { useEffect, useRef, useState } from 'react'
import { readJson } from '../utils/readJson'
import { apiUrl } from '../utils/api'

interface FileBrowserProps {
  isOpen: boolean
  onClose: () => void
  onOpenFile: (path: string) => void
}

interface SearchResult {
  path: string
  name: string
  dir: string
  ext: string
  modified: string
  size: number
}

// ── Path utilities (browser-safe, for absolute paths) ─────────────────────────

const joinPath  = (base: string, name: string) => base.replace(/\/$/, '') + '/' + name
const parentDir = (p: string) => p.replace(/\/$/, '').split('/').slice(0, -1).join('/') || '/'
const basename  = (p: string) => p.replace(/\/$/, '').split('/').pop() ?? p
const fileExt   = (name: string) => {
  const m = name.match(/\.([A-Za-z0-9]+)$/)
  return m ? m[1].toUpperCase() : ''
}

// Persist the last-visited directory between sessions
const LAST_DIR_KEY = 'sw:lastDir'
function saveLastDir(dir: string) { localStorage.setItem(LAST_DIR_KEY, dir) }
function loadLastDir(): string | null { return localStorage.getItem(LAST_DIR_KEY) }

// ── Component ─────────────────────────────────────────────────────────────────

export default function FileBrowser({ isOpen, onClose, onOpenFile }: FileBrowserProps) {
  const [dir, setDir]       = useState<string>('')
  const [dirs, setDirs]     = useState<string[]>([])
  const [files, setFiles]   = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchTruncated, setSearchTruncated] = useState(false)
  const [searchRoot, setSearchRoot] = useState('')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const newNameRef = useRef<HTMLInputElement>(null)

  // Fetch directory listing whenever dir changes (or modal opens)
  useEffect(() => {
    if (!isOpen) return
    const target = dir || loadLastDir() || ''
    browse(target)
  }, [isOpen, dir])

  // Clear search state when the modal closes
  useEffect(() => {
    if (!isOpen) {
      setSearch('')
      setResults(null)
      setSearchError(null)
    }
  }, [isOpen])

  async function browse(target: string) {
    setSearch('')
    setResults(null)
    setSearchError(null)
    setLoading(true)
    setError(null)
    try {
      const url = target ? apiUrl(`/api/browse?dir=${encodeURIComponent(target)}`) : apiUrl('/api/browse')
      const res = await fetch(url)
      const data = await readJson<{ dir: string; dirs: string[]; files: string[] }>(res, 'Could not open folder')
      setDir(data.dir)
      setDirs(data.dirs)
      setFiles(data.files)
      saveLastDir(data.dir)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load directory')
    } finally {
      setLoading(false)
    }
  }

  async function searchSystem() {
    const q = search.trim()
    if (!q) { setResults(null); return }
    setSearching(true)
    setSearchError(null)
    setResults(null)
    try {
      const res = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(q)}`))
      const data = await readJson<{ results?: SearchResult[]; truncated?: boolean; root?: string }>(res, 'Search failed')
      setResults(data.results ?? [])
      setSearchTruncated(!!data.truncated)
      setSearchRoot(data.root ?? '')
    } catch (e: unknown) {
      setSearchError(e instanceof Error ? e.message : 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  function openFile(filename: string) {
    onOpenFile(joinPath(dir, filename))
    onClose()
  }

  function openPath(path: string) {
    onOpenFile(path)
    onClose()
  }

  async function createFile() {
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await fetch(apiUrl('/api/document/new'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir, filename: name }),
      })
      const data = await readJson<{ file: string }>(res, 'Could not create file')
      setNewName('')
      onOpenFile(data.file)
      onClose()
    } catch (e: unknown) {
      setCreateError(e instanceof Error ? e.message : 'Create failed')
    } finally {
      setCreating(false)
    }
  }

  // Search filter — applied only to files (not dirs, since dirs are for navigation)
  const q = search.toLowerCase()
  const filteredFiles = q ? files.filter(f => f.toLowerCase().includes(q)) : files
  const inResults = results !== null

  // Show the last two path segments so the header doesn't overflow
  const displayPath = dir
    ? dir.split('/').slice(-2).join('/')
    : '…'

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        role="dialog"
        aria-label="Open file"
        className="fixed z-50 inset-0 flex items-center justify-center p-4 pointer-events-none"
      >
        <div className="pointer-events-auto w-full max-w-lg bg-white rounded-lg shadow-elevated flex flex-col max-h-[75vh]">

          {/* Header */}
          <div className="flex flex-col border-b border-border shrink-0">
            <div className="flex items-center gap-3 px-4 py-3">
              {/* Back button */}
              {dir && dir !== parentDir(dir) && (
                <button
                  onClick={() => { setSearch(''); setResults(null); setDir(parentDir(dir)) }}
                  className="text-text-tertiary hover:text-text-secondary transition-colors duration-micro shrink-0"
                  title="Go up one level"
                  aria-label="Go up"
                >
                  ←
                </button>
              )}
              <span className="flex-1 text-label font-medium text-text-tertiary truncate" title={dir}>
                {displayPath}
              </span>
              <button
                onClick={onClose}
                className="text-text-tertiary hover:text-text-secondary transition-colors duration-micro shrink-0"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            {/* Search — filters this folder, or searches all folders on Enter */}
            <div className="px-4 pb-3 flex gap-2">
              <input
                type="text"
                value={search}
                onChange={e => {
                  setSearch(e.target.value)
                  if (e.target.value === '') { setResults(null); setSearchError(null) }
                }}
                onKeyDown={e => { if (e.key === 'Enter') searchSystem() }}
                placeholder="Filter files — press Enter to search all folders"
                className="flex-1 text-body text-text-primary border border-border rounded-sm px-2.5 py-1.5 focus:outline-none focus:border-accent transition-colors duration-standard"
              />
              <button
                onClick={searchSystem}
                disabled={!search.trim() || searching}
                title="Search all folders for documents"
                className="text-label font-medium border border-border text-text-secondary bg-white px-3 py-1.5 rounded-sm hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-micro shrink-0"
              >
                {searching ? 'Searching…' : 'Search'}
              </button>
            </div>
          </div>

          {/* List — flex-col anchors content to top when list is shorter than panel */}
          <div className="flex-1 overflow-y-auto flex flex-col justify-start">
            {inResults ? (
              <>
                <div className="flex items-center gap-2 px-4 pt-3 pb-1">
                  <span className="flex-1 text-caption text-text-tertiary">
                    {searching
                      ? 'Searching…'
                      : `${results.length} document${results.length === 1 ? '' : 's'} found in ${searchRoot}`}
                    {!searching && searchTruncated ? ' (first matches shown)' : ''}
                  </span>
                  <button
                    onClick={() => { setResults(null); setSearch('') }}
                    className="text-caption text-accent hover:text-accent-hover shrink-0"
                  >
                    Back to folder
                  </button>
                </div>
                {searchError && (
                  <p className="text-body text-status-blocked px-4 py-4">{searchError}</p>
                )}
                {!searching && !searchError && results.length === 0 && (
                  <p className="text-body text-text-tertiary px-4 py-6 text-center">
                    No documents match "{search}"
                  </p>
                )}
                <ul>
                  {results.map(r => (
                    <li key={r.path}>
                      <button
                        onClick={() => openPath(r.path)}
                        className="w-full flex items-start gap-3 px-4 py-2.5 text-left hover:bg-surface-subtle transition-colors duration-micro"
                      >
                        <svg width="13" height="15" viewBox="0 0 13 15" fill="none" className="shrink-0 text-text-tertiary mt-0.5" aria-hidden="true">
                          <rect x="1" y="1" width="11" height="13" rx="1.5" stroke="currentColor" strokeWidth="1" fill="none"/>
                          <path d="M3.5 5h6M3.5 7.5h6M3.5 10h4" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                        </svg>
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="text-body text-text-primary truncate">{r.name}</span>
                            <span className="text-caption text-text-tertiary shrink-0">{r.ext.toUpperCase()}</span>
                          </span>
                          <span className="block text-caption text-text-tertiary truncate" title={r.dir}>{r.dir}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                {loading && (
                  <p className="text-body text-text-tertiary px-4 py-6 text-center">Loading…</p>
                )}
                {error && (
                  <p className="text-body text-status-blocked px-4 py-4">{error}</p>
                )}
                {!loading && !error && dirs.length === 0 && files.length === 0 && (
                  <p className="text-body text-text-tertiary px-4 py-6 text-center">
                    No documents in this folder. Use Search to look in all folders.
                  </p>
                )}
                {!loading && !error && files.length > 0 && filteredFiles.length === 0 && (
                  <p className="text-body text-text-tertiary px-4 py-6 text-center">
                    No matches for "{search}" in this folder. Press Enter to search all folders.
                  </p>
                )}
                {!loading && !error && (
                  <ul>
                    {dirs.map(d => (
                      <li key={d}>
                        <button
                          onClick={() => setDir(joinPath(dir, d))}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-subtle transition-colors duration-micro"
                        >
                          {/* Folder icon */}
                          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" className="shrink-0 text-text-tertiary" aria-hidden="true">
                            <path d="M1 3.5A1.5 1.5 0 0 1 2.5 2H6a.5.5 0 0 1 .354.146L7.707 3.5H12.5A1.5 1.5 0 0 1 14 5v6a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 1 11V3.5Z" fill="currentColor" opacity=".3"/>
                            <path d="M2.5 2A1.5 1.5 0 0 0 1 3.5V11A1.5 1.5 0 0 0 2.5 12.5h10A1.5 1.5 0 0 0 14 11V5A1.5 1.5 0 0 0 12.5 3.5H7.707L6.354 2.146A.5.5 0 0 0 6 2H2.5Z" stroke="currentColor" strokeWidth="1" fill="none"/>
                          </svg>
                          <span className="text-body text-text-secondary">{d}</span>
                          <span className="ml-auto text-text-tertiary text-caption">›</span>
                        </button>
                      </li>
                    ))}
                    {filteredFiles.map(f => (
                      <li key={f}>
                        <button
                          onClick={() => openFile(f)}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-subtle transition-colors duration-micro"
                        >
                          {/* Document icon */}
                          <svg width="13" height="15" viewBox="0 0 13 15" fill="none" className="shrink-0 text-text-tertiary" aria-hidden="true">
                            <rect x="1" y="1" width="11" height="13" rx="1.5" stroke="currentColor" strokeWidth="1" fill="none"/>
                            <path d="M3.5 5h6M3.5 7.5h6M3.5 10h4" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                          </svg>
                          <span className="flex-1 text-body text-text-primary truncate">{f}</span>
                          <span className="text-caption text-text-tertiary shrink-0">{fileExt(f)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* New file footer */}
          <div className="border-t border-border px-4 py-3 shrink-0">
            {createError && (
              <p className="text-caption text-status-blocked mb-2">{createError}</p>
            )}
            <div className="flex gap-2">
              <input
                ref={newNameRef}
                value={newName}
                onChange={e => { setNewName(e.target.value); setCreateError(null) }}
                onKeyDown={e => { if (e.key === 'Enter') createFile() }}
                placeholder="New file name… (.md or .txt)"
                className="flex-1 text-body text-text-primary border border-border rounded-sm px-2.5 py-1.5 focus:outline-none focus:border-accent transition-colors duration-standard"
              />
              <button
                onClick={createFile}
                disabled={creating || !newName.trim()}
                className="text-label font-medium bg-accent text-white px-3 py-1.5 rounded-sm hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-micro"
              >
                {creating ? '…' : 'Create'}
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  )
}
