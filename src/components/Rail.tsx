import { useEffect, useRef, useState } from 'react'
import { addDays, MON, pad, QUARTER_NAMES, quarterNow, startOfWeek, today, WEEKDAYS } from '../lib/dates'
import { saveFile } from '../lib/platform'
import { quarterStat } from '../lib/selectors'
import { exportData, getState, importData, lockNow, openModal, toast, useStore } from '../lib/store'
import type { ModalState } from '../lib/types'
import { Icon, type IconName } from './Icon'
import { Panel } from './Panel'

/** The current time, refreshed every `ms` milliseconds. Only the component that calls it re-renders. */
function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

const INK = '#e6e8e2'
const rad = (deg: number): number => (deg * Math.PI) / 180

function Hand({ deg, len, w, col }: { deg: number; len: number; w: number; col: string }) {
  return <line x1={80} y1={80} x2={80 + len * Math.sin(rad(deg))} y2={80 - len * Math.cos(rad(deg))} stroke={col} strokeWidth={w} strokeLinecap="round" />
}

function Clock() {
  const now = useNow(1000)
  const s = now.getSeconds()
  const m = now.getMinutes() + s / 60
  const h = (now.getHours() % 12) + m / 60
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  return (
    <div className="clock">
      <svg viewBox="0 0 160 160" role="img" aria-label={`Clock showing ${hhmm}`}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = rad(i * 30)
          const r1 = i % 3 === 0 ? 62 : 67
          const r2 = 73
          return (
            <line
              key={i}
              x1={80 + r1 * Math.sin(a)}
              y1={80 - r1 * Math.cos(a)}
              x2={80 + r2 * Math.sin(a)}
              y2={80 - r2 * Math.cos(a)}
              stroke={INK}
              strokeWidth={i % 3 === 0 ? 2 : 1.3}
              strokeLinecap="round"
            />
          )
        })}
        <Hand deg={h * 30} len={34} w={2.4} col={INK} />
        <Hand deg={m * 6} len={52} w={1.8} col={INK} />
        <Hand deg={s * 6} len={58} w={1} col="#dc6c8f" />
        {/* Drawn after the hands: the CSS gives the text a halo, so the hands pass behind it. */}
        <text x={80} y={104} textAnchor="middle" fill={INK} style={{ font: '500 13px var(--f-mono)' }}>
          {`${hhmm}:${pad(s)}`}
        </text>
        <text x={80} y={119} textAnchor="middle" fill="#b3b8ad" style={{ font: '11px var(--f-body)' }}>
          {`${WEEKDAYS[now.getDay()].slice(0, 3)} ${MON[now.getMonth()]} ${now.getDate()}`}
        </text>
        <circle cx={80} cy={80} r={2.6} fill={INK} />
      </svg>
    </div>
  )
}

