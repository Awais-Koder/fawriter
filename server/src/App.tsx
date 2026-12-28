import { useState } from 'react'
import Landing from './components/Landing'
import LocalWorkspace from './components/LocalWorkspace'

// Files live only on the user's computer. The browser folder picker picks a
// folder; editing and saving happen directly on that folder — the same way on
// the live site and in local development.
export default function App() {
  const [localRoot, setLocalRoot] = useState<FileSystemDirectoryHandle | null>(null)

  if (localRoot) {
    return (
      <LocalWorkspace
        rootHandle={localRoot}
        onChangeRoot={setLocalRoot}
        onExit={() => setLocalRoot(null)}
      />
    )
  }

  return <Landing onOpenLocalFolder={setLocalRoot} />
}
