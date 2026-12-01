import { useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { Modal, ModalFooter, Swatches } from '../../components/Modal'
import { COLORS } from '../../lib/constants'
import { findById } from '../../lib/selectors'
import { add, closeModal, patch, remove, useStore } from '../../lib/store'
import type { ColorName, Habit, ID, Project } from '../../lib/types'
import { deleteProject } from './actions'

/** Add, rename, recolour or delete a habit or a project: the two things that are just a name and a colour. */
export function NamedModal({ col, id }: { col: 'habits' | 'projects'; id?: ID }) {
  const s = useStore()
  const rows: readonly (Habit | Project)[] = s[col]
  const existing = findById(rows, id)
  const [name, setName] = useState(existing ? existing.name : '')
  // A new one gets the next colour in the palette, so a fresh list is not all one colour.
  const [color, setColor] = useState<ColorName>(existing ? existing.color || 'moss' : COLORS[rows.length % COLORS.length])
  const what = col === 'habits' ? 'habit' : 'project'

  const save = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    if (existing) patch(col, existing.id, { name: n, color, example: false })
    else if (col === 'habits') add('habits', { name: n, color, createdAt: Date.now(), log: {} })
    else add('projects', { name: n, color, createdAt: Date.now() })
    closeModal()
  }
  const del = () => {
    if (existing && col === 'projects') deleteProject(existing.id)
    else if (existing) remove(col, existing.id)
    closeModal()
  }

  return (
    <Modal title={(existing ? 'Edit ' : 'New ') + what} onClose={closeModal}>
      <form className="form dlg" onSubmit={save}>
        <label className="dlg-main">
          {col === 'habits' ? 'Habit' : 'Project name'}
          <input
            id={`${what}-name`}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
            placeholder={col === 'habits' ? 'Drink 2 L of water' : 'Portfolio website'}
          />
        </label>
        <div className="lab">
          Color
          <Swatches value={color} onPick={setColor} />
        </div>
        {existing && col === 'projects' ? (
          <p className="dlg-note">
            <Icon n="info" s={15} />
            <span>Deleting a project keeps its tasks and moves them to “No project”.</span>
          </p>
        ) : null}
        <ModalFooter cta={existing ? 'Save' : `Add ${what}`} onCancel={closeModal} onDelete={existing ? del : null} />
      </form>
    </Modal>
  )
}
