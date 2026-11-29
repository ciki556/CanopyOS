import { Component, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { BottomBar } from './components/BottomBar'
import { LockScreen } from './components/LockScreen'
import { Icon } from './components/Icon'
import { Rail } from './components/Rail'
import { GoalsView } from './features/goals/GoalsView'
import { HabitsView } from './features/habits/HabitsView'
import { HomeView } from './features/home/HomeView'
import { ModalHost } from './features/modals/ModalHost'
import { ProjectsView } from './features/projects/ProjectsView'
import { StatsView } from './features/stats/StatsView'
import { ReminderWatcher } from './features/stats/ui/ReminderWatcher'
import { useIsMinimalChrome } from './lib/chrome'
import { useAutoLock } from './lib/lock/useAutoLock'
import { CREDITS } from './lib/constants'
import { clockText, MONTHS, WEEKDAYS } from './lib/dates'
import { useRoute, type Route } from './lib/router'
import { boot, clearExamples, hasExamples, useStore } from './lib/store'
import { MODES, remaining, useTimer } from './lib/timer'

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
      <section className="panel" role="alert">
        <p>This screen ran into a problem and could not be shown.</p>
        <p className="st-note">
          Your data is still saved. Try another tab, or reload. If it keeps happening, export a backup from the side panel.
        </p>
        <button className="btn" style={{ marginTop: 12 }} onClick={() => window.location.reload()}>
          Reload
        </button>
      </section>
    )
  }
}

/** Shown in the header while the focus timer runs and you are on another tab. */
function TimerChip() {
  const t = useTimer()
  if (!t.running) return null
  return (
    <a className="chip live num" href="#home">
      <Icon n="play" s={11} />
      {clockText(remaining())} {MODES[t.mode]}
    </a>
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
  if (locked && !s.ready) return <LockScreen mode={s.lock as 'setup' | 'locked'} />

  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const View = VIEWS[route]
  const home = route === 'home'

  return (
    <>
      {locked ? <LockScreen mode={s.lock as 'setup' | 'locked'} /> : null}
      <div className={'shell' + (minimal ? ' minimal' : '') + (home ? '' : ' inner')} hidden={locked} inert={locked}>
        {home ? (
          <>
            <div className="banner">
              <img src="img/banner.jpg" alt="Morning fog over a rainforest canopy" />
            </div>
            <div className="mark">
              <Icon n="leaf" s={30} />
            </div>
            <header className="head">
              <div>
                <h1>Canopy OS</h1>
                <p>
                  {greeting}. It's {WEEKDAYS[now.getDay()]}, {MONTHS[now.getMonth()]} {now.getDate()}.
                </p>
              </div>
            </header>
          </>
        ) : (
          // Other tabs start straight with their own heading; only a running focus timer shows up here.
          <div className="topbar">
            <TimerChip />
          </div>
        )}

        {s.slow ? (
          <div className="notice warn">Your saved data can't be reached yet. Still trying; anything shown may be out of date.</div>
        ) : null}
        {s.failed ? <div className="notice warn">Your saved data didn't load. Reload the page to try again.</div> : null}
        {s.saveFailed ? (
          <div className="notice warn" role="alert">
            Changes are not being saved: this browser's storage is full or blocked. Export a backup from the side panel so nothing is lost.
          </div>
        ) : null}
        {s.unreadable ? (
          <div className="notice warn">
            The data saved in this browser could not be read, so the app started empty. A copy of the old data was kept; importing a backup
            will restore your workspace.
          </div>
        ) : null}
        {s.readOnly ? (
          <div className="notice">This workspace is private to its owner, so it shows up empty for you and changes won't be saved.</div>
        ) : null}
        {s.ready && hasExamples(s) ? (
          <div className="notice">
            <span>You're looking at example data, added so you can see how everything works.</span>
            <button className="btn sm" onClick={clearExamples}>
              Clear examples
            </button>
          </div>
        ) : null}

        <ReminderWatcher />

        <div className="layout">
          <Rail home={home} />
          <main className="main">
            <ScreenBoundary resetKey={route}>
              <View />
            </ScreenBoundary>
          </main>
        </div>

        <footer className="credits">
          Photos from Wikimedia Commons, cropped:{' '}
          {CREDITS.map((c, i) => (
            <span key={c.file}>
              {i ? ' · ' : ''}
              <a href={`https://commons.wikimedia.org/wiki/File:${encodeURI(c.file)}`} target="_blank" rel="noopener noreferrer">
                {c.title}
              </a>{' '}
              by {c.author} ({c.licence})
            </span>
          ))}
        </footer>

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
