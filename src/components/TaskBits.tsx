/** Small task and habit controls shared by Home, Projects and the board. */
import type { ReactNode, SelectHTMLAttributes } from 'react'
import { PRIORITY, PRIORITY_KEYS, STATUS, STATUS_KEYS } from '../lib/constants'
import { dueInfo, setStatus, streak } from '../lib/selectors'
import { openModal, patch } from '../lib/store'
import type { Habit, Priority, Project, Task, TaskStatus } from '../lib/types'
import { Icon } from './Icon'

/**
 * A status or priority menu drawn as a small tag: the tag shows the current choice, and a real `<select>`
 * lies invisibly on top of it, so a tap opens the phone's own picker. The select keeps a 16px font (iOS never
 * zooms in) and a 44px tall tap area while the tag itself stays small.
 */
function TagMenu({ tone, label, children, ...rest }: { tone: string; label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="tagmenu">
      <span className={`tagmenu-face t-${tone}`} aria-hidden="true">
        {label}
        <Icon n="down" s={12} />
      </span>
      <select className="pillsel" {...rest}>
        {children}
      </select>
    </span>
  )
}

/** Status as a pill-shaped dropdown. */
export function StatusSel({ t }: { t: Task }) {
  return (
    <TagMenu
      tone={STATUS[t.status].tone}
      label={STATUS[t.status].label}
      value={t.status}
      aria-label={`Status of ${t.title}`}
      onChange={(e) => setStatus(t, e.target.value as TaskStatus)}
    >
      {STATUS_KEYS.map((k) => (
        <option key={k} value={k}>
          {STATUS[k].label}
        </option>
      ))}
    </TagMenu>
  )
}

/** Priority as a pill-shaped dropdown. */
export function PrioSel({ t }: { t: Task }) {
  return (
    <TagMenu
      tone={t.priority ? PRIORITY[t.priority].tone : 'none'}
      label={t.priority ? PRIORITY[t.priority].label : 'Priority'}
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
    </TagMenu>
  )
}

/** Due date as text ("Today", "2d late", "Dec 4"); clicking opens the task editor. */
export function DueCell({ t }: { t: Task }) {
  const d = dueInfo(t)
  return (
    <button
      className={`linkish num due due-cell ${d ? d.tone : ''}`}
      title={d ? d.full : 'Set a due date'}
      onClick={() => openModal({ type: 'task', id: t.id })}
    >
      {d ? d.label : <span className="muted">{t.status === 'done' ? '–' : 'Add date'}</span>}
    </button>
  )
}

export function ProjTag({ p }: { p: Project | undefined }) {
  if (!p)
    return (
      <span className="proj c-stone">
        <i className="dotc" />
        <span>No project</span>
      </span>
    )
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
