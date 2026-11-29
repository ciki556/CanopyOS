/** The "By project" tab: one collapsible group of tasks per project, then the tasks without one. */
import { useState } from 'react'
import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { TaskTable } from '../../components/TaskTable'
import { newTask, sortDue, sorted } from '../../lib/selectors'
import { add, openModal, useStore } from '../../lib/store'
import type { Project, Task } from '../../lib/types'
import { countStatus, isLoose } from './logic'

interface GroupProps {
  /** null for the "No project" group */
  project: Project | null
  tasks: Task[]
  hideDone: boolean
}

function Group({ project, tasks, hideDone }: GroupProps) {
  const [open, setOpen] = useState(true)
  const shown = hideDone ? tasks.filter((t) => t.status !== 'done') : tasks
  const done = countStatus(tasks, 'done')
  const name = project ? project.name : 'No project'
  return (
    <section className="group">
      <div className="group-h">
        <button className="iconbtn" aria-expanded={open} aria-label={(open ? 'Collapse ' : 'Expand ') + name} onClick={() => setOpen(!open)}>
          <span className={'chev' + (open ? '' : ' shut')}>
            <Icon n="down" s={15} />
          </span>
        </button>
        <h3 className={project ? `c-${project.color}` : undefined}>
          <i className="dotc" />
          {project ? (
            <button className="linkish" style={{ fontWeight: 600 }} onClick={() => openModal({ type: 'project', id: project.id })}>
              {project.name}
            </button>
          ) : (
            'No project'
          )}
        </h3>
        <span className="count num">{tasks.length}</span>
      </div>
      {open ? (
        <>
          {shown.length ? (
            <TaskTable tasks={shown} />
          ) : (
            <p className="empty" style={{ paddingLeft: 36 }}>
              {tasks.length ? 'Everything here is done.' : 'No tasks yet. Add the first one below.'}
            </p>
          )}
          <div className="complete">
            <span>COMPLETE</span>
            <b className="num">
              {done}/{tasks.length}
            </b>
            <div className="bar moss">
              <i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
            </div>
          </div>
          <AddForm
            id={`task-add-${project ? project.id : 'none'}`}
            placeholder={'New task' + (project ? ` in ${project.name}` : '')}
            onAdd={(title) => add('tasks', newTask({ title, projectId: project ? project.id : null }))}
          />
        </>
      ) : null}
    </section>
  )
}

export function ByProject({ hideDone }: { hideDone: boolean }) {
  const s = useStore()
  const projects = sorted(s.projects)
  const tasks = [...s.tasks].sort(sortDue)
  const loose = tasks.filter((t) => isLoose(s.projects, t))
  if (!projects.length && !tasks.length) {
    return <Empty>No projects yet. Create one with “New project”, then break it into tasks with a status, due date and priority.</Empty>
  }
  return (
    <div className="col" style={{ gap: 26 }}>
      {projects.map((p) => (
        <Group key={p.id} project={p} tasks={tasks.filter((t) => t.projectId === p.id)} hideDone={hideDone} />
      ))}
      {loose.length || !projects.length ? <Group key="none" project={null} tasks={loose} hideDone={hideDone} /> : null}
    </div>
  )
}
