import { useStore } from '../../lib/store'
import { EventModal } from './EventModal'
import { GoalModal } from './GoalModal'
import { NamedModal } from './NamedModal'
import { QuickAddModal } from './QuickAddModal'
import { SettingsModal } from './SettingsModal'
import { TaskModal } from './TaskModal'

/**
 * Renders the dialog the store asks for (`openModal(...)`), or nothing.
 * Each dialog is keyed by what it edits, so opening it for another row starts from a fresh form.
 */
export function ModalHost() {
  const { modal } = useStore()
  if (!modal) return null
  switch (modal.type) {
    case 'task':
      return <TaskModal key={`task:${modal.id ?? ''}:${modal.projectId ?? ''}`} id={modal.id} projectId={modal.projectId} />
    case 'habit':
      return <NamedModal key={`habit:${modal.id ?? ''}`} col="habits" id={modal.id} />
    case 'project':
      return <NamedModal key={`project:${modal.id ?? ''}`} col="projects" id={modal.id} />
    case 'goal':
      return <GoalModal key="goal" />
    case 'event':
      return <EventModal key="event" />
    case 'settings':
      return <SettingsModal key="settings" />
    case 'quick':
      return <QuickAddModal key="quick" />
  }
}