function TimeBars() {
  const now = useNow(30000)
  const y = now.getFullYear()
  const frac = (a: Date, b: Date): number => Math.max(0, Math.min(1, (now.getTime() - a.getTime()) / (b.getTime() - a.getTime())))
  const ws = startOfWeek(now)
  ws.setHours(0, 0, 0, 0)
  const rows: [string, number][] = [
    ['Year', frac(new Date(y, 0, 1), new Date(y + 1, 0, 1))],
    ['Month', frac(new Date(y, now.getMonth(), 1), new Date(y, now.getMonth() + 1, 1))],
    ['Week', frac(ws, addDays(ws, 7))],
    ['Day', (now.getHours() * 60 + now.getMinutes()) / 1440],
  ]
  return (
    <div className="batts">
      {rows.map(([name, part]) => {
        const pc = Math.round(part * 100)
        return (
          <div key={name} className="batt">
            <div className="cell" role="img" aria-label={`${name} ${pc}% gone`}>
              <i style={{ width: `${pc}%` }} />
            </div>
            <span>
              {name}: <span className="num">{pc}%</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Export everything to a file, or replace everything from one (after an inline confirmation). */
function Backup() {
  const fileRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [picked, setPicked] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  // The confirmation appears below the button that opened the file picker: move focus to its safe choice.
  useEffect(() => {
    if (picked) cancelRef.current?.focus()
  }, [picked])

  const exportBackup = async () => {
    const ok = await saveFile(new Blob([exportData()], { type: 'application/json' }), `canopy-os-backup-${today()}.json`)
    toast(ok ? 'Backup saved.' : "Couldn't save the backup file here.")
  }

  const chooseFile = () => {
    if (getState().readOnly) {
      toast('Only the owner can change this workspace.')
      return
    }
    fileRef.current?.click()
  }

  /** Closes the confirmation and clears the file input, so the same file can be picked again. */
  const finish = () => {
    setBusy(false)
    setPicked(null)
    if (fileRef.current) fileRef.current.value = ''
    importRef.current?.focus()
  }

  const replace = async () => {
    if (!picked || busy) return
    setBusy(true)
    try {
      let text: string | null
      try {
        text = await picked.text()
      } catch {
        text = null
      }
      if (text === null) toast("Couldn't read that file.")
      else toast(importData(text) ?? 'Backup restored.')
    } finally {
      finish()
    }
  }

  return (
    <>
      <div className="backup">
        <button className="btn sm" onClick={() => void exportBackup()}>
          <Icon n="download" s={14} />
          Export backup
        </button>
        <button className="btn sm" ref={importRef} onClick={chooseFile}>
          <Icon n="upload" s={14} />
          Import backup
        </button>
        <input
          ref={fileRef}
          className="backup-file"
          type="file"
          accept="application/json,.json"
          id="backup-file"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0]
            // Clear the input straight away so picking the same file again still fires a change.
            e.target.value = ''
            if (file) setPicked(file)
          }}
        />
      </div>
      {picked ? (
        <div
          className="backup-confirm"
          role="group"
          aria-labelledby="backup-confirm-q"
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !busy) finish()
          }}
        >
          <p id="backup-confirm-q">Replace everything saved here with this backup?</p>
          <p className="backup-name">{picked.name}</p>
          <div className="backup">
            <button className="btn sm danger" disabled={busy} onClick={() => void replace()}>
              Replace
            </button>
            <button className="btn sm" ref={cancelRef} disabled={busy} onClick={finish}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}

const ACTIONS: { icon: IconName; label: string; modal: ModalState }[] = [
  { icon: 'target', label: 'New task', modal: { type: 'task' } },
  { icon: 'habit', label: 'New habit', modal: { type: 'habit' } },
  { icon: 'list', label: 'New project', modal: { type: 'project' } },
  { icon: 'flag', label: 'New goal', modal: { type: 'goal' } },
  { icon: 'bell', label: 'New reminder', modal: { type: 'event' } },
]

/** The left rail: clock and time bars, quick actions, this year's quarters, and where the data is saved. */
export function Rail({ home }: { home: boolean }) {
  const s = useStore()
  const y = new Date().getFullYear()
  const qn = quarterNow()
  return (
    <aside className="rail">
      {home ? (
        <>
          <section className="panel">
            <Clock />
            <TimeBars />
          </section>
          <Panel label="Quick-Action">
            <div className="qa">
              {ACTIONS.map((a) => (
                <button key={a.label} className="btn sm" onClick={() => openModal(a.modal)}>
                  <Icon n={a.icon} s={14} />
                  {a.label}
                </button>
              ))}
            </div>
          </Panel>
        </>
      ) : null}
      <Panel label="Goal-Tracker" aside={<span className="num">{y}</span>}>
        <div className="qs">
          {([1, 2, 3, 4] as const).map((q) => {
            const st = quarterStat(s.goals, y, q)
            return (
              <a key={q} className={'q' + (q === qn ? ' now' : '')} href="#goals">
                <div className="q-top">
                  <span>
                    <b>Q{q}</b> <span className="muted">/ {QUARTER_NAMES[q - 1]}</span>
                  </span>
                  <span className="num">{st.total ? `${st.done}/${st.total}` : '–'}</span>
                </div>
                <div className="bar">
                  <i style={{ width: `${st.pct}%` }} />
                </div>
              </a>
            )
          })}
        </div>
      </Panel>
      <div className="storage">
        <p className="foot">
          {s.backend === 'cloud' ? <Icon n="cloud" s={14} /> : s.backend === 'local' ? <Icon n="lock" s={14} /> : null}
          <span>
            {s.backend === 'cloud'
              ? 'Saved to your Claude account. Only you can see it.'
              : s.backend === 'local'
                ? s.lock === 'open'
                  ? 'Saved on this device only, encrypted and locked with your PIN. Export a backup now and then; the backup file itself is not locked.'
                  : 'Saved in this browser, on this device only. Export a backup now and then.'
                : 'Connecting to your saved data…'}
          </span>
        </p>
        {/* Not while the saved data failed to load: a backup made then would be empty. */}
        {s.ready && !s.failed ? <Backup /> : null}
        {s.lock === 'open' ? (
          <div className="lock-acts">
            <button type="button" className="btn sm" onClick={lockNow}>
              <Icon n="lock" s={14} />
              Lock now
            </button>
            <button type="button" className="btn sm" onClick={() => openModal({ type: 'pin' })}>
              Change PIN
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  )
}
