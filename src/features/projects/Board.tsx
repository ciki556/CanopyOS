/**
 * The "Board" tab: three lanes by status. On a phone the lanes sit side by side in a strip that scrolls
 * sideways (one lane at a time, snapping); on wider screens all three show at once. Cards move by
 * drag-and-drop (mouse) or with the status menu on each card (touch).
 */
import { useState, type DragEvent } from 'react'
import { Icon } from '../../components/Icon'
import { Pill } from '../../components/Panel'
import { StatusSel } from '../../components/TaskBits'
import { PRIORITY, STATUS, STATUS_KEYS } from '../../lib/constants'
import { dueInfo, findById, setStatus, sortDue } from '../../lib/selectors'
import { openModal, useStore } from '../../lib/store'
import type { Task, TaskStatus } from '../../lib/types'

/** The Done lane shows only the most recently finished tasks. */
const DONE_LIMIT = 30

/** A compact task card: colour bar in the project's colour, title, chips for project, priority and blocked, then due date and status menu. */
function Card({ t }: { t: Task }) {
  const s = useStore()
  const project = findById(s.projects, t.projectId)
  const due = dueInfo(t)
  const blocked = (t.blockedBy ?? []).some((id) => {
    const blocker = findById(s.tasks, id)
    return !!blocker && blocker.status !== 'done'
  })
  const dragStart = (e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData('text/plain', t.id)
    e.dataTransfer.effectAllowed = 'move'
  }
  const edit = () => openModal({ type: 'task', id: t.id })
  return (
    <article className={`kard bar-l c-${project ? project.color : 'stone'}${t.status === 'done' ? ' done' : ''}`} draggable onDragStart={dragStart}>
      <div className="kard-top">
        <button type="button" className="linkish kard-title" onClick={edit}>
          {t.title}
        </button>
        <button type="button" className="iconbtn" aria-label={`Edit ${t.title}`} onClick={edit}>
          <Icon n="more" s={18} />
        </button>
      </div>
      {project || t.priority || blocked ? (
        <div className="kard-chips">
          {project ? (
            <span className={`pill kard-proj c-${project.color}`} title={project.name}>
              <i className="dotc" />
              <span>{project.name}</span>
            </span>
          ) : null}
          {t.priority ? <Pill tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Pill> : null}
          {blocked ? <Pill tone="red">Blocked</Pill> : null}
        </div>
      ) : null}
      <div className="kard-foot">
        <span className={['meta', due && 'due', due?.tone].filter(Boolean).join(' ')} title={due?.full}>
          <Icon n="clock" s={14} />
          {due ? due.label : 'No date'}
        </span>
        <StatusSel t={t} />
      </div>
    </article>
  )
}

export function Board({ hideDone }: { hideDone: boolean }) {
  const s = useStore()
  const [over, setOver] = useState<TaskStatus | null>(null)
  const tasks = [...s.tasks].sort(sortDue)

  const drop = (e: DragEvent<HTMLElement>, status: TaskStatus) => {
    e.preventDefault()
    setOver(null)
    const t = findById(s.tasks, e.dataTransfer.getData('text/plain'))
    if (t && t.status !== status) setStatus(t, status)
  }

  return (
    <div className="board">
      {STATUS_KEYS.map((k) => {
        const inLane = tasks.filter((t) => t.status === k)
        const list =
          k === 'done' ? [...inLane].sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)).slice(0, hideDone ? 0 : DONE_LIMIT) : inLane
        return (
          <section
            key={k}
            className={'lane' + (over === k ? ' over' : '')}
            aria-label={STATUS[k].label}
            onDragOver={(e) => {
              e.preventDefault()
              if (over !== k) setOver(k)
            }}
            onDragLeave={(e) => {
              // Moving between a lane's own cards also fires dragleave; only clear when the pointer leaves the lane.
              if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setOver(null)
            }}
            onDrop={(e) => drop(e, k)}
          >
            <div className="lane-h">
              <Pill tone={STATUS[k].tone} dot>
                {STATUS[k].label}
              </Pill>
              <span className="lane-n num">{inLane.length}</span>
            </div>
            {list.map((t) => (
              <Card key={t.id} t={t} />
            ))}
            {!list.length ? <p className="empty lane-empty">{k === 'done' && hideDone ? 'Done tasks are hidden.' : 'Drag a task here.'}</p> : null}
          </section>
        )
      })}
    </div>
  )
}
