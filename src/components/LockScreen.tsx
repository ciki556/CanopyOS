/**
 * The PIN screen: shown before anything else in the web app.
 *   "setup"  - the first visit on a device: choose a PIN
 *   "locked" - every later visit, and after the app has been in the background: enter it
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { loadAttempts, waitLeft, waitText } from '../lib/lock/attempts'
import { validPin } from '../lib/lock/crypto'
import { eraseAndRestart, hasUnlockedData, setupPin, unlock } from '../lib/store'
import { Icon } from './Icon'

/** A numeric password field. Digits only, hidden as you type, and not offered to password managers. */
function PinField({ id, label, value, onChange, disabled, autoFocus }: { id: string; label: string; value: string; onChange: (v: string) => void; disabled?: boolean; autoFocus?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus()
  }, [autoFocus, disabled])
  return (
    <label className="lock-field" htmlFor={id}>
      {label}
      <input
        ref={ref}
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={12}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  )
}

function Setup() {
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const existing = hasUnlockedData()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!validPin(pin)) return setError('Use 4 to 12 digits.')
    if (pin !== again) return setError('The two PINs are not the same.')
    setError(null)
    setBusy(true)
    const problem = await setupPin(pin)
    // On success the lock screen is replaced by the app; only a failure comes back here.
    if (problem) {
      setError(problem)
      setBusy(false)
    }
  }

  return (
    <form className="lock-form" onSubmit={(e) => void submit(e)} noValidate>
      <h1>Set a PIN</h1>
      <p className="lock-lead">
        Canopy OS asks for this PIN every time it opens, and uses it to encrypt what you save on this device.
        {existing ? ' What is already saved here will be encrypted too.' : ''}
      </p>
      <PinField id="pin-new" label="PIN (4 to 12 digits)" value={pin} onChange={setPin} disabled={busy} autoFocus />
      <PinField id="pin-repeat" label="PIN again" value={again} onChange={setAgain} disabled={busy} />
      {error ? (
        <p className="lock-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn pri lock-go" disabled={busy}>
        {busy ? 'Setting up…' : 'Set PIN and open'}
      </button>
      <p className="lock-note">
        A forgotten PIN cannot be recovered. The only way back in is to erase what is saved on this device, so keep a backup file somewhere
        safe.
      </p>
    </form>
  )
}

function Unlock() {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** when the next try is allowed (ms since epoch); 0 when no wait is running */
  const [until, setUntil] = useState(() => {
    const a = loadAttempts()
    return waitLeft(a, Date.now()) > 0 ? a.until : 0
  })
  const [now, setNow] = useState(Date.now)
  const [sure, setSure] = useState(false)
  const waiting = until > now

  useEffect(() => {
    if (!until) return
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= until) setUntil(0)
    }, 500)
    return () => clearInterval(t)
  }, [until])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || waiting || !pin) return
    setBusy(true)
    setError(null)
    const result = await unlock(pin)
    if (result.ok) return // the app replaces this screen
    setBusy(false)
    setPin('')
    if (result.reason === 'error') return setError(result.message)
    if (result.waitMs > 0) {
      setNow(Date.now())
      setUntil(Date.now() + result.waitMs)
    }
    if (result.reason === 'wrong') {
      setError(
        result.waitMs > 0
          ? 'Wrong PIN.'
          : `Wrong PIN. ${result.triesLeft} ${result.triesLeft === 1 ? 'try' : 'tries'} left before you have to wait.`,
      )
    }
  }

  return (
    <form className="lock-form" onSubmit={(e) => void submit(e)} noValidate>
      <h1>Enter your PIN</h1>
      <PinField id="pin" label="PIN" value={pin} onChange={setPin} disabled={busy || waiting} autoFocus />
      {error ? (
        <p className="lock-error" role="alert">
          {error}
        </p>
      ) : null}
      {waiting ? (
        <p className="lock-error" role="status">
          Too many wrong tries. Try again in {waitText(until - now)}.
        </p>
      ) : null}
      <button type="submit" className="btn pri lock-go" disabled={busy || waiting || !pin}>
        {busy ? 'Unlocking…' : 'Unlock'}
      </button>
      <details className="lock-forgot">
        <summary>Forgot your PIN?</summary>
        <p>
          The PIN cannot be recovered or reset, because it is what encrypts your data. You can erase everything Canopy OS saved on this device
          and start again; a backup file can be imported afterwards.
        </p>
        <button type="button" className="btn danger" onClick={() => (sure ? eraseAndRestart() : setSure(true))} onBlur={() => setSure(false)}>
          <Icon n="trash" s={14} />
          {sure ? 'Click again to erase everything on this device' : 'Erase this device and start over'}
        </button>
      </details>
    </form>
  )
}

export function LockScreen({ mode }: { mode: 'setup' | 'locked' }) {
  return (
    <main className="lock">
      <div className="lock-card">
        <div className="lock-brand">
          <span className="lock-mark">
            <Icon n="leaf" s={26} />
          </span>
          <span>Canopy OS</span>
        </div>
        {mode === 'setup' ? <Setup /> : <Unlock />}
      </div>
    </main>
  )
}
