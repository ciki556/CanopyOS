/**
 * The Stats tab: Stat Check. This file only decides which screen is showing; each screen lives in ui/.
 *
 *   Test      start screen, and the quiz itself once started
 *   Results   one run: stat web, level, class, stats, money paths, quests
 *   History   every past run and how each stat moved
 *   Training  daily quests for the weak stats
 *
 * "#stats-training" (and -test, -results, -history) opens the tab on that screen.
 */
import { useEffect, useRef, useState } from 'react'
import { ScreenHeader } from '../../components/Headers'
import { Icon, type IconName } from '../../components/Icon'
import { useMinimalChrome } from '../../lib/chrome'
import { clearSubRoute, useSubRoute } from '../../lib/router'
import { lsGet, lsSet } from '../../lib/storage/local'
import { useStore } from '../../lib/store'
import type { ID } from '../../lib/types'
import { inProgress, latestRun, previousRun, startQuiz } from './logic/session'
import { HistoryScreen } from './ui/HistoryScreen'
import { QuizScreen } from './ui/QuizScreen'
import { ResultsScreen } from './ui/ResultsScreen'
import { StartScreen } from './ui/StartScreen'
import { TrainingScreen } from './ui/TrainingScreen'

type Tab = 'test' | 'results' | 'history' | 'training'
const TAB_KEY = 'canopy-os:stats-tab'
const TABS: { id: Tab; icon: IconName; label: string }[] = [
  { id: 'test', icon: 'bolt', label: 'Test' },
  { id: 'results', icon: 'stats', label: 'Results' },
  { id: 'history', icon: 'line', label: 'History' },
  { id: 'training', icon: 'flame', label: 'Training' },
]
const isTab = (v: unknown): v is Tab => TABS.some((t) => t.id === v)

/** How long taps are ignored after the last answer, so a double-tap cannot land on whatever appears next. */
const SETTLE_MS = 600

export function StatsView() {
  const s = useStore()
  const sub = useSubRoute()
  const latest = latestRun(s.statRuns)
  const [tab, setTabRaw] = useState<Tab>(() => {
    if (isTab(sub)) return sub
    const saved = lsGet<Tab>(TAB_KEY)
    return isTab(saved) ? saved : 'test'
  })
  const [quizOpen, setQuizOpen] = useState(false)
  /** the run Results is showing; null means the latest */
  const [runId, setRunId] = useState<ID | null>(null)
  const [settling, setSettling] = useState(false)
  /** wraps the screen header, whose title takes keyboard focus when the quiz is left */
  const top = useRef<HTMLDivElement>(null)
  const focusHeading = useRef(false)
  useMinimalChrome(quizOpen)

  const show = (t: Tab) => {
    setTabRaw(t)
    lsSet(TAB_KEY, t)
  }
  /** a sub-tab picked by hand */
  const setTab = (t: Tab) => {
    show(t)
    setRunId(null)
    clearSubRoute()
  }

  // A link such as "#stats-training" asks for a particular screen.
  useEffect(() => {
    if (!isTab(sub)) return
    setQuizOpen(false)
    setRunId(null)
    show(sub)
  }, [sub])

  // Leaving the quiz (finished or paused): put keyboard focus on the heading so the new screen is announced.
  useEffect(() => {
    if (quizOpen || !focusHeading.current) return
    focusHeading.current = false
    const h = top.current?.querySelector('h1')
    if (!h) return
    // The shared header's title is not focusable by itself; -1 lets a script focus it without adding a Tab stop.
    h.tabIndex = -1
    h.focus()
  }, [quizOpen])

  useEffect(() => {
    if (!settling) return
    const t = setTimeout(() => setSettling(false), SETTLE_MS)
    return () => clearTimeout(t)
  }, [settling])

  const leaveQuiz = () => {
    focusHeading.current = true
    setQuizOpen(false)
  }
  const retake = () => {
    setQuizOpen(false)
    setTab('test')
  }

  if (quizOpen && s.statQuiz.active) {
    return (
      <div className="st-view">
        <ScreenHeader title="Stat Check" sub="Answer with what you actually did." />
        <QuizScreen
          onPause={leaveQuiz}
          onFinished={(id) => {
            setSettling(true)
            leaveQuiz()
            setRunId(id)
            show('results')
          }}
        />
      </div>
    )
  }

  const shown = (runId ? s.statRuns.find((r) => r.id === runId) : null) ?? latest
  const isLatest = !!shown && shown.id === latest?.id

  return (
    <div className={'st-view' + (settling ? ' settling' : '')}>
      <div className="st-top" ref={top}>
        <ScreenHeader
          title="Stat Check"
          sub={
            <span className="st-sum">
              {!s.ready
                ? 'Loading…'
                : latest
                  ? `${s.statRuns.length} ${s.statRuns.length === 1 ? 'run' : 'runs'} saved${inProgress(s.statQuiz) ? ' · a test is in progress' : ''}`
                  : 'Ten stats, a class, and what to train next.'}
            </span>
          }
        />
      </div>
      <div className="tabs st-tabs" role="tablist" aria-label="Stat Check">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="tab" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            <Icon n={t.icon} s={16} />
            <span className="st-tab-l">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'test' ? (
        <StartScreen
          onStart={() => {
            startQuiz()
            setQuizOpen(true)
          }}
          onContinue={() => setQuizOpen(true)}
          onSeeLast={() => setTab('results')}
        />
      ) : null}
      {tab === 'results' ? (
        shown ? (
          <ResultsScreen
            run={shown}
            previous={previousRun(s.statRuns, shown)}
            isLatest={isLatest}
            onRetake={retake}
            // Quests are always picked from the latest result, so only offer training there.
            onTrain={isLatest ? () => setTab('training') : undefined}
            onShowLatest={() => setRunId(null)}
          />
        ) : (
          <section className="panel st-empty">
            <span className="st-empty-ic" aria-hidden="true">
              <Icon n="stats" s={26} />
            </span>
            <p className="empty">{s.ready ? 'No result yet. Take the test and your character sheet appears here.' : 'Loading your saved data…'}</p>
            <button type="button" className="btn pri" onClick={() => setTab('test')}>
              Go to the test
            </button>
          </section>
        )
      ) : null}
      {tab === 'history' ? (
        <HistoryScreen
          onOpenRun={(id) => {
            setRunId(id)
            show('results')
          }}
          onRetake={retake}
        />
      ) : null}
      {tab === 'training' ? <TrainingScreen onRetake={retake} onSeeResults={() => setTab('results')} /> : null}
    </div>
  )
}
