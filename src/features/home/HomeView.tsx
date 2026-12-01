/**
 * The Home tab, laid out like the reference's home screen: the greeting header, a search field, a row of
 * chips choosing what shows below (today's projects and schedule, habits, tasks, reminders or the focus
 * timer), then that view.
 */
import { useState } from 'react'
import { GreetingHeader } from '../../components/Headers'
import { Icon } from '../../components/Icon'
import { getTimer } from '../../lib/timer'
import { HOME_CHIPS, type HomeChip } from './chips'
import { FocusTimer } from './FocusTimer'
import { HabitsToday, QuestsToday, QuickList, Reminders, WeekTasks } from './HomePanels'
import { HomeSearch } from './HomeSearch'
import { ExampleNotice, ProjectsRow, ScheduleCard, TimeCard } from './HomeToday'

/** The chip picked last, so coming back to Home from another tab shows the same view (this visit only). */
let lastChip: HomeChip | null = null

function ChipBody({ chip }: { chip: HomeChip }) {
  switch (chip) {
    case 'today':
      return (
        <>
          <ProjectsRow />
          <ScheduleCard />
          <TimeCard />
          <ExampleNotice />
        </>
      )
    case 'habits':
      return (
        <>
          <HabitsToday />
          <QuestsToday />
        </>
      )
    case 'tasks':
      return (
        <>
          <QuickList />
          <WeekTasks />
        </>
      )
    case 'reminders':
      return <Reminders />
    case 'focus':
      return <FocusTimer />
  }
}

/** `initial` picks the first view (tests); otherwise the last one picked, or the timer while it runs. */
export function HomeView({ initial }: { initial?: HomeChip } = {}) {
  const [chip, setChipState] = useState<HomeChip>(() => initial ?? lastChip ?? (getTimer().running ? 'focus' : 'today'))
  const setChip = (c: HomeChip): void => {
    lastChip = c
    setChipState(c)
  }
  return (
    <div className="home">
      <GreetingHeader />
      <HomeSearch onShow={setChip} />
      <div className="chip-row home-chips" role="group" aria-label="Show on Home">
        {HOME_CHIPS.map((c) => (
          <button key={c.id} type="button" className="chip-tab" aria-pressed={chip === c.id} onClick={() => setChip(c.id)}>
            <Icon n={c.icon} s={17} />
            {c.label}
          </button>
        ))}
      </div>
      <ChipBody chip={chip} />
    </div>
  )
}
