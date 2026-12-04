/**
 * The daily reminder to check in on quests.
 *
 * What a web app can and cannot do: a page can only show a notification while it is open, or installed
 * and still alive in the background. It cannot schedule one for later the way a native app can. So there
 * are two reminders:
 *   - a best-effort browser notification, sent by ReminderWatcher while the app is running;
 *   - a calendar file (buildIcs) that makes the phone's own calendar remind the user every day.
 *
 * The settings are kept per device on purpose (in this browser, not in the synced data): permission to
 * notify belongs to one browser, and a phone and a laptop should not both be forced on or off together.
 */
import { useSyncExternalStore } from 'react'
import { pad, ymd } from '../../../lib/dates'
import { isArtifact } from '../../../lib/platform'
import { lsGet, lsSet } from '../../../lib/storage/local'
import type { Quest } from '../../../lib/types'
import { questDone } from './training'

/* ---------- settings ---------- */

export interface ReminderPrefs {
  enabled: boolean
  /** "HH:MM", 24h, local time */
  time: string
  /** the day ("YYYY-MM-DD") a notification was last shown, so it shows once a day */
  lastShown: string | null
}

export const REMINDER_KEY = 'canopy-os:reminder'
const DISMISSED_KEY = 'canopy-os:reminder-dismissed'

export const DEFAULT_REMINDER: Readonly<ReminderPrefs> = { enabled: false, time: '20:00', lastShown: null }

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

export const validTime = (time: unknown): time is string => typeof time === 'string' && TIME_RE.test(time)

/** Anything read from storage or passed in, made safe: unknown values fall back to the defaults. */
function clean(raw: unknown): ReminderPrefs {
  const p = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof ReminderPrefs, unknown>>) : {}
  return {
    enabled: p.enabled === true,
    time: validTime(p.time) ? p.time : DEFAULT_REMINDER.time,
    lastShown: typeof p.lastShown === 'string' && DAY_RE.test(p.lastShown) ? p.lastShown : null,
  }
}

/** What is shared between the settings panel and the watcher, so a change in one shows in the other. */
let current: ReminderPrefs | null = null
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())

/** The settings saved in this browser (the defaults when there are none). */
export function loadReminder(): ReminderPrefs {
  return clean(lsGet<unknown>(REMINDER_KEY))
}

export function saveReminder(prefs: ReminderPrefs): void {
  current = clean(prefs)
  lsSet(REMINDER_KEY, current)
  emit()
}

/** The settings in use right now. Unlike loadReminder it keeps working for this visit when storage is unavailable. */
export function getReminder(): ReminderPrefs {
  current ??= loadReminder()
  return current
}

/** Another tab of the app changed the settings (or showed today's reminder): pick that up. */
function onStorage(e: StorageEvent): void {
  if (e.key !== null && e.key !== REMINDER_KEY) return
  current = null
  emit()
}

