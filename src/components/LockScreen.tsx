/**
 * The PIN screen. Shown before anything else in the web app, every time it is opened from scratch, and
 * after "Lock now". There is one PIN for the app (see lib/lock/gate.ts); there is no setup step.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { today } from '../lib/dates'
import { loadAttempts, waitLeft, waitText } from '../lib/lock/attempts'
import { saveFile } from '../lib/platform'
import { legacyBackup, unlock, useStore } from '../lib/store'
import { Icon } from './Icon'
import { PinField } from './PinField'

function Unlock() {
  const { unreadable } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [offerBackup, setOfferBackup] = useState(false)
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
    if (result.reason === 'error') {
      setOfferBackup(!!result.offerBackup)
      return setError(result.message)
    }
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

  const download = async () => {
    const text = legacyBackup()
    if (!text) return
    const ok = await saveFile(new Blob([text], { type: 'application/json' }), `harmony-os-backup-${today()}.json`)
    if (!ok) setError("Couldn't save the backup file here.")
  }

  return (
    <form className="lock-form" onSubmit={(e) => void submit(e)} noValidate>
      <h1>Enter your PIN</h1>
      {unreadable ? (
        <p className="lock-note" role="status">
          Data saved on this device earlier could not be read. It was kept, untouched, and is not lost.
        </p>
      ) : null}
      {/* The field stays usable during a wait so keyboard focus is not lost; only Unlock is held back. */}
      <div ref={field}>
        <PinField id="pin" label="PIN" value={pin} onChange={setPin} disabled={busy} autoFocus describedBy="pin-wait" />
      </div>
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
      <p className="lock-error" id="pin-wait" hidden={!waiting}>
        {/* Announced once; the countdown itself is not read out every second. */}
        <span role="status">{waiting ? 'Too many wrong tries.' : ''}</span> <span aria-hidden="true">Try again in {waitText(until - now)}.</span>
      </p>
      <button type="submit" className="btn pri lock-go" disabled={busy || waiting || !pin}>
        {busy ? 'Unlocking…' : 'Unlock'}
      </button>
    </form>
  )
}

/** "Good evening": the same greeting as Home's header. */
function greeting(): string {
  const hour = new Date().getHours()
  return hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

export function LockScreen() {
  return (
    <main className="lock">
      <div className="lock-in">
        <div className="lock-brand">
          <span className="avatar lock-avatar">
            <img src="img/avatar.jpg" alt="" />
          </span>
          <small>{greeting()}</small>
          <b>Harmony OS</b>
        </div>
        <div className="lock-card">
          <Unlock />
        </div>
      </div>
    </main>
  )
}
