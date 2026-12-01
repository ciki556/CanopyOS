/**
 * One task as a card, in the style of the reference's event cards: a colour bar on the left (the project's
 * colour), the title, a "more" button, then a line of details (due date, project, tags, what blocks it) and
 * the status and priority as small pill menus. Used on Home and in Projects.
 */
import { tagTone } from '../lib/constants'
import { dueInfo, findById, setStatus } from '../lib/selectors'
import { openModal, useStore } from '../lib/store'
import type { Task } from '../lib/types'
import { Icon } from './Icon'
import { Pill } from './Panel'
import { PrioSel, StatusSel } from './TaskBits'

export function TaskCard({ t, showProject = true }: { t: Task; showProject?: boolean }) {
  const s = useStore()
  const project = findById(s.projects, t.projectId)
  const due = dueInfo(t)
  const done = t.status === 'done'
  const blockers = (t.blockedBy ?? []).map((id) => findById(s.tasks, id)).filter((b): b is Task => !!b && b.status !== 'done')
  return (
    <article className={`task-card bar-l c-${project?.color ?? 'stone'}${done ? ' done' : ''}`}>
      <div className="tc-top">
        <label className="hit">
          <input
            type="checkbox"
            className="ck lg"
            checked={done}
            onChange={(e) => setStatus(t, e.target.checked ? 'done' : 'todo')}
            aria-label={`Done: ${t.title}`}
          />
        </label>
        <button type="button" className="linkish tc-title" onClick={() => openModal({ type: 'task', id: t.id })}>
          {t.title}
        </button>
        <button type="button" className="iconbtn" aria-label={`Edit ${t.title}`} onClick={() => openModal({ type: 'task', id: t.id })}>
          <Icon n="more" s={18} />
        </button>
      </div>
      {(t.tags ?? []).length || blockers.length ? (
        <div className="tc-chips">
          {blockers.length ? <Pill tone="red">{`Blocked by ${blockers.map((b) => b.title).join(', ')}`}</Pill> : null}
          {(t.tags ?? []).map((g, i) => (
            <Pill key={`${g}-${i}`} tone={tagTone(g)}>
              {g}
            </Pill>
          ))}
        </div>
      ) : null}
      <div className="tc-foot">
        <div className="meta">
          <span className={due ? `due ${due.tone}` : ''} title={due?.full}>
            <Icon n="clock" s={14} />
            {due ? due.label : 'No date'}
          </span>
          {showProject ? (
            <span>
              <Icon n="list" s={14} />
              {project?.name ?? 'No project'}
            </span>
          ) : null}
        </div>
        <div className="tc-sel">
          <StatusSel t={t} />
          <PrioSel t={t} />
        </div>
      </div>
    </article>
  )
}
