/** Projects & Tasks: the same tasks seen four ways (by project, as a board, as one list, as throughput charts). */
import { useEffect, useRef, useState } from 'react'
import { ScreenHeader } from '../../components/Headers'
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
  { key: 'all', icon: 'list', label: 'All' },
  { key: 'ins', icon: 'chart', label: 'Throughput' },
]

/** Where the last opened sub-tab is remembered. */
const TAB_KEY = 'canopy-os:ptab'

const savedTab = (): Tab => {
  const saved = lsGet<unknown>(TAB_KEY)
  return TABS.find((t) => t.key === saved)?.key ?? 'by'
}

/** "1 project", "3 projects". */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Scrolls a sideways-scrolling strip just enough to show its selected chip in full. */
function revealSelected(list: HTMLElement | null) {
  const chip = list?.querySelector<HTMLElement>('[aria-selected="true"]')
  if (!list || !chip) return
  const c = chip.getBoundingClientRect()
  const l = list.getBoundingClientRect()
  const pad = 16
  if (c.left < l.left + pad) list.scrollLeft += c.left - l.left - pad
  else if (c.right > l.right - pad) list.scrollLeft += c.right - l.right + pad
}

export function ProjectsView() {
  const s = useStore()
  const [tab, setTabState] = useState<Tab>(savedTab)
  const [hideDone, setHideDone] = useState(false)
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => revealSelected(tabs.current), [tab])
  const setTab = (t: Tab) => {
    setTabState(t)
    lsSet(TAB_KEY, t)
  }
  const open = s.tasks.filter((t) => t.status !== 'done')
  const late = open.filter((t) => isOverdue(t)).length

  return (
    <>
      <ScreenHeader
        title="Projects"
        sub={
          <span className="pv-sum">
            {s.ready ? (
              <>
                {`${plural(s.projects.length, 'project')} · ${plural(open.length, 'open task')}`}
                {late ? <span className="late">{` · ${late} overdue`}</span> : null}
              </>
            ) : (
              'Loading…'
            )}
          </span>
        }
        right={
          <button type="button" className="round-btn green" aria-label="New task" title="New task" onClick={() => openModal({ type: 'task' })}>
            <Icon n="plus" s={22} />
          </button>
        }
      />
      <div className="tabs pv-tabs" role="tablist" aria-label="Ways to see your tasks" ref={tabs}>
        {TABS.map((t) => (
          <button key={t.key} type="button" className="tab" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            <Icon n={t.icon} s={16} />
            {t.label}
          </button>
        ))}
      </div>
      <div className="pv-tools">
        <button type="button" className="btn" onClick={() => openModal({ type: 'project' })}>
          <Icon n="plus" s={16} />
          New project
        </button>
        {tab !== 'ins' ? (
          <label className="pv-toggle">
            Hide done
            <input id="hide-done" type="checkbox" className="switch pv-switch" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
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
