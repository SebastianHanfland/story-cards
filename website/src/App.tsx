import { useState } from 'react'
import JSZip from 'jszip'
import './App.css'

const MAX_FOLDERS = 999

function App() {
  const [folderCount, setFolderCount] = useState('10')
  const [error, setError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)

  const numberOfFolders = Number(folderCount)

  const downloadZip = async () => {
    if (!Number.isInteger(numberOfFolders) || numberOfFolders < 1) {
      setError('Enter a whole number greater than zero.')
      return
    }

    if (numberOfFolders > MAX_FOLDERS) {
      setError(`You can create up to ${MAX_FOLDERS} folders.`)
      return
    }

    setError('')
    setIsGenerating(true)

    try {
      const zip = new JSZip()

      for (let index = 1; index <= numberOfFolders; index += 1) {
        zip.folder(String(index).padStart(3, '0'))
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const downloadUrl = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = `story-cards-${String(numberOfFolders).padStart(3, '0')}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(downloadUrl)
    } catch {
      setError('The ZIP could not be created. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="site-header">
        <div className="brand-mark" aria-hidden="true">
          SC
        </div>
        <div>
          <p className="eyebrow">A simple tool for organized storytelling</p>
          <h1>Story Cards Printer</h1>
        </div>
      </header>

      <section className="printer-card" aria-labelledby="printer-title">
        <div className="card-intro">
          <span className="step-label">01 / Prepare your set</span>
          <h2 id="printer-title">Create your story card folders</h2>
          <p>
            Choose how many folders you need. We&apos;ll package them into one ZIP,
            numbered from <strong>001</strong> onward.
          </p>
        </div>

        <div className="form-area">
          <label htmlFor="folder-count">Number of folders</label>
          <div className="input-row">
            <input
              id="folder-count"
              type="number"
              min="1"
              max={MAX_FOLDERS}
              step="1"
              value={folderCount}
              onChange={(event) => {
                setFolderCount(event.target.value)
                setError('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') downloadZip()
              }}
              aria-describedby={error ? 'form-error' : 'folder-hint'}
            />
            <button type="button" onClick={downloadZip} disabled={isGenerating}>
              {isGenerating ? 'Creating ZIP…' : 'Download ZIP'}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
          <p id="folder-hint" className="field-hint">
            Folders will be named 001, 002, 003 … up to {String(MAX_FOLDERS)}.
          </p>
          {error && (
            <p id="form-error" className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="preview" aria-label="Folder structure preview">
          <span className="preview-label">ZIP preview</span>
          <div className="folder-list">
            <span>story-cards.zip</span>
            <span>├── 001/</span>
            <span>├── 002/</span>
            <span>├── 003/</span>
            <span>└── …</span>
          </div>
        </div>
      </section>

      <footer>
        <span>Built for thoughtful preparation.</span>
        <span>Everything happens in your browser.</span>
      </footer>
    </main>
  )
}

export default App
