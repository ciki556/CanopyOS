/**
 * Quest picker: one quest for each of the three weakest stats of a result, and how each is tracked.
 *
 * Nothing is saved while the user chooses. "Start training" checks the form, shows any problem next
 * to its field, and only when everything is valid hands the choices to startTraining in one go.
 */
import { useRef, useState, type FormEvent } from 'react'
import { Icon } from '../../../components/Icon'
import type { QuestKind, StatKey } from '../../../lib/types'
import { QUESTS, type QuestDef } from '../data/quests'
import type { StatDef } from '../data/stats'
import { weakest } from '../logic/scoring'
import { startTraining, type QuestChoice } from '../logic/training'
import type { QuestPickerProps } from './contracts'

/** The chosen option of a stat: a suggested quest (its index in QUESTS), the user's own, or none. */
type Picked = number | 'own' | 'skip'

/** What the user has set for one stat. */
interface Draft {
  picked: Picked
  /** the user's own quest text; kept while they look at the other options */
  custom: string
  kind: QuestKind
  unit: string
  /** the weekly target as typed */
  target: string
}

type Tracking = Pick<Draft, 'kind' | 'unit' | 'target'>

const CUSTOM_MAX = 140
const UNIT_MAX = 40
const TARGET_MIN = 1
const TARGET_MAX = 999
/** The weekly target offered when a quest that has none is switched to a counter. */
const DEFAULT_TARGET = 3

const KINDS: readonly { kind: QuestKind; label: string; hint: string }[] = [
  { kind: 'daily', label: 'Daily check-in', hint: 'One tick a day keeps the chain going.' },
  { kind: 'count', label: 'Counter', hint: 'Any day you log something counts for the chain. The target runs Monday to Sunday.' },
]

/** How an option is tracked to begin with: a suggested quest as QUESTS says, anything else as a daily check-in. */
const trackingOf = (def?: QuestDef): Tracking => ({
  kind: def?.kind ?? 'daily',
  unit: def?.unit ?? '',
  target: String(def?.weeklyTarget ?? DEFAULT_TARGET),
})

/** The form as it opens: the first suggested quest of the stat. */
const firstDraft = (stat: StatKey): Draft => {
  const defs = QUESTS[stat]
  return { picked: defs.length ? 0 : 'own', custom: '', ...trackingOf(defs[0]) }
}

const targetOk = (text: string): boolean => {
  const n = Number(text)
  return text.trim() !== '' && Number.isInteger(n) && n >= TARGET_MIN && n <= TARGET_MAX
}

/** The fields a draft can get wrong, in the order they appear on screen. */
const FIELDS = ['custom', 'unit', 'target'] as const
type Problems = Partial<Record<(typeof FIELDS)[number], string>>

function problemsOf(d: Draft): Problems {
  const p: Problems = {}
  if (d.picked === 'skip') return p
  if (d.picked === 'own' && !d.custom.trim()) p.custom = 'Describe the quest, or pick a suggested one.'
  if (d.kind === 'count') {
    if (!d.unit.trim()) p.unit = 'Say what you are counting.'
    if (!targetOk(d.target)) p.target = `Enter a whole number from ${TARGET_MIN} to ${TARGET_MAX}.`
  }
  return p
}

const NO_PROBLEMS: Problems = {}

