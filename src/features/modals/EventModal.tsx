import { useState, type FormEvent } from 'react'
import { Modal, ModalFooter } from '../../components/Modal'
import { today } from '../../lib/dates'
import { add, closeModal } from '../../lib/store'

/** Add a reminder: something that happens on a day. */
export function EventModal() {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today)

  const save = (e: FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t || !date) return
    add('events', { title: t, date, createdAt: Date.now() })
    closeModal()
  }

  return (
    <Modal title="New reminder" onClose={closeModal}>
      <form className="form dlg" onSubmit={save}>
        <label className="dlg-main">
          What
          <input
            id="event-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
            placeholder="Dentist at 15:00"
          />
        </label>
        <div className="dlg-group">
          <label className="dlg-row">
            <span className="dlg-k">When</span>
            <input id="event-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        </div>
        <ModalFooter cta="Add reminder" onCancel={closeModal} />
      </form>
    </Modal>
  )
}
