import { useState } from 'react'
import StatusBar from '@shared/components/StatusBar'
import { pickLocalFolder, supportsLocalFolders } from '../utils/localFolder'

interface LandingProps {
  onOpenLocalFolder: (handle: FileSystemDirectoryHandle) => void
}

export default function Landing({ onOpenLocalFolder }: LandingProps) {
  const [localError, setLocalError] = useState<string | null>(null)
  const supported = supportsLocalFolders()

  async function handleOpenLocalFolder() {
    setLocalError(null)
    try {
      const handle = await pickLocalFolder()
      if (handle) onOpenLocalFolder(handle)
    } catch (e: unknown) {
      const name = (e as DOMException | undefined)?.name
      if (name === 'AbortError') return
      setLocalError(e instanceof Error ? e.message : 'Could not open the folder')
    }
  }

  return (
    <>
    <div className="h-full flex flex-col items-center justify-center bg-surface-page px-6">

      {/* Wordmark */}
      <div className="flex items-baseline gap-2 mb-10">
        <h1 className="text-heading font-bold text-text-primary">My Editor</h1>
        <span className="text-label font-medium text-text-tertiary">0.5</span>
        <span className="text-caption font-medium bg-accent-light text-accent px-1.5 py-0.5 rounded-full">Alpha</span>
      </div>

      {supported ? (
        <button
          onClick={handleOpenLocalFolder}
          className="flex items-center gap-2 text-body font-medium bg-accent text-white px-5 py-2 rounded-md hover:bg-accent-hover transition-colors duration-micro"
        >
          <svg width="14" height="13" viewBox="0 0 15 13" fill="none" aria-hidden="true">
            <path d="M1 2.5A1.5 1.5 0 0 1 2.5 1h3.086a1 1 0 0 1 .707.293L7.5 2.5h5A1.5 1.5 0 0 1 14 4v6.5A1.5 1.5 0 0 1 12.5 12h-10A1.5 1.5 0 0 1 1 10.5v-8Z" stroke="currentColor" strokeWidth="1.2" fill="none"/>
          </svg>
          Open local folder
        </button>
      ) : (
        <div className="max-w-sm text-center">
          <p className="text-body text-text-secondary font-medium mb-1">Use Chrome or Edge</p>
          <p className="text-label text-text-tertiary leading-relaxed">
            This app opens a folder on your computer. That needs Chrome or Edge.
          </p>
        </div>
      )}

      <p className="text-caption text-text-tertiary text-center mt-4 max-w-sm leading-relaxed">
        Pick a folder on your computer. Markdown (.md, .markdown) and text (.txt) files open
        there, and changes save straight back to that folder. Nothing is uploaded or stored
        on the server.
      </p>

      {localError && (
        <p className="text-caption text-status-blocked text-center mt-3 max-w-sm">{localError}</p>
      )}
    </div>

    <StatusBar
      appName="My Editor"
      getContext={() => ({ view: 'landing' })}
    />
    </>
  )
}
