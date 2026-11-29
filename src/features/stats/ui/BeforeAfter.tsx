/**
 * Two Stat Check runs side by side: the level and class before and after, then every stat as a pair
 * of bars on one 0-100 scale with the change next to it. The stats that had a quest come first.
 */
import { Pill } from '../../../components/Panel'
import { fmtDay, ymd } from '../../../lib/dates'
import type { StatKey, StatRun } from '../../../lib/types'
import { STATS } from '../data/stats'
import { className, grade, level } from '../logic/scoring'
import type { BeforeAfterProps } from './contracts'

/** A change with its sign always shown: "+12", "±0", "−4". */
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')

/** The same change in words, for the text a screen reader gets. */
const spoken = (n: number): string => (n > 0 ? `up ${n}` : n < 0 ? `down ${-n}` : 'no change')

/** Picks the colour of a change: moss up, red down, grey for none. */
const tone = (n: number): 'up' | 'down' | 'same' => (n > 0 ? 'up' : n < 0 ? 'down' : 'same')

const runDay = (run: StatRun): string => fmtDay(ymd(new Date(run.date)))

interface Row {
  key: StatKey
  name: string
  was: number
  now: number
  change: number
  trained: boolean
}

/** One row per stat: the trained ones first, each group in the standard stat order. */
function rowsOf(before: StatRun, after: StatRun, trained: readonly StatKey[]): Row[] {
  const rows = STATS.map((s) => {
    const was = before.values[s.key] ?? 0
    const now = after.values[s.key] ?? 0
    return { key: s.key, name: s.name, was, now, change: now - was, trained: trained.includes(s.key) }
  })
  return [...rows.filter((r) => r.trained), ...rows.filter((r) => !r.trained)]
}

/** "moved by +9" for the rounded average change of some rows, or "did not move" when it rounds to zero. */
function moved(rows: readonly Row[]): string {
  const average = Math.round(rows.reduce((sum, r) => sum + r.change, 0) / rows.length)
  return average === 0 ? 'did not move' : `moved by ${signed(average)}`
}

/** The sentence under the rows: how the trained stats did, and the rest for comparison. */
function summaryOf(rows: readonly Row[]): string {
  const trained = rows.filter((r) => r.trained)
  const rest = rows.filter((r) => !r.trained)
  if (!trained.length) return `Your stats ${moved(rows)} on average.`
  if (trained.length === 1) {
    return `${trained[0].name}, the stat you trained, ${moved(trained)}${rest.length ? `; the rest ${moved(rest)} on average` : ''}.`
  }
  return `The stats you trained ${moved(trained)} on average${rest.length ? `; the rest ${moved(rest)}` : ''}.`
}

/** One bar with its number and grade at the end. */
function Line({ value, which }: { value: number; which: 'was' | 'now' }) {
  return (
    <span className={`ba-line ${which}`}>
      <span className={which === 'now' ? 'bar moss' : 'bar'}>
        <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </span>
      <span className="ba-v num">
        {value} <span className="g">{grade(value)}</span>
      </span>
    </span>
  )
}

export function BeforeAfter({ before, after, trained }: BeforeAfterProps) {
  const rows = rowsOf(before, after, trained)
  const lvWas = level(before.values)
  const lvNow = level(after.values)
  const lvChange = lvNow - lvWas
  const classWas = className(before.values)
  const classNow = className(after.values)

  return (
    <div className="ba" role="group" aria-label={`Before and after: level ${lvWas} to level ${lvNow}, ${spoken(lvChange)}`}>
      <div className="ba-head">
        <div className="ba-lead">
          <p className="ba-lv">
            <span className="was">{`Lv. ${lvWas}`}</span> <span className="to">to</span> <span className="now">{`Lv. ${lvNow}`}</span>{' '}
            <span className={`ba-d num ${tone(lvChange)}`}>{signed(lvChange)}</span>
          </p>
          <p className="ba-class">{classWas === classNow ? classNow : `${classWas} to ${classNow}`}</p>
        </div>
        <ul className="ba-key">
          <li className="was">
            <i aria-hidden="true" />
            {`Before, ${runDay(before)}`}
          </li>
          <li className="now">
            <i aria-hidden="true" />
            {`After, ${runDay(after)}`}
          </li>
        </ul>
      </div>

      <ul className="ba-rows" aria-label="Each stat, before and after">
        {rows.map((r) => (
          <li key={r.key} className="ba-row">
            {/* The row as one sentence; the drawn version next to it is hidden from screen readers. */}
            <span className="tr-sr">
              {`${r.name}${r.trained ? ', trained' : ''}: ${r.was}, grade ${grade(r.was)}, before. ${r.now}, grade ${grade(r.now)}, after. ${spoken(r.change)}.`}
            </span>
            <span className="ba-name" aria-hidden="true">
              {r.name}
              {r.trained ? <Pill tone="green">Trained</Pill> : null}
            </span>
            <span className="ba-pair" aria-hidden="true">
              <Line value={r.was} which="was" />
              <Line value={r.now} which="now" />
            </span>
            <span className={`ba-d num ${tone(r.change)}`} aria-hidden="true">
              {signed(r.change)}
            </span>
          </li>
        ))}
      </ul>

      <p className="ba-sum">{summaryOf(rows)}</p>
    </div>
  )
}
