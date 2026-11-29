/** The list panels on Home: today's habits, quick to-dos, reminders, the week's tasks and the wheel of life. */
import { useState } from 'react'
import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty, Panel } from '../../components/Panel'
import { Radar } from '../../components/Radar'
import { StreakBadge } from '../../components/TaskBits'
import { TaskTable } from '../../components/TaskTable'
import { AREAS } from '../../lib/constants'
import { addDays, daysBetween, fmtDay, startOfWeek, ymd } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { doneOn, newTask, setStatus, sortDue, sorted } from '../../lib/selectors'
import { add, openModal, patch, remove, useStore } from '../../lib/store'
import type { AreaKey } from '../../lib/types'

/** Every habit with a checkbox for today and its current streak. */
export function HabitsToday() {
  const s = useStore()
  const day = useToday()
  const habits = sorted(s.habits)
  const done = habits.filter((h) => doneOn(h, day)).length
  return (
    <Panel
      label="Today's-Habits"
      aside={
        habits.length ? (
          <span className="num">
            {done}/{habits.length}
          </span>
        ) : null
      }
    >
      {habits.length ? (
        <ul className="rowlist">
          {habits.map((h) => (
            <li key={h.id} className={doneOn(h, day) ? 'done' : ''}>
              <label className="hit">
                <input
                  type="checkbox"
                  className="ck"
                  checked={doneOn(h, day)}
                  onChange={(e) => patch('habits', h.id, { log: { [day]: e.target.checked ? 1 : 0 } })}
                  aria-label={h.name}
                />
              </label>
              <span className={`dotc c-${h.color || 'moss'}`} />
              <span className="grow">{h.name}</span>
              <StreakBadge h={h} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No habits yet. Add the first one with “New habit” and tick it off here every day.</Empty>
      )}
    </Panel>
  )
}

/** Tasks without a project. Finished ones stay until the end of the day they were ticked. */
export function QuickList() {
  const s = useStore()
  const day = useToday()
  const items = sorted(s.tasks).filter((t) => !t.projectId && (t.status !== 'done' || (t.doneAt != null && ymd(new Date(t.doneAt)) === day)))
  return (
    <Panel label="Mini-To-Do's">
      {items.length ? (
        <ul className="rowlist">
          {items.map((t) => (
            <li key={t.id} className={t.status === 'done' ? 'done' : ''}>
              <label className="hit">
                <input
                  type="checkbox"
                  className="ck"
                  checked={t.status === 'done'}
                  onChange={(e) => setStatus(t, e.target.checked ? 'done' : 'todo')}
                  aria-label={`Done: ${t.title}`}
                />
              </label>
              <button className="linkish grow" style={{ fontWeight: 400 }} onClick={() => openModal({ type: 'task', id: t.id })}>
                {t.title}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Small things that don't belong to a project land here.</Empty>
      )}
      <AddForm id="quick-add" placeholder="Add a quick to-do" onAdd={(title) => add('tasks', newTask({ title }))} />
    </Panel>
  )
}

/** Upcoming dated reminders, soonest first. They drop off the list once their day has passed. */
export function Reminders() {
  const s = useStore()
  const day = useToday()
  const events = s.events.filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date))
  const when = (date: string) => {
    const n = daysBetween(day, date)
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? `In ${n} days` : fmtDay(date)
  }
  return (
    <Panel label="Reminders / Events">
      {events.length ? (
        <ul className="rowlist">
          {events.map((e) => (
            <li key={e.id}>
              <span className="dotc c-amber" style={{ borderRadius: '50%', width: 6, height: 6 }} />
              <span className="grow">{e.title}</span>
              <span className="num muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }} title={fmtDay(e.date)}>
                {when(e.date)}
              </span>
              <button className="iconbtn" aria-label={`Remove ${e.title}`} onClick={() => remove('events', e.id)}>
                <Icon n="x" s={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Birthdays, appointments and deadlines show up here until the day passes.</Empty>
      )}
      <AddForm
        id="event-add"
        placeholder="Add a reminder"
        withDate
        onAdd={(title, date) => {
          if (date) add('events', { title, date, createdAt: Date.now() })
        }}
      />
    </Panel>
  )
}

/** Open tasks as a slim table: what is due by Sunday, or everything still open. */
export function WeekTasks() {
  const s = useStore()
  const [mode, setMode] = useState<'week' | 'open'>('week')
  const weekEnd = ymd(addDays(startOfWeek(new Date()), 6))
  const open = s.tasks.filter((t) => t.status !== 'done')
  const list = (mode === 'week' ? open.filter((t) => t.due && t.due <= weekEnd) : open).sort(sortDue)
  return (
    <Panel
      label="Task-Manager"
      aside={
        <span className="seg">
          <button aria-pressed={mode === 'week'} onClick={() => setMode('week')}>
            This week
          </button>
          <button aria-pressed={mode === 'open'} onClick={() => setMode('open')}>
            All open
          </button>
        </span>
      }
    >
      {list.length ? (
        <TaskTable tasks={list} project slim />
      ) : (
        <Empty>
          {mode === 'week'
            ? 'Nothing due this week. Tasks with a due date up to Sunday appear here.'
            : 'No open tasks. Add one with “New task”.'}
        </Empty>
      )}
    </Panel>
  )
}

/** The wheel of life as a radar chart; the scores are set on the Goals tab. */
export function WheelCard() {
  const s = useStore()
  // Only areas that have been scored get a point on the chart; the rest show a dash.
  const scores: Partial<Record<AreaKey, number>> = {}
  for (const a of AREAS) {
    const v = s.wheel.scores[a.key]
    if (typeof v === 'number' && v > 0) scores[a.key] = v
  }
  const scored = Object.keys(scores).length > 0
  return (
    <Panel
      label="Wheel-of-Life"
      aside={
        <a className="btn sm ghost" href="#goals">
          {scored ? 'Update' : 'Score it'}
        </a>
      }
    >
      <Radar axes={AREAS} values={scores} max={10} title="Wheel of life" />
      {scored ? null : <Empty>Rate eight areas of your life from 1 to 10 to see where to put your energy.</Empty>}
    </Panel>
  )
}
