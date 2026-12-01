import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { quarterNow, today } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import { getState, openModal, resetForTests } from '../../lib/store'
import type { ModalState, Project, Task } from '../../lib/types'
import { deleteProject, deleteTask, saveTask } from './actions'
import { ModalHost } from './ModalHost'
import { blockerChoices, formFor, parseTags } from './taskForm'

/** The open dialog as static HTML. */
const render = (modal?: ModalState): string => {
  if (modal) openModal(modal)
  return renderToStaticMarkup(createElement(ModalHost))
}

const task = (id: string, o: Partial<Task> = {}): Task => ({ ...newTask({ title: id, createdAt: 1 }), id, ...o })
const project = (id: string, o: Partial<Project> = {}): Project => ({ id, name: id, color: 'sky', createdAt: 1, ...o })
const saved = (id: string): Task | undefined => getState().tasks.find((t) => t.id === id)

beforeEach(() => resetForTests())

describe('ModalHost', () => {
  it('renders nothing until a dialog is opened', () => {
    expect(render()).toBe('')
  })

  it('opens a blank task dialog, filed under the project it was opened from', () => {
    resetForTests({ projects: [project('p2', { name: 'Fitness', createdAt: 2 }), project('p1', { name: 'Portfolio' })] })
    const html = render({ type: 'task', projectId: 'p2' })
    expect(html).toContain('<div class="modal" role="dialog" aria-modal="true" aria-label="New task">')
    expect(html).toContain('<form class="form dlg">')
    expect(html).toContain('<label class="dlg-main">Task name<input id="task-title" type="text" maxLength="140" required="" value=""/></label>')
    expect(html).toContain(
      '<label class="dlg-row"><span class="dlg-k">Project</span><span class="sel"><select id="task-project" class="field"><option value="">No project</option><option value="p1">Portfolio</option><option value="p2" selected="">Fitness</option></select></span></label>',
    )
    expect(html).toContain('<label class="dlg-row"><span class="dlg-k">Due date</span><input id="task-due" type="date" value=""/></label>')
    // status and priority are pills tinted by the chosen value
    expect(html).toContain(
      '<span class="sel" data-tone="gray"><select id="task-status" class="field"><option value="todo" selected="">Not started</option><option value="doing">In progress</option><option value="done">Done</option></select></span>',
    )
    expect(html).toContain(
      '<span class="sel" data-tone="none"><select id="task-priority" class="field"><option value="" selected="">None</option><option value="high">High</option><option value="med">Medium</option><option value="low">Low</option></select></span>',
    )
    expect(html).toContain('<label>Tags, separated by commas<input id="task-tags" type="text" placeholder="Design, Research" value=""/></label>')
    expect(html).toContain('<label>Notes<textarea id="task-notes" maxLength="2000"></textarea></label>')
    expect(html).not.toContain('Blocked by')
    expect(html).not.toContain('Delete')
    expect(html).toContain('<button type="button" class="btn ghost">Cancel</button><button type="submit" class="btn pri">Add task</button>')
  })

  it('opens an existing task with its values, a Delete button and its possible blockers', () => {
    resetForTests({
      tasks: [
        task('t1', { title: 'Write copy', status: 'doing', priority: 'high', due: '2026-12-01', tags: ['Design', 'Web'], blockedBy: ['t3'], notes: 'Keep it short' }),
        task('t2', { title: 'Open one', createdAt: 2 }),
        task('t3', { title: 'Finished blocker', status: 'done', createdAt: 3 }),
        task('t4', { title: 'Finished other', status: 'done', createdAt: 4 }),
      ],
    })
    const html = render({ type: 'task', id: 't1' })
    expect(html).toContain('aria-label="Edit task"')
    expect(html).toContain('id="task-title" type="text" maxLength="140" required="" value="Write copy"')
    expect(html).toContain('id="task-due" type="date" value="2026-12-01"')
    expect(html).toContain('<span class="sel" data-tone="blue"><select id="task-status" class="field">')
    expect(html).toContain('<option value="doing" selected="">In progress</option>')
    expect(html).toContain('<span class="sel" data-tone="red"><select id="task-priority" class="field">')
    expect(html).toContain('<option value="high" selected="">High</option>')
    expect(html).toContain('id="task-tags" type="text" placeholder="Design, Research" value="Design, Web"')
    expect(html).toContain('<textarea id="task-notes" maxLength="2000">Keep it short</textarea>')
    expect(html).toContain(
      '<div class="lab">Blocked by<div class="picks" role="group" aria-label="Blocked by">' +
        '<label><input type="checkbox" class="ck"/>Open one</label>' +
        '<label><input type="checkbox" class="ck" checked=""/>Finished blocker</label></div></div>',
    )
    expect(html).toContain('Delete</button>')
    expect(html).toContain('<button type="submit" class="btn pri">Save task</button>')
  })

  it('opens the habit and project dialogs', () => {
    resetForTests({ habits: [{ id: 'h1', name: 'Read', color: 'violet', createdAt: 1, log: {} }], projects: [project('p1', { name: 'Portfolio' })] })
    const newHabit = render({ type: 'habit' })
    expect(newHabit).toContain('aria-label="New habit"')
    expect(newHabit).toContain('<label class="dlg-main">Habit<input id="habit-name" type="text" maxLength="80" required="" placeholder="Drink 2 L of water" value=""/></label>')
    // one habit exists, so the next colour in the palette is offered
    expect(newHabit).toContain('<button type="button" class="swatch c-amber" aria-pressed="true" aria-label="amber"></button>')
    expect(newHabit).toContain('<button type="submit" class="btn pri">Add habit</button>')
    expect(newHabit).not.toContain('Delete')

    const editHabit = render({ type: 'habit', id: 'h1' })
    expect(editHabit).toContain('aria-label="Edit habit"')
    expect(editHabit).toContain('placeholder="Drink 2 L of water" value="Read"')
    expect(editHabit).toContain('<button type="button" class="swatch c-violet" aria-pressed="true" aria-label="violet"></button>')
    expect(editHabit).not.toContain('Deleting a project')
    expect(editHabit).toContain('<button type="submit" class="btn pri">Save</button>')

    const newProject = render({ type: 'project' })
    expect(newProject).toContain('aria-label="New project"')
    expect(newProject).toContain('<label class="dlg-main">Project name<input id="project-name" type="text" maxLength="80" required="" placeholder="Portfolio website" value=""/></label>')
    expect(newProject).toContain('<button type="submit" class="btn pri">Add project</button>')
    expect(newProject).not.toContain('Deleting a project')

    const editProject = render({ type: 'project', id: 'p1' })
    expect(editProject).toContain('aria-label="Edit project"')
    expect(editProject).toContain('<span>Deleting a project keeps its tasks and moves them to “No project”.</span></p>')
    expect(editProject).toContain('<p class="dlg-note">')
    expect(editProject).toContain('Delete</button>')
  })

  it('opens the goal and reminder dialogs', () => {
    const year = new Date().getFullYear()
    const goal = render({ type: 'goal' })
    expect(goal).toContain('aria-label="New goal"')
    expect(goal).toContain('<label class="dlg-main">Goal<input id="goal-title" type="text" maxLength="140" required="" placeholder="Run 5 km without stopping" value=""/></label>')
    const names = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec']
    const options = names.map((n, i) => `<option value="${i + 1}"${i + 1 === quarterNow() ? ' selected=""' : ''}>Q${i + 1} ${year} (${n})</option>`)
    expect(goal).toContain(
      `<label class="dlg-row"><span class="dlg-k">Quarter</span><span class="sel"><select id="goal-q" class="field">${options.join('')}</select></span></label>`,
    )
    expect(goal).toContain('<button type="submit" class="btn pri">Add goal</button>')

    const event = render({ type: 'event' })
    expect(event).toContain('aria-label="New reminder"')
    expect(event).toContain('<label class="dlg-main">What<input id="event-title" type="text" maxLength="140" required="" placeholder="Dentist at 15:00" value=""/></label>')
    expect(event).toContain(`<label class="dlg-row"><span class="dlg-k">When</span><input id="event-date" type="date" required="" value="${today()}"/></label>`)
    expect(event).toContain('<button type="submit" class="btn pri">Add reminder</button>')
  })
})

