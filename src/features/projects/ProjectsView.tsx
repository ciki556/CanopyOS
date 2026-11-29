/** Projects & Tasks: the same tasks seen four ways (by project, as a board, as one table, as throughput charts). */
import { useState } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { lsGet, lsSet } from '../../lib/storage/local'
import { openModal, useStore } from '../../lib/store'
import { AllTasks } from './AllTasks'
import { Board } from './Board'
import { ByProject } from './ByProject'
import { Insights } from './Insights'
import { isOverdue } from './logic'

type Tab = 'by' | 'board' | 'all' | 'ins'

const TABS: readonly { key: Tab; icon: IconName; label: string }[] = [
  { key: 'by', icon: 'target', label: 'By project' },
  { key: 'board', icon: 'board', label: 'Board' },
  { key: 'all', icon: 'table', label: 'All' },
  { key: 'ins', icon: 'chart', label: 'Throughput' },
]

/** Where the last opened sub-tab is remembered. */
const TAB_KEY = 'canopy-os:ptab'

const savedTab = (): Tab => {
  const saved = lsGet<unknown>(TAB_KEY)
  return TABS.find((t) => t.key === saved)?.key ?? 'by'
}

export function ProjectsView() {
  const s = useStore()
  const [tab, setTabState] = useState<Tab>(savedTab)
  const [hideDone, setHideDone] = useState(false)
  const setTab = (t: Tab) => {
    setTabState(t)
    lsSet(TAB_KEY, t)
  }
  const open = s.tasks.filter((t) => t.status !== 'done')
  const late = open.filter((t) => isOverdue(t)).length

  return (
    <>
      <div className="pv-head">
        <div>
          <h2>Projects & Tasks</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            {s.ready ? `${s.projects.length} projects · ${open.length} open tasks${late ? ` · ${late} overdue` : ''}` : 'Loading…'}
          </p>
        </div>
        <div className="chips">
          <button className="btn" onClick={() => openModal({ type: 'project' })}>
            <Icon n="plus" s={14} />
            New project
          </button>
          <button className="btn pri" onClick={() => openModal({ type: 'task' })}>
            <Icon n="plus" s={14} />
            New task
          </button>
        </div>
      </div>
      <div className="subtabs">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} className="tab" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
              <Icon n={t.icon} s={15} />
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'ins' ? (
          <label className="toggle">
            <input id="hide-done" type="checkbox" className="ck" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
            Hide done
          </label>
        ) : null}
      </div>
      {tab === 'by' ? (
        <ByProject hideDone={hideDone} />
      ) : tab === 'board' ? (
        <Board hideDone={hideDone} />
      ) : tab === 'all' ? (
        <AllTasks hideDone={hideDone} />
      ) : (
        <Insights />
      )}
    </>
  )
}
