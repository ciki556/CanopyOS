import { useRef, type FormEvent } from 'react'
import { Icon } from '../../../components/Icon'
import { addDaysYmd, fmtDay, today, WD } from '../../../lib/dates'
import { useToday } from '../../../lib/useToday'
import type { Quest } from '../../../lib/types'
import { addCount, weekProgress, weeksOnTarget, weekStartOf } from '../logic/training'
import type { QuestCounterProps } from './contracts'

const MAX_ADD = 9999

/**
 * The "−  n  +" control for one day of a count quest.
 * `scope` names where it sits, which keeps the button ids unique when one quest shows twice on a screen.
 */
export function CountStepper({ quest, day, scope }: { quest: Quest; day: string; scope: 'full' | 'compact' | 'counter' }) {
  const amount = quest.log?.[day] ?? 0
  return (
    <div className="qstep" role="group" aria-label={`Logged today: ${quest.title}`}>
      <button
        id={`count-${scope}-minus-${quest.id}`}
        className="qstep-minus"
        type="button"
        aria-label={`Remove one: ${quest.title}`}
        disabled={amount <= 0}
        onClick={() => addCount(quest, today(), -1)}
      >
        <Icon n="minus" s={18} />
      </button>
      <output className="num">{amount}</output>
      <button id={`count-${scope}-plus-${quest.id}`} className="qstep-plus" type="button" aria-label={`Add one: ${quest.title}`} onClick={() => addCount(quest, today(), 1)}>
        <Icon n="plus" s={18} />
      </button>
    </div>
  )
}

/** "<total> / <target> <unit> this week" over its progress bar. `headline` draws the numbers large. */
export function WeekLine({ quest, headline }: { quest: Quest; headline?: boolean }) {
  const week = weekProgress(quest)
  const unit = quest.unit.trim()
  return (
    <div className={`qweek${headline ? ' big' : ''}${week.hit ? ' met' : ''}`}>
      <p>
        <span className="num">{`${week.total} / ${week.target}`}</span>
        {` ${unit ? `${unit} ` : ''}this week`}
      </p>
      <div className="bar moss" aria-hidden="true">
        <i style={{ width: `${week.pct}%` }} />
      </div>
    </div>
  )
}

/** A count quest in full: the week against its target, today's stepper, a bulk add, and the week day by day. */
export function QuestCounter({ quest }: QuestCounterProps) {
  const input = useRef<HTMLInputElement>(null)
  const day = useToday()
  const weekStart = weekStartOf(day)
  const running = weeksOnTarget(quest, day)
  const inputId = `count-add-${quest.id}`

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const el = input.current
    if (!el) return
    const n = Math.round(Number(el.value))
    if (!Number.isFinite(n) || n < 1 || n > MAX_ADD) {
      el.focus()
      return
    }
    addCount(quest, today(), n)
    el.value = ''
  }

  return (
    <div className="qc">
      <div className="qc-top">
        <WeekLine quest={quest} headline />
        {running > 0 ? <p className="qc-run">{`On target ${running} ${running === 1 ? 'week' : 'weeks'} running`}</p> : null}
      </div>

      {quest.active ? (
        <div className="qc-today">
          <div className="qc-field">
            <span className="qc-lab">Today</span>
            <CountStepper quest={quest} day={day} scope="counter" />
          </div>
          <form className="qc-field" onSubmit={submit}>
            <label className="qc-lab" htmlFor={inputId}>
              Add more at once
            </label>
            <div className="qc-add">
              <input id={inputId} ref={input} type="number" inputMode="numeric" min={1} max={MAX_ADD} step={1} required autoComplete="off" />
              <button className="btn" type="submit">
                Add
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ol className="qc-days" aria-label="This week, day by day">
        {WD.map((wd, i) => {
          const d = addDaysYmd(weekStart, i)
          const amount = quest.log?.[d] ?? 0
          const future = d > day
          const cls = future ? 'off' : amount > 0 ? 'has' : ''
          return (
            <li key={d} className={cls + (d === day ? ' today' : '')} title={`${fmtDay(d)}: ${future ? 'still to come' : amount}`}>
              <span className="wd">{wd}</span>
              <span className="rule" aria-hidden="true" />
              <span className="num">{future ? <span aria-hidden="true">–</span> : amount}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
