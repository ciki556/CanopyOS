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

  return (
    <section className="panel focus" aria-label="Focus timer">
      <img src="img/focus.jpg" alt="" />
      <div className="focus-in">
        <div className="modes">
          {MODE_KEYS.map((m) => (
            <button key={m} className="mode" aria-pressed={t.mode === m} onClick={() => setMode(m)}>
              {MODES[m]}
            </button>
          ))}
        </div>
        <div className="time" role="timer" aria-label={`${MODES[t.mode]} time left`}>
          {clockText(left)}
        </div>
        <div className="focus-ctl">
          <button className="btn" onClick={t.running ? pauseTimer : startTimer}>
            <Icon n={t.running ? 'pause' : 'play'} s={15} />
            {t.running ? 'Pause' : left < t.mins[t.mode] * 60 ? 'Resume' : 'Start'}
          </button>
          <button className="iconbtn" onClick={resetTimer} aria-label="Reset timer" title="Reset">
            <Icon n="reset" s={18} />
          </button>
          <button
            className="iconbtn"
            onClick={() => setShowLengths(!showLengths)}
            aria-label="Timer lengths"
            aria-expanded={showLengths}
            title="Timer lengths"
          >
            <Icon n="gear" s={18} />
          </button>
        </div>
        {showLengths ? (
          <div className="mins">
            {MODE_KEYS.map((m) => (
              <MinutesField key={m} mode={m} minutes={t.mins[m]} />
            ))}
          </div>
        ) : null}
        <div className="focus-meta">
          Today: <b className="num">{done.n}</b> {done.n === 1 ? 'session' : 'sessions'} · <span className="num">{done.min}</span> min focused
        </div>
        <div className="weekdots" role="img" aria-label={`Focus sessions this week: ${week.map((d) => `${d.w} ${d.n}`).join(', ')}`}>
          {week.map((d) => (
            <div key={d.k} className={d.k === day ? 'cur' : ''} title={`${d.w}: ${d.n} sessions`}>
              <i style={{ height: Math.round((d.n / max) * 30), opacity: d.n ? 1 : 0.35 }} />
              {d.w[0]}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
