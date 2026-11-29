import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../../components/Icon'
import { Modal } from '../../../components/Modal'
import { canShareFiles, saveFile, shareFile } from '../../../lib/platform'
import type { StatRun } from '../../../lib/types'
import { CARD_H, CARD_W, renderCard } from '../logic/card'
import { className, level, summaryText } from '../logic/scoring'

type CardState = { status: 'drawing' } | { status: 'ready'; blob: Blob; url: string } | { status: 'error' }

/** The character card for a run, as a picture to share or save. */
export function ShareCard({ run, onClose }: { run: StatRun; onClose: () => void }) {
  const [card, setCard] = useState<CardState>({ status: 'drawing' })
  /** bumped by "Try again" to draw the card once more */
  const [attempt, setAttempt] = useState(0)
  const [saveRefused, setSaveRefused] = useState(false)
  const [shareable] = useState(canShareFiles)
  const body = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let closed = false
    let url: string | null = null
    renderCard(run).then(
      (blob) => {
        if (closed) return
        url = URL.createObjectURL(blob)
        setCard({ status: 'ready', blob, url })
      },
      () => {
        if (!closed) setCard({ status: 'error' })
      },
    )
    return () => {
      closed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [run, attempt])

  // The dialog has no form field for Modal to focus, so move focus into it here.
  useEffect(() => {
    body.current?.focus()
  }, [])

  const lv = level(run.values)
  const cls = className(run.values)
  const ready = card.status === 'ready'

  const share = () => {
    if (card.status === 'ready') void shareFile(card.blob, 'stat-check.png', summaryText(run.values).split('\n')[0])
  }
  const save = async () => {
    if (card.status !== 'ready') return
    const saved = await saveFile(card.blob, `stat-check-lv${lv}.png`)
    setSaveRefused(!saved)
  }
  const retry = () => {
    setCard({ status: 'drawing' })
    setAttempt((n) => n + 1)
  }

  return createPortal(
    <Modal title="Share card" onClose={onClose} wide>
      <div className="sc" ref={body} tabIndex={-1}>
        <div className="sc-frame" aria-busy={card.status === 'drawing'}>
          {card.status === 'ready' ? (
            <img src={card.url} width={CARD_W} height={CARD_H} alt={`Your Stat Check card: Lv. ${lv}, ${cls}`} />
          ) : card.status === 'error' ? (
            <p className="sc-status" role="alert">
              The card couldn't be drawn. Try again.
            </p>
          ) : (
            <p className="sc-status" role="status">
              Drawing your card…
            </p>
          )}
        </div>
        <div className="sc-side">
          <p className="sc-meta num">
            PNG · {CARD_W} × {CARD_H}
          </p>
          <div className="sc-actions">
            {card.status === 'error' ? (
              <button type="button" className="btn pri" onClick={retry}>
                <Icon n="reset" s={15} />
                Try again
              </button>
            ) : (
              <>
                {shareable ? (
                  <button type="button" className="btn pri" disabled={!ready} onClick={share}>
                    <Icon n="share" s={15} />
                    Share
                  </button>
                ) : null}
                <button type="button" className={'btn' + (shareable ? '' : ' pri')} disabled={!ready} onClick={save}>
                  <Icon n="download" s={15} />
                  Save image
                </button>
              </>
            )}
          </div>
          {saveRefused && ready ? (
            <p className="sc-hint" role="status">
              Press and hold the picture to save it.
            </p>
          ) : null}
        </div>
      </div>
    </Modal>,
    document.body,
  )
}
