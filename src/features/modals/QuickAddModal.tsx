/** Quick add (the round + button on Home): one tap to start a new task, habit, project, goal or reminder. */
import { Icon, type IconName } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { closeModal, openModal } from '../../lib/store'
import type { ModalState } from '../../lib/types'

const ACTIONS: { icon: IconName; label: string; hint: string; modal: ModalState }[] = [
  { icon: 'target', label: 'New task', hint: 'Something to do, in a project or on its own', modal: { type: 'task' } },
  { icon: 'habit', label: 'New habit', hint: 'Something to do every day', modal: { type: 'habit' } },
  { icon: 'list', label: 'New project', hint: 'A group of tasks', modal: { type: 'project' } },
  { icon: 'flag', label: 'New goal', hint: 'For this quarter', modal: { type: 'goal' } },
  { icon: 'bell', label: 'New reminder', hint: 'A date not to forget', modal: { type: 'event' } },
]

export function QuickAddModal() {
  return (
    <Modal title="Add" onClose={closeModal}>
      <ul className="quick-list">
        {ACTIONS.map((a) => (
          <li key={a.label}>
            <button type="button" className="quick-item" onClick={() => openModal(a.modal)}>
              <span className="quick-ic">
                <Icon n={a.icon} s={19} />
              </span>
              <span className="quick-txt">
                <b>{a.label}</b>
                <small>{a.hint}</small>
              </span>
              <Icon n="right" s={16} />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
