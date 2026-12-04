/** The two kinds of screen header in the redesign. */
import type { ReactNode } from 'react'
import { WEEKDAYS, MONTHS } from '../lib/dates'
import { openModal } from '../lib/store'
import { THEMES, useTheme } from '../lib/theme'
import { Icon } from './Icon'

/**
 * The app's logo, the H, in the colours of the scheme in use (public/img/logo-<scheme>.jpg). The icon on the
 * phone's home screen is always the purple one (public/icons).
 */
export function AppLogo({ className }: { className?: string }) {
  const current = useTheme()
  const scheme = THEMES.some((t) => t.id === current) ? current : 'sage'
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

/** Home's header: the logo, the greeting and the app's name, quick add and settings. */
export function GreetingHeader() {
  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return (
    <header className="app-head">
      <AppLogo />
      <div className="greet">
        <small>
          {greeting} · {WEEKDAYS[now.getDay()].slice(0, 3)} {now.getDate()} {MONTHS[now.getMonth()].slice(0, 3)}
        </small>
        <b>Harmony OS</b>
      </div>
      <button type="button" className="round-btn" aria-label="Add" title="Add" onClick={() => openModal({ type: 'quick' })}>
        <Icon n="plus" s={20} />
      </button>
      <SettingsButton />
    </header>
  )
}

/**
 * Every other tab's header: a round button back to Home on the left, the title in the middle and the
 * settings button on the right (or `right` instead).
 */
export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="screen-head">
      <a className="round-btn" href="#home" aria-label="Back to Home" title="Home">
        <Icon n="left" s={20} />
      </a>
      <h1>{title}</h1>
      {right ?? <SettingsButton />}
    </header>
  )
}
