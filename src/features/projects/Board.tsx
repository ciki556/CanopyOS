/** The "Board" tab: three lanes by status. Cards move by drag-and-drop or with the status dropdown on each card. */
import { useState, type DragEvent } from 'react'
import { Pill } from '../../components/Panel'
import { ProjTag, StatusSel } from '../../components/TaskBits'
import { PRIORITY, STATUS, STATUS_KEYS } from '../../lib/constants'
import { dueInfo, findById, setStatus, sortDue } from '../../lib/selectors'
import { openModal, useStore } from '../../lib/store'
import type { Task, TaskStatus } from '../../lib/types'

/** The Done lane shows only the most recently finished tasks. */
const DONE_LIMIT = 30

function Card({ t }: { t: Task }) {
  const s = useStore()
  const due = dueInfo(t)
  const blocked = (t.blockedBy ?? []).some((id) => {
    const blocker = findById(s.tasks, id)
    return !!blocker && blocker.status !== 'done'
  })
  const dragStart = (e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData('text/plain', t.id)
    e.dataTransfer.effectAllowed = 'move'
  }
  return (
    <article className="kard" draggable onDragStart={dragStart}>
      <button className="linkish" onClick={() => openModal({ type: 'task', id: t.id })}>
        {t.title}
      </button>
      <div className="kard-meta">
        <ProjTag p={findById(s.projects, t.projectId)} />
        {due ? <span className={`num due ${due.tone}`}>{due.label}</span> : null}
      </div>
      <div className="kard-meta">
        {t.priority ? <Pill tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Pill> : null}
        {blocked ? <Pill tone="red">Blocked</Pill> : null}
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
              <span className="num muted">{inLane.length}</span>
            </div>
            {list.map((t) => (
              <Card key={t.id} t={t} />
            ))}
            {!list.length ? <p className="empty">{k === 'done' && hideDone ? 'Done tasks are hidden.' : 'Drag a task here.'}</p> : null}
          </section>
        )
      })}
    </div>
  )
}
