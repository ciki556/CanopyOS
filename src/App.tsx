import { Component, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { BottomBar } from './components/BottomBar'
import { Icon } from './components/Icon'
import { LockScreen } from './components/LockScreen'
import { GoalsView } from './features/goals/GoalsView'
import { HabitsView } from './features/habits/HabitsView'
import { HomeView } from './features/home/HomeView'
import { ModalHost } from './features/modals/ModalHost'
import { ProjectsView } from './features/projects/ProjectsView'
import { StatsView } from './features/stats/StatsView'
import { ReminderWatcher } from './features/stats/ui/ReminderWatcher'
import { AppNotices } from './components/NoticeSlot'
import { useIsMinimalChrome } from './lib/chrome'
import { useAutoLock } from './lib/lock/useAutoLock'
import { useRoute, type Route } from './lib/router'
import { boot, useStore } from './lib/store'

/** If a screen crashes, say so and keep the rest of the app (tabs, backup) usable instead of going blank. */
class ScreenBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false })
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="panel boundary" role="alert">
        <span className="boundary-ic" aria-hidden="true">
          <Icon n="info" s={26} />
        </span>
        <p className="boundary-msg">This screen ran into a problem and could not be shown.</p>
        <p className="boundary-note">
          Your data is still saved. Try another tab, or reload. If it keeps happening, export a backup from Settings.
        </p>
        <button className="btn pri" onClick={() => window.location.reload()}>
          Reload
        </button>
      </section>
    )
  }
}

/** An app-level notice under the header row: an icon, then the message. */
function Notice({ warn, alert, children }: { warn?: boolean; alert?: boolean; children: ReactNode }) {
  return (
    <div className={'notice app-notice' + (warn ? ' warn' : '')} role={alert ? 'alert' : undefined}>
      <Icon n="info" s={18} />
      <span>{children}</span>
    </div>
  )
}

const VIEWS: Record<Route, () => React.JSX.Element> = {
  home: HomeView,
  habits: HabitsView,
  projects: ProjectsView,
  goals: GoalsView,
  stats: StatsView,
}

export default function App() {
  const s = useStore()
  const route = useRoute()
  const minimal = useIsMinimalChrome()
  useEffect(() => {
    void boot()
  }, [])
  useEffect(() => {
    // The app scrolls inside #root, not the window (see base.css).
    document.getElementById('root')?.scrollTo(0, 0)
  }, [route])

  useAutoLock(s.lock === 'open')

  // While locked the app stays where it was underneath (hidden and unreachable), so unlocking returns to
  // the same place, scroll position included, with anything half-typed still there.
  const locked = s.lock === 'setup' || s.lock === 'locked'
  const scroll = useRef(0)
  useLayoutEffect(() => {
    const root = document.getElementById('root')
    if (!root) return
    if (locked) {
      scroll.current = root.scrollTop
      root.scrollTop = 0
    } else if (scroll.current) {
      root.scrollTop = scroll.current
    }
  }, [locked])

  // Nothing of the app is rendered until the PIN has been set (first visit) or entered once.
  if (locked && !s.ready) return <LockScreen />

  const View = VIEWS[route]
  const home = route === 'home'

  return (
    <>
      {locked ? <LockScreen /> : null}
      <div className={'shell' + (minimal ? ' minimal' : '') + (home ? ' home' : ' inner')} hidden={locked} inert={locked}>
        {/* Every screen draws its own header row and title (components/Headers.tsx); a running focus timer shows in it. */}
        {/* rendered under the open screen's header row (components/NoticeSlot.tsx) */}
        <AppNotices>
          {s.slow ? <Notice warn>Your saved data can't be reached yet. Still trying; anything shown may be out of date.</Notice> : null}
          {s.failed ? <Notice warn>Your saved data didn't load. Reload the page to try again.</Notice> : null}
          {s.saveFailed ? (
            <Notice warn alert>
              Changes are not being saved: this browser's storage is full or blocked. Export a backup from Settings so nothing is lost.
            </Notice>
          ) : null}
          {s.unreadable ? (
            <Notice warn>
              The data saved in this browser could not be read, so the app started empty. A copy of the old data was kept; importing a backup will
              restore your workspace.
            </Notice>
          ) : null}
          {s.readOnly ? <Notice>This workspace is private to its owner, so it shows up empty for you and changes won't be saved.</Notice> : null}

          <ReminderWatcher />
        </AppNotices>

        <main className="main">
          <ScreenBoundary resetKey={route}>
            <View />
          </ScreenBoundary>
        </main>

        <ModalHost />
        {s.toast ? (
          <div className="toast" role="status">
            {s.toast}
          </div>
        ) : null}
        <BottomBar route={route} />
      </div>
    </>
  )
}
