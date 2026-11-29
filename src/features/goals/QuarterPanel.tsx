import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty, Pill } from '../../components/Panel'
import { QUARTER_NAMES } from '../../lib/dates'
import { quarterStat, sorted } from '../../lib/selectors'
import { add, patch, remove, useStore } from '../../lib/store'
import type { Goal } from '../../lib/types'

interface Props {
  year: number
  q: Goal['q']
  /** true for the quarter we are in right now */
  now: boolean
}

/** One quarter's goals: progress, a checklist and a field to add the next one. */
export function QuarterPanel({ year, q, now }: Props) {
  const s = useStore()
  const goals = sorted(s.goals).filter((g) => g.year === year && g.q === q)
  const stat = quarterStat(s.goals, year, q)
  return (
    <section className={'panel quarter' + (now ? ' now' : '')}>
      <div className="quarter-h">
        <span>
          <b>Q{q}</b> <span className="muted">{QUARTER_NAMES[q - 1]}</span>
        </span>
        {now ? <Pill tone="green">Now</Pill> : <span className="num muted">{stat.total ? `${stat.pct}%` : ''}</span>}
      </div>
      <div className="bar">
        <i style={{ width: `${stat.pct}%` }} />
      </div>
      {goals.length ? (
        <ul className="rowlist">
          {goals.map((g) => (
            <li key={g.id} className={g.done ? 'done' : undefined}>
              <label className="hit">
                <input
                  type="checkbox"
                  className="ck"
                  checked={!!g.done}
                  onChange={(e) => patch('goals', g.id, { done: e.target.checked })}
                  aria-label={g.title}
                />
              </label>
              <span className="grow">{g.title}</span>
              <button className="iconbtn" aria-label={`Remove ${g.title}`} onClick={() => remove('goals', g.id)}>
                <Icon n="x" s={13} />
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
