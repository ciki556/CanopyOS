/**
 * The Home tab: the four space cards on top, then the focus timer and wheel of life in a narrow
 * column beside today's habits, today's training quests, quick to-dos, reminders and the week's tasks.
 */
import { Panel } from '../../components/Panel'
import { useStore } from '../../lib/store'
import { useToday } from '../../lib/useToday'
import { activeQuests, cycleResult, retakeDue } from '../stats/logic/training'
import { TodayQuests } from '../stats/ui/TodayQuests'
import { FocusTimer } from './FocusTimer'
import { HabitsToday, QuickList, Reminders, WeekTasks, WheelCard } from './HomePanels'
import { Spaces } from './Spaces'

/** Today's training check-in, shown only while quests are running. */
function QuestsToday() {
  const s = useStore()
  const day = useToday()
  if (!activeQuests(s.quests).length) return null
  const retake = retakeDue(s.training, day) && !cycleResult(s.training, s.statRuns)
  return (
    <Panel
      label="Today's-Quests"
      aside={
        <a className="btn sm ghost" href="#stats-training">
          Training
        </a>
      }
    >
      <TodayQuests variant="compact" />
      {retake ? (
        <p className="st-note">
          30 days done. <a href="#stats-training">Retake Stat Check</a> to see what moved.
        </p>
      ) : null}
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
