/** The task dialog's fields and the rules for filling them, kept apart from its markup. */
import { sorted } from '../../lib/selectors'
import type { ID, Priority, Task, TaskStatus } from '../../lib/types'

/** What the dialog's controls hold; '' stands for "nothing chosen". */
export interface TaskForm {
  title: string
  projectId: ID | ''
  status: TaskStatus
  priority: Priority | ''
  due: string
  /** the tags as typed: "Design, Research" */
  tagsText: string
  blockedBy: ID[]
  notes: string
}

const MAX_TAGS = 8

/** The form for an existing task, or a blank one (optionally filed under a project). */
export const formFor = (task: Task | undefined, projectId?: ID): TaskForm =>
  task
    ? {
        title: task.title,
        projectId: task.projectId ?? '',
        status: task.status,
        priority: task.priority ?? '',
        due: task.due ?? '',
        tagsText: (task.tags ?? []).join(', '),
        blockedBy: [...(task.blockedBy ?? [])],
        notes: task.notes ?? '',
      }
    : { title: '', projectId: projectId ?? '', status: 'todo', priority: '', due: '', tagsText: '', blockedBy: [], notes: '' }

/** Tasks offered under "Blocked by": every other task that is still open, plus any already selected. */
export const blockerChoices = (tasks: readonly Task[], selfId: ID | undefined, selected: readonly ID[]): Task[] =>
  sorted(tasks.filter((t) => t.id !== selfId && (t.status !== 'done' || selected.includes(t.id))))

export const parseTags = (text: string): string[] =>
  [...new Set(text.split(',').map((tag) => tag.trim()).filter(Boolean))].slice(0, MAX_TAGS)