export function QuestPicker({ run, onDone, onCancel }: QuestPickerProps) {
  const stats = weakest(run.values)
  /** only the stats the user has touched; the rest are still at their first draft */
  const [edits, setEdits] = useState<Partial<Record<StatKey, Draft>>>({})
  /** problems stay hidden until the first attempt to start */
  const [tried, setTried] = useState(false)
  const sent = useRef(false)

  const draftOf = (stat: StatKey): Draft => edits[stat] ?? firstDraft(stat)
  const change = (stat: StatKey, patch: Partial<Draft>) =>
    setEdits((e) => ({ ...e, [stat]: { ...(e[stat] ?? firstDraft(stat)), ...patch } }))

  const allSkipped = stats.every((stat) => draftOf(stat.key).picked === 'skip')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (sent.current) return
    for (const stat of stats) {
      const problems = problemsOf(draftOf(stat.key))
      const field = FIELDS.find((f) => problems[f])
      if (field) return stop(`quest-${stat.key}-${field}`)
    }
    if (allSkipped) return stop(`quest-${stats[0].key}-skip`)
    sent.current = true
    startTraining(stats.flatMap((stat) => choiceOf(stat.key, draftOf(stat.key))), run)
    onDone()
  }
  /** Shows the problems and puts the cursor where the first one can be fixed. */
  const stop = (fieldId: string) => {
    setTried(true)
    document.getElementById(fieldId)?.focus()
  }

  return (
    <form className="qp" aria-label="Pick your quests" noValidate onSubmit={submit}>
      <p className="muted">One quest for each of your three weakest stats.</p>
      {stats.map((stat) => {
        const draft = draftOf(stat.key)
        return (
          <StatBlock
            key={stat.key}
            stat={stat}
            value={run.values[stat.key]}
            draft={draft}
            problems={tried ? problemsOf(draft) : NO_PROBLEMS}
            onChange={(patch) => change(stat.key, patch)}
          />
        )
      })}
      <p className="notice qp-rule">
        <Icon n="flame" s={15} />
        <span>You check in every day. Missing one day is fine. Missing two in a row breaks the chain.</span>
      </p>
      {tried && allSkipped ? (
        <p className="qp-err" id="quest-form-err" role="alert">
          Pick a quest for at least one stat.
        </p>
      ) : null}
      <div className="qp-foot">
        {onCancel ? (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn pri">
          Start training
        </button>
      </div>
    </form>
  )
}

/** A draft as startTraining takes it; nothing for a skipped stat. */
function choiceOf(stat: StatKey, d: Draft): QuestChoice[] {
  if (d.picked === 'skip') return []
  const count = d.kind === 'count'
  return [
    {
      stat,
      title: d.picked === 'own' ? d.custom.trim() : QUESTS[stat][d.picked].text,
      custom: d.picked === 'own',
      kind: d.kind,
      unit: count ? d.unit.trim() : '',
      weeklyTarget: count ? Number(d.target) : 0,
    },
  ]
}

interface BlockProps {
  stat: StatDef
  value: number
  draft: Draft
  problems: Problems
  onChange: (patch: Partial<Draft>) => void
}

/** One stat: its suggested quests, "Write my own" and "Skip", with the tracking fields under the chosen one. */
function StatBlock({ stat, value, draft, problems, onChange }: BlockProps) {
  const id = `quest-${stat.key}`
  const defs = QUESTS[stat.key]
  /** Choosing an option puts the tracking fields back to that option's defaults. */
  const pick = (picked: Picked) => onChange({ picked, ...trackingOf(typeof picked === 'number' ? defs[picked] : undefined) })
  const option = (picked: Picked, suffix: string, text: string, quiet: boolean) => (
    <label className={'qp-row' + (quiet ? ' quiet' : '')} htmlFor={`${id}-${suffix}`}>
      <input
        className="qp-radio"
        type="radio"
        id={`${id}-${suffix}`}
        name={id}
        value={suffix}
        checked={draft.picked === picked}
        onChange={() => pick(picked)}
      />
      <span>{text}</span>
    </label>
  )
  const tracking = <TrackingFields id={id} draft={draft} problems={problems} onChange={onChange} />

  return (
    <div className="qp-stat" role="group" aria-labelledby={`${id}-h`}>
      <h3 className="qp-h bar-l c-amber" id={`${id}-h`}>
        {stat.name} · {value}
      </h3>
      <div className="qp-opts">
        {defs.map((def, i) => (
          <div key={i} className={'qp-opt' + (draft.picked === i ? ' on' : '')}>
            {option(i, String(i), def.text, false)}
            {draft.picked === i ? <div className="qp-detail">{tracking}</div> : null}
          </div>
        ))}
        <div className={'qp-opt' + (draft.picked === 'own' ? ' on' : '')}>
          {option('own', 'own', 'Write my own', true)}
          {draft.picked === 'own' ? (
            <div className="qp-detail">
              <div className="qp-field">
                <input
                  id={`${id}-custom`}
                  type="text"
                  value={draft.custom}
                  maxLength={CUSTOM_MAX}
                  placeholder="Describe the quest"
                  aria-label="Describe the quest"
                  autoComplete="off"
                  aria-invalid={problems.custom ? true : undefined}
                  aria-describedby={problems.custom ? `${id}-custom-err` : undefined}
                  onChange={(e) => onChange({ custom: e.target.value })}
                />
                <FieldError id={`${id}-custom-err`} text={problems.custom} />
              </div>
              {tracking}
            </div>
          ) : null}
        </div>
        <div className={'qp-opt' + (draft.picked === 'skip' ? ' on' : '')}>{option('skip', 'skip', 'Skip this stat', true)}</div>
      </div>
    </div>
  )
}

/** How the chosen quest is tracked: a daily check-in, or a counter with a unit and a weekly target. */
function TrackingFields({ id, draft, problems, onChange }: { id: string } & Pick<BlockProps, 'draft' | 'problems' | 'onChange'>) {
  const current = KINDS.find((k) => k.kind === draft.kind) ?? KINDS[0]
  return (
    <div className="qp-track">
      <span className="qp-lab" id={`${id}-kind-label`}>
        How to track it
      </span>
      <div className="qp-seg" role="radiogroup" aria-labelledby={`${id}-kind-label`}>
        {KINDS.map((k) => (
          <label key={k.kind} htmlFor={`${id}-kind-${k.kind}`}>
            <input
              type="radio"
              id={`${id}-kind-${k.kind}`}
              name={`${id}-kind`}
              value={k.kind}
              checked={draft.kind === k.kind}
              onChange={() => onChange({ kind: k.kind })}
            />
            <span>{k.label}</span>
          </label>
        ))}
      </div>
      {draft.kind === 'count' ? (
        <div className="qp-fields">
          <div className="qp-field">
            <label className="qp-lab" htmlFor={`${id}-unit`}>
              What are you counting?
            </label>
            <input
              id={`${id}-unit`}
              type="text"
              value={draft.unit}
              maxLength={UNIT_MAX}
              placeholder="e.g. pitches sent"
              autoComplete="off"
              autoCapitalize="none"
              aria-invalid={problems.unit ? true : undefined}
              aria-describedby={problems.unit ? `${id}-unit-err` : undefined}
              onChange={(e) => onChange({ unit: e.target.value })}
            />
            <FieldError id={`${id}-unit-err`} text={problems.unit} />
          </div>
          <div className="qp-field">
            <label className="qp-lab" htmlFor={`${id}-target`}>
              Weekly target
            </label>
            <input
              id={`${id}-target`}
              type="number"
              inputMode="numeric"
              min={TARGET_MIN}
              max={TARGET_MAX}
              step={1}
              value={draft.target}
              aria-invalid={problems.target ? true : undefined}
              aria-describedby={problems.target ? `${id}-target-err` : undefined}
              onChange={(e) => onChange({ target: e.target.value })}
            />
            <FieldError id={`${id}-target-err`} text={problems.target} />
          </div>
        </div>
      ) : null}
      <p className="qp-hint">{current.hint}</p>
    </div>
  )
}

function FieldError({ id, text }: { id: string; text: string | undefined }) {
  return text ? (
    <p className="qp-err" id={id} role="alert">
      {text}
    </p>
  ) : null
}
