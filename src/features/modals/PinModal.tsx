import { useState, type FormEvent } from 'react'
import { Modal, ModalFooter } from '../../components/Modal'
import { validPin } from '../../lib/lock/crypto'
import { changePin, closeModal, toast } from '../../lib/store'

/** Change the PIN: needs the current one. The saved data is not touched, only the key that guards it. */
export function PinModal() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const digits = (set: (v: string) => void) => (e: { target: { value: string } }) => set(e.target.value.replace(/\D/g, ''))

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

  const field = { type: 'password', inputMode: 'numeric', pattern: '[0-9]*', autoComplete: 'off', maxLength: 12 } as const
  return (
    <Modal title="Change PIN" onClose={closeModal}>
      <form className="form" onSubmit={(e) => void save(e)} noValidate>
        <label>
          Current PIN
          <input id="pin-current" {...field} value={current} onChange={digits(setCurrent)} disabled={busy} />
        </label>
        <label>
          New PIN (4 to 12 digits)
          <input id="pin-next" {...field} value={next} onChange={digits(setNext)} disabled={busy} />
        </label>
        <label>
          New PIN again
          <input id="pin-next-repeat" {...field} value={again} onChange={digits(setAgain)} disabled={busy} />
        </label>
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
