import { Pill } from '../../../components/Panel'
import { today } from '../../../lib/dates'
import { useStore } from '../../../lib/store'
import type { StatKey } from '../../../lib/types'
import { STATS } from '../data/stats'
import { activeQuests, chainInfo, checkIn, questDone, type ChainInfo } from '../logic/training'
import { useToday } from '../../../lib/useToday'
import type { TodayQuestsProps } from './contracts'
import { CountStepper, WeekLine } from './QuestCounter'

const statShort = (key: StatKey): string => STATS.find((s) => s.key === key)?.short ?? key

/** What to say under a daily quest in the full list. Nothing once today is ticked and the chain is alive. */
function statusLine(info: ChainInfo, doneToday: boolean): { text: string; tone: 'plain' | 'warn' | 'bad' } | null {
  switch (info.status) {
    case 'new':
      return { text: 'Day one. Check in to start your chain.', tone: 'plain' }
    case 'alive':
      return doneToday ? null : { text: 'Check in to keep the chain going.', tone: 'plain' }
    case 'at-risk':
      return { text: 'You missed yesterday. Check in today or the chain breaks.', tone: 'warn' }
    case 'broken':
      return { text: 'The chain broke after two missed days. Today starts a new one.', tone: 'bad' }
  }
}

/**
 * Today's check-in list: a checkbox per daily quest, a stepper per count quest.
 * Draws rows only (no panel), and nothing at all when no quest is running.
 */
export function TodayQuests({ variant }: TodayQuestsProps) {
  const s = useStore()
  const day = useToday()
  const quests = activeQuests(s.quests)
  if (!quests.length) return null

  return (
    <ul className={`tq tq-${variant}`} aria-label="Today's quests">
      {quests.map((q) => {
        if (q.kind === 'count') {
          return (
            <li key={q.id} className="tq-row tq-count">
              <div className="tq-main">
                <span className="tq-title">{q.title}</span>
                <div className="tq-meta">
                  <Pill tone="gray">{statShort(q.stat)}</Pill>
                </div>
              </div>
              <CountStepper quest={q} day={day} scope={variant} />
              <WeekLine quest={q} />
            </li>
          )
        }

        const id = `quest-check-${variant}-${q.id}`
        const done = questDone(q, day)
        const info = chainInfo(q, day)
        const line = variant === 'full' ? statusLine(info, done) : null
        return (
          <li key={q.id} className={`tq-row tq-daily${done ? ' done' : ''}`}>
            <label className="tq-check">
              <input id={id} type="checkbox" className="ck lg" checked={done} onChange={(e) => checkIn(q, today(), e.target.checked)} aria-label={q.title} />
            </label>
            <div className="tq-main">
              <label className="tq-title" htmlFor={id}>
                {q.title}
              </label>
              <div className="tq-meta">
                <Pill tone="gray">{statShort(q.stat)}</Pill>
                <span className={`tq-chain num s-${info.status}`}>{`${info.chain}-day chain`}</span>
                {/* Home has no status line, so the two states that need action get a word, not just a colour. */}
                {variant === 'compact' && info.status === 'at-risk' ? <Pill tone="amber">At risk</Pill> : null}
                {variant === 'compact' && info.status === 'broken' ? <Pill tone="red">Broken</Pill> : null}
              </div>
              {line ? <p className={`tq-status ${line.tone}`}>{line.text}</p> : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