describe('task form', () => {
  it('offers open tasks and already selected ones as blockers, never the task itself', () => {
    const tasks = [task('a', { createdAt: 3 }), task('b', { createdAt: 1, status: 'done' }), task('c', { createdAt: 2, status: 'done' }), task('me')]
    expect(blockerChoices(tasks, 'me', []).map((t) => t.id)).toEqual(['a'])
    expect(blockerChoices(tasks, 'me', ['c']).map((t) => t.id)).toEqual(['c', 'a'])
    expect(blockerChoices(tasks, undefined, []).map((t) => t.id)).toEqual(['me', 'a'])
  })

  it('reads tags from a comma-separated line, at most eight', () => {
    expect(parseTags(' Design ,, Research,')).toEqual(['Design', 'Research'])
    expect(parseTags('1,2,3,4,5,6,7,8,9,10')).toHaveLength(8)
    expect(parseTags('')).toEqual([])
  })

  it('adds a new task', () => {
    const form = { ...formFor(undefined, 'p1'), title: '  Ship it  ', tagsText: 'Launch', priority: 'med' as const }
    expect(saveTask(form)).toBe(true)
    const [t] = getState().tasks
    expect(t).toMatchObject({ title: 'Ship it', projectId: 'p1', status: 'todo', priority: 'med', due: null, tags: ['Launch'], blockedBy: [], notes: '', doneAt: null })
    expect(t.createdAt).toBeGreaterThan(0)
  })

  it('does not save a task without a name', () => {
    expect(saveTask({ ...formFor(undefined), title: '   ' })).toBe(false)
    expect(getState().tasks).toEqual([])
  })

  it('saves over an example task, making it the user’s own and stamping when it was done', () => {
    resetForTests({ tasks: [task('t1', { example: true, projectId: 'p1', priority: 'high', due: '2026-12-01', tags: ['Old'] })] })
    const existing = saved('t1')!
    expect(saveTask({ ...formFor(existing), projectId: '', priority: '', due: '', tagsText: 'New, Tags', status: 'done' }, existing)).toBe(true)
    expect(saved('t1')).toMatchObject({ example: false, projectId: null, priority: null, due: null, tags: ['New', 'Tags'], status: 'done', createdAt: 1 })
    const doneAt = saved('t1')!.doneAt
    expect(doneAt).toBeGreaterThan(0)

    // saving again keeps the first completion time; reopening clears it
    expect(saveTask(formFor(saved('t1')), saved('t1'))).toBe(true)
    expect(saved('t1')!.doneAt).toBe(doneAt)
    saveTask({ ...formFor(saved('t1')), status: 'doing' }, saved('t1'))
    expect(saved('t1')!.doneAt).toBeNull()
  })

  it('deleting a task unblocks the tasks that waited on it', () => {
    resetForTests({ tasks: [task('t1'), task('t2', { blockedBy: ['t1', 't3'] }), task('t3', { blockedBy: ['t1'] })] })
    deleteTask('t1')
    expect(getState().tasks.map((t) => t.id)).toEqual(['t2', 't3'])
    expect(saved('t2')!.blockedBy).toEqual(['t3'])
    expect(saved('t3')!.blockedBy).toEqual([])
  })

  it('deleting a project keeps its tasks and moves them to “No project”', () => {
    resetForTests({ projects: [project('p1'), project('p2')], tasks: [task('t1', { projectId: 'p1' }), task('t2', { projectId: 'p2' }), task('t3')] })
    deleteProject('p1')
    expect(getState().projects.map((p) => p.id)).toEqual(['p2'])
    expect(getState().tasks.map((t) => t.projectId)).toEqual([null, 'p2', null])
  })
})