export function subscribeReminder(listener: () => void): () => void {
  if (!listeners.size && typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size && typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

/** React hook: the reminder settings; the component re-renders whenever they change. */
export function useReminder(): ReminderPrefs {
  return useSyncExternalStore(subscribeReminder, getReminder, getReminder)
}

/** The day the in-app notice was last dismissed, kept in this browser. */
export function loadDismissed(): string | null {
  const day = lsGet<unknown>(DISMISSED_KEY)
  return typeof day === 'string' && DAY_RE.test(day) ? day : null
}

export const saveDismissed = (day: string): void => {
  lsSet(DISMISSED_KEY, day)
}

/* ---------- when a reminder is due ---------- */

/** How many running quests have nothing checked in or logged on `day`. */
export const pendingToday = (quests: readonly Quest[], day: string): number =>
  quests.filter((q) => q.active && !questDone(q, day)).length

/** True once `now` is at or after today's `time`. */
function timeReached(time: string, now: Date): boolean {
  if (!validTime(time)) return false
  const [h, m] = time.split(':').map(Number)
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m
}

/** A notification is due: the reminder is on, something is still pending, the time has come and none was shown today. */
export function reminderDue(prefs: ReminderPrefs, now: Date, pendingCount: number): boolean {
  return prefs.enabled && pendingCount > 0 && timeReached(prefs.time, now) && prefs.lastShown !== ymd(now)
}

/**
 * The in-app notice is due: the same test, but it does not depend on a notification having been shown
 * (so it also covers browsers that cannot notify); it stays until dismissed for the day.
 */
export function noticeDue(prefs: ReminderPrefs, now: Date, pendingCount: number, dismissedDay: string | null): boolean {
  return prefs.enabled && pendingCount > 0 && timeReached(prefs.time, now) && dismissedDay !== ymd(now)
}

const questWord = (n: number): string => `${n} ${n === 1 ? 'quest' : 'quests'}`

/** The notification's text. */
export const reminderBody = (pendingCount: number): string => `${questWord(pendingCount)} left to check in today.`

/** The in-app notice's text. */
export const noticeText = (pendingCount: number): string => `You have ${questWord(pendingCount)} to check in today.`

/* ---------- the calendar file ---------- */

export const ICS_FILENAME = 'harmony-os-daily-check-in.ics'
const ICS_SUMMARY = 'Check in on your quests'
const ICS_DESCRIPTION =
  "Open Harmony OS and check in on today's quests. Missing one day is fine. Missing two in a row breaks the chain."

/** Bytes a character takes in UTF-8. */
function octets(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0
  return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4
}

/**
 * Folds one iCalendar content line so that no line is longer than 75 octets (RFC 5545, 3.1): the rest
 * continues on the next line after a single space. A multi-byte character is never split.
 */
export function foldLine(line: string): string {
  const out: string[] = []
  let part = ''
  let size = 0
  for (const ch of line) {
    const n = octets(ch)
    if (size + n > 75) {
      out.push(part)
      part = ' '
      size = 1
    }
    part += ch
    size += n
  }
  out.push(part)
  return out.join('\r\n')
}

/** Escapes a TEXT value (RFC 5545, 3.3.11). */
const icsText = (s: string): string => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/**
 * An iCalendar file with one event, "Check in on your quests", every day at `time`, with an alert when
 * it starts. Opening the file adds it to the phone's or computer's calendar, which then does the reminding.
 *
 * The times are "floating" (no time zone): the reminder comes at `time` on the clock wherever the user is.
 */
export function buildIcs(time: string, now: Date = new Date()): string {
  const hhmm = validTime(time) ? time : DEFAULT_REMINDER.time
  const [h, m] = hhmm.split(':').map(Number)
  // Clock arithmetic is done in UTC so adding five minutes never runs into a daylight-saving change.
  const at = (minutes: number): string => {
    const t = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), h, m + minutes))
    return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`
  }
  const stamp =
    `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
    `T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Harmony OS//Daily check-in//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    // The same id for the same time of day, so adding the file twice does not make two reminders.
    `UID:daily-check-in-${hhmm.replace(':', '')}@canopy-os`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${at(0)}`,
    `DTEND:${at(5)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${icsText(ICS_SUMMARY)}`,
    `DESCRIPTION:${icsText(ICS_DESCRIPTION)}`,
    // Five minutes a day should not show the user as busy.
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(ICS_SUMMARY)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/* ---------- browser notifications ---------- */

export type NotificationState = 'unsupported' | 'default' | 'granted' | 'denied'

const NOTIFY_TITLE = 'Harmony OS'
/** One reminder in the notification tray at a time: today's replaces an old one left there. */
const NOTIFY_TAG = 'canopy-os-daily-check-in'
const NOTIFY_ICON = 'icons/icon-192.png'

/** Whether this browser can show notifications here, and whether the user has allowed them. */
export function notificationState(): NotificationState {
  try {
    // Inside Claude the app runs in a frame that cannot notify, whatever the browser says.
    if (typeof Notification === 'undefined' || isArtifact()) return 'unsupported'
    const permission = Notification.permission
    return permission === 'granted' || permission === 'denied' ? permission : 'default'
  } catch {
    return 'unsupported'
  }
}

/**
 * Asks the user to allow notifications. Browsers only show the question in answer to a click or tap,
 * so call this straight from the handler (before any await).
 */
export async function requestNotifications(): Promise<NotificationState> {
  if (notificationState() === 'unsupported') return 'unsupported'
  try {
    await new Promise<void>((resolve, reject) => {
      // Older Safari takes a callback and returns nothing; everything else returns a promise.
      const asked = Notification.requestPermission(() => resolve()) as Promise<NotificationPermission> | undefined
      asked?.then(() => resolve(), reject)
    })
  } catch {
    /* the question could not be asked: report the state as it stands */
  }
  return notificationState()
}

/**
 * Shows "Harmony OS: <n> quest(s) left to check in today." Goes through the service worker when the app
 * has one (the only way that works on Android), else a plain notification. Returns false when it could
 * not be shown; never throws.
 */
export async function showReminder(pendingCount: number): Promise<boolean> {
  try {
    if (notificationState() !== 'granted') return false
    // A new reminder with the same tag should still alert (Chromium needs to be told so).
    const options: NotificationOptions & { renotify: boolean } = {
      body: reminderBody(pendingCount),
      tag: NOTIFY_TAG,
      icon: NOTIFY_ICON,
      renotify: true,
    }
    try {
      const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
      if (registration) {
        await registration.showNotification(NOTIFY_TITLE, options)
        return true
      }
    } catch {
      /* no usable service worker: try a plain notification */
    }
    const note = new Notification(NOTIFY_TITLE, options)
    note.onclick = () => {
      window.focus()
      window.location.hash = 'stats-training'
      note.close()
    }
    return true
  } catch {
    return false
  }
}
