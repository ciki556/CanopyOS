import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetForTests } from '../../../lib/store'
import type { Quest } from '../../../lib/types'
import { ReminderSettings } from '../ui/ReminderSettings'
import { ReminderWatcher } from '../ui/ReminderWatcher'
import {
  buildIcs,
  DEFAULT_REMINDER,
  foldLine,
  getReminder,
  loadDismissed,
  loadReminder,
  noticeDue,
  noticeText,
  notificationState,
  pendingToday,
  reminderBody,
  reminderDue,
  REMINDER_KEY,
  requestNotifications,
  saveDismissed,
  saveReminder,
  showReminder,
  subscribeReminder,
  validTime,
  type ReminderPrefs,
} from './reminder'

const TODAY = '2026-11-29'
/** A moment on 2026-11-29, local time. */
const at = (h: number, m = 0, s = 0) => new Date(2026, 10, 29, h, m, s)

const quest = (id: string, extra: Partial<Quest> = {}): Quest => ({
  id, stat: 'dis', title: `Quest ${id}`, custom: false, kind: 'daily', unit: '', weeklyTarget: 0,
  log: {}, startedAt: '2026-11-01', runId: null, active: true, endedAt: null, createdAt: 0, ...extra,
})

const prefs = (extra: Partial<ReminderPrefs> = {}): ReminderPrefs => ({ enabled: true, time: '20:00', lastShown: null, ...extra })

/** A stand-in for the browser's localStorage. */
function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('pendingToday', () => {
  it('counts the running quests with nothing checked in or logged that day', () => {
    const quests = [
      quest('a'),
      quest('b', { log: { [TODAY]: 1 } }),
      quest('c', { log: { '2026-11-28': 1 } }),
      quest('d', { kind: 'count', weeklyTarget: 5, log: { [TODAY]: 3 } }),
      quest('e', { kind: 'count', weeklyTarget: 5, log: { [TODAY]: 0 } }),
    ]
    expect(pendingToday(quests, TODAY)).toBe(3) // a, c and e
  })

  it('a quest unticked again is pending again', () => {
    expect(pendingToday([quest('a', { log: { [TODAY]: 0 } })], TODAY)).toBe(1)
  })

  it('ignores ended quests', () => {
    expect(pendingToday([quest('a', { active: false, endedAt: '2026-11-20' })], TODAY)).toBe(0)
  })

  it('is zero with no quests, and when all are done', () => {
    expect(pendingToday([], TODAY)).toBe(0)
    expect(pendingToday([quest('a', { log: { [TODAY]: 1 } })], TODAY)).toBe(0)
  })
})

describe('reminderDue', () => {
  it('is due at the reminder time and after it', () => {
    expect(reminderDue(prefs(), at(20, 0), 2)).toBe(true)
    expect(reminderDue(prefs(), at(23, 59), 1)).toBe(true)
  })

  it('is not due before the reminder time', () => {
    expect(reminderDue(prefs(), at(19, 59, 59), 2)).toBe(false)
    expect(reminderDue(prefs({ time: '07:30' }), at(7, 29), 2)).toBe(false)
    expect(reminderDue(prefs({ time: '07:30' }), at(7, 30), 2)).toBe(true)
  })

  it('is never due while the reminder is off', () => {
    expect(reminderDue(prefs({ enabled: false }), at(21), 2)).toBe(false)
  })

  it('is not due when nothing is pending', () => {
    expect(reminderDue(prefs(), at(21), 0)).toBe(false)
  })

  it('shows once a day: not again after it was shown today, but again tomorrow', () => {
    expect(reminderDue(prefs({ lastShown: TODAY }), at(21), 2)).toBe(false)
    expect(reminderDue(prefs({ lastShown: '2026-11-28' }), at(21), 2)).toBe(true)
  })

  it('a midnight reminder is due all day', () => {
    expect(reminderDue(prefs({ time: '00:00' }), at(0, 0), 1)).toBe(true)
  })

  it('a time that is not a time is never due', () => {
    expect(reminderDue(prefs({ time: '' }), at(21), 2)).toBe(false)
    expect(reminderDue(prefs({ time: '25:00' }), at(21), 2)).toBe(false)
  })
})

