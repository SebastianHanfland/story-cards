import { useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import './App.css'

const MAX_FOLDERS = 999
const IMAGE_EXTENSIONS = /\.(avif|gif|jpe?g|png|svg|webp)$/i

type StoryCard = {
  folderName: string
  text: string
  imageUrl?: string
  imageBlob?: Blob
  imageName?: string
}

function splitStoryText(text: string) {
  const [heading = '', ...bodyLines] = text.split(/\r?\n/)

  return {
    heading: heading.trim(),
    body: bodyLines.join('\n').trim(),
  }
}

function App() {
  const [folderCount, setFolderCount] = useState('10')
  const [error, setError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [cards, setCards] = useState<StoryCard[]>([])
  const [uploadError, setUploadError] = useState('')
  const [isReading, setIsReading] = useState(false)
  const cardsRef = useRef<StoryCard[]>([])

  const numberOfFolders = Number(folderCount)

  useEffect(() => {
    cardsRef.current = cards
  }, [cards])

  useEffect(() => {
    return () => {
      cardsRef.current.forEach((card) => {
        if (card.imageUrl) URL.revokeObjectURL(card.imageUrl)
      })
    }
  }, [])

  useEffect(() => {
    if (cards.length === 0) return undefined

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [cards.length])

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
        const folderName = String(index).padStart(3, '0')
        zip.folder(folderName)
        zip.file(`${folderName}/text.txt`, '')
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const downloadUrl = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = `story-cards-${String(numberOfFolders).padStart(3, '0')}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 100)
    } catch {
      setError('The ZIP could not be created. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadCurrentZip = async () => {
    if (cards.length === 0) return

    setError('')
    setIsGenerating(true)

    try {
      const zip = new JSZip()

      cards.forEach((card) => {
        const folderName = card.folderName
        zip.folder(folderName)
        zip.file(`${folderName}/text.txt`, card.text)

        if (card.imageBlob && card.imageName) {
          zip.file(`${folderName}/${card.imageName}`, card.imageBlob)
        }
      })

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const downloadUrl = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = 'story-cards-current-state.zip'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 100)
    } catch {
      setError('The current ZIP could not be created. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const readZip = async (file: File) => {
    setUploadError('')
    setIsReading(true)

    try {
      const zip = await JSZip.loadAsync(file)
      const entries = Object.values(zip.files)
      const folderNames = [...new Set(
        entries
          .map((entry) => entry.name.split('/').filter(Boolean)[0])
          .filter((name): name is string => Boolean(name) && /^\d+$/.test(name)),
      )].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

      if (folderNames.length === 0) {
        throw new Error('No numbered folders found')
      }

      const nextCards = await Promise.all(
        folderNames.map(async (folderName) => {
          const folderPrefix = `${folderName}/`
          const textEntry = entries.find(
            (entry) => entry.name.toLowerCase() === `${folderPrefix}text.txt`.toLowerCase(),
          )
          const imageEntry = entries.find(
            (entry) =>
              !entry.dir &&
              entry.name.startsWith(folderPrefix) &&
              IMAGE_EXTENSIONS.test(entry.name),
          )

          const text = textEntry ? await textEntry.async('string') : ''
          const imageBlob = imageEntry ? await imageEntry.async('blob') : undefined
          const imageUrl = imageBlob ? URL.createObjectURL(imageBlob) : undefined
          const imageName = imageEntry?.name.split('/').pop()

          return { folderName, text, imageUrl, imageBlob, imageName }
        }),
      )

      setCards(nextCards)
    } catch {
      setCards([])
      setUploadError('That ZIP does not contain numbered story card folders.')
    } finally {
      setIsReading(false)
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
            Each folder includes an empty <code>text.txt</code> file.
          </p>
          <p id="folder-hint-2" className="field-hint">
            The first line will be the header, the rest the content.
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
            <span>├── 001/text.txt</span>
            <span>├── 002/text.txt</span>
            <span>├── 003/text.txt</span>
            <span>└── …</span>
          </div>
        </div>
      </section>

      <section className="upload-section" aria-labelledby="upload-title">
        <div className="upload-heading">
          <div>
            <span className="step-label">02 / Review your set</span>
            <h2 id="upload-title">See your story cards</h2>
          <p>
            Upload a completed ZIP to view each picture beside its text. The first
            line of each <code>text.txt</code> becomes the heading; the lines below
            it become the story text, including when you print the cards.
          </p>
          </div>
          <label className="upload-button">
            <input
              type="file"
              accept=".zip,application/zip"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) readZip(file)
              }}
            />
            {isReading ? 'Reading ZIP…' : 'Upload completed ZIP'}
            <span aria-hidden="true">↑</span>
          </label>
          {cards.length > 0 && (
            <button
              type="button"
              className="secondary-button"
              onClick={downloadCurrentZip}
              disabled={isGenerating}
            >
              {isGenerating ? 'Creating ZIP…' : 'Download current ZIP'}
              <span aria-hidden="true">↗</span>
            </button>
          )}
        </div>

        {uploadError && <p className="form-error" role="alert">{uploadError}</p>}

        {cards.length > 0 && (
          <div className="story-card-grid">
            {cards.map((card) => {
              const { heading, body } = splitStoryText(card.text)

              return (
                <article className="story-card" key={card.folderName}>
                  <div className="story-copy">
                    <div className="story-editor">
                      <label className="story-field story-heading-field">
                        <span>Header</span>
                        <input
                          type="text"
                          value={heading}
                          onChange={(event) => {
                            const nextHeading = event.target.value
                            setCards((currentCards) => currentCards.map((currentCard) => (
                              currentCard.folderName === card.folderName
                                ? { ...currentCard, text: body ? `${nextHeading}\n${body}` : nextHeading }
                                : currentCard
                            )))
                          }}
                        />
                      </label>
                      <label className="story-field">
                        <span>Text</span>
                        <textarea
                          value={body}
                          onChange={(event) => {
                            const nextBody = event.target.value
                            setCards((currentCards) => currentCards.map((currentCard) => (
                              currentCard.folderName === card.folderName
                                ? { ...currentCard, text: heading ? `${heading}\n${nextBody}` : nextBody }
                                : currentCard
                            )))
                          }}
                        />
                      </label>
                    </div>
                    <div className="story-print-content">
                      <h3 className="story-title">{heading || 'No text found in this folder.'}</h3>
                      {body && <p>{body}</p>}
                    </div>
                  </div>
                  <div className="story-image">
                    {card.imageUrl ? (
                      <img src={card.imageUrl} alt={`Story card ${card.folderName}`} />
                    ) : (
                      <span>No picture found</span>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <footer>
        <span>Built for thoughtful preparation.</span>
        <span>Everything happens in your browser.</span>
      </footer>
    </main>
  )
}

export default App
