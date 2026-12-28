import { useCallback, useEffect, useRef, useState } from 'react'
import Editor, { type SaveStatus } from './Editor'
import Toolbar from './Toolbar'
import { DEFAULT_ACTIVE_FORMATS } from './editor-types'
import type { ActiveFormats, EditorHandle } from './editor-types'
import { apiUrl } from '../utils/api'
import {
  formatBadge,
  isMarkdownName,
  listLocalDir,
  pickLocalFolder,
  readLocalFile,
  splitFrontmatter,
  supportsLocalFolders,
  writeLocalFile,
} from '../utils/localFolder'
import type { LocalDirListing } from '../utils/localFolder'

interface LocalWorkspaceProps {
  rootHandle: FileSystemDirectoryHandle
  onChangeRoot: (handle: FileSystemDirectoryHandle) => void
  onExit: () => void
}

interface DirLevel {
  handle: FileSystemDirectoryHandle
  name: string
}

interface LocalDoc {
  key: string
  handle: FileSystemFileHandle
  name: string
  path: string
  folderLabel: string
  isMarkdown: boolean
  prefix: string
  body: string
}

const headerBtn = 'h-7 px-2.5 text-label font-medium text-text-secondary rounded-sm hover:bg-surface-subtle hover:text-text-primary transition-colors duration-micro shrink-0'

// ── Single local file editor ──────────────────────────────────────────────────

function LocalFileEditor({
  doc,
  onBack,
  onExit,
}: {
  doc: LocalDoc
  onBack: () => void
  onExit: () => void
}) {
  const editorRef = useRef<EditorHandle>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(DEFAULT_ACTIVE_FORMATS)

  useEffect(() => {
    if (saveStatus !== 'saved') return
    const t = setTimeout(() => setSaveStatus('idle'), 2000)
    return () => clearTimeout(t)
  }, [saveStatus])

  // Writes straight back to the same file on the user's computer.
  const handleSave = useCallback(async (markdown: string) => {
    const text = doc.isMarkdown ? doc.prefix + markdown : markdown
    try {
      await writeLocalFile(doc.handle, text)
      setSaveError(null)
    } catch (e) {
      setSaveStatus('idle')
      setSaveError(e instanceof Error ? `Could not save: ${e.message}` : 'Could not save this file')
      throw e
    }
  }, [doc])

  return (
    <div className="h-full flex flex-col bg-white">
      <header className="flex items-center gap-2 px-3 h-11 border-b border-border bg-white shrink-0 select-none">
        <button type="button" onClick={onBack} className={headerBtn} title="Back to file list">
          ← Files
        </button>
        <div className="flex-1 min-w-0 flex items-baseline gap-2">
          <span className="text-label font-medium text-text-primary truncate">{doc.name}</span>
          <span className="text-caption text-text-tertiary truncate hidden sm:inline">{doc.folderLabel}</span>
        </div>
        {saveError && (
          <span className="text-caption text-status-blocked truncate max-w-[16rem] shrink-0" title={saveError}>
            {saveError}
          </span>
        )}
        <span
          style={{
            fontSize: 11,
            color: '#9ca3af',
            transition: 'opacity 150ms',
            opacity: saveStatus === 'idle' ? 0 : 1,
            whiteSpace: 'nowrap',
          }}
        >
          {saveStatus === 'saving' ? 'Saving…' : 'Saved'}
        </span>
        <button type="button" onClick={onExit} className={headerBtn} title="Close local folder">
          My Editor
        </button>
      </header>

      <div className="shrink-0">
        <Toolbar editorRef={editorRef} activeFormats={activeFormats} />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-8 py-10">
          <Editor
            key={doc.key}
            ref={editorRef}
            filePath={doc.path}
            initialBody={doc.body}
            frontmatter={{ title: doc.name, created: '', modified: '' }}
            onSave={handleSave}
            onSaveStatusChange={setSaveStatus}
            onFormatChange={setActiveFormats}
          />
        </div>
      </div>
    </div>
  )
}

// ── Local folder workspace ────────────────────────────────────────────────────