describe('noticeDue', () => {
  it('shows once the time has passed and quests are pending, whether or not a notification was shown', () => {
    expect(noticeDue(prefs(), at(20, 0), 2, null)).toBe(true)
    expect(noticeDue(prefs({ lastShown: TODAY }), at(21), 2, null)).toBe(true)
  })

  it('stays away before the time, with nothing pending, and while the reminder is off', () => {
    expect(noticeDue(prefs(), at(19, 59), 2, null)).toBe(false)
    expect(noticeDue(prefs(), at(21), 0, null)).toBe(false)
    expect(noticeDue(prefs({ enabled: false }), at(21), 2, null)).toBe(false)
  })

  it('is dismissed for the day only', () => {
    expect(noticeDue(prefs(), at(21), 2, TODAY)).toBe(false)
    expect(noticeDue(prefs(), at(21), 2, '2026-11-28')).toBe(true)
  })
})

describe('the words', () => {
  it('says quest or quests', () => {
    expect(reminderBody(1)).toBe('1 quest left to check in today.')
    expect(reminderBody(3)).toBe('3 quests left to check in today.')
    expect(noticeText(1)).toBe('You have 1 quest to check in today.')
    expect(noticeText(2)).toBe('You have 2 quests to check in today.')
  })
})

describe('validTime', () => {
  it('takes 24h HH:MM and nothing else', () => {
    for (const ok of ['00:00', '07:05', '20:00', '23:59']) expect(validTime(ok)).toBe(true)
    for (const bad of ['', '7:05', '24:00', '12:60', '20:00:00', '8pm', null, undefined, 2000]) expect(validTime(bad)).toBe(false)
  })
})

describe('foldLine', () => {
  const bytes = (s: string) => new TextEncoder().encode(s).length
  const unfold = (s: string) => s.replace(/\r\n /g, '')

  it('leaves a line of 75 octets or fewer alone', () => {
    expect(foldLine('SUMMARY:Short')).toBe('SUMMARY:Short')
    const exact = 'X'.repeat(75)
    expect(foldLine(exact)).toBe(exact)
  })

  it('folds a longer line at 75 octets and continues after CRLF and one space', () => {
    const line = 'DESCRIPTION:' + 'abcdefghij'.repeat(20)
    const folded = foldLine(line)
    const parts = folded.split('\r\n')
    expect(parts.length).toBe(3)
    expect(parts[0]).toHaveLength(75)
    for (const p of parts) expect(bytes(p)).toBeLessThanOrEqual(75)
    for (const p of parts.slice(1)) expect(p.startsWith(' ')).toBe(true)
    expect(unfold(folded)).toBe(line)
  })

  it('counts octets, not characters, and never splits a multi-byte character', () => {
    const line = 'SUMMARY:' + 'é€𝄞'.repeat(30) // 2, 3 and 4 octets each
    const folded = foldLine(line)
    const parts = folded.split('\r\n')
    expect(parts.length).toBeGreaterThan(3)
    for (const p of parts) {
      expect(bytes(p)).toBeLessThanOrEqual(75)
      expect(p).not.toContain('�')
      // no half of a surrogate pair at either end
      expect(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(p.trimStart())).toBe(false)
    }
    expect(unfold(folded)).toBe(line)
  })
})

