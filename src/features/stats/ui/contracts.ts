/** Props each Stats screen receives from StatsView (which owns navigation between them). */
import type { ID, StatRun } from '../../../lib/types'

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
  /** open training mode (phase 2); undefined while training is not available */
  onTrain?: () => void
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
