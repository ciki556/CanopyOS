/**
 * The Home tab: the four space cards on top, then the focus timer and wheel of life in a narrow
 * column beside today's habits, quick to-dos, reminders and the week's tasks.
 */
import { FocusTimer } from './FocusTimer'
import { HabitsToday, QuickList, Reminders, WeekTasks, WheelCard } from './HomePanels'
import { Spaces } from './Spaces'

export function HomeView() {
  return (
    <>
      <Spaces />
      <div className="home-grid">
        <div className="col">
          <FocusTimer />
          <WheelCard />
        </div>
        <div className="col">
          <HabitsToday />
          <div className="pair">
            <QuickList />
            <Reminders />
          </div>
          <WeekTasks />
        </div>
      </div>
    </>
  )
}
