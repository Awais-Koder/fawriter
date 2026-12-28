import { useEffect, useState } from 'react'
import type { DocumentKind } from '../hooks/useDocument'
import { readJson } from '../utils/readJson'
import { apiUrl } from '../utils/api'

interface ExportDialogProps {
  isOpen: boolean
  onClose: () => void
  filePath: string
  title: string
  kind: DocumentKind
  sourceFormat: string
  getContent: () => string
}

type ExportFormat = 'md' | 'txt' | 'docx' | 'pdf'

const FORMATS: Array<{ value: ExportFormat; label: string; ext: string; hint: string }> = [
  { value: 'md', label: 'Markdown', ext: '.md', hint: 'Editable in this app with full formatting' },
  { value: 'txt', label: 'Plain text', ext: '.txt', hint: 'No formatting, opens in any app' },
  { value: 'docx', label: 'Word document', ext: '.docx', hint: 'Editable in Microsoft Word, Google Docs, LibreOffice' },
  { value: 'pdf', label: 'PDF document', ext: '.pdf', hint: 'Fixed layout for sharing and printing' },
]

const parentDir = (p: string) => p.replace(/\/$/, '').split('/').slice(0, -1).join('/') || '/'
const basename = (p: string) => p.replace(/\/$/, '').split('/').pop() ?? p
const stripExt = (name: string) => name.replace(/\.(md|markdown|txt|docx|pdf)$/i, '')

export default function ExportDialog({
  isOpen, onClose, filePath, title, kind, sourceFormat, getContent,
}: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('md')
  const [filename, setFilename] = useState('')
  const [directory, setDirectory] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ file: string; format: string } | null>(null)

  // Reset the form each time the dialog opens for a file
  useEffect(() => {
    if (!isOpen) return
    const src = (sourceFormat || 'md').toLowerCase()
    setFormat(src === 'txt' ? 'txt' : 'md')
    setFilename(stripExt(basename(filePath)))
    setDirectory(parentDir(filePath))
    setSaving(false)
    setError(null)
    setResult(null)
  }, [isOpen, filePath, sourceFormat])

  if (!isOpen) return null

  const selected = FORMATS.find(f => f.value === format) ?? FORMATS[0]
  const sameTarget = kind !== 'imported'
    && directory.replace(/\/$/, '') === parentDir(filePath)
    && `${filename.replace(/\.(md|markdown|txt|docx|pdf)$/i, '')}${selected.ext}` === basename(filePath)

  async function handleSave() {
    const name = filename.trim()
    const dir = directory.trim()
    if (!dir) { setError('Folder path is required'); return }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(apiUrl('/api/export'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file: filePath,
          directory: dir,
          filename: name,
          title: title || stripExt(basename(filePath)),
          format,
          body: getContent(),
        }),
      })
      const data = await readJson<{ file: string; format: string }>(res, 'Export failed')
      setResult({ file: data.file, format: data.format })
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Export failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-label="Save document as"
        className="fixed z-50 inset-0 flex items-center justify-center p-4 pointer-events-none"
      >
        <div className="pointer-events-auto w-full max-w-md bg-white rounded-lg shadow-elevated flex flex-col max-h-[85vh]">

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
            <span className="flex-1 text-subtitle text-text-primary">Save as</span>
            <button
              onClick={onClose}
              className="text-text-tertiary hover:text-text-secondary transition-colors duration-micro shrink-0"
              aria-label="Close"
            >✕</button>
          </div>

          {result ? (
            <div className="px-4 py-4 flex flex-col gap-3">
              <p className="text-body text-text-primary font-medium">
                Saved as {result.format.toUpperCase()}
              </p>
              <p className="text-caption text-text-tertiary break-all font-mono">{result.file}</p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setResult(null)}
                  className="text-label font-medium border border-border text-text-secondary bg-white px-3 py-1.5 rounded-sm hover:bg-surface-subtle transition-colors duration-micro"
                >
                  Save another copy
                </button>
                <button
                  onClick={onClose}
                  className="text-label font-medium bg-accent text-white px-3 py-1.5 rounded-sm hover:bg-accent-hover transition-colors duration-micro"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="px-4 py-4 flex flex-col gap-4 overflow-y-auto">
              {/* Format */}
              <div className="flex flex-col gap-1.5">
                <span className="text-label font-medium text-text-secondary">File format</span>
                <div className="grid grid-cols-2 gap-2">
                  {FORMATS.map(f => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setFormat(f.value)}
                      aria-pressed={format === f.value}
                      className={[
                        'text-left px-3 py-2 rounded-md border transition-colors duration-micro',
                        format === f.value
                          ? 'border-accent bg-accent-light'
                          : 'border-border bg-white hover:bg-surface-subtle',
                      ].join(' ')}
                    >
                      <span className="flex items-center gap-1.5 text-body text-text-primary font-medium">
                        {f.label}
                        <span className="text-caption text-text-tertiary font-normal">{f.ext}</span>
                      </span>
                      <span className="block text-caption text-text-tertiary mt-0.5">{f.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* File name */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="export-name" className="text-label font-medium text-text-secondary">File name</label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="export-name"
                    value={filename}
                    onChange={e => { setFilename(e.target.value); setError(null) }}
                    className="flex-1 text-body text-text-primary border border-border rounded-sm px-2.5 py-1.5 focus:outline-none focus:border-accent transition-colors duration-standard"
                  />
                  <span className="text-body text-text-tertiary shrink-0">{selected.ext}</span>
                </div>
              </div>

              {/* Folder */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="export-dir" className="text-label font-medium text-text-secondary">Save in folder</label>
                <input
                  id="export-dir"
                  value={directory}
                  onChange={e => { setDirectory(e.target.value); setError(null) }}
                  className="w-full text-body text-text-primary border border-border rounded-sm px-2.5 py-1.5 font-mono focus:outline-none focus:border-accent transition-colors duration-standard"
                />
              </div>

              {kind === 'imported' && (
                <p className="text-caption text-text-tertiary">
                  The imported {sourceFormat.toUpperCase()} file stays unchanged. Export saves a new file.
                </p>
              )}
              {sameTarget && (
                <p className="text-caption text-text-tertiary">
                  This updates the open file.
                </p>
              )}
              {error && (
                <p className="text-label text-status-blocked">{error}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={onClose}
                  className="text-label font-medium border border-border text-text-secondary bg-white px-3 py-1.5 rounded-sm hover:bg-surface-subtle transition-colors duration-micro"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || !filename.trim() || !directory.trim()}
                  className="text-label font-medium bg-accent text-white px-3 py-1.5 rounded-sm hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-micro"
                >
                  {saving ? 'Saving…' : `Save ${selected.ext}`}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </>
  )
}