describe('buildIcs', () => {
  const now = at(18, 30, 15)
  const ics = buildIcs('20:00', now)
  /** The content lines with folding undone. */
  const lines = (file: string) => file.replace(/\r\n /g, '').split('\r\n')
  const stampOf = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

  it('uses CRLF line endings throughout, with one at the end', () => {
    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('keeps every line within 75 octets', () => {
    const physical = ics.split('\r\n')
    expect(physical.some((l) => l.startsWith(' '))).toBe(true) // the description is long enough to fold
    for (const l of physical) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
  })

  it('is one daily event in a calendar, with an alert when it starts', () => {
    expect(lines(ics)).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Harmony OS//Daily check-in//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:daily-check-in-2000@canopy-os',
      `DTSTAMP:${stampOf(now)}`,
      'DTSTART:20261129T200000',
      'DTEND:20261129T200500',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Check in on your quests',
      "DESCRIPTION:Open Harmony OS and check in on today's quests. Missing one day is fine. Missing two in a row breaks the chain.",
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Check in on your quests',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ])
  })

  it('stamps the file in UTC and starts the event in floating local time', () => {
    const all = lines(ics)
    expect(all.find((l) => l.startsWith('DTSTAMP:'))).toMatch(/^DTSTAMP:\d{8}T\d{6}Z$/)
    expect(all.find((l) => l.startsWith('DTSTART'))).toMatch(/^DTSTART:\d{8}T\d{6}$/)
    expect(all.find((l) => l.startsWith('DTEND'))).toMatch(/^DTEND:\d{8}T\d{6}$/)
    expect(ics).not.toContain('TZID')
  })

  it('starts today even when the time has already passed', () => {
    expect(buildIcs('06:15', now)).toContain('DTSTART:20261129T061500\r\n')
  })

  it('lasts five minutes, across midnight, a month end and a year end', () => {
    expect(buildIcs('23:58', now)).toContain('DTSTART:20261129T235800\r\nDTEND:20261130T000300\r\n')
    expect(buildIcs('23:57', new Date(2026, 10, 30, 9))).toContain('DTSTART:20261130T235700\r\nDTEND:20261201T000200\r\n')
    expect(buildIcs('23:59', new Date(2026, 11, 31, 9))).toContain('DTSTART:20261231T235900\r\nDTEND:20270101T000400\r\n')
  })

  it('gives the same time of day the same UID, and another time another one', () => {
    const uid = (file: string) => lines(file).find((l) => l.startsWith('UID:'))
    expect(uid(buildIcs('20:00', at(9)))).toBe(uid(buildIcs('20:00', new Date(2026, 11, 5, 9))))
    expect(uid(buildIcs('07:30', now))).toBe('UID:daily-check-in-0730@canopy-os')
  })

  it('falls back to 20:00 for a time that is not a time', () => {
    expect(buildIcs('', now)).toContain('DTSTART:20261129T200000\r\n')
  })

  it('opens and closes every component in order', () => {
    const stack: string[] = []
    for (const l of lines(ics)) {
      if (l.startsWith('BEGIN:')) stack.push(l.slice(6))
      if (l.startsWith('END:')) expect(stack.pop()).toBe(l.slice(4))
    }
    expect(stack).toEqual([])
  })

  it('defaults to now', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at(8, 0))
    expect(buildIcs('09:00')).toContain('DTSTART:20261129T090000\r\n')
  })
})

describe('loadReminder and saveReminder', () => {
  it('starts off, at 20:00, with nothing shown', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    expect(loadReminder()).toEqual({ enabled: false, time: '20:00', lastShown: null })
    expect(loadReminder()).toEqual(DEFAULT_REMINDER)
  })

  it('saves under canopy-os:reminder and loads it back', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    const saved: ReminderPrefs = { enabled: true, time: '07:30', lastShown: TODAY }
    saveReminder(saved)
    expect(REMINDER_KEY).toBe('canopy-os:reminder')
    expect(JSON.parse(storage.data.get('canopy-os:reminder')!)).toEqual(saved)
    expect(loadReminder()).toEqual(saved)
    expect(getReminder()).toEqual(saved)
  })

  it('falls back to the defaults for anything that is not a setting', () => {
    vi.stubGlobal('localStorage', memoryStorage({ [REMINDER_KEY]: JSON.stringify({ enabled: 'yes', time: '8pm', lastShown: 20261129 }) }))
    expect(loadReminder()).toEqual(DEFAULT_REMINDER)
    vi.stubGlobal('localStorage', memoryStorage({ [REMINDER_KEY]: 'not json' }))
    expect(loadReminder()).toEqual(DEFAULT_REMINDER)
    vi.stubGlobal('localStorage', memoryStorage({ [REMINDER_KEY]: JSON.stringify({ enabled: true }) }))
    expect(loadReminder()).toEqual({ enabled: true, time: '20:00', lastShown: null })
  })

  it('tells subscribers about a change, until they unsubscribe', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    const heard = vi.fn()
    const stop = subscribeReminder(heard)
    saveReminder(prefs({ time: '21:15' }))
    expect(heard).toHaveBeenCalledTimes(1)
    expect(getReminder().time).toBe('21:15')
    stop()
    saveReminder(prefs())
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('keeps working for this visit when the browser has no storage', () => {
    // no localStorage at all here: nothing can be saved, but the choice still holds until the page closes
    saveReminder(prefs({ time: '06:45' }))
    expect(loadReminder()).toEqual(DEFAULT_REMINDER)
    expect(getReminder()).toEqual(prefs({ time: '06:45' }))
  })

  it('remembers the day the notice was dismissed', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    expect(loadDismissed()).toBeNull()
    saveDismissed(TODAY)
    expect(loadDismissed()).toBe(TODAY)
  })
})

