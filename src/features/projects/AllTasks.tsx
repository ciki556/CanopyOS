/** The "All" tab: every task as a card with its project, open ones first (soonest due first), then the finished ones. */
import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { TaskCard } from '../../components/TaskCard'
import { sortDue } from '../../lib/selectors'
import { useStore } from '../../lib/store'
import type { Task } from '../../lib/types'

function Section({ title, tasks }: { title: string; tasks: Task[] }) {
  if (!tasks.length) return null
  return (
    <section className="pv-all">
      <div className="sec-head">
        <h2>{title}</h2>
        <span className="link num">{tasks.length}</span>
      </div>
      <div className="task-list">
        {tasks.map((t) => (
          <TaskCard key={t.id} t={t} />
        ))}
      </div>
    </section>
  )
}

export function AllTasks({ hideDone }: { hideDone: boolean }) {
  const s = useStore()
  const tasks = s.tasks.filter((t) => !hideDone || t.status !== 'done').sort(sortDue)
  if (!tasks.length) {
    return (
      <div className="pv-empty">
        <span className="pv-empty-ic">
          <Icon n="list" s={22} />
        </span>
        <Empty>No tasks to show. Add one with “New task”.</Empty>
      </div>
    )
  }
  return (
    <div className="pv-groups">
      <Section title="Open" tasks={tasks.filter((t) => t.status !== 'done')} />
      <Section title="Done" tasks={tasks.filter((t) => t.status === 'done')} />
    </div>
  )
}
