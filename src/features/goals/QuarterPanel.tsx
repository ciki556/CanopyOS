import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { QUARTER_NAMES, daysBetween, today, ymd } from '../../lib/dates'
import { quarterStat, sorted } from '../../lib/selectors'
import { add, patch, remove, useStore } from '../../lib/store'
import type { Goal } from '../../lib/types'
import { QUARTER_COLORS } from './quarters'

interface Props {
  year: number
  q: Goal['q']
  /** true for the quarter we are in right now: drawn as the big card at the top */
  now: boolean
}

/** "31 days left" until the end of the quarter, today included. */
function daysLeft(year: number, q: Goal['q']): string {
  const left = daysBetween(today(), ymd(new Date(year, q * 3, 0))) + 1
  return `${left} ${left === 1 ? 'day' : 'days'} left`
}

/** One quarter's goals: progress, a checklist and a field to add the next one. */
export function QuarterPanel({ year, q, now }: Props) {
  const s = useStore()
  const goals = sorted(s.goals).filter((g) => g.year === year && g.q === q)
  const stat = quarterStat(s.goals, year, q)
  const name = (
    <>
      <b>Q{q}</b> <span className="muted">{QUARTER_NAMES[q - 1]}</span>
    </>
  )
  return (
    <section className={'panel quarter' + (now ? ' now' : '')}>
      {now ? (
        <>
          <div className="q-well">
            <div className="q-hero">
              <div className="q-id">
                <span className="pill now-pill">Now</span>
                <h2 className="q-name">{name}</h2>
              </div>
              <div className="q-big">
                <b className="num">{stat.pct}%</b>
                <small>done</small>
              </div>
            </div>
            <div className="bar q-bar">
              <i style={{ width: `${stat.pct}%` }} />
            </div>
          </div>
          <div className="q-facts">
            <span className="pill">
              <Icon n="flag" s={14} />
              {stat.total ? `${stat.done} of ${stat.total} done` : 'No goals yet'}
            </span>
            <span className="pill">
              <Icon n="clock" s={14} />
              {daysLeft(year, q)}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="quarter-h">
            <h3 className={`q-name bar-l c-${QUARTER_COLORS[q - 1]}`}>{name}</h3>
            {stat.total ? <span className="pill num q-pct">{stat.pct}%</span> : null}
          </div>
          <div className="bar">
            <i style={{ width: `${stat.pct}%` }} />
          </div>
        </>
      )}
      {goals.length ? (
        <ul className="rowlist q-goals">
          {goals.map((g) => (
            <li key={g.id} className={g.done ? 'done' : undefined}>
              <label className="hit">
                <input
                  type="checkbox"
                  className="ck lg"
                  checked={!!g.done}
                  onChange={(e) => patch('goals', g.id, { done: e.target.checked })}
                  aria-label={g.title}
                />
              </label>
              <span className="grow">{g.title}</span>
              <button type="button" className="iconbtn" aria-label={`Remove ${g.title}`} onClick={() => remove('goals', g.id)}>
                <Icon n="x" s={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{now ? 'What should be true by the end of this quarter?' : 'No goals set.'}</Empty>
      )}
      <AddForm
        id={`goal-add-${q}`}
        placeholder="Add a goal"
        onAdd={(title) => add('goals', { title, year, q, done: false, createdAt: Date.now() })}
      />
    </section>
  )
}
