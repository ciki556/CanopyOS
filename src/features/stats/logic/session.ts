/**
 * The test in progress and the saved results.
 *
 * Progress is written to the store after every answer (doc "statQuiz"), so closing the app mid-test
 * loses nothing. Finishing turns the answers into a run in the "statRuns" collection; runs are never
 * overwritten, which is what the history charts are drawn from.
 */
import { add, getState, remove, setDoc, DOC_DEFAULTS } from '../../../lib/store'
import type { ID, QuizDoc, StatRun, StatValues } from '../../../lib/types'
import { QUESTIONS, statValues } from './scoring'

/** A random display order for a question's four options, e.g. "2031". */
export function shuffledOrder(random: () => number = Math.random): string {
  const a = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.join('')
}

/** The option indexes of question `i` in the order they should be shown. */
export function optionOrder(quiz: QuizDoc, i: number): number[] {
  const o = quiz.order[i]
  return o && /^[0-3]{4}$/.test(o) && new Set(o).size === 4 ? [...o].map(Number) : [0, 1, 2, 3]
}

/** True when a saved test can be continued (it also has to match the current question bank). */
export function inProgress(quiz: QuizDoc = getState().statQuiz): boolean {
  return quiz.active && quiz.order.length === QUESTIONS.length && (quiz.index > 0 || (quiz.answers[0] ?? -1) >= 0)
}

export const answeredCount = (quiz: QuizDoc): number => quiz.answers.filter((a) => a >= 0).length

/** Starts a fresh test, replacing any test in progress. */
export function startQuiz(random: () => number = Math.random): void {
  setDoc('statQuiz', {
    active: true,
    index: 0,
    answers: QUESTIONS.map(() => -1),
    order: QUESTIONS.map(() => shuffledOrder(random)),
    startedAt: Date.now(),
  })
}

/**
 * Records the answer to the question on screen and moves on.
 * Returns the id of the new run when that was the last question, otherwise null.
 */
export function answerQuestion(option: number): ID | null {
  const quiz = getState().statQuiz
  if (!quiz.active || option < 0 || option > 3 || quiz.index >= QUESTIONS.length) return null
  const answers = [...quiz.answers]
  answers[quiz.index] = option
  const index = quiz.index + 1
  if (index >= QUESTIONS.length) return finishQuiz(answers)
  setDoc('statQuiz', { ...quiz, answers, index })
  return null
}

/** Back to the previous question (its answer stays selected). */
export function goBack(): void {
  const quiz = getState().statQuiz
  if (quiz.active && quiz.index > 0) setDoc('statQuiz', { ...quiz, index: quiz.index - 1 })
}

/** Throws away the test in progress. */
export function discardQuiz(): void {
  setDoc('statQuiz', { ...DOC_DEFAULTS.statQuiz })
}

function finishQuiz(answers: number[]): ID {
  const values = statValues(answers) as StatValues
  const id = add('statRuns', { date: Date.now(), values, answers })
  setDoc('statQuiz', { ...DOC_DEFAULTS.statQuiz })
  return id
}

/* ---------- saved runs ---------- */

/** Runs from oldest to newest. */
export const runsByDate = (runs: readonly StatRun[]): StatRun[] => [...runs].sort((a, b) => a.date - b.date)

export const latestRun = (runs: readonly StatRun[]): StatRun | null => runsByDate(runs).at(-1) ?? null

/** The run just before `run`, used for the "change since last time" column. */
export function previousRun(runs: readonly StatRun[], run: StatRun): StatRun | null {
  const ordered = runsByDate(runs)
  const i = ordered.findIndex((r) => r.id === run.id)
  return i > 0 ? ordered[i - 1] : null
}

/** Deletes a run. If a training cycle started from it, the cycle carries on without a "before" run. */
export function deleteRun(id: ID): void {
  const training = getState().training
  if (training.baselineRunId === id) setDoc('training', { ...training, baselineRunId: null })
  remove('statRuns', id)
}
