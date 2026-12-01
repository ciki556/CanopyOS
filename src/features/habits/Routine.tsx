import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { today } from '../../lib/dates'
import { sorted } from '../../lib/selectors'
import { add, patch, remove, useStore } from '../../lib/store'

/** The morning checklist. A step counts as done only on the day it was ticked, so the list resets itself overnight. */
export function Routine() {
  const s = useStore()
  const td = today()
  const items = sorted(s.routine)
  const done = items.filter((r) => r.lastDone === td).length
  return (
    <section className="panel hb-card-sec hb-routine">
      <div className="label">
        <span className="hb-title">
          <span className="hb-ico" aria-hidden="true">
            <Icon n="sun" s={18} />
          </span>
          <h2>Morning routine</h2>
        </span>
        {items.length ? (
          <span className="aside num">
            {done} of {items.length} done
          </span>
        ) : null}
      </div>
      {items.length ? (
        <>
          <div className="bar moss hb-rbar" aria-hidden="true">
            <i style={{ width: `${Math.round((done / items.length) * 100)}%` }} />
          </div>
          <ul className="rowlist">
            {items.map((r) => (
              <li key={r.id} className={r.lastDone === td ? 'done' : undefined}>
                <label className="hit">
                  <input
                    type="checkbox"
                    className="ck"
                    checked={r.lastDone === td}
                    onChange={(e) => patch('routine', r.id, { lastDone: e.target.checked ? td : null })}
                    aria-label={r.title}
                  />
                </label>
                <span className="grow">{r.title}</span>
                <button type="button" className="iconbtn" aria-label={`Remove ${r.title}`} onClick={() => remove('routine', r.id)}>
                  <Icon n="x" s={14} />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Empty>A short checklist that resets every morning. Add the steps that start your day.</Empty>
      )}
      <AddForm id="routine-add" placeholder="Add a step" onAdd={(title) => add('routine', { title, lastDone: null, createdAt: Date.now() })} />
    </section>
  )
}
