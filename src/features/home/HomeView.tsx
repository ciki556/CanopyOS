/**
 * The Home tab: the four space cards on top, then the focus timer and wheel of life in a narrow
 * column beside today's habits, today's training quests, quick to-dos, reminders and the week's tasks.
 */
import { Panel } from '../../components/Panel'
import { useStore } from '../../lib/store'
import { activeQuests } from '../stats/logic/training'
import { TodayQuests } from '../stats/ui/TodayQuests'
import { FocusTimer } from './FocusTimer'
import { HabitsToday, QuickList, Reminders, WeekTasks, WheelCard } from './HomePanels'
import { Spaces } from './Spaces'

/** Today's training check-in, shown only while quests are running. */
function QuestsToday() {
  const s = useStore()
  if (!activeQuests(s.quests).length) return null
  return (
    <Panel
      label="Today's-Quests"
      aside={
        <a className="btn sm ghost" href="#stats">
          Training
        </a>
      }
    >
      <TodayQuests variant="compact" />
    </Panel>
  )
}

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
          <QuestsToday />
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
