import { useState, type FormEvent } from 'react'
import { Modal, ModalFooter } from '../../components/Modal'
import { PRIORITY, PRIORITY_KEYS, STATUS, STATUS_KEYS } from '../../lib/constants'
import { findById, sorted } from '../../lib/selectors'
import { closeModal, useStore } from '../../lib/store'
import type { ID, Priority, TaskStatus } from '../../lib/types'
import { deleteTask, saveTask } from './actions'
import { blockerChoices, formFor, type TaskForm } from './taskForm'

/** Add a task, or edit / delete the one with `id`. A new task can start out filed under `projectId`. */
export function TaskModal({ id, projectId }: { id?: ID; projectId?: ID }) {
  const s = useStore()
  const existing = findById(s.tasks, id)
  const [f, setF] = useState<TaskForm>(() => formFor(existing, projectId))
  const set = <K extends keyof TaskForm>(key: K, value: TaskForm[K]) => setF((cur) => ({ ...cur, [key]: value }))
  const others = blockerChoices(s.tasks, existing?.id, f.blockedBy)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (saveTask(f, existing)) closeModal()
  }
  const del = () => {
    if (existing) deleteTask(existing.id)
    closeModal()
  }

  return (
    <Modal title={existing ? 'Edit task' : 'New task'} onClose={closeModal}>
      <form className="form dlg" onSubmit={save}>
        <label className="dlg-main">
          Task name
          <input id="task-title" type="text" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={140} required />
        </label>
        <div className="dlg-group">
          <label className="dlg-row">
            <span className="dlg-k">Project</span>
            <span className="sel">
              <select id="task-project" className="field" value={f.projectId} onChange={(e) => set('projectId', e.target.value)}>
                <option value="">No project</option>
                {sorted(s.projects).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="dlg-row">
            <span className="dlg-k">Due date</span>
            <input id="task-due" type="date" value={f.due} onChange={(e) => set('due', e.target.value)} />
          </label>
          <label className="dlg-row">
            <span className="dlg-k">Status</span>
            <span className="sel" data-tone={STATUS[f.status].tone}>
              <select id="task-status" className="field" value={f.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
                {STATUS_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {STATUS[k].label}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="dlg-row">
            <span className="dlg-k">Priority</span>
            <span className="sel" data-tone={f.priority ? PRIORITY[f.priority].tone : 'none'}>
              <select id="task-priority" className="field" value={f.priority} onChange={(e) => set('priority', e.target.value as Priority | '')}>
                <option value="">None</option>
                {PRIORITY_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {PRIORITY[k].label}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>
        <label>
          Tags, separated by commas
          <input id="task-tags" type="text" value={f.tagsText} onChange={(e) => set('tagsText', e.target.value)} placeholder="Design, Research" />
        </label>
        {others.length ? (
          <div className="lab">
            Blocked by
            <div className="picks" role="group" aria-label="Blocked by">
              {others.map((t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    className="ck"
                    checked={f.blockedBy.includes(t.id)}
                    onChange={(e) => set('blockedBy', e.target.checked ? [...f.blockedBy, t.id] : f.blockedBy.filter((x) => x !== t.id))}
                  />
                  {t.title}
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <label>
          Notes
          <textarea id="task-notes" value={f.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} />
        </label>
        <ModalFooter cta={existing ? 'Save task' : 'Add task'} onCancel={closeModal} onDelete={existing ? del : null} />
      </form>
    </Modal>
  )
}
