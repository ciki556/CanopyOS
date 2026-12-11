import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Panel } from '../../../components/Panel'
import { fmtDay, ymd } from '../../../lib/dates'
import type { ID } from '../../../lib/types'
import { QUESTS } from '../data/quests'
import { statByKey, STATS } from '../data/stats'
import { className, grade, level, ranked, summaryText, topPaths, weakest } from '../logic/scoring'
import type { ResultsScreenProps } from './contracts'
import { ShareCard } from './ShareCard'
import { StatWeb } from './StatWeb'

/** How long the copy button reads "Copied". */
const COPIED_MS = 1800

const dayOf = (ms: number): string => fmtDay(ymd(new Date(ms)))

/** "+7", "±0" or "−3" */
const changeText = (d: number): string => (d > 0 ? `+${d}` : d === 0 ? '±0' : `−${Math.abs(d)}`)

/** One run as a character sheet: level and class, the stat web, the ten stats, quests and money paths. */
export function ResultsScreen({ run, previous, isLatest, onRetake, onTrain, onShowLatest }: ResultsScreenProps) {
  const v = run.values
  const strongest = ranked(v)
  const weak = weakest(v)
  const weakKeys = weak.map((s) => s.key)
  const when = dayOf(run.date)
  const summary = summaryText(v)

  const [sharing, setSharing] = useState(false)
  const shareButton = useRef<HTMLButtonElement>(null)
  /** what the last "Copy my stats" did, and for which run */
  const [copy, setCopy] = useState<{ run: ID; ok: boolean } | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(copiedTimer.current), [])
  const copied = copy?.run === run.id && copy.ok
  const copyFailed = copy?.run === run.id && !copy.ok

  const copyStats = () => {
    const failed = () => setCopy({ run: run.id, ok: false })
    try {
      // Started inside the click handler: browsers only allow clipboard writes from a user action.
      navigator.clipboard.writeText(summary).then(() => {
        setCopy({ run: run.id, ok: true })
        clearTimeout(copiedTimer.current)
        copiedTimer.current = setTimeout(() => setCopy(null), COPIED_MS)
      }, failed)
    } catch {
      failed()
    }
  }

  return (
    <div className="res">
      {!isLatest ? (
        <div className="notice">
          <span>You're looking at an older run from {when}.</span>
          {onShowLatest ? (
            <button type="button" className="btn sm" onClick={onShowLatest}>
              Show the latest
            </button>
          ) : null}
        </div>
      ) : null}

      <section className="panel res-hero" aria-label="Character sheet">
        <div className="res-top">
          <div className="res-id">
            <p className="res-eyebrow">{`Character sheet · ${when}`}</p>
            <p className="res-class">{className(v)}</p>
          </div>
          <span className="res-badge" aria-hidden="true">
            <Icon n="stats" s={24} />
          </span>
        </div>
        <div className="res-level">
          <p className="res-lv">{`Lv. ${level(v)}`}</p>
          <div className="bar res-lv-bar" aria-hidden="true">
            <i style={{ width: `${Math.max(2, level(v))}%` }} />
          </div>
          <span className="res-lv-max num" aria-hidden="true">
            100
          </span>
        </div>
        <p className="res-copy-text">
          Your level is the average of your ten stats. Strongest is{' '}
          <b>
            {strongest[0].name} ({v[strongest[0].key]})
          </b>
          , then {strongest[1].name} ({v[strongest[1].key]}).
        </p>
        <div className="res-actions">
          <button type="button" className="btn pri" ref={shareButton} onClick={() => setSharing(true)}>
            <Icon n="share" s={16} />
            Share card
          </button>
          <button type="button" className="btn res-copy" onClick={copyStats}>
            <Icon n={copied ? 'check' : 'copy'} s={16} />
            {copied ? 'Copied' : 'Copy my stats'}
          </button>
          <button type="button" className="btn ghost" onClick={onRetake}>
            <Icon n="reset" s={16} />
            Retake
          </button>
        </div>
        <span className="res-sr" role="status">
          {copied ? 'Copied' : ''}
        </span>
        {copyFailed ? (
          <pre className="res-out" tabIndex={0} aria-label="Your stats as text">
            {summary}
          </pre>
        ) : null}
      </section>

      <Panel
        label="Stat web"
        aside={
          <>
            <span className="res-dot" aria-hidden="true" />
            to train
          </>
        }
      >
        <StatWeb values={v} marked={weakKeys} />
      </Panel>

      <Panel label="Stats">
        <h3 className="res-h">
          Strongest: {strongest[0].name} and {strongest[1].name}
        </h3>
        <p className="res-note">
          Each bar is one of your stats; amber marks the three to train.
          {previous ? ' The last column is the change since your previous run.' : ''}
        </p>
        <ul className={'res-stats' + (previous ? ' has-delta' : '')}>
          {STATS.map((s, i) => {
            const value = v[s.key]
            const g = grade(value)
            const low = weakKeys.includes(s.key)
            const before = previous?.values[s.key]
            const d = typeof before === 'number' ? value - before : null
            return (
              <li key={s.key} className={'stat-row' + (low ? ' low' : '')}>
                <span className="res-name">
                  {s.name}
                  {low ? <span className="res-sr"> (to train)</span> : null}
                </span>
                <span className="res-track" aria-hidden="true">
                  <i style={{ width: `${Math.max(2, value)}%`, animationDelay: `${i * 35}ms` }} />
                </span>
                <span className="res-val num">{value}</span>
                <span className={`grade g-${g}`}>
                  <span className="res-sr">grade </span>
                  {g}
                </span>
                {previous ? (
                  <span className={'delta' + (d == null || d === 0 ? '' : d > 0 ? ' up' : ' down')}>
                    {d == null ? '' : changeText(d)}
                    {d == null ? null : <span className="res-sr"> since the previous run</span>}
                  </span>
                ) : null}
              </li>
            )
          })}
        </ul>
      </Panel>

      <section className="res-sec" aria-labelledby="res-quests-h">
        <div className="sec-head">
          <h2 id="res-quests-h">Quests for your weak spots</h2>
          <span className="link">{`${weak.length} to train`}</span>
        </div>
        <p className="res-note">Pick one per stat and run it for 30 days, then retake.</p>
        <div className="res-quests">
          {weak.map((s) => (
            <div className="res-quest" key={s.key}>
              <h4 className="bar-l c-amber">
                <span>{s.name}</span>
                <span className="pill t-amber num">{v[s.key]}</span>
              </h4>
              <ul>
                {QUESTS[s.key].map((q) => (
                  <li key={q.text}>{q.text}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {onTrain ? (
          <button type="button" className="btn pri res-train" onClick={onTrain}>
            <Icon n="flame" s={16} />
            Start training
          </button>
        ) : null}
      </section>

      <section className="res-sec" aria-labelledby="res-paths-h">
        <div className="sec-head">
          <h2 id="res-paths-h">Money paths that fit your stats</h2>
        </div>
        <p className="res-note">Fit is a weighted match between your stats and what each path demands. It’s a starting point, not a verdict.</p>
        <ul className="res-paths">
          {topPaths(v).map(({ path, fit, blocker }) => (
            <li className="path" key={path.name}>
              <div className="res-path-h">
                <h4 className="bar-l">{path.name}</h4>
                <span className="res-fit">
                  {fit}%<span className="res-sr"> fit</span>
                </span>
              </div>
              <div className="bar" aria-hidden="true">
                <i style={{ width: `${fit}%` }} />
              </div>
              <p>{path.description}</p>
              <p className="res-step">
                <Icon n="flag" s={15} />
                <span>
                  <b>First step:</b> {path.firstStep}
                </span>
              </p>
              {blocker ? (
                <p className="res-hold">
                  <Icon n="info" s={15} />
                  <span>
                    Holding it back: {statByKey(blocker).name} ({v[blocker]})
                  </span>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {sharing ? (
        <ShareCard
          run={run}
          onClose={() => {
            setSharing(false)
            shareButton.current?.focus()
          }}
        />
      ) : null}
    </div>
  )
}
