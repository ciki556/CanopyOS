import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { COLORS } from '../../lib/constants'
import { today } from '../../lib/dates'
import { doneOn, rate30, sorted, streak } from '../../lib/selectors'
import { add, openModal, patch, useStore } from '../../lib/store'
import type { Habit } from '../../lib/types'
import { dayName, days, weekDays, weekRange, weekStartOf } from './week'

/**
 * One habit as a glass card: a colour bar beside the name (the name opens the editor), a tag with the week's
 * ticks as dots, the big round tick for the selected day on the right, and a grey footer line with the current
 * streak and the 30-day rate.
 */
function HabitCard({ h, day }: { h: Habit; day: string }) {
  const td = today()
  const ws = weekStartOf(day)
  const week = weekDays(ws)
  const elapsed = week.filter((d) => d <= td)
  const ticks = elapsed.filter((d) => doneOn(h, d)).length
  const run = streak(h)
  const done = doneOn(h, day)
  return (
    <article className={`hb-card c-${h.color || 'moss'}${done ? ' done' : ''}`}>
      <div className="hb-top">
        <div className="hb-main">
          <button type="button" className="linkish hb-name bar-l" onClick={() => openModal({ type: 'habit', id: h.id })}>
            {h.name}
          </button>
          <span className="hb-week" title={`${weekRange(ws)}: done on ${ticks} of ${days(elapsed.length)}`}>
            <span className="hb-dots" aria-hidden="true">
              {week.map((d) => (
                <i key={d} className={d > td ? 'future' : doneOn(h, d) ? 'on' : undefined} />
              ))}
            </span>
            <span className="num">
              {ticks} of {days(elapsed.length)}
            </span>
          </span>
        </div>
        <input
          type="checkbox"
          className="hb-ck"
          checked={done}
          onChange={(e) => patch('habits', h.id, { log: { [day]: e.target.checked ? 1 : 0 } })}
          aria-label={`${h.name}, ${dayName(day)}`}
        />
      </div>
      <div className="meta hb-meta">
        <span className={run ? 'hot' : undefined}>
          <Icon n="flame" s={14} />
          {run ? `${run}-day streak` : 'No current streak'}
        </span>
        <span>
          <Icon n="line" s={14} />
          {rate30(h)}% in 30 days
        </span>
      </div>
    </article>
  )
}

/** The selected day's habits, oldest first, each with its tick for that day, then the row to add one. */
export function DayHabits({ day }: { day: string }) {
  const s = useStore()
  const habits = sorted(s.habits)
  return (
    <section className="hb-list" aria-label={`Habits for ${dayName(day)}`}>
      {habits.length ? (
        habits.map((h) => <HabitCard key={h.id} h={h} day={day} />)
      ) : (
        <div className="panel hb-empty">
          <span className="hb-empty-ic" aria-hidden="true">
            <Icon n="habit" s={26} />
          </span>
          <Empty>No habits yet. Add one below, then tick it off each day you do it. Streaks and the calendar fill in from there.</Empty>
        </div>
      )}
      <div className="hb-add">
        <AddForm
          id="habit-add"
          placeholder="New habit, e.g. Read 20 pages"
          onAdd={(name) => add('habits', { name, color: COLORS[s.habits.length % COLORS.length], createdAt: Date.now(), log: {} })}
        />
      </div>
    </section>
  )
}
