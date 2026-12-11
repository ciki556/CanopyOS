/**
 * The Training tab: quests for the weak stats, checked in daily.
 *
 *   no result yet          -> explains that training starts from a test
 *   result, no quests      -> the quest picker
 *   quests running         -> cycle progress, today's check-in, one panel per quest, reminder settings
 *
 * After 30 days it asks for a retake; once a newer run exists it shows before and after.
 */
import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../../components/Icon'
import { Panel, Pill } from '../../../components/Panel'
import { fmtDay } from '../../../lib/dates'
import { toast, useStore } from '../../../lib/store'
import type { Quest, QuestKind, StatKey } from '../../../lib/types'
import { useToday } from '../../../lib/useToday'
import { STATS, statByKey } from '../data/stats'
import { pendingToday } from '../logic/reminder'
import { level } from '../logic/scoring'
import { latestRun } from '../logic/session'
import {
  activeQuests, chainInfo, CYCLE_DAYS, cycleDay, cycleResult, deleteQuest, dismissRetake, endQuest, finishCycle, retakeDue, startTraining, trainedStats,
} from '../logic/training'
import { BeforeAfter } from './BeforeAfter'
import { ChainCalendar } from './ChainCalendar'
import type { TrainingScreenProps } from './contracts'
import { QuestCounter } from './QuestCounter'
import { QuestPicker } from './QuestPicker'
import { ReminderSettings } from './ReminderSettings'
import { TodayQuests } from './TodayQuests'

/** A button that needs a second click within a few seconds before it acts. */
function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn sm' }: { label: string; confirmLabel: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 6000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={className + (armed ? ' danger' : '')}
      onClick={() => {
        if (!armed) return setArmed(true)
        setArmed(false)
        onConfirm()
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : label}
    </button>
  )
}

