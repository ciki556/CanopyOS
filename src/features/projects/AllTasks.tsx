/** The "All" tab: every task in one table with its project, open tasks first. */
import { Empty } from '../../components/Panel'
import { TaskTable } from '../../components/TaskTable'
import { sortDue } from '../../lib/selectors'
import { useStore } from '../../lib/store'

export function AllTasks({ hideDone }: { hideDone: boolean }) {
  const s = useStore()
  const tasks = s.tasks
    .filter((t) => !hideDone || t.status !== 'done')
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || sortDue(a, b))
  return tasks.length ? <TaskTable tasks={tasks} project /> : <Empty>No tasks to show. Add one with “New task”.</Empty>
}
