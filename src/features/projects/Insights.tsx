/** The "Throughput" tab: four headline numbers, tasks finished per week, and how each project's tasks split by status. */
import type { CSSProperties } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { ProjTag } from '../../components/TaskBits'
import { STATUS } from '../../lib/constants'
import { MON } from '../../lib/dates'
import { useStore } from '../../lib/store'
import type { Task, TaskStatus } from '../../lib/types'
import { countStatus, isOverdue, loadRows, punctuality, weeklyDone, type LoadRow, type WeekCount } from './logic'

/** Height of the plot area in px; must match `.bars-plot` / `.bars-y` in projects.css. */
const PLOT_HEIGHT = 170
/** Order of the segments in a stacked bar, left to right. */
const STACK_ORDER: TaskStatus[] = ['done', 'doing', 'todo']

interface KpiProps {
  icon: IconName
  value: string | number
  label: string
  /** a second, smaller line under the label */
  note?: string
  /** the highlighted (filled green) tile */
  on?: boolean
  /** shows the number in red */
  warn?: boolean
}

function Kpi({ icon, value, label, note, on, warn }: KpiProps) {
  return (
    <div className={'kpi' + (on ? ' on' : '') + (warn ? ' warn' : '')}>
      <span className="kpi-ic">
        <Icon n={icon} s={16} />
      </span>
      <b className="num">{value}</b>
      <span className="kpi-l">{label}</span>
      {note ? <small>{note}</small> : null}
    </div>
  )
}

function Kpis({ tasks, thisWeek }: { tasks: readonly Task[]; thisWeek: number }) {
  const open = tasks.filter((t) => t.status !== 'done')
  const late = open.filter((t) => isOverdue(t)).length
  const { timed, onTime, avgDelay } = punctuality(tasks)
  return (
    <div className="pv-kpis">
      <Kpi on icon="check" value={thisWeek} label="Done this week" />
      <Kpi icon="list" value={open.length} label="Open tasks" />
      <Kpi icon="clock" value={late} label="Overdue" warn={late > 0} />
      <Kpi
        icon="target"
        value={timed ? `${Math.round((onTime / timed) * 100)}%` : '–'}
        label="Finished on time"
        note={timed ? `avg delay ${avgDelay.toFixed(1)}d` : undefined}
      />
    </div>
  )
}

function WeeklyBars({ weeks }: { weeks: WeekCount[] }) {
  const last = weeks.length - 1
  // The axis tops out at an even number, at least 4, so the middle gridline is a whole number.
  const max = Math.max(4, Math.ceil(Math.max(...weeks.map((w) => w.n)) / 2) * 2)
  const ticks = [max, max / 2, 0]
  const pct = (n: number) => `${(n / max) * 100}%`
  return (
    <section className="panel pv-chart">
      <h2 className="chart-h">Weekly throughput</h2>
      <p className="chart-s">Tasks completed per week, last 8 weeks</p>
      <div className="bars">
        <div className="bars-y" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="bars-plot" style={{ '--step': `${PLOT_HEIGHT / 2}px` } as CSSProperties}>
          {weeks.map((w, i) => (
            <button
              key={w.start.getTime()}
              type="button"
              className={'bcol' + (i === last ? ' cur' : '')}
              aria-label={`Week of ${MON[w.start.getMonth()]} ${w.start.getDate()}: ${w.n} tasks done`}
            >
              <b style={{ bottom: pct(w.n) }}>{w.n}</b>
              <i style={{ height: pct(w.n) }} />
            </button>
          ))}
        </div>
        <div className="bars-x" aria-hidden="true">
          {weeks.map((w, i) => (
            <span key={w.start.getTime()} className={i === last ? 'cur' : undefined}>
              <small>{MON[w.start.getMonth()]}</small>
              <b>{w.start.getDate()}</b>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

function LoadBar({ row, widest }: { row: LoadRow; widest: number }) {
  const total = row.tasks.length
  const n = (k: TaskStatus) => countStatus(row.tasks, k)
  const name = row.project ? row.project.name : 'No project'
  return (
    <div className="load-row">
      <div className="load-top">
        <ProjTag p={row.project ?? undefined} />
        <span className="num muted">
          {n('done')}/{total}
        </span>
      </div>
      <div
        className="stack"
        style={{ width: `${(total / widest) * 100}%` }}
        role="img"
        aria-label={`${name}: ${n('done')} done, ${n('doing')} in progress, ${n('todo')} not started`}
      >
        {STACK_ORDER.map((k) => (n(k) ? <i key={k} className={`s-${k}`} style={{ flex: n(k) }} title={`${STATUS[k].label}: ${n(k)}`} /> : null))}
      </div>
    </div>
  )
}

function LoadPerProject({ rows }: { rows: LoadRow[] }) {
  const widest = Math.max(1, ...rows.map((r) => r.tasks.length))
  return (
    <section className="panel pv-chart">
      <h2 className="chart-h">Load per project</h2>
      <p className="chart-s">How much is done, moving and waiting</p>
      <div className="keys">
        <span>
          <i className="s-done" />
          Done
        </span>
        <span>
          <i className="s-doing" />
          In progress
        </span>
        <span>
          <i className="s-todo" />
          Not started
        </span>
      </div>
      {rows.length ? (
        <div className="load">
          {rows.map((r) => (
            <LoadBar key={r.project ? r.project.id : 'none'} row={r} widest={widest} />
          ))}
        </div>
      ) : (
        <Empty>Once projects have tasks, each one gets a bar here.</Empty>
      )}
    </section>
  )
}

export function Insights() {
  const s = useStore()
  const weeks = weeklyDone(s.tasks)
  return (
    <div className="pv-ins">
      <Kpis tasks={s.tasks} thisWeek={weeks[weeks.length - 1].n} />
      <WeeklyBars weeks={weeks} />
      <LoadPerProject rows={loadRows(s.projects, s.tasks)} />
    </div>
  )
}
