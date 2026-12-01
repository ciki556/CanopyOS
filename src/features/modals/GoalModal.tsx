import { useState, type FormEvent } from 'react'
import { Modal, ModalFooter } from '../../components/Modal'
import { QUARTER_NAMES, quarterNow } from '../../lib/dates'
import { add, closeModal } from '../../lib/store'
import { QUARTERS } from '../goals/quarters'

/** Add a goal to one of this year's quarters. */
export function GoalModal() {
  const [title, setTitle] = useState('')
  const [q, setQ] = useState(quarterNow)
  const year = new Date().getFullYear()

  const save = (e: FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    add('goals', { title: t, year, q, done: false, createdAt: Date.now() })
    closeModal()
  }
  const pickQuarter = (value: string) => {
    const picked = QUARTERS.find((n) => String(n) === value)
    if (picked) setQ(picked)
  }

  return (
    <Modal title="New goal" onClose={closeModal}>
      <form className="form dlg" onSubmit={save}>
        <label className="dlg-main">
          Goal
          <input
            id="goal-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
            placeholder="Run 5 km without stopping"
          />
        </label>
        <div className="dlg-group">
          <label className="dlg-row">
            <span className="dlg-k">Quarter</span>
            <span className="sel">
              <select id="goal-q" className="field" value={q} onChange={(e) => pickQuarter(e.target.value)}>
                {QUARTERS.map((n) => (
                  <option key={n} value={n}>{`Q${n} ${year} (${QUARTER_NAMES[n - 1]})`}</option>
                ))}
              </select>
            </span>
          </label>
        </div>
        <ModalFooter cta="Add goal" onCancel={closeModal} />
      </form>
    </Modal>
  )
}
