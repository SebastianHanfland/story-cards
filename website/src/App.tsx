import { type CSSProperties, useEffect, useRef, useState } from 'react'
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
  printHeaderSize?: string
  printBodySize?: string
}

function splitStoryText(text: string) {
  const [heading = '', ...bodyLines] = text.split(/\r?\n/)

  return {
    heading: heading.trim(),
    body: bodyLines.join('\n').trim(),
  }
}

function parsePastedCards(source: string) {
  const lines = source.split(/\r?\n/)
  const sections: { heading: string; bodyLines: string[] }[] = []
  let currentSection: { heading: string; bodyLines: string[] } | undefined

  lines.forEach((line) => {
    const match = line.match(/^\s*\d+\.\s+(.+?)\s*$/)

    if (match) {
      currentSection = { heading: match[1], bodyLines: [] }
      sections.push(currentSection)
      return
    }

    if (currentSection) currentSection.bodyLines.push(line)
  })

  return sections.map((section, index) => {
    const body = section.bodyLines.join('\n').trim()

    return {
      folderName: String(index + 1).padStart(3, '0'),
      text: body ? `${section.heading}\n${body}` : section.heading,
    }
  })
}

function App() {
  const [folderCount, setFolderCount] = useState('10')
  const [error, setError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [cards, setCards] = useState<StoryCard[]>([])
  const [pastedText, setPastedText] = useState('')
  const [printHeaderSize, setPrintHeaderSize] = useState('19')
  const [printBodySize, setPrintBodySize] = useState('13')
  const [printTextWidth, setPrintTextWidth] = useState('66')
  const [printImageWidth, setPrintImageWidth] = useState('135.5')
  const [printCardHeight, setPrintCardHeight] = useState('91')
  const [printBlackPadding, setPrintBlackPadding] = useState('2')
  const [uploadError, setUploadError] = useState('')
  const [isReading, setIsReading] = useState(false)
  const cardsRef = useRef<StoryCard[]>([])

  const numberOfFolders = Number(folderCount)
  const pastedCardCount = parsePastedCards(pastedText).length
  const textWidthMm = Number.isFinite(Number(printTextWidth)) && Number(printTextWidth) > 0
    ? Number(printTextWidth)
    : 66
  const imageWidthMm = Number.isFinite(Number(printImageWidth)) && Number(printImageWidth) > 0
    ? Number(printImageWidth)
    : 135.5
  const cardHeightMm = Number.isFinite(Number(printCardHeight)) && Number(printCardHeight) > 0
    ? Number(printCardHeight)
    : 91
  const blackPaddingMm = Number.isFinite(Number(printBlackPadding)) && Number(printBlackPadding) >= 0
    ? Number(printBlackPadding)
    : 2
  const printTotalWidthMm = textWidthMm + imageWidthMm + 40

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

  const downloadNumberedZip = async () => {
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

      const folders = Array.from({ length: numberOfFolders }, (_, index) => ({
        folderName: String(index + 1).padStart(3, '0'),
        text: '',
      }))

      folders.forEach(({ folderName, text }) => {
        zip.folder(folderName)
        zip.file(`${folderName}/text.txt`, text)
      })

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const downloadUrl = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = `story-cards-numbered-${String(numberOfFolders).padStart(3, '0')}.zip`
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

  const downloadParsedZip = async () => {
    const parsedCards = parsePastedCards(pastedText)

    if (parsedCards.length === 0) {
      setError('Paste numbered card text before downloading the parsed ZIP.')
      return
    }

    setError('')
    setIsGenerating(true)

    try {
      const zip = new JSZip()

      parsedCards.forEach(({ folderName, text }) => {
        zip.folder(folderName)
        zip.file(`${folderName}/text.txt`, text)
      })

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const downloadUrl = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = `story-cards-parsed-${String(parsedCards.length).padStart(3, '0')}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 100)
    } catch {
      setError('The parsed ZIP could not be created. Please try again.')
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
          <h2 id="printer-title">Create your story cards from text</h2>
          <p>
            Paste your numbered card text below. Each numbered heading becomes a
            folder and the content below it is written to that folder&apos;s <code>text.txt</code>.
          </p>
        </div>

        <div className="form-area">
          <label htmlFor="source-text">Paste numbered card text</label>
          <textarea
            id="source-text"
            className="source-textarea"
            value={pastedText}
            onChange={(event) => {
              setPastedText(event.target.value)
              setError('')
            }}
            placeholder={'1. Card heading\n\nCard text goes here.\n\n2. Another heading\n\nMore text...'}
            rows={10}
            aria-describedby={error ? 'form-error' : 'source-hint'}
          />
          <p id="source-hint" className="field-hint">
            The text after the number and period becomes the header. Everything until
            the next numbered heading becomes the text content.
          </p>
          <div className="print-settings" aria-label="Print text settings">
            <label htmlFor="print-header-size">
              Print header size (pt)
              <input
                id="print-header-size"
                type="number"
                min="6"
                max="72"
                step="1"
                value={printHeaderSize}
                onChange={(event) => setPrintHeaderSize(event.target.value)}
              />
            </label>
            <label htmlFor="print-body-size">
              Print content size (pt)
              <input
                id="print-body-size"
                type="number"
                min="6"
                max="48"
                step="1"
                value={printBodySize}
                onChange={(event) => setPrintBodySize(event.target.value)}
              />
            </label>
            <label htmlFor="print-text-width">
              Text width (mm)
              <input
                id="print-text-width"
                type="number"
                min="1"
                step="0.5"
                value={printTextWidth}
                onChange={(event) => setPrintTextWidth(event.target.value)}
              />
            </label>
            <label htmlFor="print-image-width">
              Image width (mm)
              <input
                id="print-image-width"
                type="number"
                min="1"
                step="0.5"
                value={printImageWidth}
                onChange={(event) => setPrintImageWidth(event.target.value)}
              />
            </label>
            <label htmlFor="print-card-height">
              Card height (mm)
              <input
                id="print-card-height"
                type="number"
                min="1"
                step="0.5"
                value={printCardHeight}
                onChange={(event) => setPrintCardHeight(event.target.value)}
              />
            </label>
            <label htmlFor="print-black-padding">
              Black padding (mm)
              <input
                id="print-black-padding"
                type="number"
                min="0"
                step="0.5"
                value={printBlackPadding}
                onChange={(event) => setPrintBlackPadding(event.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={downloadParsedZip}
            disabled={isGenerating || pastedCardCount === 0}
          >
            {isGenerating ? 'Creating ZIP…' : 'Download parsed ZIP'}
            <span aria-hidden="true">↗</span>
          </button>
          {pastedText.trim() && (
            <p className="field-hint">
              {pastedCardCount} {pastedCardCount === 1 ? 'card' : 'cards'} detected.
            </p>
          )}

          <div className="folder-count-option">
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
                if (event.key === 'Enter') downloadNumberedZip()
              }}
              aria-describedby={error ? 'form-error' : 'folder-hint'}
            />
            <button type="button" onClick={downloadNumberedZip} disabled={isGenerating}>
              {isGenerating ? 'Creating ZIP…' : 'Download numbered ZIP'}
              <span aria-hidden="true">↗</span>
            </button>
          </div>
          </div>
          <p id="folder-hint" className="field-hint">
            Leave the paste area empty to create blank folders instead.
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
          <div
            className="story-card-grid"
            style={{
              '--print-total-width': `${printTotalWidthMm}mm`,
              '--print-text-width': `${textWidthMm}mm`,
              '--print-image-width': `${imageWidthMm}mm`,
              '--print-card-height': `${cardHeightMm}mm`,
              '--print-black-padding': `${blackPaddingMm}mm`,
            } as CSSProperties}
          >
            {cards.map((card) => {
              const { heading, body } = splitStoryText(card.text)
              const effectiveHeaderSize = card.printHeaderSize || printHeaderSize
              const effectiveBodySize = card.printBodySize || printBodySize

              return (
                <article className="story-card" key={card.folderName}>
                  <div className="story-copy">
                    <div className="story-editor">
                      <div className="story-card-tools">
                        <span className="story-card-number">Card {card.folderName}</span>
                        <label className="change-image-button">
                          Change image
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0]
                              if (!file) return

                              const previousCard = cards.find(
                                (currentCard) => currentCard.folderName === card.folderName,
                              )
                              if (previousCard?.imageUrl) URL.revokeObjectURL(previousCard.imageUrl)

                              const imageUrl = URL.createObjectURL(file)
                              setCards((currentCards) => currentCards.map((currentCard) => (
                                currentCard.folderName === card.folderName
                                  ? {
                                    ...currentCard,
                                    imageUrl,
                                    imageBlob: file,
                                    imageName: file.name,
                                  }
                                  : currentCard
                              )))
                              event.target.value = ''
                            }}
                          />
                        </label>
                      </div>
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
                      <div className="story-print-overrides">
                        <label className="story-field">
                          <span>Print header (pt)</span>
                          <input
                            type="number"
                            min="6"
                            max="72"
                            step="1"
                            value={card.printHeaderSize ?? ''}
                            placeholder={printHeaderSize}
                            onChange={(event) => {
                              const nextSize = event.target.value
                              setCards((currentCards) => currentCards.map((currentCard) => (
                                currentCard.folderName === card.folderName
                                  ? { ...currentCard, printHeaderSize: nextSize }
                                  : currentCard
                              )))
                            }}
                          />
                        </label>
                        <label className="story-field">
                          <span>Print text (pt)</span>
                          <input
                            type="number"
                            min="6"
                            max="48"
                            step="1"
                            value={card.printBodySize ?? ''}
                            placeholder={printBodySize}
                            onChange={(event) => {
                              const nextSize = event.target.value
                              setCards((currentCards) => currentCards.map((currentCard) => (
                                currentCard.folderName === card.folderName
                                  ? { ...currentCard, printBodySize: nextSize }
                                  : currentCard
                              )))
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="story-print-content">
                      <h3
                        className="story-title"
                        style={{ fontSize: `${effectiveHeaderSize}pt` }}
                      >
                        {heading || 'No text found in this folder.'}
                      </h3>
                      {body && <p style={{ fontSize: `${effectiveBodySize}pt` }}>{body}</p>}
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
