/** The lists behind Home's chips: today's habits and quests, quick to-dos, the week's tasks and reminders. */
import { useState } from 'react'
import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { StreakBadge } from '../../components/TaskBits'
import { TaskCard } from '../../components/TaskCard'
import { addDays, fmtDay, startOfWeek, ymd } from '../../lib/dates'
import { doneOn, newTask, setStatus, sortDue, sorted } from '../../lib/selectors'
import { add, openModal, patch, remove, useStore } from '../../lib/store'
import { useToday } from '../../lib/useToday'
import { activeQuests, cycleResult, retakeDue } from '../stats/logic/training'
import { TodayQuests } from '../stats/ui/TodayQuests'
import { whenText } from './search'

/** Every habit with a checkbox for today and its current streak. */
export function HabitsToday() {
  const s = useStore()
  const day = useToday()
  const habits = sorted(s.habits)
  const done = habits.filter((h) => doneOn(h, day)).length
  const pct = habits.length ? Math.round((done / habits.length) * 100) : 0
  return (
    <section className="home-sec" aria-labelledby="home-habits-h">
      <div className="sec-head">
        <h2 id="home-habits-h">Today's habits</h2>
        <a href="#habits">View all</a>
      </div>
      <div className="panel">
        {habits.length ? (
          <>
            <div className="hp-sum">
              <span>
                <b className="num">{done}</b> of <span className="num">{habits.length}</span> done today
              </span>
              <span className="num">{pct}%</span>
            </div>
            <div className="bar hp-bar" role="img" aria-label={`${done} of ${habits.length} habits done today`}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <ul className="rowlist home-list">
              {habits.map((h) => (
                <li key={h.id} className={doneOn(h, day) ? 'done' : ''}>
                  <label className="hit">
                    <input
                      type="checkbox"
                      className="ck lg"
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
          </>
        ) : (
          <div className="home-empty">
            <Empty>No habits yet. Add the first one and tick it off here every day.</Empty>
            <button type="button" className="btn sm" onClick={() => openModal({ type: 'habit' })}>
              <Icon n="plus" s={14} />
              New habit
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/** Today's training check-in, shown only while quests are running. */
export function QuestsToday() {
  const s = useStore()
  const day = useToday()
  if (!activeQuests(s.quests).length) return null
  const retake = retakeDue(s.training, day) && !cycleResult(s.training, s.statRuns)
  return (
    <section className="home-sec" aria-labelledby="home-quests-h">
      <div className="sec-head">
        <h2 id="home-quests-h">Today's quests</h2>
        <a href="#stats-training">Training</a>
      </div>
      <div className="panel home-quests">
        <TodayQuests variant="compact" />
        {retake ? (
          <p className="st-note">
            30 days done. <a href="#stats-training">Retake Stat Check</a> to see what moved.
          </p>
        ) : null}
      </div>
    </section>
  )
}

/** Tasks without a project. Finished ones stay until the end of the day they were ticked. */
export function QuickList() {
  const s = useStore()
  const day = useToday()
  const items = sorted(s.tasks).filter((t) => !t.projectId && (t.status !== 'done' || (t.doneAt != null && ymd(new Date(t.doneAt)) === day)))
  const open = items.filter((t) => t.status !== 'done').length
  return (
    <section className="home-sec" aria-labelledby="home-quick-h">
      <div className="sec-head">
        <h2 id="home-quick-h">Quick to-dos</h2>
        {items.length ? <span className="sec-aside num">{open} open</span> : null}
      </div>
      <div className="panel">
        {items.length ? (
          <ul className="rowlist home-list">
            {items.map((t) => (
              <li key={t.id} className={t.status === 'done' ? 'done' : ''}>
                <label className="hit">
                  <input
                    type="checkbox"
                    className="ck lg"
                    checked={t.status === 'done'}
                    onChange={(e) => setStatus(t, e.target.checked ? 'done' : 'todo')}
                    aria-label={`Done: ${t.title}`}
                  />
                </label>
                <button type="button" className="linkish grow hl-title" onClick={() => openModal({ type: 'task', id: t.id })}>
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Small things that don't belong to a project land here.</Empty>
        )}
        <AddForm id="quick-add" placeholder="Add a quick to-do" onAdd={(title) => add('tasks', newTask({ title }))} />
      </div>
    </section>
  )
}

/** Upcoming dated reminders, soonest first. They drop off the list once their day has passed. */
export function Reminders() {
  const s = useStore()
  const day = useToday()
  const events = s.events.filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <section className="home-sec" aria-labelledby="home-rem-h">
      <div className="sec-head">
        <h2 id="home-rem-h">Reminders</h2>
        {events.length ? <span className="sec-aside num">{events.length} coming up</span> : null}
      </div>
      <div className="panel rem-card">
        {events.length ? (
          <ul className="rowlist home-list home-rem">
            {events.map((e) => {
              const when = whenText(day, e.date)
              return (
                <li key={e.id}>
                  <span className={`rem-ic${e.date === day ? ' now' : ''}`} aria-hidden="true">
                    <Icon n="bell" s={16} />
                  </span>
                  <span className="grow">
                    <span className="rem-title">{e.title}</span>
                    <span className="rem-when num" title={fmtDay(e.date)}>
                      {when}
                    </span>
                  </span>
                  <button type="button" className="iconbtn rem-x" aria-label={`Remove ${e.title}`} title="Remove" onClick={() => remove('events', e.id)}>
                    <Icon n="x" s={15} />
                  </button>
                </li>
              )
            })}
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
      </div>
    </section>
  )
}

/** Open tasks as cards: what is due by Sunday, or everything still open. */
export function WeekTasks() {
  const s = useStore()
  const [mode, setMode] = useState<'week' | 'open'>('week')
  const weekEnd = ymd(addDays(startOfWeek(new Date()), 6))
  const open = s.tasks.filter((t) => t.status !== 'done')
  const list = (mode === 'week' ? open.filter((t) => t.due && t.due <= weekEnd) : open).sort(sortDue)
  return (
    <section className="home-sec" aria-labelledby="home-tasks-h">
      <div className="sec-head">
        <h2 id="home-tasks-h">Tasks</h2>
        <span className="seg home-seg">
          <button type="button" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>
            This week
          </button>
          <button type="button" aria-pressed={mode === 'open'} onClick={() => setMode('open')}>
            All open
          </button>
        </span>
      </div>
      {list.length ? (
        <div className="task-list">
          {list.map((t) => (
            <TaskCard key={t.id} t={t} />
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty>
            {mode === 'week'
              ? 'Nothing due this week. Tasks with a due date up to Sunday appear here.'
              : 'No open tasks. Add one with the + button at the top.'}
          </Empty>
        </div>
      )}
    </section>
  )
}
