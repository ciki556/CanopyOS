import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { ymd } from '../../../lib/dates'
import { getState, useStore } from '../../../lib/store'
import {
  getReminder,
  loadDismissed,
  noticeDue,
  noticeText,
  pendingToday,
  reminderDue,
  saveDismissed,
  saveReminder,
  showReminder,
  useReminder,
} from '../logic/reminder'
import { activeQuests } from '../logic/training'

const CHECK_EVERY_MS = 30_000

/** A notification is on its way: a slow service-worker lookup must not let the next check send a second. */
let sending = false

/** Sends today's notification when it is due, and remembers the day so it is sent once. */
async function notifyIfDue(now: Date): Promise<void> {
  const s = getState()
  if (!s.ready || sending) return
  const day = ymd(now)
  const pending = pendingToday(activeQuests(s.quests), day)
  if (!reminderDue(getReminder(), now, pending)) return
  sending = true
  try {
    if (await showReminder(pending)) saveReminder({ ...getReminder(), lastShown: day })
  } finally {
    sending = false
  }
}

/**
 * Mounted once at the top of the app. While the app is open it sends the daily notification when it is
 * due (every 30 seconds, and whenever the page comes back into view), and once the reminder time has
 * passed it shows a notice in the app for as long as quests are still open. The notice does not depend
 * on notifications, so it also covers browsers that cannot show them.
 */
export function ReminderWatcher() {
  const s = useStore()
  const prefs = useReminder()
  const [now, setNow] = useState(() => new Date())
  const [dismissed, setDismissed] = useState<string | null>(loadDismissed)

  useEffect(() => {
    const check = () => {
      const at = new Date()
      setNow(at)
      void notifyIfDue(at)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = window.setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // The first look comes as soon as the saved data has loaded, not up to 30 seconds later.
  useEffect(() => {
    if (s.ready) void notifyIfDue(new Date())
  }, [s.ready])

  const day = ymd(now)
  const pending = s.ready ? pendingToday(activeQuests(s.quests), day) : 0
  if (!noticeDue(prefs, now, pending, dismissed)) return null

  const dismiss = () => {
    saveDismissed(day)
    setDismissed(day)
  }

  return (
    <div className="notice rem-notice" role="status">
      <span className="rem-notice-ic" aria-hidden="true">
        <Icon n="bell" s={18} />
      </span>
      <span className="rem-notice-text">{noticeText(pending)}</span>
      <span className="rem-notice-acts">
        <a className="btn pri sm" href="#stats-training">
          Check in
        </a>
        <button type="button" className="iconbtn rem-notice-x" aria-label="Dismiss" onClick={dismiss}>
          <Icon n="x" s={18} />
        </button>
      </span>
    </div>
  )
}