/** A stand-in for the browser's Notification, recording what was shown. */
function fakeNotification(permission: string, afterAsking = permission) {
  const shown: { title: string; options?: NotificationOptions }[] = []
  class FakeNotification {
    static permission = permission
    static requestPermission = vi.fn(async () => {
      FakeNotification.permission = afterAsking
      return afterAsking
    })
    onclick: (() => void) | null = null
    constructor(title: string, options?: NotificationOptions) {
      shown.push({ title, options })
    }
    close() {}
  }
  vi.stubGlobal('Notification', FakeNotification)
  return { shown, FakeNotification }
}

describe('notificationState', () => {
  it('is unsupported where there is no Notification API', () => {
    expect(notificationState()).toBe('unsupported')
  })

  it('reports what the user has allowed', () => {
    for (const p of ['default', 'granted', 'denied'] as const) {
      fakeNotification(p)
      expect(notificationState()).toBe(p)
    }
  })

  it('is unsupported inside Claude, whatever the browser says', () => {
    fakeNotification('granted')
    vi.stubGlobal('window', { claude: { use: async () => null } })
    expect(notificationState()).toBe('unsupported')
  })
})

describe('requestNotifications', () => {
  it('asks, and reports the answer', async () => {
    const { FakeNotification } = fakeNotification('default', 'granted')
    await expect(requestNotifications()).resolves.toBe('granted')
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1)
  })

  it('reports a refusal', async () => {
    fakeNotification('default', 'denied')
    await expect(requestNotifications()).resolves.toBe('denied')
  })

  it('works with the old callback form, which returns nothing', async () => {
    const { FakeNotification } = fakeNotification('default')
    FakeNotification.requestPermission = vi.fn((done?: (p: string) => void) => {
      FakeNotification.permission = 'granted'
      done?.('granted')
      return undefined as unknown as Promise<string>
    })
    await expect(requestNotifications()).resolves.toBe('granted')
  })

  it('does not ask where notifications cannot be shown', async () => {
    await expect(requestNotifications()).resolves.toBe('unsupported')
  })

  it('never throws when the question cannot be asked', async () => {
    const { FakeNotification } = fakeNotification('default')
    FakeNotification.requestPermission = vi.fn(() => {
      throw new Error('not from a click')
    })
    await expect(requestNotifications()).resolves.toBe('default')
  })
})

describe('showReminder', () => {
  it('shows nothing, and says so, until notifications are allowed', async () => {
    await expect(showReminder(2)).resolves.toBe(false)
    const { shown } = fakeNotification('default')
    await expect(showReminder(2)).resolves.toBe(false)
    expect(shown).toEqual([])
  })

  it('goes through the service worker when the app has one', async () => {
    const { shown } = fakeNotification('granted')
    const showNotification = vi.fn(async (_title: string, _options?: NotificationOptions) => {})
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ showNotification }) } })
    await expect(showReminder(2)).resolves.toBe(true)
    expect(showNotification).toHaveBeenCalledTimes(1)
    expect(showNotification.mock.calls[0][0]).toBe('Harmony OS')
    expect(showNotification.mock.calls[0][1]).toMatchObject({ body: '2 quests left to check in today.' })
    expect(shown).toEqual([])
  })

  it('falls back to a plain notification without a service worker', async () => {
    const { shown } = fakeNotification('granted')
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => undefined } })
    await expect(showReminder(1)).resolves.toBe(true)
    expect(shown).toHaveLength(1)
    expect(shown[0].title).toBe('Harmony OS')
    expect(shown[0].options).toMatchObject({ body: '1 quest left to check in today.' })
  })

  it('falls back when the browser has no service workers, or the worker refuses', async () => {
    const { shown } = fakeNotification('granted')
    vi.stubGlobal('navigator', {})
    await expect(showReminder(3)).resolves.toBe(true)
    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistration: async () => ({
          showNotification: async () => {
            throw new Error('no active worker')
          },
        }),
      },
    })
    await expect(showReminder(3)).resolves.toBe(true)
    expect(shown).toHaveLength(2)
  })

  it('returns false instead of throwing when nothing can show it', async () => {
    const { FakeNotification } = fakeNotification('granted')
    class Illegal extends FakeNotification {
      constructor() {
        super('x')
        throw new TypeError('Illegal constructor')
      }
    }
    Illegal.permission = 'granted'
    vi.stubGlobal('Notification', Illegal)
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => undefined } })
    await expect(showReminder(2)).resolves.toBe(false)
  })
})

