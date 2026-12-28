import { useState, useEffect, useCallback, useRef } from 'react'
import { readJson } from '../utils/readJson'
import { apiUrl, wsUrl } from '../utils/api'

// The shape of frontmatter we always read/write.
// Required fields are always present after the first GET.
export interface Frontmatter {
  title: string
  created: string
  modified: string
  author?: string
  status?: string
  tags?: string[]
  project?: string
  [key: string]: unknown
}

/** How the open file is edited and saved. */
export type DocumentKind = 'markdown' | 'text' | 'imported'

// Ignore file:changed events for 2.5s after a reload to suppress notification
// loops when external tools (e.g. Obsidian Sync) fire multiple sequential writes.
const RELOAD_COOLDOWN_MS = 2500

export interface DocumentState {
  frontmatter: Frontmatter
  body: string
  kind: DocumentKind
  format: string
  isLoading: boolean
  error: string | null
}

interface DocumentResponse {
  frontmatter: Frontmatter
  body: string
  kind?: DocumentKind
  format?: string
}

function cleanBody(body: string, kind: DocumentKind): string {
  // Strip legacy <br /> tags (artifacts from other editors) in markdown/text files.
  return kind === 'markdown' ? body.replace(/<br\s*\/?>\n?/gi, '\n') : body
}

/**
 * Fetches a document from the server and exposes a save function.
 * The server handles frontmatter parsing (gray-matter) and modification
 * timestamp updates — the client just works with { frontmatter, body }.
 *
 * kind: 'markdown' (.md with frontmatter), 'text' (.txt, saved as plain text),
 * 'imported' (.docx / .pdf, read-only — changes go out through Export).
 */
export function useDocument(filePath: string | null) {
  const [state, setState] = useState<DocumentState>({
    frontmatter: { title: '', created: '', modified: '' },
    body: '',
    kind: 'markdown',
    format: 'md',
    isLoading: true,
    error: null,
  })

  // Becomes true when the server broadcasts that the file changed externally.
  // App.tsx watches this and shows a Toast with a Reload button.
  const [externalChanged, setExternalChanged] = useState(false)

  // Timestamp of the last reload. file:changed WebSocket events arriving within
  // RELOAD_COOLDOWN_MS of a reload are suppressed — prevents notification loops
  // when an external tool makes multiple sequential writes (e.g. sync services).
  const lastReloadRef = useRef(0) // 0 = never reloaded; cooldown check always passes

  // Keep refs so callbacks always read the latest values without stale closures.
  const frontmatterRef = useRef(state.frontmatter)
  frontmatterRef.current = state.frontmatter
  const kindRef = useRef(state.kind)
  kindRef.current = state.kind

  useEffect(() => {
    if (!filePath) {
      setState(s => ({ ...s, isLoading: false }))
      return
    }

    setState(s => ({ ...s, isLoading: true, error: null }))

    fetch(apiUrl(`/api/document?file=${encodeURIComponent(filePath)}`))
      .then(r => readJson<DocumentResponse>(r, 'Could not open file'))
      .then((data: DocumentResponse) => {
        const kind = data.kind ?? 'markdown'
        setState({
          frontmatter: data.frontmatter,
          body: cleanBody(data.body, kind),
          kind,
          format: data.format ?? (kind === 'text' ? 'txt' : 'md'),
          isLoading: false,
          error: null,
        })
      })
      .catch(err => {
        setState(s => ({ ...s, isLoading: false, error: err.message }))
      })
  }, [filePath])

  // ── WebSocket live sync ─────────────────────────────────────────────────────
  // Connect once on mount; auto-reconnect with 3s backoff on disconnect.
  // The server broadcasts 'file:changed' when chokidar detects an external write.

  useEffect(() => {
    let ws: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let stopped = false

    function connect() {
      ws = new WebSocket(wsUrl())

      ws.onmessage = (e) => {
        try {
          const { type } = JSON.parse(e.data as string)
          if (type === 'file:changed') {
            // Suppress events that arrive within the cooldown window after a reload.
            // An external tool may fire multiple writes in quick succession; without
            // this guard each write would re-trigger the notification loop.
            if (Date.now() - lastReloadRef.current < RELOAD_COOLDOWN_MS) return
            setExternalChanged(true)
          }
        } catch { /* ignore malformed messages */ }
      }

      ws.onclose = () => {
        if (!stopped) reconnectTimer = setTimeout(connect, 3000)
      }
    }

    connect()

    return () => {
      stopped = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, []) // connect once for the lifetime of the hook

  /**
   * Write the current editor content back to disk.
   * Markdown files get YAML frontmatter; .txt files are written as plain text.
   * Imported files (docx/pdf) are read-only — the original never changes.
   */
  const save = useCallback(async (markdown: string, fmOverrides?: Partial<Frontmatter>) => {
    if (!filePath) return
    if (kindRef.current === 'imported') return
    const fm = { ...frontmatterRef.current, ...fmOverrides }

    const res = await fetch(apiUrl('/api/document'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file: filePath, frontmatter: fm, body: markdown }),
    })

    const { frontmatter: saved } = await readJson<{ frontmatter: Frontmatter }>(res, 'Save failed')
    setState(s => ({ ...s, frontmatter: saved }))
  }, [filePath])

  // Re-fetch the file from disk.
  // Does NOT set isLoading — we never want to flash a loading screen for a
  // background sync. The editor content just updates when the fetch arrives.
  const reload = useCallback(() => {
    if (!filePath) return
    setExternalChanged(false)
    lastReloadRef.current = Date.now()  // start cooldown window

    fetch(apiUrl(`/api/document?file=${encodeURIComponent(filePath)}`))
      .then(r => readJson<DocumentResponse>(r, 'Could not open file'))
      .then((data: DocumentResponse) => {
        const kind = data.kind ?? 'markdown'
        setState({
          frontmatter: data.frontmatter,
          body: cleanBody(data.body, kind),
          kind,
          format: data.format ?? (kind === 'text' ? 'txt' : 'md'),
          isLoading: false,
          error: null,
        })
      })
      .catch(err => {
        setState(s => ({ ...s, error: err.message }))
      })
  }, [filePath])

  return { ...state, save, reload, externalChanged }
}
