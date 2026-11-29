/**
 * The PIN screen: shown before anything else in the web app.
 *   "setup"  - the first visit on a device: choose a PIN
 *   "locked" - every later visit, and after the app has been in the background: enter it
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { loadAttempts, waitLeft, waitText } from '../lib/lock/attempts'
import { validPin } from '../lib/lock/crypto'
import { saveFile } from '../lib/platform'
import { eraseAndRestart, hasUnlockedData, legacyBackup, setupPin, unlock, useStore } from '../lib/store'
import { today } from '../lib/dates'
import { Icon } from './Icon'
import { PinField } from './PinField'

function Setup() {
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [offerBackup, setOfferBackup] = useState(false)
  const [busy, setBusy] = useState(false)
  const { unreadable } = useStore()
  const existing = hasUnlockedData()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!validPin(pin)) return setError('Use 4 to 12 digits.')
    if (pin !== again) return setError('The two PINs are not the same.')
    setError(null)
    setBusy(true)
    const result = await setupPin(pin)
    // On success the lock screen is replaced by the app; only a failure comes back here.
    if (result.error) {
      setError(result.error)
      setOfferBackup(!!result.offerBackup)
      setBusy(false)
    }
  }

  const download = async () => {
    const text = legacyBackup()
    if (!text) return
    const ok = await saveFile(new Blob([text], { type: 'application/json' }), `canopy-os-backup-${today()}.json`)
    if (!ok) setError("Couldn't save the backup file here.")
  }

  return (
    <form className="lock-form" onSubmit={(e) => void submit(e)} noValidate>
      <h1>Set a PIN</h1>
      <p className="lock-lead">
        Canopy OS asks for this PIN every time it opens, and uses it to encrypt what you save on this device.
        {existing ? ' What is already saved here will be encrypted too.' : ''}
      </p>
      {unreadable ? (
        <p className="lock-note" role="status">
          Data saved on this device earlier could not be read. It was kept, untouched, and is not lost; setting a new PIN does not overwrite it.
        </p>
      ) : null}
      <PinField id="pin-new" label="PIN (4 to 12 digits)" value={pin} onChange={setPin} disabled={busy} autoFocus />
      <PinField id="pin-repeat" label="PIN again" value={again} onChange={setAgain} disabled={busy} />
      {error ? (
        <p className="lock-error" role="alert">
          {error}
        </p>
      ) : null}
      {offerBackup ? (
        <button type="button" className="btn" onClick={() => void download()}>
          <Icon n="download" s={15} />
          Download what is saved here as a backup file
        </button>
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

/** How long the erase button ignores clicks after it is armed, so a double-click cannot erase by accident. */
const ARM_DELAY_MS = 900

function EraseDevice() {
  const [armedAt, setArmedAt] = useState(0)
  const click = () => {
    if (!armedAt) return setArmedAt(Date.now())
    if (Date.now() - armedAt < ARM_DELAY_MS) return
    eraseAndRestart()
  }
  return (
    <details className="lock-forgot">
      <summary>Forgot your PIN?</summary>
      <p>
        The PIN cannot be recovered or reset, because it is what encrypts your data. You can erase everything Canopy OS saved on this device
        and start again; a backup file can be imported afterwards.
      </p>
      <button type="button" className="btn danger" onClick={click} onBlur={() => setArmedAt(0)}>
        <Icon n="trash" s={14} />
        {armedAt ? 'Click again to erase everything on this device' : 'Erase this device and start over'}
      </button>
    </details>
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
  const field = useRef<HTMLDivElement>(null)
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
    field.current?.querySelector('input')?.focus()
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
      {/* The field stays usable during a wait so keyboard focus is not lost; only Unlock is held back. */}
      <div ref={field}>
        <PinField id="pin" label="PIN" value={pin} onChange={setPin} disabled={busy} autoFocus describedBy="pin-wait" />
      </div>
      {error ? (
        <p className="lock-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="lock-error" id="pin-wait" hidden={!waiting}>
        {/* Announced once; the countdown itself is not read out every second. */}
        <span role="status">{waiting ? 'Too many wrong tries.' : ''}</span> <span aria-hidden="true">Try again in {waitText(until - now)}.</span>
      </p>
      <button type="submit" className="btn pri lock-go" disabled={busy || waiting || !pin}>
        {busy ? 'Unlocking…' : 'Unlock'}
      </button>
      <EraseDevice />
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
