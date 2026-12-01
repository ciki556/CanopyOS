/** The "By project" tab: one collapsible section of task cards per project, then the tasks without one. */
import { useState } from 'react'
import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { TaskCard } from '../../components/TaskCard'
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
    <section className={`pg c-${project ? project.color : 'stone'}`}>
      <div className="pg-head">
        <i className="dotc" />
        <h2 className="pg-name">
          {project ? (
            <button type="button" className="linkish" onClick={() => openModal({ type: 'project', id: project.id })}>
              {project.name}
            </button>
          ) : (
            'No project'
          )}
        </h2>
        <span className="pg-count num">{tasks.length}</span>
        <button type="button" className="pg-fold" aria-expanded={open} aria-label={(open ? 'Collapse ' : 'Expand ') + name} onClick={() => setOpen(!open)}>
          <span className={'round-btn sm' + (open ? '' : ' shut')}>
            <Icon n="down" s={16} />
          </span>
        </button>
      </div>
      <div className="pg-progress">
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} />
        </div>
        <span className="num">
          {done} of {tasks.length} done
        </span>
      </div>
      {open ? (
        <>
          {shown.length ? (
            <div className="task-list">
              {shown.map((t) => (
                <TaskCard key={t.id} t={t} showProject={false} />
              ))}
            </div>
          ) : (
            <p className="empty pg-empty">{tasks.length ? 'Everything here is done.' : 'No tasks yet. Add the first one below.'}</p>
          )}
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
    return (
      <div className="pv-empty">
        <span className="pv-empty-ic">
          <Icon n="target" s={22} />
        </span>
        <Empty>No projects yet. Create one with “New project”, then break it into tasks with a status, due date and priority.</Empty>
      </div>
    )
  }
  return (
    <div className="pv-groups">
      {projects.map((p) => (
        <Group key={p.id} project={p} tasks={tasks.filter((t) => t.projectId === p.id)} hideDone={hideDone} />
      ))}
      {loose.length || !projects.length ? <Group key="none" project={null} tasks={loose} hideDone={hideDone} /> : null}
    </div>
  )
}
