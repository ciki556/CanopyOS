import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { addDays, clockText, startOfWeek, WD, ymd } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { useStore } from '../../lib/store'
import {
  focusToday,
  MODE_KEYS,
  MODES,
  pauseTimer,
  remaining,
  resetTimer,
  setMinutes,
  setMode,
  startTimer,
  useTimer,
  type TimerMode,
} from '../../lib/timer'

/**
 * One "minutes per mode" field. A whole number from 1 to 180 applies as it is typed (or stepped with
 * the arrows); anything else is kept as typed and tidied up on leaving the field.
 */
function MinutesField({ mode, minutes }: { mode: TimerMode; minutes: number }) {
  /** what is being typed while it is not a usable length; null shows the saved length */
  const [draft, setDraft] = useState<string | null>(null)

  const change = (text: string) => {
    const n = Number(text)
    if (text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= 180) {
      setDraft(null)
      // Setting a length restarts a paused countdown in that mode, so skip it when nothing changed.
      if (n !== minutes) setMinutes(mode, n)
    } else {
      setDraft(text)
    }
  }
  const settle = () => {
    if (draft == null) return
    setMinutes(mode, draft)
    setDraft(null)
  }

  return (
    <label>
      {MODES[mode]}
      <input
        id={`mins-${mode}`}
        type="number"
        min={1}
        max={180}
        value={draft ?? minutes}
        onChange={(e) => change(e.target.value)}
        onBlur={settle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') settle()
        }}
      />
    </label>
  )
}

/** The countdown inside a ring that fills as the session goes. */
function Dial({ left, total, label, sub }: { left: number; total: number; label: string; sub: string }) {
  const r = 100
  const c = 2 * Math.PI * r
  const part = total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0
  return (
    <div className="focus-dial">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle className="track" cx={110} cy={110} r={r} />
        <circle className="prog" cx={110} cy={110} r={r} strokeDasharray={c} strokeDashoffset={c * (1 - part)} />
      </svg>
      <div className="focus-read">
        <div className="time" role="timer" aria-label={label}>
          {clockText(left)}
        </div>
        <small>{sub}</small>
      </div>
    </div>
  )
}

/** The Pomodoro card: mode switch, countdown, controls, and this week's finished focus sessions. */
export function FocusTimer() {
  const t = useTimer()
  const s = useStore()
  const [showLengths, setShowLengths] = useState(false)

  const left = remaining()
  const done = focusToday()
  const day = useToday()
  const weekStart = startOfWeek(new Date())
  const week = WD.map((w, i) => {
    const k = ymd(addDays(weekStart, i))
    return { w, k, n: s.focus.days[k]?.n ?? 0 }
  })
  const max = Math.max(4, ...week.map((d) => d.n))
  const total = t.mins[t.mode] * 60
  const started = left < total
  const weekN = week.reduce((a, d) => a + d.n, 0)

  return (
    <section className="home-sec" aria-labelledby="home-focus-h">
      <div className="sec-head">
        <h2 id="home-focus-h">Focus timer</h2>
      </div>
      <div className="panel focus" aria-label="Focus timer" role="group">
        <div className="focus-modes" role="group" aria-label="Timer mode">
          {MODE_KEYS.map((m) => (
            <button key={m} type="button" className="chip-tab" aria-pressed={t.mode === m} onClick={() => setMode(m)}>
              {MODES[m]}
            </button>
          ))}
        </div>
        <Dial
          left={left}
          total={total}
          label={`${MODES[t.mode]} time left`}
          sub={t.running ? (t.mode === 'focus' ? 'Stay with it' : 'Rest a little') : started ? 'Paused' : `${t.mins[t.mode]} minutes`}
        />
        <div className="focus-ctl">
          <button type="button" className="round-btn" onClick={resetTimer} aria-label="Reset timer" title="Reset">
            <Icon n="reset" s={19} />
          </button>
          <button type="button" className="btn pri focus-go" onClick={t.running ? pauseTimer : startTimer}>
            <Icon n={t.running ? 'pause' : 'play'} s={18} />
            {t.running ? 'Pause' : started ? 'Resume' : 'Start'}
          </button>
          <button
            type="button"
            className="round-btn"
            onClick={() => setShowLengths(!showLengths)}
            aria-label="Timer lengths"
            aria-expanded={showLengths}
            title="Timer lengths"
          >
            <Icon n="gear" s={19} />
          </button>
        </div>
        {showLengths ? (
          <div className="mins">
            {MODE_KEYS.map((m) => (
              <MinutesField key={m} mode={m} minutes={t.mins[m]} />
            ))}
          </div>
        ) : null}
        <hr className="sep" />
        <div className="focus-stats">
          <div>
            <b className="num">{done.n}</b>
            <small>{done.n === 1 ? 'session today' : 'sessions today'}</small>
          </div>
          <div>
            <b className="num">{done.min}</b>
            <small>min focused</small>
          </div>
          <div>
            <b className="num">{weekN}</b>
            <small>this week</small>
          </div>
        </div>
        <div className="weekdots" role="img" aria-label={`Focus sessions this week: ${week.map((d) => `${d.w} ${d.n}`).join(', ')}`}>
          {week.map((d) => (
            <div key={d.k} className={d.k === day ? 'cur' : ''} title={`${d.w}: ${d.n} sessions`}>
              <span className="wd-col">
                <i style={{ height: `${Math.round((d.n / max) * 100)}%` }} />
              </span>
              {d.w[0]}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
