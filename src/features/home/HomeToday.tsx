/**
 * Home's "Today" view, in the layout of the reference's home screen: a scrolling row of project cards,
 * the schedule card (headline, day pills and that day's tasks, habits and reminders), then a small time card.
 */
import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Pill } from '../../components/Panel'
import { StreakBadge } from '../../components/TaskBits'
import { Clock, TimeBars } from '../../components/TimeWidgets'
import { PRIORITY } from '../../lib/constants'
import { addDaysYmd, MON, pad, parseYmd, WEEKDAYS, ymd } from '../../lib/dates'
import { doneOn, dueInfo, findById, setStatus, sortDue, sorted } from '../../lib/selectors'
import { clearExamples, hasExamples, openModal, patch, useStore, type AppState } from '../../lib/store'
import type { EventItem, Habit, Project, Task } from '../../lib/types'
import { useToday } from '../../lib/useToday'

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
const PRIO_RANK = { high: 0, med: 1, low: 2 } as const

/* ---------- projects ---------- */

/** One project as a white card: colour bar and name, a "more" button, next due date, open tasks and progress. */
function ProjectCard({ s, p, day }: { s: AppState; p: Project; day: string }) {
  const tasks = s.tasks.filter((t) => t.projectId === p.id)
  const open = tasks.filter((t) => t.status !== 'done')
  const done = tasks.length - open.length
  const next = open.filter((t) => t.due).sort(sortDue)[0]
  const due = next ? dueInfo(next, day) : null
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  return (
    <li className="proj-card">
      <div className={`pc-head bar-l c-${p.color}`}>
        <a className="pc-title" href="#projects">
          {p.name}
        </a>
        <button type="button" className="iconbtn pc-more" aria-label={`Edit ${p.name}`} title="Edit project" onClick={() => openModal({ type: 'project', id: p.id })}>
          <Icon n="more" s={18} />
        </button>
      </div>
      <hr className="sep" />
      <div className="pc-meta meta">
        <span className={due ? `due ${due.tone}` : ''} title={due?.full}>
          <Icon n="clock" s={14} />
          {due ? `Next: ${due.label}` : 'No due dates'}
        </span>
        <span>
          <Icon n="list" s={14} />
          {plural(open.length, 'open task')}
        </span>
      </div>
      <div className="pc-prog">
        <div className="bar" role="img" aria-label={`${done} of ${tasks.length} tasks done`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="num">{tasks.length ? `${done}/${tasks.length}` : '0'}</span>
      </div>
    </li>
  )
}

/** "Projects" with a round arrow to the Projects tab, and the cards in a row that scrolls sideways. */
export function ProjectsRow() {
  const s = useStore()
  const day = useToday()
  const projects = sorted(s.projects)
  return (
    <section className="home-sec" aria-labelledby="home-projects-h">
      <div className="sec-head">
        <h2 id="home-projects-h">Projects</h2>
        <a className="round-btn green sm" href="#projects" aria-label="All projects" title="All projects">
          <Icon n="right" s={16} />
        </a>
      </div>
      {projects.length ? (
        <ul className="proj-row">
          {projects.map((p) => (
            <ProjectCard key={p.id} s={s} p={p} day={day} />
          ))}
          <li className="proj-card proj-add">
            <button type="button" onClick={() => openModal({ type: 'project' })}>
              <span className="round-btn green sm" aria-hidden="true">
                <Icon n="plus" s={16} />
              </span>
              New project
            </button>
          </li>
        </ul>
      ) : !s.ready ? (
        <div className="panel">
          <p className="home-loading">Loading…</p>
        </div>
      ) : (
        <div className="panel proj-empty">
          <div className="pc-head bar-l">
            <b>Start your first project</b>
          </div>
          <p>Group the tasks that belong together and watch the progress add up.</p>
          <button type="button" className="btn pri" onClick={() => openModal({ type: 'project' })}>
            <Icon n="plus" s={16} />
            New project
          </button>
        </div>
      )}
    </section>
  )
}

/* ---------- schedule ---------- */

interface DayPlan {
  /** tasks due that day; on today also the late ones (and late ones ticked off today) */
  tasks: Task[]
  reminders: EventItem[]
}

function planFor(s: AppState, d: string, day: string): DayPlan {
  const isToday = d === day
  const tasks = s.tasks
    .filter((t) => {
      if (t.due === d) return true
      if (!isToday || !t.due || t.due >= d) return false
      return t.status !== 'done' || (t.doneAt != null && ymd(new Date(t.doneAt)) === day)
    })
    .sort(
      (a, b) =>
        Number(a.status === 'done') - Number(b.status === 'done') ||
        (a.due ?? '').localeCompare(b.due ?? '') ||
        (a.priority ? PRIO_RANK[a.priority] : 3) - (b.priority ? PRIO_RANK[b.priority] : 3) ||
        a.createdAt - b.createdAt,
    )
  const reminders = s.events.filter((e) => e.date === d).sort((a, b) => a.createdAt - b.createdAt)
  return { tasks, reminders }
}

function TaskRow({ s, t, day }: { s: AppState; t: Task; day: string }) {
  const project = findById(s.projects, t.projectId)
  const due = dueInfo(t, day)
  const done = t.status === 'done'
  return (
    <li className={`sched-item bar-l c-${project?.color ?? 'stone'}${done ? ' done' : ''}`}>
      <label className="hit">
        <input
          type="checkbox"
          className="ck lg"
          checked={done}
          onChange={(e) => setStatus(t, e.target.checked ? 'done' : 'todo')}
          aria-label={`Done: ${t.title}`}
        />
      </label>
      <div className="si-main">
        <button type="button" className="linkish si-title" onClick={() => openModal({ type: 'task', id: t.id })}>
          {t.title}
        </button>
        <span className="si-meta">
          {project?.name ?? 'Quick to-do'}
          {due?.tone === 'late' ? <span className="due late">{` · ${due.label}`}</span> : null}
        </span>
      </div>
      {t.priority && !done ? <Pill tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Pill> : null}
    </li>
  )
}

function HabitRow({ h, day }: { h: Habit; day: string }) {
  const done = doneOn(h, day)
  return (
    <li className={`sched-item bar-l c-${h.color || 'moss'}${done ? ' done' : ''}`}>
      <label className="hit">
        <input
          type="checkbox"
          className="ck lg"
          checked={done}
          onChange={(e) => patch('habits', h.id, { log: { [day]: e.target.checked ? 1 : 0 } })}
          aria-label={h.name}
        />
      </label>
      <div className="si-main">
        <span className="si-title">{h.name}</span>
      </div>
      <StreakBadge h={h} />
    </li>
  )
}

function ReminderRow({ e }: { e: EventItem }) {
  return (
    <li className="sched-item bar-l c-amber">
      <span className="si-ic" aria-hidden="true">
        <Icon n="bell" s={16} />
      </span>
      <div className="si-main">
        <span className="si-title">{e.title}</span>
        <span className="si-meta">Reminder</span>
      </div>
    </li>
  )
}

/** A ring with how much of today is ticked off (tasks due and habits). */
function DayRing({ done, total }: { done: number; total: number }) {
  const r = 22
  const c = 2 * Math.PI * r
  const part = total ? done / total : 0
  return (
    <div className="day-ring" role="img" aria-label={`${done} of ${total} done today`}>
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle className="track" cx={28} cy={28} r={r} />
        <circle className="prog" cx={28} cy={28} r={r} strokeDasharray={c} strokeDashoffset={c * (1 - part)} />
      </svg>
      <span className="num">
        {done}/{total}
      </span>
    </div>
  )
}

/** "Schedule": the headline card with a pill for today and the next six days, and the picked day's plan. */
export function ScheduleCard() {
  const s = useStore()
  const day = useToday()
  /** days after today; kept as an offset so the strip stays right after midnight */
  const [offset, setOffset] = useState(0)
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(day, i))
  const sel = days[offset] ?? day
  const isToday = sel === day
  const plan = planFor(s, sel, day)
  const habits = sorted(s.habits)

  const todayPlan = isToday ? plan : planFor(s, day, day)
  const ringTotal = todayPlan.tasks.length + habits.length
  const ringDone = todayPlan.tasks.filter((t) => t.status === 'done').length + habits.filter((h) => doneOn(h, day)).length

  const selDate = parseYmd(sel)
  const dayName = isToday ? 'today' : offset === 1 ? 'tomorrow' : WEEKDAYS[selDate.getDay()]
  const empty = !plan.tasks.length && !plan.reminders.length && !habits.length

  return (
    <section className="home-sec" aria-labelledby="home-schedule-h">
      <div className="sec-head">
        <h2 id="home-schedule-h">Schedule</h2>
        <a href="#projects">View all</a>
      </div>
      <div className="panel home-hero">
        <div className="hero-top">
          <div className="hero-copy">
            <h3 className="hero-h">
              <span>Plan your day,</span> <span>keep your streaks.</span>
            </h3>
            <p className="hero-sub">Tick off what's due and see what's coming up this week.</p>
          </div>
          {ringTotal ? <DayRing done={ringDone} total={ringTotal} /> : null}
        </div>
        <hr className="sep" />
        <div className="date-strip" role="group" aria-label="Pick a day">
          {days.map((d, i) => {
            const date = parseYmd(d)
            const p = planFor(s, d, day)
            const n = p.tasks.filter((t) => t.status !== 'done').length + p.reminders.length
            return (
              <button
                key={d}
                type="button"
                className={'date-pill' + (i === 0 ? ' today' : '')}
                aria-pressed={i === offset}
                aria-label={`${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MON[date.getMonth()]}${i === 0 ? ', today' : ''}${n ? `, ${plural(n, 'thing')} planned` : ''}`}
                onClick={() => setOffset(i)}
              >
                <small>{WEEKDAYS[date.getDay()].slice(0, 3)}</small>
                <span className="rule" />
                <b>{pad(date.getDate())}</b>
                {n ? <i className="dp-dot" /> : null}
              </button>
            )
          })}
        </div>

        <div className="sched">
          <p className="sched-date">
            {isToday ? 'Today, ' : offset === 1 ? 'Tomorrow, ' : ''}
            {`${WEEKDAYS[selDate.getDay()]} ${selDate.getDate()} ${MON[selDate.getMonth()]}`}
          </p>
          {empty ? <p className="sched-empty">{s.ready ? `Nothing planned for ${dayName}.` : 'Loading…'}</p> : null}
          {plan.tasks.length ? (
            <>
              <h4 className="sched-group">
                Tasks <span className="num">{plan.tasks.length}</span>
              </h4>
              <ul className="sched-list">
                {plan.tasks.map((t) => (
                  <TaskRow key={t.id} s={s} t={t} day={day} />
                ))}
              </ul>
            </>
          ) : null}
          {plan.reminders.length ? (
            <>
              <h4 className="sched-group">
                Reminders <span className="num">{plan.reminders.length}</span>
              </h4>
              <ul className="sched-list">
                {plan.reminders.map((e) => (
                  <ReminderRow key={e.id} e={e} />
                ))}
              </ul>
            </>
          ) : null}
          {habits.length && isToday ? (
            <>
              <h4 className="sched-group">
                Habits{' '}
                <span className="num">
                  {habits.filter((h) => doneOn(h, day)).length}/{habits.length}
                </span>
              </h4>
              <ul className="sched-list">
                {habits.map((h) => (
                  <HabitRow key={h.id} h={h} day={day} />
                ))}
              </ul>
            </>
          ) : null}
          {habits.length && !isToday ? (
            <p className="sched-note">
              <Icon n="habit" s={15} />
              {`${plural(habits.length, 'daily habit')} to tick off on the day.`}
            </p>
          ) : null}
        </div>
        <a className="hero-link" href="#projects">
          Open schedule
        </a>
      </div>
    </section>
  )
}

/* ---------- time and example data ---------- */

/** The clock and how much of the year, month, week and day has gone. */
export function TimeCard() {
  return (
    <section className="panel home-time" aria-labelledby="home-time-h">
      <div className="label">
        <h2 id="home-time-h">Time</h2>
        <span className="aside">How much has gone</span>
      </div>
      <div className="ht-body">
        <Clock />
        <TimeBars />
      </div>
    </section>
  )
}

/** Shown while the example data is still in the workspace. */
export function ExampleNotice() {
  const s = useStore()
  if (!s.ready || !hasExamples(s)) return null
  return (
    <div className="notice home-ex">
      <Icon n="info" s={18} />
      <span>You're looking at example data, added so you can see how everything works.</span>
      <button type="button" className="btn sm" onClick={clearExamples}>
        Clear examples
      </button>
    </div>
  )
}
