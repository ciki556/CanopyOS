import { useEffect, useRef } from 'react'
import { Icon } from '../../../components/Icon'
import { Panel } from '../../../components/Panel'
import { useStore } from '../../../lib/store'
import { STATS, statByKey } from '../data/stats'
import { isPuzzle, QUESTIONS, statValues } from '../logic/scoring'
import { answerQuestion, goBack, optionOrder } from '../logic/session'
import type { QuizScreenProps } from './contracts'
import { StatWeb } from './StatWeb'

const TOTAL = QUESTIONS.length
const KEYS = ['1', '2', '3', '4']

/** The test itself: one big card per question, with the stat web filling in under it. */
export function QuizScreen({ onPause, onFinished }: QuizScreenProps) {
  const s = useStore()
  const quiz = s.statQuiz
  const index = quiz.index
  const question = quiz.active ? QUESTIONS[index] : undefined
  const order = optionOrder(quiz, index)
  const heading = useRef<HTMLHeadingElement>(null)

  const choose = (option: number) => {
    const runId = answerQuestion(option)
    if (runId) onFinished(runId)
  }

  // Nothing to ask (the test was finished or discarded elsewhere): hand the screen back.
  const usable = question !== undefined
  useEffect(() => {
    if (!usable) onPause()
  }, [usable, onPause])

  // Every new question takes keyboard focus, so screen readers read it out, and is brought into view.
  // The scroll check waits a frame because the shell is still hiding its banner when the test opens.
  useEffect(() => {
    const el = heading.current
    if (!el) return
    el.focus({ preventScroll: true })
    const frame = requestAnimationFrame(() => {
      const box = el.getBoundingClientRect()
      if (box.top < 0 || box.bottom > window.innerHeight - 96) el.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [index])

  // Keys 1 to 4 choose the option in that position.
  const locked = s.lock === 'locked' || s.lock === 'setup'
  useEffect(() => {
    // Not while a dialog or the lock screen is on top: those keys are meant for them.
    if (!usable || s.modal || locked) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const position = KEYS.indexOf(e.key)
      if (position < 0) return
      const target = e.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'))) return
      e.preventDefault()
      choose(order[position])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!question) return null

  const puzzle = isPuzzle(question)
  const chosen = quiz.answers[index] ?? -1
  const values = statValues(quiz.answers)
  const unlocked = STATS.filter((stat) => values[stat.key] != null).length

  return (
    <div className="qz">
      <section className="panel qz-card" aria-label="Stat Check test">
        <div className="qz-top">
          <div className="bar moss qz-bar" aria-hidden="true">
            <i style={{ width: `${(index / TOTAL) * 100}%` }} />
          </div>
          <div className="qz-meta">
            <span id="qz-count">{`Question ${index + 1} of ${TOTAL}`}</span>
            <span>{`${Math.round((index / TOTAL) * 100)}%`}</span>
          </div>
        </div>

        <div className="qz-step" key={index}>
          <div className="qz-ask">
            <span id="qz-kind" className={`pill ${puzzle ? 't-amber' : 't-green'}`}>
              {puzzle ? 'Logic puzzle' : statByKey(question.stat).name}
            </span>
            <h2 className="qz-q" id="qz-question" tabIndex={-1} ref={heading} aria-describedby="qz-kind qz-count">
              {question.text}
            </h2>
          </div>
          <div className="opts" role="group" aria-labelledby="qz-question">
            {order.map((option, position) => (
              <button
                key={option}
                type="button"
                className={'opt' + (chosen === option ? ' on' : '')}
                aria-pressed={chosen >= 0 ? chosen === option : undefined}
                aria-keyshortcuts={KEYS[position]}
                onClick={(e) => {
                  // the second click of a double-click would land on the next question's option
                  if (e.detail > 1) return
                  choose(option)
                }}
              >
                <span className="qz-key num" aria-hidden="true">
                  {KEYS[position]}
                </span>
                <span className="qz-text">{question.options[option]}</span>
                {chosen === option ? <Icon n="check" s={18} /> : null}
              </button>
            ))}
          </div>
        </div>

        <div className="st-actions qz-row">
          {index > 0 ? (
            <button type="button" className="btn ghost" onClick={() => goBack()}>
              <Icon n="left" s={15} />
              Back
            </button>
          ) : null}
          <button type="button" className="btn ghost" onClick={() => onPause()}>
            <Icon n="pause" s={15} />
            Pause
          </button>
        </div>
        {puzzle ? <p className="st-note">No calculator, no searching. First instinct counts.</p> : null}
      </section>

      <Panel label="Stat web" className="qz-side">
        <StatWeb values={values} />
        <div className="st-level">
          <b className="n">{`${index}/${TOTAL}`}</b>
          <span className="c">Building your character</span>
          <span className="s">{`${unlocked} of ${STATS.length} stats unlocked. The web updates with every answer.`}</span>
        </div>
      </Panel>
    </div>
  )
}
