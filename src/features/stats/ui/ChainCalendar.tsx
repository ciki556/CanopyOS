import { Pill } from '../../../components/Panel'
import { addDaysYmd, fmtDay, WD } from '../../../lib/dates'
import { useToday } from '../../../lib/useToday'
import type { Quest } from '../../../lib/types'
import { chainInfo, checkIn, dayMarks, weekStartOf, type ChainInfo, type DayCell, type DayMark } from '../logic/training'
import type { ChainCalendarProps } from './contracts'

const RULE = 'Missing one day is fine. Missing two in a row breaks the chain.'

const STATUS: Record<ChainInfo['status'], { words: string; tone: string }> = {
  new: { words: 'Not started', tone: 'gray' },
  alive: { words: 'Unbroken', tone: 'green' },
  'at-risk': { words: 'At risk', tone: 'amber' },
  broken: { words: 'Broken', tone: 'red' },
}

/** Two crossed strokes: a day checked in. */
const MARK_X = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 5l14 14M19 5 5 19" />
  </svg>
)
/** A line cut by a slash: the chain broke here. */
const MARK_BREAK = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 12h6M15 12h6M14.5 5l-5 14" />
  </svg>
)

/** Keeps a logged amount inside a small cell: 0-999 as is, then 1k, 2k… */
const shortAmount = (n: number): string => (n < 1000 ? String(n) : `${Math.floor(n / 1000)}k`)

function Mark({ mark, amount, count }: { mark: DayMark; amount: number; count: boolean }) {
  if (mark === 'done') return count ? <span className="chain-amt num">{shortAmount(amount)}</span> : MARK_X
  if (mark === 'skip') return <span className="chain-ring" />
  if (mark === 'break') return MARK_BREAK
  return null
}

function cellLabel(cell: DayCell, quest: Quest, todayStr: string): string {
  const when = cell.day === todayStr ? 'Today' : fmtDay(cell.day)
  const count = quest.kind === 'count'
  switch (cell.mark) {
    case 'done':
      return count ? `${when}: ${cell.amount} ${quest.unit.trim() || 'logged'}` : `${when}: checked in`
    case 'skip':
      return `${when}: missed, forgiven`
    case 'break':
      return `${when}: missed, chain broken`
    case 'open':
      return count ? `${when}: nothing logged yet` : `${when}: not checked in yet`
    case 'future':
      return `${when}: still to come`
    case 'before':
      return cell.day < quest.startedAt ? `${when}: before this quest started` : `${when}: after this quest ended`
  }
}

/**
 * The visible chain for one quest: its length, then a Monday-to-Sunday calendar with an X on every
 * day checked in, a ring on a forgiven miss and a red cell where the chain broke.
 * In a running daily quest, today and the past days are buttons, so a forgotten check-in can be added.
 */
export function ChainCalendar({ quest, weeks = 6 }: ChainCalendarProps) {
  const td = useToday()
  const info = chainInfo(quest, td)
  const count = quest.kind === 'count'
  const editable = quest.active && !count
  // An ended quest shows its own last weeks; a running one ends with the current week.
  const anchor = !quest.active && quest.endedAt && quest.endedAt < td ? quest.endedAt : td
  const rows = Math.max(1, Math.min(26, Math.round(weeks) || 6))
  const lastMonday = weekStartOf(anchor)
  const from = addDaysYmd(lastMonday, -7 * (rows - 1))
  const to = addDaysYmd(lastMonday, 6)
  const cells = dayMarks(quest, from, to, td)
  const status = STATUS[info.status]

  return (
    <div className="chain">
      <div className="chain-head" role="status">
        <p className="chain-len">
          <span className="chain-n">{info.chain}</span> <span className="chain-unit">day chain</span>
        </p>
        <p className="chain-side">
          <span className="num">{`Best ${info.best}`}</span>
          {quest.active ? <Pill tone={status.tone}>{status.words}</Pill> : <Pill tone="gray">{quest.endedAt ? `Ended ${fmtDay(quest.endedAt)}` : 'Ended'}</Pill>}
        </p>
      </div>

      <div className="chain-cal">
        <div className="chain-wd" aria-hidden="true">
          {WD.map((w) => (
            <span key={w}>{w[0]}</span>
          ))}
        </div>
        <ol className="chain-grid" aria-label={`${rows === 1 ? 'This week' : `Last ${rows} weeks`}, ${fmtDay(from)} to ${fmtDay(to)}`}>
          {cells.map((c) => {
            const label = cellLabel(c, quest, td)
            const cls = `chain-cell${c.day === td ? ' today' : ''}`
            const box = (
              <span className={`chain-box m-${c.mark}`}>
                <Mark mark={c.mark} amount={c.amount} count={count} />
              </span>
            )
            const inQuest = c.mark !== 'future' && c.mark !== 'before'
            return (
              <li key={c.day}>
                {editable && inQuest ? (
                  <button
                    id={`chain-${quest.id}-${c.day}`}
                    type="button"
                    className={cls}
                    aria-label={label}
                    title={label}
                    onClick={() => checkIn(quest, c.day, c.mark !== 'done')}
                  >
                    {box}
                  </button>
                ) : (
                  <span className={cls} role="img" aria-label={label} title={label}>
                    {box}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        <p className="chain-range num">{`${fmtDay(from)} to ${fmtDay(to)}`}</p>
      </div>

      <div className="chain-foot">
        <ul className="chain-legend">
          <li>
            <span className="chain-key" aria-hidden="true">
              <span className="chain-box m-done">{count ? <span className="chain-amt num">2</span> : MARK_X}</span>
            </span>
            {count ? 'Amount logged that day' : 'Checked in'}
          </li>
          <li>
            <span className="chain-key" aria-hidden="true">
              <span className="chain-box m-skip">
                <span className="chain-ring" />
              </span>
            </span>
            Missed one day, forgiven
          </li>
          <li>
            <span className="chain-key" aria-hidden="true">
              <span className="chain-box m-break">{MARK_BREAK}</span>
            </span>
            Missed two or more in a row, chain broken
          </li>
        </ul>
        <p className="chain-rule">{RULE}</p>
        {editable ? <p className="chain-hint">Forgot to check in? Tap that day to add it.</p> : null}
      </div>
    </div>
  )
}
