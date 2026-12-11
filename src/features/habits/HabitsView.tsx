/**
 * The Habits tab in the glass layout: the header row, the two-line title (the selected day and how many of its
 * habits are done, then "Habits"), the week as a glass card of day pills, that day's habits as glass cards with
 * a big round tick each, then the morning routine, a month calendar and consistency figures.
 */
import { useState } from 'react'
import { ScreenHeader } from '../../components/Headers'
import { today } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { DayHabits } from './DayHabits'
import { HabitStats } from './HabitStats'
import { MonthHeat } from './MonthHeat'
import { Routine } from './Routine'
import { doneCount, titleDate } from './week'
import { WeekStrip } from './WeekStrip'

/**
 * Brings the title (which names the selected day) and the week strip back into view after a day was picked in
 * the calendar further down. The strip's scroll-margin reaches up over the title; the page stops at its top.
 */
function showDay() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById('hb-day')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

export function HabitsView() {
  /** The day whose habits are shown and ticked; never later than today. Starts on today. */
  const [day, setDay] = useState(today)
  const habits = useStore().habits
  return (
    <>
      <ScreenHeader
        title="Habits"
        sub={
          <>
            {titleDate(day)}
            {habits.length ? (
              <span className="t-date hb-note num">
                {' · '}
                {doneCount(habits, day)} of {habits.length} done
              </span>
            ) : null}
          </>
        }
      />
      <WeekStrip day={day} setDay={setDay} />
      <DayHabits day={day} />
      <Routine />
      <MonthHeat
        selected={day}
        onPick={(d) => {
          setDay(d)
          showDay()
        }}
      />
      <HabitStats />
    </>
  )
}
