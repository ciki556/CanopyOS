/** Everything the app saves. Collections hold many rows; docs are single objects. */

export type ID = string

export type ColorName = 'moss' | 'amber' | 'orchid' | 'sky' | 'violet' | 'clay' | 'teal' | 'stone'
export type Tone = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'pink' | 'teal' | 'clay'

export interface Habit {
  id: ID
  name: string
  color: ColorName
  createdAt: number
  /** day ("YYYY-MM-DD") -> 1 when done, 0 when unticked again */
  log: Record<string, number>
  example?: boolean
}

export interface Project {
  id: ID
  name: string
  color: ColorName
  createdAt: number
  example?: boolean
}

export type TaskStatus = 'todo' | 'doing' | 'done'
export type Priority = 'low' | 'med' | 'high'

export interface Task {
  id: ID
  title: string
  projectId: ID | null
  status: TaskStatus
  priority: Priority | null
  due: string | null
  tags: string[]
  blockedBy: ID[]
  notes: string
  createdAt: number
  doneAt: number | null
  example?: boolean
}

export interface Goal {
  id: ID
  title: string
  year: number
  q: 1 | 2 | 3 | 4
  done: boolean
  createdAt: number
  example?: boolean
}

export interface RoutineItem {
  id: ID
  title: string
  /** the day it was last ticked; it shows as done only on that day */
  lastDone: string | null
  createdAt: number
  example?: boolean
}

export interface EventItem {
  id: ID
  title: string
  date: string
  createdAt: number
  example?: boolean
}

export interface FocusDay {
  n: number
  min: number
  ex?: number
}
export interface FocusDoc {
  days: Record<string, FocusDay>
}

export type AreaKey = 'health' | 'career' | 'money' | 'growth' | 'social' | 'family' | 'lifestyle' | 'mind'
export interface WheelDoc {
  scores: Partial<Record<AreaKey, number>>
  updated?: string
  example?: boolean
}

/* ---------- Stat Check ---------- */

export type StatKey = 'cre' | 'com' | 'cha' | 'log' | 'tec' | 'vis' | 'dis' | 'lrn' | 'grt' | 'biz'
export type StatValues = Record<StatKey, number>
export type PartialStatValues = Record<StatKey, number | null>

/** One finished Stat Check. Every run is kept so stats can be charted over time. */
export interface StatRun {
  id: ID
  /** when the run was finished (ms since epoch) */
  date: number
  values: StatValues
  /** the chosen option index (0-3, in the question's original order) for each question */
  answers: number[]
}

/** The test in progress, saved after every answer so closing the app loses nothing. */
export interface QuizDoc {
  active: boolean
  /** index of the question on screen */
  index: number
  /** chosen option per question, -1 while unanswered */
  answers: number[]
  /** per question: the shuffled display order of its four options, e.g. "2031" */
  order: string[]
  startedAt: number
}

export type QuestKind = 'daily' | 'count'

/** A training quest the user is running for one of their stats. */
export interface Quest {
  id: ID
  stat: StatKey
  title: string
  /** true when the user wrote it themselves */
  custom: boolean
  /** daily = a checkbox per day; count = a running counter with a weekly target */
  kind: QuestKind
  /** what is being counted, e.g. "pitches sent" (count quests) */
  unit: string
  /** how many per week (count quests) */
  weeklyTarget: number
  /** day -> 1 when checked in (daily) or the amount logged that day (count) */
  log: Record<string, number>
  /** first day of the quest */
  startedAt: string
  /** the Stat Check run this quest was picked from */
  runId: ID | null
  active: boolean
  endedAt: string | null
  createdAt: number
}

/** Training cycle: starts when quests are picked, asks for a retake 30 days later. */
export interface TrainingDoc {
  /** first day of the current 30-day cycle, null when no cycle is running */
  cycleStart: string | null
  /** the run the cycle started from, used for the before/after comparison */
  baselineRunId: ID | null
  /** the last day the "retake now" prompt was dismissed */
  retakeDismissed: string | null
}

export interface Collections {
  habits: Habit
  projects: Project
  tasks: Task
  goals: Goal
  routine: RoutineItem
  events: EventItem
  statRuns: StatRun
  quests: Quest
}

export interface Docs {
  focus: FocusDoc
  wheel: WheelDoc
  statQuiz: QuizDoc
  training: TrainingDoc
}

export type CollectionName = keyof Collections
export type DocName = keyof Docs

export type DeepPartial<T> = T extends (infer U)[] ? U[] : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T

export type ModalState =
  | { type: 'task'; id?: ID; projectId?: ID }
  | { type: 'habit'; id?: ID }
  | { type: 'project'; id?: ID }
  | { type: 'goal' }
  | { type: 'event' }
  | { type: 'settings' }
  | { type: 'quick' }
