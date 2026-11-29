/** The Habits tab: the weekly tick grid, the morning routine, a month calendar and consistency figures. */
import { useState } from 'react'
import { MONTHS, pad, startOfWeek, WEEKDAYS, ymd } from '../../lib/dates'
import { HabitGrid } from './HabitGrid'
import { HabitStats } from './HabitStats'
import { MonthHeat } from './MonthHeat'
import { Routine } from './Routine'

export function HabitsView() {
  /** Monday of the week shown in the grid; the calendar can move it too. */
  const [ws, setWs] = useState(() => ymd(startOfWeek(new Date())))
  const now = new Date()
  const weekday = WEEKDAYS[now.getDay()]
  return (
    <>
      <h2 className="vh">Habit Tracker</h2>
      <div className="hv-top">
        <div className="col">
          <div className="tiles" role="img" aria-label={`Today is ${weekday}, ${MONTHS[now.getMonth()]} ${now.getDate()}`}>
            <div className="tile">{pad(now.getDate())}</div>
            <div className="tile">
              {pad(now.getMonth() + 1)}
              <small>{weekday.toUpperCase()}</small>
            </div>
          </div>
          <div className="quote">
            <img src="img/quote.jpg" alt="" loading="lazy" />
            <p>Small steps, every day.</p>
          </div>
        </div>
        <HabitGrid ws={ws} setWs={setWs} />
      </div>
      <div className="hv-bottom">
        <Routine />
        <MonthHeat onPick={setWs} />
        <HabitStats />
      </div>
    </>
  )
}
