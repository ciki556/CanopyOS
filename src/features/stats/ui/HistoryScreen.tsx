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

function RunsList({ runs, onOpenRun }: { runs: readonly StatRun[]; onOpenRun: (id: ID) => void }) {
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
    // the button is gone with its card; keep keyboard focus in the list
    region.current?.focus()
  }

  return (
    <div className="hs-runs-wrap" ref={region} tabIndex={-1}>
      <ul className="hs-runs" aria-label="Saved runs, newest first">
        {[...runs].reverse().map((run, i) => {
          const date = dateLabel(run.date)
          const top = ranked(run.values)[0]
          const sure = armed === run.id
          return (
            <li key={run.id} className={sure ? 'hs-run armed' : 'hs-run'}>
              <div className="hs-run-top">
                <h3 className="hs-date">
                  <span>{date}</span>
                  {i === 0 ? <Pill tone="green">Latest</Pill> : null}
                </h3>
                <span className="hs-run-lv num">{`Lv. ${level(run.values)}`}</span>
              </div>
              <p className="hs-run-class">{className(run.values)}</p>
              <div className="hs-run-foot">
                <p className="meta">
                  <span>
                    <Icon n="trophy" s={14} />
                    <span className="hs-sr">Strongest stat: </span>
                    {top.name} {run.values[top.key]}
                  </span>
                </p>
                <span className="hs-act">
                  <button type="button" className="btn sm hs-open" aria-label={`Open the run from ${date}`} onClick={() => onOpenRun(run.id)}>
                    Open
                    <Icon n="right" s={16} />
                  </button>
                  <button
                    type="button"
                    className={sure ? 'btn sm danger' : 'iconbtn hs-del'}
                    aria-label={sure ? `Click again to delete the run from ${date}` : `Delete the run from ${date}`}
                    title={sure ? undefined : 'Delete this run'}
                    onClick={() => del(run)}
                    onBlur={() => setArmed((a) => (a === run.id ? null : a))}
                  >
                    {sure ? 'Click again to delete' : <Icon n="trash" s={16} />}
                  </button>
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function HistoryScreen({ onOpenRun, onRetake }: HistoryScreenProps) {
  const s = useStore()
  const runs = runsByDate(s.statRuns)

  if (!runs.length) {
    return (
      <section className="panel st-empty">
        <span className="st-empty-ic" aria-hidden="true">
          <Icon n="line" s={26} />
        </span>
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
      <Panel label="Level" aside={levelDelta ? <span className={`hs-aside ${levelDelta.tone}`}>{levelDelta.text}</span> : undefined}>
        <p className="hs-level-now">
          <b className="num">{`Lv. ${levels[levels.length - 1].value}`}</b>
          <span>{`${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`}</span>
        </p>
        <TrendChart points={levels} label="Level" />
        {runs.length === 1 ? (
          <p className="st-note">One run so far. Take the test again in a month or two and the lines start to move.</p>
        ) : null}
      </Panel>

      <Panel label="Stats over time" aside={<span>Each chart runs <span className="hs-nowrap">0–100</span></span>}>
        <div className="hs-stats">
          <ul className="hs-grid">
            {STATS.map((stat) => (
              <StatCell key={stat.key} stat={stat} runs={runs} />
            ))}
          </ul>
        </div>
      </Panel>

      <section className="hs-runs-sec" aria-labelledby="hs-runs-h">
        <div className="sec-head">
          <h2 id="hs-runs-h">Runs</h2>
          <span className="link">Newest first</span>
        </div>
        <RunsList runs={runs} onOpenRun={onOpenRun} />
      </section>
    </>
  )
}
