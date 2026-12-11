/** Home's search: the glass pill beside the title (the real field, so one tap brings up the keyboard) and, while something is typed, the matches. */
import { useRef, type ReactNode } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { openModal, useStore } from '../../lib/store'
import { useToday } from '../../lib/useToday'
import { searchHome, type Hit, type HitKind } from './search'

const KIND_ICON: Record<HitKind, IconName> = { task: 'check', habit: 'habit', project: 'target', goal: 'flag', reminder: 'bell' }

/** At most this many rows; the rest are counted. */
const SHOW = 12

/**
 * The search pill. Collapsed it is a small "Search" pill; focused or with text in it, it takes its own row
 * with a clear button and Cancel.
 */
export function SearchPill({
  q,
  setQ,
  expanded,
  setFocused,
}: {
  q: string
  setQ: (q: string) => void
  expanded: boolean
  setFocused: (on: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div
      className={'search home-search' + (expanded ? ' open' : '')}
      role="search"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      <Icon n="search" s={18} />
      <input
        ref={input}
        id="home-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setQ('')
        }}
        placeholder={expanded ? 'Search tasks, habits, goals, projects…' : 'Search'}
        aria-label="Search tasks, habits, goals and more"
        aria-controls={q.trim() ? 'home-search-results' : undefined}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={80}
      />
      {q ? (
        <button
          type="button"
          className="iconbtn hs-clear"
          aria-label="Clear search"
          onClick={() => {
            setQ('')
            input.current?.focus()
          }}
        >
          <Icon n="x" s={16} />
        </button>
      ) : null}
      {expanded ? (
        <button
          type="button"
          className="btn ghost hs-cancel"
          // keeps the field focused until the click lands, so the button does not vanish under the finger
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setQ('')
            setFocused(false)
            input.current?.blur()
          }}
        >
          Cancel
        </button>
      ) : null}
    </div>
  )
}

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

/** The card of matches for `q`. A reminder opens Home's Reminders screen. */
export function SearchResults({ q, onReminder }: { q: string; onReminder: () => void }) {
  const s = useStore()
  const day = useToday()
  const hits = searchHome(s, q, day)
  return (
    <section className="panel hs-card" id="home-search-results" aria-label="Search results">
      <p className="hs-count" aria-live="polite">
        {hits.length ? `${hits.length} ${hits.length === 1 ? 'match' : 'matches'}` : `No matches for “${q.trim()}”.`}
      </p>
      {hits.length ? (
        <ul className="hs-list">
          {hits.slice(0, SHOW).map((h) => (
            <li key={`${h.kind}-${h.id}`}>
              <HitRow hit={h} onReminder={onReminder} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Try another word, or add it with the + button above.</p>
      )}
      {hits.length > SHOW ? <p className="hs-more">{`${hits.length - SHOW} more. Keep typing to narrow it down.`}</p> : null}
    </section>
  )
}
