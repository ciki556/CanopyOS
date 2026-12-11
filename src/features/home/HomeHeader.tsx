/** Home's header row: the logo, and the bell (reminders), add and settings buttons. */
import { AppLogo, SettingsButton } from '../../components/Headers'
import { Icon } from '../../components/Icon'
import { NoticeSlot } from '../../components/NoticeSlot'
import { openModal, useStore } from '../../lib/store'
import { useToday } from '../../lib/useToday'
import { hasAlerts } from './tools'

export function HomeHeader() {
  const s = useStore()
  const day = useToday()
  const alert = s.ready && hasAlerts(s, day)
  return (
    <>
      <header className="app-head">
        <AppLogo className="brand" />
        <span className="sr-only">Havoc</span>
        <div className="head-acts">
          <a className="round-btn" href="#home-reminders" aria-label={alert ? 'Reminders: something is due soon' : 'Reminders'} title="Reminders">
            <Icon n="bell" s={20} />
            {alert ? <span className="badge-dot" aria-hidden="true" /> : null}
          </a>
          <button type="button" className="round-btn" aria-label="Add" title="Add" onClick={() => openModal({ type: 'quick' })}>
            <Icon n="plus" s={20} />
          </button>
          <SettingsButton />
        </div>
      </header>
      <NoticeSlot />
    </>
  )
}
