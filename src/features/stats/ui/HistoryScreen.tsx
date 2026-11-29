/**
 * The History tab of Stat Check: how the level and each of the ten stats moved from run to run,
 * and the list of saved runs (open one in Results, or delete it).
 */
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Empty, Panel, Pill } from '../../../components/Panel'
import { toast, useStore } from '../../../lib/store'
import type { ID, StatRun } from '../../../lib/types'
import { STATS, type StatDef } from '../data/stats'
import { className, grade, level, ranked } from '../logic/scoring'
import { deleteRun, runsByDate } from '../logic/session'
import { change, dateLabel, signed, type TrendPoint } from '../logic/trend'
import type { HistoryScreenProps } from './contracts'
import { TrendChart } from './TrendChart'

/** How long a delete button stays armed after the first click. */
const CONFIRM_MS = 6000

/** "+12 since first run", or null while there is only one run to look at. */
function sinceFirst(points: readonly TrendPoint[]): { text: string; tone: 'up' | 'down' | 'flat' } | null {
  const d = change(points)
  if (d == null) return null
  return { text: d === 0 ? 'No change since first run' : `${signed(d)} since first run`, tone: d > 0 ? 'up' : d < 0 ? 'down' : 'flat' }
}

function StatCell({ stat, runs }: { stat: StatDef; runs: readonly StatRun[] }) {
  const points = runs.map((r) => ({ date: r.date, value: r.values[stat.key] }))
  const now = points[points.length - 1].value
  const g = grade(now)
  const delta = sinceFirst(points)
  return (
    <li className="hs-cell">
      <span className="hs-name">{stat.name}</span>
      <span className="hs-now">
        <b>{now}</b>
        <span className={`hs-grade g-${g}`} title={`Grade ${g}`}>
          {g}
        </span>
      </span>
      {delta ? <span className={`hs-delta ${delta.tone}`}>{delta.text}</span> : null}
      <TrendChart points={points} label={stat.name} compact />
    </li>
  )
}

function RunsTable({ runs, onOpenRun }: { runs: readonly StatRun[]; onOpenRun: (id: ID) => void }) {
  /** the run whose delete button has been clicked once */
  const [armed, setArmed] = useState<ID | null>(null)
  const region = useRef<HTMLDivElement>(null)

  // An armed button disarms by itself, so a stray second click much later cannot delete a run.
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(null), CONFIRM_MS)
    return () => clearTimeout(t)
  }, [armed])

  const del = (run: StatRun) => {
    if (armed !== run.id) return setArmed(run.id)
    setArmed(null)
    deleteRun(run.id)
    toast(`Deleted the run from ${dateLabel(run.date)}.`)
    // the button is gone with its row; keep keyboard focus in the table
    region.current?.focus()
  }

  return (
    <div className="scroll-x" ref={region} tabIndex={-1}>
      <table className="tbl hs-runs">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Level</th>
            <th scope="col">Class</th>
            <th scope="col">Strongest stat</th>
            <th scope="col">
              <span className="hs-sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {[...runs].reverse().map((run, i) => {
            const date = dateLabel(run.date)
            const top = ranked(run.values)[0]
            const sure = armed === run.id
            return (
              <tr key={run.id}>
                <td>
                  <span className="hs-date">
                    {date}
                    {i === 0 ? <Pill tone="green">Latest</Pill> : null}
                  </span>
                </td>
                <td className="num">{`Lv. ${level(run.values)}`}</td>
                <td>{className(run.values)}</td>
                <td>
                  {top.name} <span className="num muted">{run.values[top.key]}</span>
                </td>
                <td>
                  <span className="hs-act">
                    <button type="button" className="btn sm" aria-label={`Open the run from ${date}`} onClick={() => onOpenRun(run.id)}>
                      Open
                    </button>
                    <button
                      type="button"
                      className={sure ? 'btn sm danger' : 'iconbtn'}
                      aria-label={sure ? `Click again to delete the run from ${date}` : `Delete the run from ${date}`}
                      title={sure ? undefined : 'Delete this run'}
                      onClick={() => del(run)}
                      onBlur={() => setArmed((a) => (a === run.id ? null : a))}
                    >
                      {sure ? 'Click again to delete' : <Icon n="trash" s={15} />}
                    </button>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function HistoryScreen({ onOpenRun, onRetake }: HistoryScreenProps) {
  const s = useStore()
  const runs = runsByDate(s.statRuns)

  if (!runs.length) {
    return (
      <section className="panel">
        <Empty>No runs yet. Every finished test is kept here so you can watch each stat move.</Empty>
        <div className="st-actions">
          <button type="button" className="btn pri" disabled={!s.ready} onClick={onRetake}>
            Take the test
          </button>
        </div>
      </section>
    )
  }

  const levels = runs.map((r) => ({ date: r.date, value: level(r.values) }))
  const levelDelta = sinceFirst(levels)

  return (
    <>
      <Panel label="Level" aside={levelDelta?.text}>
        <TrendChart points={levels} label="Level" />
        {runs.length === 1 ? (
          <p className="st-note">One run so far. Take the test again in a month or two and the lines start to move.</p>
        ) : null}
      </Panel>

      <Panel label="Stats-over-time" aside="Each chart runs 0–100">
        <div className="hs-stats">
          <ul className="hs-grid">
            {STATS.map((stat) => (
              <StatCell key={stat.key} stat={stat} runs={runs} />
            ))}
          </ul>
        </div>
      </Panel>

      <Panel label="Runs" aside="Newest first">
        <RunsTable runs={runs} onOpenRun={onOpenRun} />
      </Panel>
    </>
  )
}
