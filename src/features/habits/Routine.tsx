import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty, Panel } from '../../components/Panel'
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
    <Panel
      label="Morning-Routine"
      aside={
        items.length ? (
          <span className="num">
            {done}/{items.length}
          </span>
        ) : (
          <Icon n="sun" s={14} />
        )
      }
    >
      {items.length ? (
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
              <button className="iconbtn" aria-label={`Remove ${r.title}`} onClick={() => remove('routine', r.id)}>
                <Icon n="x" s={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>A short checklist that resets every morning. Add the steps that start your day.</Empty>
      )}
      <AddForm id="routine-add" placeholder="Add a step" onAdd={(title) => add('routine', { title, lastDone: null, createdAt: Date.now() })} />
    </Panel>
  )
}
