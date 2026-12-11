/** The header row and title block every screen starts with, and the small pieces they are made of. */
import type { ReactNode } from 'react'
import { clockText } from '../lib/dates'
import { openModal } from '../lib/store'
import { THEMES, useTheme } from '../lib/theme'
import { MODES, remaining, useTimer } from '../lib/timer'
import { Icon } from './Icon'
import { NoticeSlot } from './NoticeSlot'

/**
 * The app's logo, the H, in the colours of the scheme in use (public/img/logo-<scheme>.jpg). The icon on the
 * phone's home screen is always the purple one (public/icons).
 */
export function AppLogo({ className }: { className?: string }) {
  const current = useTheme()
  const scheme = THEMES.some((t) => t.id === current) ? current : 'graphite'
  return (
    <span className={className ? `logo ${className}` : 'logo'}>
      <img src={`img/logo-${scheme}.jpg`} alt="" />
    </span>
  )
}

/** The round settings button used on every screen (opens the settings sheet). */
export function SettingsButton() {
  return (
    <button type="button" className="round-btn" aria-label="Settings" title="Settings" onClick={() => openModal({ type: 'settings' })}>
      <Icon n="gear" s={20} />
    </button>
  )
}

/** While the focus timer runs: a small light pill with the time left, linking to the timer. */
export function TimerChip() {
  const t = useTimer()
  if (!t.running) return null
  return (
    <a className="chip live num" href="#home-focus" aria-label={`${MODES[t.mode]}: ${clockText(remaining())} left. Open the timer`}>
      <Icon n="play" s={11} />
      {clockText(remaining())} {MODES[t.mode]}
    </a>
  )
}

/**
 * The two-line title under the header row: a short grey line 1 and the screen's heading (the only h1).
 * `big` (Home) draws line 1 as large as the heading; `aside` sits on the heading's row, at the right.
 */
export function TitleBlock({ title, sub, big, aside }: { title: string; sub?: ReactNode; big?: boolean; aside?: ReactNode }) {
  return (
    <div className={'title-block' + (big ? ' big' : '')}>
      {sub != null && sub !== false ? <p className="title-1">{sub}</p> : null}
      <div className="tb-row">
        <h1>{title}</h1>
        {aside}
      </div>
    </div>
  )
}

/**
 * Every screen but Home: the header row (a round button back on the left, the running timer in the middle,
 * the settings button or `right` on the right) and the title block under it.
 */
export function ScreenHeader({
  title,
  sub,
  right,
  back = '#home',
  backLabel = 'Back to Home',
  timer = true,
}: {
  title: string
  sub?: ReactNode
  right?: ReactNode
  back?: string
  backLabel?: string
  /** false hides the running-timer pill (on the timer's own screen) */
  timer?: boolean
}) {
  return (
    <>
      <header className="screen-head">
        <a className="round-btn" href={back} aria-label={backLabel} title={backLabel}>
          <Icon n="left" s={20} />
        </a>
        <div className="head-mid">{timer ? <TimerChip /> : null}</div>
        {right ?? <SettingsButton />}
      </header>
      <NoticeSlot />
      <TitleBlock title={title} sub={sub} />
    </>
  )
}
