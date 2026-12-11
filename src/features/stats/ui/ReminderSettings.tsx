import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Panel } from '../../../components/Panel'
import { isArtifact, saveFile } from '../../../lib/platform'
import { toast } from '../../../lib/store'
import {
  buildIcs,
  ICS_FILENAME,
  notificationState,
  requestNotifications,
  saveReminder,
  showReminder,
  useReminder,
  validTime,
  type NotificationState,
} from '../logic/reminder'
import type { ReminderSettingsProps } from './contracts'

/** What a web app cannot do, said plainly. Always on screen, whatever the settings are. */
const LIMIT =
  'A website can only notify you while Harmony OS is open or was used recently. For a reminder that always arrives, add it to your calendar.'

const STATE: Record<NotificationState, { text: string; tone: 'ok' | 'warn' | 'plain' }> = {
  granted: { text: 'Notifications are on for this device.', tone: 'ok' },
  denied: {
    text: "Notifications are blocked for this site. Allow them in your browser's site settings, or use the calendar reminder.",
    tone: 'warn',
  },
  unsupported: { text: "This browser can't show notifications here. Use the calendar reminder.", tone: 'warn' },
  default: { text: "Notifications aren't allowed yet on this device.", tone: 'plain' },
}

/**
 * The daily reminder's settings: on or off and the time, what this browser allows, and the calendar
 * file for a reminder that does not depend on the app being open. Kept per device.
 */
export function ReminderSettings(props: ReminderSettingsProps) {
  // Inside Claude an artifact can neither show notifications nor save a calendar file.
  if (isArtifact()) {
    return (
      <Panel label="Daily reminder">
        <p className="rem-limit">
          Reminders are not available inside Claude. Open Harmony OS as the web app (ideally added to your home screen) to get a daily
          notification or a calendar reminder.
        </p>
      </Panel>
    )
  }
  return <ReminderControls {...props} />
}

function ReminderControls({ pendingCount }: ReminderSettingsProps) {
  const prefs = useReminder()
  const [perm, setPerm] = useState<NotificationState>(notificationState)
  /** what is in the time field while it is not a whole time (cleared, or half typed); null once it is */
  const [draft, setDraft] = useState<string | null>(null)

  // Permission can be changed in the browser's settings while the app sits in the background.
  useEffect(() => {
    const refresh = () => setPerm(notificationState())
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  /** Asked straight from the click or tap: browsers only show the question then. */
  const allow = () => void requestNotifications().then(setPerm)

  const turn = (on: boolean) => {
    saveReminder({ ...prefs, enabled: on })
    if (on) allow()
  }

  const changeTime = (value: string) => {
    const time = value.slice(0, 5)
    if (validTime(time)) {
      setDraft(null)
      saveReminder({ ...prefs, time })
    } else {
      setDraft(value)
    }
  }

  const addToCalendar = async () => {
    const saved = await saveFile(new Blob([buildIcs(prefs.time)], { type: 'text/calendar' }), ICS_FILENAME)
    toast(saved ? 'Calendar reminder saved. Open the file to add it.' : "Couldn't save the calendar file here.")
  }

  const sendTest = async () => {
    const shown = await showReminder(pendingCount)
    setPerm(notificationState())
    toast(shown ? "Test sent. If nothing shows, check your device's notification settings for this browser." : "Couldn't show a notification here.")
  }

  const state = STATE[perm]

  return (
    <Panel label="Daily reminder" aside={<span className={'pill ' + (prefs.enabled ? 't-green' : 't-gray')}>{prefs.enabled ? 'On' : 'Off'}</span>}>
      <div className="rem">
        <div className="rem-row">
          <div className="rem-main">
            <label className="rem-on" htmlFor="reminder-on">
              <input
                id="reminder-on"
                type="checkbox"
                role="switch"
                className="switch"
                checked={prefs.enabled}
                aria-describedby="reminder-hint"
                onChange={(e) => turn(e.target.checked)}
              />
              <span>Remind me every day</span>
            </label>
            <p className="rem-hint" id="reminder-hint">
              Only when quests are still open. A note also shows in the app.
            </p>
          </div>
          <div className="rem-at">
            <label htmlFor="reminder-time">Time</label>
            <input
              id="reminder-time"
              type="time"
              className="rem-time num"
              value={draft ?? prefs.time}
              onChange={(e) => changeTime(e.target.value)}
              onBlur={() => setDraft(null)}
            />
          </div>
        </div>

        {/* Always in the page so the result of turning the reminder on is read out when it changes. */}
        <div className={`rem-state${prefs.enabled ? ` ${state.tone}` : ''}`} role="status">
          {prefs.enabled ? (
            <>
              <p>{state.text}</p>
              {perm === 'default' ? (
                <button type="button" className="btn" id="reminder-allow" onClick={allow}>
                  Allow notifications
                </button>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="rem-foot">
          <p className="rem-limit">{LIMIT}</p>
          <div className="rem-acts">
            <button type="button" className="btn" id="reminder-calendar" onClick={() => void addToCalendar()}>
              <Icon n="cal" s={15} />
              Add to calendar
            </button>
            {perm === 'granted' ? (
              <button type="button" className="btn ghost" id="reminder-test" onClick={() => void sendTest()}>
                <Icon n="bell" s={15} />
                Send a test notification
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </Panel>
  )
}
