/**
 * The Habits tab, laid out like the reference's schedule screen: the header, the selected day with its week
 * as day pills, that day's habits as cards with a big tick each, then the morning routine, a month calendar
 * and consistency figures.
 */
import { useState } from 'react'
import { ScreenHeader } from '../../components/Headers'
import { today } from '../../lib/dates'
import { DayHabits } from './DayHabits'
import { HabitStats } from './HabitStats'
import { MonthHeat } from './MonthHeat'
import { Routine } from './Routine'
import { WeekStrip } from './WeekStrip'

/** Brings the day strip back into view after a day was picked in the calendar further down. */
function showDay() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById('hb-day')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

export function HabitsView() {
  /** The day whose habits are shown and ticked; never later than today. Starts on today. */
  const [day, setDay] = useState(today)
  return (
    <>
      <ScreenHeader title="Habits" />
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
