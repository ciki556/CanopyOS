/** Small task and habit controls shared by Home, Projects and the board. */
import { PRIORITY, PRIORITY_KEYS, STATUS, STATUS_KEYS } from '../lib/constants'
import { dueInfo, setStatus, streak } from '../lib/selectors'
import { openModal, patch } from '../lib/store'
import type { Habit, Priority, Project, Task, TaskStatus } from '../lib/types'
import { Icon } from './Icon'

/** Status as a pill-shaped dropdown. */
export function StatusSel({ t }: { t: Task }) {
  return (
    <select
      className={`pillsel t-${STATUS[t.status].tone}`}
      value={t.status}
      aria-label={`Status of ${t.title}`}
      onChange={(e) => setStatus(t, e.target.value as TaskStatus)}
    >
      {STATUS_KEYS.map((k) => (
        <option key={k} value={k}>
          {STATUS[k].label}
        </option>
      ))}
    </select>
  )
}

/** Priority as a pill-shaped dropdown. */
export function PrioSel({ t }: { t: Task }) {
  return (
    <select
      className={`pillsel t-${t.priority ? PRIORITY[t.priority].tone : 'none'}`}
      value={t.priority ?? ''}
      aria-label={`Priority of ${t.title}`}
      onChange={(e) => patch('tasks', t.id, { priority: (e.target.value || null) as Priority | null })}
    >
      <option value="">None</option>
      {PRIORITY_KEYS.map((k) => (
        <option key={k} value={k}>
          {PRIORITY[k].label}
        </option>
      ))}
    </select>
  )
}

/** Due date as text ("Today", "2d late", "Dec 4"); clicking opens the task editor. */
export function DueCell({ t }: { t: Task }) {
  const d = dueInfo(t)
  return (
    <button
      className={`linkish num due ${d ? d.tone : ''}`}
      style={{ fontWeight: 400, fontSize: 12.5 }}
      title={d ? d.full : 'Set a due date'}
      onClick={() => openModal({ type: 'task', id: t.id })}
    >
      {d ? d.label : <span className="muted">{t.status === 'done' ? '–' : 'Add date'}</span>}
    </button>
  )
}

export function ProjTag({ p }: { p: Project | undefined }) {
  if (!p) return <span className="muted">No project</span>
  return (
    <span className={`proj c-${p.color}`}>
      <i className="dotc" />
      <span>{p.name}</span>
    </span>
  )
}

/** Flame + current streak length for a habit. */
export function StreakBadge({ h }: { h: Habit }) {
  const n = streak(h)
  return (
    <span className={`streak num${n ? '' : ' zero'}`} title={`${n}-day streak`}>
      <Icon n="flame" s={13} />
      {n}
    </span>
  )
}
