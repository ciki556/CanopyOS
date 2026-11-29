import { useState, type FormEvent } from 'react'
import { Modal, ModalFooter } from '../../components/Modal'
import { PinField } from '../../components/PinField'
import { validPin } from '../../lib/lock/crypto'
import { changePin, closeModal, toast } from '../../lib/store'

/** Change the PIN: needs the current one. Everything is encrypted again under a new key. */
export function PinModal() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!validPin(next)) return setError('Use 4 to 12 digits for the new PIN.')
    if (next !== again) return setError('The two new PINs are not the same.')
    setBusy(true)
    setError(null)
    const problem = await changePin(current, next)
    setBusy(false)
    if (problem) return setError(problem)
    closeModal()
    toast('PIN changed.')
  }

  return (
    <Modal title="Change PIN" onClose={closeModal}>
      <form className="form" onSubmit={(e) => void save(e)} noValidate>
        <PinField id="pin-current" label="Current PIN" value={current} onChange={setCurrent} disabled={busy} />
        <PinField id="pin-next" label="New PIN (4 to 12 digits)" value={next} onChange={setNext} disabled={busy} />
        <PinField id="pin-next-repeat" label="New PIN again" value={again} onChange={setAgain} disabled={busy} />
        {error ? (
          <p role="alert" style={{ color: 'var(--t-red-fg)', fontSize: 13 }}>
            {error}
          </p>
        ) : null}
        <ModalFooter cta={busy ? 'Changing…' : 'Change PIN'} onCancel={closeModal} />
      </form>
    </Modal>
  )
}
