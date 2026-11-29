/**
 * The focus (Pomodoro) timer. It lives outside the views so it keeps running while you move between
 * tabs, and it survives a reload because its state is kept in this browser.
 */
import { useSyncExternalStore } from 'react'
import { today } from './dates'
import { getState, setDoc, toast } from './store'
import { lsGet, lsSet } from './storage/local'

export type TimerMode = 'focus' | 'short' | 'long'
export const MODES: Record<TimerMode, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' }
export const MODE_KEYS: TimerMode[] = ['focus', 'short', 'long']

export interface TimerState {
  mode: TimerMode
  running: boolean
  /** when the running countdown ends (ms since epoch) */
  endAt: number
  /** seconds left while paused */
  left: number
  /** minutes per mode */
  mins: Record<TimerMode, number>
}

const KEY = 'canopy-os:timer'
const DEFAULT: TimerState = { mode: 'focus', running: false, endAt: 0, left: 25 * 60, mins: { focus: 25, short: 5, long: 15 } }

let timer: TimerState = { ...DEFAULT, ...lsGet<Partial<TimerState>>(KEY) }
let tick = 0
const listeners = new Set<() => void>()

const commit = (next: TimerState, persist = true): void => {
  timer = next
  tick++
  if (persist) lsSet(KEY, timer)
  listeners.forEach((l) => l())
}

export const getTimer = (): TimerState => timer

export const remaining = (): number => (timer.running ? Math.max(0, Math.round((timer.endAt - Date.now()) / 1000)) : timer.left)

let audio: AudioContext | null = null
function unlockAudio(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    audio = audio ?? new Ctor()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    /* no sound available */
  }
}
function chime(): void {
  if (!audio) return
  try {
    const t0 = audio.currentTime
    for (const [freq, delay] of [[660, 0], [880, 0.2], [1320, 0.4]] as const) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t0 + delay)
      gain.gain.exponentialRampToValueAtTime(0.16, t0 + delay + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.9)
      osc.connect(gain)
      gain.connect(audio.destination)
      osc.start(t0 + delay)
      osc.stop(t0 + delay + 1)
    }
  } catch {
    /* ignore */
  }
}

export function startTimer(): void {
  if (timer.running) return
  unlockAudio()
  const left = timer.left > 0 ? timer.left : timer.mins[timer.mode] * 60
  commit({ ...timer, left, endAt: Date.now() + left * 1000, running: true })
}
export function pauseTimer(): void {
  commit({ ...timer, left: remaining(), running: false })
}
export function resetTimer(): void {
  commit({ ...timer, running: false, left: timer.mins[timer.mode] * 60 })
}
export function setMode(mode: TimerMode): void {
  commit({ ...timer, mode, running: false, left: timer.mins[mode] * 60 })
}
export function setMinutes(mode: TimerMode, value: number | string): void {
  const v = Math.max(1, Math.min(180, Math.round(Number(value) || 0)))
  const mins = { ...timer.mins, [mode]: v }
  commit({ ...timer, mins, left: !timer.running && timer.mode === mode ? v * 60 : timer.left })
}

/** Called when a countdown reaches zero: logs a finished focus session and lines up the next mode. */
function complete(): void {
  const was = timer.mode
  chime()
  let mode: TimerMode = 'focus'
  if (was === 'focus') {
    const day = today()
    const days = { ...getState().focus.days }
    const cur = days[day] ?? { n: 0, min: 0 }
    days[day] = { n: cur.n + 1, min: cur.min + timer.mins.focus }
    setDoc('focus', { days })
    mode = days[day].n % 4 === 0 ? 'long' : 'short'
    toast('Focus session logged. Take a break.')
  } else {
    toast("Break's over. Ready for the next session?")
  }
  commit({ ...timer, running: false, mode, left: timer.mins[mode] * 60 })
}

if (typeof window !== 'undefined') {
  // Another tab started, paused or reset the timer: follow it.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || e.newValue == null) return
    const other = lsGet<Partial<TimerState>>(KEY)
    if (other) commit({ ...DEFAULT, ...other }, false)
  })
  setInterval(() => {
    if (!timer.running) return
    // Wait until the stored data is confirmed before logging a session, so the log is never overwritten with a stale copy.
    if (remaining() <= 0 && getState().synced) complete()
    else commit(timer, false)
  }, 500)
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** React hook: re-renders twice a second while the timer runs. */
export function useTimer(): TimerState {
  useSyncExternalStore(subscribe, () => tick, () => tick)
  return timer
}

export function focusToday(): { n: number; min: number } {
  return getState().focus.days[today()] ?? { n: 0, min: 0 }
}