/** "Day 12 of 30" with a progress bar. Once the 30 days are up it can also close the cycle. */
function CycleHeader({ showFinish }: { showFinish: boolean }) {
  const s = useStore()
  const day = cycleDay(s.training, useToday())
  if (day == null || !s.training.cycleStart) return null
  const done = day > CYCLE_DAYS
  const baseline = s.statRuns.find((r) => r.id === s.training.baselineRunId)
  const pct = Math.min(100, Math.round((day / CYCLE_DAYS) * 100))
  const left = CYCLE_DAYS - day
  return (
    <section className="panel tr-cycle" aria-label="Training cycle">
      <div className="tr-cycle-top">
        <span className="tr-badge" aria-hidden="true">
          <Icon n="flame" s={22} />
        </span>
        <div className="tr-cycle-text">
          <p className="tr-eyebrow">Training cycle</p>
          <p className="tr-sub">
            {done ? 'The 30 days are done. ' : ''}
            Started {fmtDay(s.training.cycleStart)}
            {baseline ? ` from Lv. ${level(baseline.values)}` : ''}
          </p>
        </div>
      </div>
      <p className="tr-day">
        {`Day ${day}`}
        {done ? null : <span className="tr-of">{` of ${CYCLE_DAYS}`}</span>}
      </p>
      <div className="tr-progress">
        <div
          className="bar tr-bar"
          role="progressbar"
          aria-label="Days of the cycle done"
          aria-valuemin={0}
          aria-valuemax={CYCLE_DAYS}
          aria-valuenow={Math.min(day, CYCLE_DAYS)}
        >
          <i style={{ width: `${pct}%` }} />
        </div>
        <p className="tr-bar-text" aria-hidden="true">
          <span className="num">{`${pct}%`}</span>
          <span>{left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} left` : left === 0 ? 'Last day' : 'Cycle complete'}</span>
        </p>
      </div>
      <p className="st-note tr-rule">Missing one day is fine. Missing two in a row breaks the chain.</p>
      {done && showFinish ? (
        <div className="st-actions">
          <ConfirmButton
            className="btn"
            label="Finish this cycle"
            confirmLabel="Click again to finish the cycle"
            onConfirm={() => {
              finishCycle()
              toast('Cycle finished. Pick quests from your latest result.')
            }}
          />
        </div>
      ) : null}
    </section>
  )
}

function QuestPanel({ q }: { q: Quest }) {
  const stat = statByKey(q.stat)
  return (
    <section className="panel tr-quest" aria-label={q.title}>
      <div className="tr-quest-head">
        <span className="tr-quest-ic" aria-hidden="true">
          <Icon n={q.kind === 'count' ? 'chart' : 'flame'} s={22} />
        </span>
        <div className="tr-quest-tt">
          <h3>{q.title}</h3>
          <p className="meta tr-meta">
            <Pill tone="green">{stat.name}</Pill>
            <span>
              <Icon n="cal" s={14} />
              since {fmtDay(q.startedAt)}
            </span>
          </p>
        </div>
      </div>
      {q.kind === 'count' ? (
        <>
          <QuestCounter quest={q} />
          <details className="tr-more">
            <summary>Day-by-day calendar</summary>
            <ChainCalendar quest={q} />
          </details>
        </>
      ) : (
        <ChainCalendar quest={q} />
      )}
      <div className="tr-quest-foot">
        <ConfirmButton
          label="End quest"
          confirmLabel="Click again to end it"
          onConfirm={() => {
            endQuest(q)
            toast('Quest ended. Its record is kept under Past quests.')
          }}
        />
      </div>
    </section>
  )
}

/** A compact form for one more quest on any stat. */
function AddQuest() {
  const s = useStore()
  const [stat, setStat] = useState<StatKey>(STATS[0].key)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<QuestKind>('daily')
  const [unit, setUnit] = useState('')
  const [target, setTarget] = useState('3')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = title.trim()
    const n = Number(target)
    if (!text) return setError('Describe the quest.')
    if (kind === 'count' && !unit.trim()) return setError('Say what you are counting.')
    if (kind === 'count' && (!Number.isInteger(n) || n < 1 || n > 999)) return setError('Enter a weekly target from 1 to 999.')
    setError(null)
    startTraining([{ stat, title: text, custom: true, kind, unit, weeklyTarget: n }], latestRun(s.statRuns))
    setTitle('')
    setUnit('')
    toast('Quest added.')
  }

  return (
    <details className="panel tr-add">
      <summary>
        <span className="tr-add-ic" aria-hidden="true">
          <Icon n="plus" s={20} />
        </span>
        <span className="tr-add-t">Add another quest</span>
      </summary>
      <form className="form" onSubmit={submit} noValidate>
        <div className="two">
          <label>
            Stat
            <select id="extra-stat" className="field" value={stat} onChange={(e) => setStat(e.target.value as StatKey)}>
              {STATS.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quest
            <input id="extra-title" type="text" value={title} maxLength={140} placeholder="Describe the quest" onChange={(e) => setTitle(e.target.value)} />
          </label>
        </div>
        <fieldset className="tr-kind">
          <legend>How to track it</legend>
          <div className="tr-kind-seg">
            <label>
              <input id="extra-kind-daily" type="radio" name="extra-kind" checked={kind === 'daily'} onChange={() => setKind('daily')} />
              Daily check-in
            </label>
            <label>
              <input id="extra-kind-count" type="radio" name="extra-kind" checked={kind === 'count'} onChange={() => setKind('count')} />
              Counter
            </label>
          </div>
        </fieldset>
        {kind === 'count' ? (
          <div className="two">
            <label>
              What are you counting?
              <input id="extra-unit" type="text" value={unit} maxLength={40} placeholder="e.g. pitches sent" onChange={(e) => setUnit(e.target.value)} />
            </label>
            <label>
              Weekly target
              <input id="extra-target" type="number" min={1} max={999} inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
            </label>
          </div>
        ) : null}
        {error ? (
          <p className="tr-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="st-actions">
          <button type="submit" className="btn pri">
            Add quest
          </button>
        </div>
      </form>
    </details>
  )
}

function PastQuests({ quests }: { quests: Quest[] }) {
  if (!quests.length) return null
  return (
    <Panel label="Past quests" aside={String(quests.length)}>
      <ul className="tr-past">
        {quests.map((q) => {
          const total = Object.values(q.log ?? {}).reduce((a, b) => a + b, 0)
          return (
            <li key={q.id}>
              <div className="tr-past-main">
                <span className="tr-past-title">{q.title}</span>
                <span className="meta tr-meta">
                  <Pill tone="gray">{statByKey(q.stat).name}</Pill>
                  <span>
                    <Icon n="cal" s={14} />
                    {fmtDay(q.startedAt)} – {q.endedAt ? fmtDay(q.endedAt) : 'now'}
                  </span>
                  <span>
                    <Icon n={q.kind === 'count' ? 'chart' : 'flame'} s={14} />
                    {q.kind === 'count' ? `${total} ${q.unit || 'logged'}` : `Best chain ${chainInfo(q).best} days`}
                  </span>
                </span>
              </div>
              <ConfirmButton className="btn sm ghost" label="Delete" confirmLabel="Click again to delete" onConfirm={() => deleteQuest(q.id)} />
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

export function TrainingScreen({ onRetake, onSeeResults }: TrainingScreenProps) {
  const s = useStore()
  const day = useToday()
  if (!s.ready) {
    return (
      <section className="panel">
        <p className="empty">Loading your saved data…</p>
      </section>
    )
  }

  const latest = latestRun(s.statRuns)
  const active = activeQuests(s.quests)
  const past = s.quests.filter((q) => !q.active).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
  const result = cycleResult(s.training, s.statRuns)
  const trained: StatKey[] = result ? trainedStats(s.quests, s.training, result.after) : []

  const beforeAfter = result ? (
    <Panel label="Before and after" className="tr-ba">
      <BeforeAfter before={result.before} after={result.after} trained={trained} />
      <div className="st-actions">
        <button type="button" className="btn" onClick={onSeeResults}>
          See the full result
        </button>
        <ConfirmButton
          className="btn"
          label="Finish this cycle and pick new quests"
          confirmLabel="Click again to finish the cycle"
          onConfirm={() => {
            finishCycle()
            toast('Cycle finished. Pick quests from your new result.')
          }}
        />
      </div>
    </Panel>
  ) : null

  if (!active.length) {
    return (
      <>
        {beforeAfter}
        {latest ? (
          <section className="tr-pick" aria-labelledby="tr-pick-h">
            <div className="tr-pick-head">
              <h2 id="tr-pick-h">Pick your quests</h2>
              <span className="pill">{`from Lv. ${level(latest.values)}`}</span>
            </div>
            <QuestPicker run={latest} onDone={() => toast('Training started. Check in every day.')} />
          </section>
        ) : (
          <section className="panel st-empty">
            <span className="st-empty-ic" aria-hidden="true">
              <Icon n="flame" s={26} />
            </span>
            <p className="empty">Training starts from your three weakest stats. Take the test first.</p>
            <div className="st-actions">
              <button type="button" className="btn pri" onClick={onRetake}>
                Go to the test
              </button>
            </div>
          </section>
        )}
        <PastQuests quests={past} />
      </>
    )
  }

  const pending = pendingToday(active, day)
  return (
    <>
      <CycleHeader showFinish={!result} />
      {retakeDue(s.training, day) && !result ? (
        <div className="notice warn tr-retake">
          <span>30 days done. Retake Stat Check to see what moved.</span>
          <span className="chips">
            <button type="button" className="btn sm pri" onClick={onRetake}>
              Retake now
            </button>
            <button type="button" className="btn sm" onClick={() => dismissRetake()}>
              Later
            </button>
          </span>
        </div>
      ) : null}
      {beforeAfter}
      <Panel label="Today" aside={<span className="num">{`${active.length - pending}/${active.length} checked in`}</span>}>
        <TodayQuests variant="full" />
      </Panel>
      {active.map((q) => (
        <QuestPanel key={q.id} q={q} />
      ))}
      <AddQuest />
      <ReminderSettings pendingCount={pending} />
      <PastQuests quests={past} />
    </>
  )
}
