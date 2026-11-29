/** What the dialogs write to the store when a row is saved or deleted. */
import { newTask } from '../../lib/selectors'
import { add, getState, patch, remove } from '../../lib/store'
import type { ID, Task } from '../../lib/types'
import { parseTags, type TaskForm } from './taskForm'

/**
 * Saves the form as a new task, or over `existing`. Returns false (saving nothing) when the name is blank.
 * Saving over an example row makes it the user's own.
 */
export function saveTask(form: TaskForm, existing?: Task): boolean {
  const title = form.title.trim()
  if (!title) return false
  const data = {
    title,
    projectId: form.projectId || null,
    status: form.status,
    priority: form.priority || null,
    due: form.due || null,
    tags: parseTags(form.tagsText),
    blockedBy: form.blockedBy,
    notes: form.notes,
  }
  const done = data.status === 'done'
  if (existing) patch('tasks', existing.id, { ...data, doneAt: done ? (existing.doneAt ?? Date.now()) : null, example: false })
  else add('tasks', newTask({ ...data, doneAt: done ? Date.now() : null }))
  return true
}

/** Deletes a task and takes it out of every other task's "Blocked by". */
export function deleteTask(id: ID): void {
  for (const t of getState().tasks) {
    if (t.blockedBy?.includes(id)) patch('tasks', t.id, { blockedBy: t.blockedBy.filter((x) => x !== id) })
  }
  remove('tasks', id)
}

/** Deletes a project. Its tasks are kept and move to "No project". */
export function deleteProject(id: ID): void {
  for (const t of getState().tasks) {
    if (t.projectId === id) patch('tasks', t.id, { projectId: null })
  }
  remove('projects', id)
}