export default function LocalWorkspace({ rootHandle, onChangeRoot, onExit }: LocalWorkspaceProps) {
  const [stack, setStack] = useState<DirLevel[]>([{ handle: rootHandle, name: rootHandle.name }])
  const [entries, setEntries] = useState<LocalDirListing | null>(null)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [doc, setDoc] = useState<LocalDoc | null>(null)
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState<string | null>(null)
  const [pickerError, setPickerError] = useState<string | null>(null)

  // A newly picked folder replaces the whole local session.
  useEffect(() => {
    setStack([{ handle: rootHandle, name: rootHandle.name }])
    setDoc(null)
    setOpening(false)
    setOpenError(null)
    setPickerError(null)
  }, [rootHandle])

  const current = stack[stack.length - 1]
  const folderLabel = stack.map(s => s.name).join(' / ')

  // Load the current directory listing.
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setListError(null)
    setEntries(null)
    listLocalDir(current.handle)
      .then(res => { if (!cancelled) setEntries(res) })
      .catch(e => {
        if (!cancelled) {
          setListError(e instanceof Error ? e.message : 'Could not read this folder')
        }
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [current.handle, reloadTick])

  async function openFile(handle: FileSystemFileHandle) {
    setOpening(true)
    setOpenError(null)
    try {
      const raw = await readLocalFile(handle)
      const markdown = isMarkdownName(handle.name)
      const { prefix, body } = markdown ? splitFrontmatter(raw) : { prefix: '', body: raw }
      setDoc({
        key: `${handle.name}:${Date.now()}`,
        handle,
        name: handle.name,
        path: `${folderLabel}/${handle.name}`,
        folderLabel,
        isMarkdown: markdown,
        prefix,
        body,
      })
    } catch (e) {
      setOpenError(e instanceof Error ? `Could not open file: ${e.message}` : 'Could not open this file')
    } finally {
      setOpening(false)
    }
  }

  async function changeFolder() {
    setPickerError(null)
    try {
      const handle = await pickLocalFolder()
      if (handle) onChangeRoot(handle)
    } catch (e) {
      const name = (e as DOMException | undefined)?.name
      if (name === 'AbortError') return
      setPickerError(e instanceof Error ? e.message : 'Could not open the folder')
    }
  }

  if (doc) {
    return (
      <LocalFileEditor
        doc={doc}
        onBack={() => { setDoc(null); setReloadTick(t => t + 1) }}
        onExit={onExit}
      />
    )
  }

  return (
    <div className="h-full flex flex-col bg-surface-page">
      <header className="flex items-center gap-2 px-3 h-11 border-b border-border bg-white shrink-0 select-none">
        <img src={apiUrl('/icon.png')} alt="My Editor" className="w-5 h-5 rounded-sm shrink-0" />
        <div className="flex-1 min-w-0 flex items-baseline gap-2">
          <span className="text-label font-medium text-text-primary shrink-0">Local folder</span>
          <span className="text-caption text-text-tertiary truncate">{folderLabel}</span>
        </div>
        {supportsLocalFolders() && (
          <button type="button" onClick={changeFolder} className={headerBtn} title="Pick a different folder">
            Change folder
          </button>
        )}
        <button type="button" onClick={onExit} className={headerBtn} title="Back to My Editor">
          My Editor
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-6 py-8">

          {stack.length > 1 && (
            <button
              type="button"
              onClick={() => setStack(s => s.slice(0, -1))}
              className="mb-4 flex items-center gap-1.5 text-label font-medium text-text-secondary hover:text-text-primary transition-colors duration-micro"
            >
              ← Up
            </button>
          )}

          {pickerError && (
            <p className="mb-4 text-label text-status-blocked">{pickerError}</p>
          )}

          {opening && (
            <p className="mb-4 text-label text-text-tertiary">Opening file…</p>
          )}

          {openError && (
            <p className="mb-4 text-label text-status-blocked">{openError}</p>
          )}

          {loading && (
            <p className="text-body text-text-tertiary">Loading folder…</p>
          )}

          {!loading && listError && (
            <div className="text-center py-10">
              <p className="text-body text-status-blocked font-medium mb-1">Could not read this folder</p>
              <p className="text-label text-text-tertiary mb-4">{listError}</p>
              <button
                type="button"
                onClick={() => setReloadTick(t => t + 1)}
                className="text-label font-medium text-accent hover:text-accent-hover transition-colors"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !listError && entries && (
            <>
              {entries.dirs.length === 0 && entries.files.length === 0 && (
                <p className="text-body text-text-tertiary py-6 text-center">
                  This folder has no Markdown (.md) or text (.txt) files.
                </p>
              )}

              {entries.dirs.length > 0 && (
                <div className="mb-6">
                  <p className="text-caption font-medium text-text-tertiary uppercase tracking-wide mb-2">Folders</p>
                  <ul className="flex flex-col gap-1">
                    {entries.dirs.map(d => (
                      <li key={d.name}>
                        <button
                          type="button"
                          onClick={() => setStack(s => [...s, { handle: d, name: d.name }])}
                          className="w-full flex items-center justify-between gap-4 px-3 py-2 rounded-md text-left hover:bg-white hover:shadow-subtle transition-all duration-micro"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <svg width="14" height="13" viewBox="0 0 15 13" fill="none" className="shrink-0 text-text-placeholder" aria-hidden="true">
                              <path d="M1 2.5A1.5 1.5 0 0 1 2.5 1h3.086a1 1 0 0 1 .707.293L7.5 2.5h5A1.5 1.5 0 0 1 14 4v6.5A1.5 1.5 0 0 1 12.5 12h-10A1.5 1.5 0 0 1 1 10.5v-8Z" stroke="currentColor" strokeWidth="1" fill="none"/>
                            </svg>
                            <span className="text-body text-text-primary truncate">{d.name}</span>
                          </div>
                          <span className="text-caption text-text-tertiary shrink-0">Folder</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {entries.files.length > 0 && (
                <div>
                  <p className="text-caption font-medium text-text-tertiary uppercase tracking-wide mb-2">Files</p>
                  <ul className="flex flex-col gap-1">
                    {entries.files.map(f => (
                      <li key={f.name}>
                        <button
                          type="button"
                          disabled={opening}
                          onClick={() => openFile(f)}
                          className="w-full flex items-center justify-between gap-4 px-3 py-2 rounded-md text-left hover:bg-white hover:shadow-subtle transition-all duration-micro disabled:opacity-60"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <svg width="12" height="13" viewBox="0 0 13 15" fill="none" className="shrink-0 text-text-placeholder" aria-hidden="true">
                              <rect x="1" y="1" width="11" height="13" rx="1.5" stroke="currentColor" strokeWidth="1" fill="none"/>
                              <path d="M3.5 5h6M3.5 7.5h6M3.5 10h4" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
                            </svg>
                            <span className="text-body text-text-primary truncate">{f.name}</span>
                          </div>
                          <span className="text-caption font-medium text-text-tertiary bg-surface-subtle px-1.5 py-0.5 rounded shrink-0">
                            {formatBadge(f.name)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <p className="mt-8 text-caption text-text-tertiary leading-relaxed">
            Only Markdown (.md, .markdown) and text (.txt) files are shown. Your files are opened
            and saved directly on your computer — nothing is uploaded. This feature works in Chrome
            and Edge.
          </p>
        </div>
      </div>
    </div>
  )
}
