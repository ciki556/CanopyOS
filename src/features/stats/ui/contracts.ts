/** Props each Stats screen receives from StatsView (which owns navigation between them). */
import type { ID, Quest, StatKey, StatRun } from '../../../lib/types'

export interface StartScreenProps {
  /** begin a fresh test (StatsView has already reset the saved progress) */
  onStart: () => void
  /** reopen the test in progress */
  onContinue: () => void
  /** jump to the latest result */
  onSeeLast: () => void
}

export interface QuizScreenProps {
  /** leave the test for now; progress stays saved */
  onPause: () => void
  /** the last question was answered and the run with this id was saved */
  onFinished: (runId: ID) => void
}

export interface ResultsScreenProps {
  /** the run to show */
  run: StatRun
  /** the run before it, if any, for the "change since last time" column */
  previous: StatRun | null
  /** true when `run` is the newest one */
  isLatest: boolean
  onRetake: () => void
  /** open training mode; left out for older runs, because quests are picked from the latest result */
  onTrain?: () => void
  /** switch from an older run back to the latest one */
  onShowLatest?: () => void
}

export interface HistoryScreenProps {
  /** show this run in the Results tab */
  onOpenRun: (runId: ID) => void
  onRetake: () => void
}

export interface TrainingScreenProps {
  /** start a retake (used by the 30-day prompt) */
  onRetake: () => void
  /** open the latest result */
  onSeeResults: () => void
}

/* ---------- training mode ---------- */


export interface QuestPickerProps {
  /** the result the quests are picked from: one quest for each of its three weakest stats */
  run: StatRun
  /** the quests were added (startTraining has been called) */
  onDone: () => void
  /** shown as a Cancel button when provided */
  onCancel?: () => void
}

export interface TodayQuestsProps {
  /** 'full' in the Training tab (with chain status text); 'compact' on Home */
  variant: 'full' | 'compact'
}

export interface ChainCalendarProps {
  quest: Quest
  /** how many weeks to show, ending with the current week (default 6) */
  weeks?: number
}

export interface QuestCounterProps {
  quest: Quest
}

export interface ReminderSettingsProps {
  /** how many of today's quests are still open (decides whether a reminder is worth sending) */
  pendingCount: number
}

export interface BeforeAfterProps {
  before: StatRun
  after: StatRun
  /** the stats that had a quest during the cycle; they are highlighted */
  trained: readonly StatKey[]
}
