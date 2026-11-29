/**
 * The Stats tab: Stat Check. This file only decides which screen is showing; each screen lives in ui/.
 *
 *   Test      start screen, and the quiz itself once started
 *   Results   one run: stat web, level, class, stats, money paths, quests
 *   History   every past run and how each stat moved
 *   Training  daily quests for the weak stats (hidden until TRAINING_ENABLED)
 */
import { useState } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { useMinimalChrome } from '../../lib/chrome'
import { lsGet, lsSet } from '../../lib/storage/local'
import { useStore } from '../../lib/store'
import type { ID } from '../../lib/types'
import { inProgress, latestRun, previousRun, startQuiz } from './logic/session'
import { HistoryScreen } from './ui/HistoryScreen'
import { QuizScreen } from './ui/QuizScreen'
import { ResultsScreen } from './ui/ResultsScreen'
import { StartScreen } from './ui/StartScreen'
import { TrainingScreen } from './ui/TrainingScreen'

export const TRAINING_ENABLED = false

type Tab = 'test' | 'results' | 'history' | 'training'
const TAB_KEY = 'canopy-os:stats-tab'
const TABS: { id: Tab; icon: IconName; label: string }[] = [
  { id: 'test', icon: 'bolt', label: 'Test' },
  { id: 'results', icon: 'stats', label: 'Results' },
  { id: 'history', icon: 'line', label: 'History' },
  { id: 'training', icon: 'flame', label: 'Training' },
]

export function StatsView() {
  const s = useStore()
  const latest = latestRun(s.statRuns)
  const [tab, setTabRaw] = useState<Tab>(() => {
    const saved = lsGet<Tab>(TAB_KEY)
    return saved && TABS.some((t) => t.id === saved) && (saved !== 'training' || TRAINING_ENABLED) ? saved : 'test'
  })
  const [quizOpen, setQuizOpen] = useState(false)
  /** the run Results is showing; null means the latest */
  const [runId, setRunId] = useState<ID | null>(null)
  useMinimalChrome(quizOpen)

  const setTab = (t: Tab) => {
    setTabRaw(t)
    lsSet(TAB_KEY, t)
    if (t !== 'results') setRunId(null)
  }
  const retake = () => {
    setQuizOpen(false)
    setTab('test')
  }

  if (quizOpen && s.statQuiz.active) {
    return (
      <QuizScreen
        onPause={() => setQuizOpen(false)}
        onFinished={(id) => {
          setQuizOpen(false)
          setRunId(id)
          setTabRaw('results')
          lsSet(TAB_KEY, 'results')
        }}
      />
    )
  }

  const shown = (runId ? s.statRuns.find((r) => r.id === runId) : null) ?? latest
  const tabs = TABS.filter((t) => t.id !== 'training' || TRAINING_ENABLED)

  return (
    <>
      <div className="pv-head">
        <div>
          <h2 className="vh">Stat Check</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            {!s.ready
              ? 'Loading…'
              : latest
                ? `${s.statRuns.length} ${s.statRuns.length === 1 ? 'run' : 'runs'} saved${inProgress(s.statQuiz) ? ' · a test is in progress' : ''}`
                : 'Ten stats, a class, and what to train next.'}
          </p>
        </div>
      </div>
      <div className="subtabs">
        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} className="tab" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              <Icon n={t.icon} s={15} />
              {t.label}
            </button>
          ))}
        </div>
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
            isLatest={shown.id === latest?.id}
            onRetake={retake}
            onTrain={TRAINING_ENABLED ? () => setTab('training') : undefined}
          />
        ) : (
          <section className="panel">
            <p className="empty">{s.ready ? 'No result yet. Take the test and your character sheet appears here.' : 'Loading your saved data…'}</p>
            <button className="btn pri" style={{ marginTop: 8 }} onClick={() => setTab('test')}>
              Go to the test
            </button>
          </section>
        )
      ) : null}
      {tab === 'history' ? (
        <HistoryScreen
          onOpenRun={(id) => {
            setRunId(id)
            setTabRaw('results')
            lsSet(TAB_KEY, 'results')
          }}
          onRetake={retake}
        />
      ) : null}
      {tab === 'training' && TRAINING_ENABLED ? <TrainingScreen onRetake={retake} onSeeResults={() => setTab('results')} /> : null}
    </>
  )
}