describe('ReminderWatcher', () => {
  const render = () => renderToStaticMarkup(createElement(ReminderWatcher))
  const clock = (d: Date) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(d)
  }

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    resetForTests({ quests: [quest('a'), quest('b'), quest('c', { log: { [TODAY]: 1 } })] })
    saveReminder(prefs())
  })

  it('shows the notice once the reminder time has passed and quests are pending', () => {
    clock(at(20, 30))
    const html = render()
    expect(html).toContain('class="notice rem-notice"')
    expect(html).toContain('You have 2 quests to check in today.')
    expect(html).toContain('<a class="btn pri sm" href="#stats-training">Check in</a>')
    expect(html).toMatch(/<button type="button" class="iconbtn rem-notice-x" aria-label="Dismiss">/)
  })

  it('renders nothing before the reminder time', () => {
    clock(at(19, 59))
    expect(render()).toBe('')
  })

  it('renders nothing when every quest is checked in', () => {
    clock(at(21))
    resetForTests({ quests: [quest('c', { log: { [TODAY]: 1 } })] })
    expect(render()).toBe('')
  })

  it('renders nothing while the reminder is off', () => {
    clock(at(21))
    saveReminder(prefs({ enabled: false }))
    expect(render()).toBe('')
  })

  it('renders nothing once dismissed for the day, and comes back the next day', () => {
    saveDismissed(TODAY)
    clock(at(21))
    expect(render()).toBe('')
    clock(new Date(2026, 10, 30, 21))
    expect(render()).toContain('You have 3 quests to check in today.')
  })

  it('still shows after the notification was sent', () => {
    clock(at(21))
    saveReminder(prefs({ lastShown: TODAY }))
    expect(render()).toContain('You have 2 quests to check in today.')
  })
})

describe('ReminderSettings', () => {
  const render = (pendingCount = 2) => renderToStaticMarkup(createElement(ReminderSettings, { pendingCount }))
  const LIMIT =
    'A website can only notify you while Harmony OS is open or was used recently. For a reminder that always arrives, add it to your calendar.'

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    resetForTests()
  })

  it('shows the switch, the time, the limitation and the calendar button', () => {
    saveReminder({ ...DEFAULT_REMINDER })
    const html = render()
    expect(html).toContain('<span>Daily reminder</span>')
    expect(html).toMatch(/<input id="reminder-on" type="checkbox" role="switch" class="switch"[^>]*\/><span>Remind me every day<\/span>/)
    expect(html).not.toMatch(/<input id="reminder-on"[^>]*checked/)
    expect(html).toContain('<label for="reminder-time">Time</label>')
    expect(html).toMatch(/<input id="reminder-time" type="time"[^>]*value="20:00"\/>/)
    expect(html).toContain(LIMIT)
    expect(html).toContain('Add to calendar</button>')
  })

  it('says nothing about notifications while the reminder is off', () => {
    saveReminder({ ...DEFAULT_REMINDER })
    expect(render()).toContain('<div class="rem-state" role="status"></div>')
  })

  it('unsupported: points to the calendar reminder', () => {
    saveReminder(prefs({ time: '07:30' }))
    const html = render()
    expect(html).toMatch(/<input id="reminder-on"[^>]*checked=""/)
    expect(html).toContain('value="07:30"')
    expect(html).toContain('This browser can&#x27;t show notifications here. Use the calendar reminder.')
    expect(html).not.toContain('Send a test notification')
    expect(html).toContain(LIMIT)
  })

  it('granted: says so and offers a test notification', () => {
    fakeNotification('granted')
    saveReminder(prefs())
    const html = render()
    expect(html).toContain('<div class="rem-state ok" role="status"><p>Notifications are on for this device.</p></div>')
    expect(html).toContain('Send a test notification</button>')
  })

  it('denied: says how to allow them, or to use the calendar', () => {
    fakeNotification('denied')
    saveReminder(prefs())
    const html = render()
    expect(html).toContain(
      'Notifications are blocked for this site. Allow them in your browser&#x27;s site settings, or use the calendar reminder.',
    )
    expect(html).not.toContain('Send a test notification')
  })

  it('not answered yet: offers to ask again', () => {
    fakeNotification('default')
    saveReminder(prefs())
    const html = render()
    expect(html).toContain('<button type="button" class="btn" id="reminder-allow">Allow notifications</button>')
  })
})
