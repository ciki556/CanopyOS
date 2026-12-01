/** Home's search field and, while something is typed, a card of everything that matches. */
import { useState, type ReactNode } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { openModal, useStore } from '../../lib/store'
import { useToday } from '../../lib/useToday'
import type { HomeChip } from './chips'
import { searchHome, type Hit, type HitKind } from './search'

const KIND_ICON: Record<HitKind, IconName> = { task: 'check', habit: 'habit', project: 'target', goal: 'flag', reminder: 'bell' }

/** At most this many rows; the rest are counted. */
const SHOW = 12

/** One result row: what a tap does depends on the kind. */
function HitRow({ hit, onReminder }: { hit: Hit; onReminder: () => void }) {
  const body: ReactNode = (
    <>
      <span className="hs-ic" aria-hidden="true">
        <Icon n={KIND_ICON[hit.kind]} s={17} />
      </span>
      <span className="hs-txt">
        <b>{hit.title}</b>
        <small>{hit.detail}</small>
      </span>
      <Icon n="right" s={16} />
    </>
  )
  const kind = hit.kind
  if (kind === 'goal') {
    return (
      <a className="hs-row" href="#goals">
        {body}
      </a>
    )
  }
  const open = (): void => {
    if (kind === 'reminder') onReminder()
    else openModal({ type: kind, id: hit.id })
  }
  return (
    <button type="button" className="hs-row" onClick={open}>
      {body}
    </button>
  )
}

/** The rounded search field. A reminder result switches Home to its Reminders list. */
export function HomeSearch({ onShow }: { onShow: (chip: HomeChip) => void }) {
  const s = useStore()
  const day = useToday()
  const [q, setQ] = useState('')
  const hits = searchHome(s, q, day)
  const typed = q.trim() !== ''

  return (
    <>
      <div className="search home-search" role="search">
        <Icon n="search" s={19} />
        <input
          id="home-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQ('')
          }}
          placeholder="Search tasks, habits, goals…"
          aria-label="Search tasks, habits, goals and more"
          aria-controls={typed ? 'home-search-results' : undefined}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
        />
        {q ? (
          <button type="button" className="iconbtn hs-clear" aria-label="Clear search" onClick={() => setQ('')}>
            <Icon n="x" s={16} />
          </button>
        ) : null}
      </div>
      {typed ? (
        <section className="panel hs-card" id="home-search-results" aria-label="Search results">
          <p className="hs-count" aria-live="polite">
            {hits.length ? `${hits.length} ${hits.length === 1 ? 'match' : 'matches'}` : `No matches for “${q.trim()}”.`}
          </p>
          {hits.length ? (
            <ul className="hs-list">
              {hits.slice(0, SHOW).map((h) => (
                <li key={`${h.kind}-${h.id}`}>
                  <HitRow
                    hit={h}
                    onReminder={() => {
                      setQ('')
                      onShow('reminders')
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Try another word, or add it with the + button above.</p>
          )}
          {hits.length > SHOW ? <p className="hs-more">{`${hits.length - SHOW} more. Keep typing to narrow it down.`}</p> : null}
        </section>
      ) : null}
    </>
  )
}
