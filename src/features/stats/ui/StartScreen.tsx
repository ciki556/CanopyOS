import { useState } from 'react'
import { Icon, type IconName } from '../../../components/Icon'
import { Panel } from '../../../components/Panel'
import { fmtDay, ymd } from '../../../lib/dates'
import { useStore } from '../../../lib/store'
import { STATS } from '../data/stats'
import { className, level, QUESTIONS } from '../logic/scoring'
import { answeredCount, inProgress, latestRun, previousRun } from '../logic/session'
import type { StartScreenProps } from './contracts'
import { StatWeb } from './StatWeb'

const TOTAL = QUESTIONS.length

/** The test at a glance, drawn as a row of day-pill-like tiles. */
const FACTS: readonly { label: string; value: string }[] = [
  { label: 'Questions', value: String(TOTAL) },
  { label: 'Minutes', value: '8' },
  { label: 'Stats', value: String(STATS.length) },
  // one quest for each of the three weakest stats
  { label: 'Quests', value: '3' },
]

const GETS: readonly { icon: IconName; text: string }[] = [
  { icon: 'stats', text: 'Ten stats scored 0–100 with a grade from D to S' },
  { icon: 'trophy', text: 'Your class, from your two strongest stats' },
  { icon: 'coin', text: 'The ways to earn money that fit you best, and what’s holding each back' },
  { icon: 'flame', text: 'Quests to train your three weakest stats' },
]

/** The Test tab before (or between) tests: a hero card with the start button, the latest stat web, and what the test gives you. */
export function StartScreen({ onStart, onContinue, onSeeLast }: StartScreenProps) {
  const s = useStore()
  /** "Start over" throws answers away, so it asks for a second click */
  const [sure, setSure] = useState(false)
  const latest = latestRun(s.statRuns)
  const before = latest ? previousRun(s.statRuns, latest) : null
  const resumable = inProgress(s.statQuiz)

  return (
    <div className="st-start">
      <section className="panel st-hero" aria-labelledby="st-hero-h">
        <h2 className="st-h" id="st-hero-h">
          {latest ? 'Your character sheet' : 'Build your character sheet'}
        </h2>
        <p className="st-intro">
          Answer with what you <b>actually did</b>, not what you'd like to do. That's what makes the numbers useful.
        </p>
        <ul className="st-facts" aria-label="The test at a glance">
          {FACTS.map((f, i) => (
            <li key={f.label} className={'date-pill' + (i === 0 ? ' on' : '')}>
              <small>{f.label}</small>
              <span className="rule" aria-hidden="true" />
              <b>{f.value}</b>
            </li>
          ))}
        </ul>
        <div className="st-actions">
          {resumable ? (
            <>
              <button type="button" className="btn pri" onClick={onContinue}>
                <Icon n="play" s={14} />
                {`Continue (${answeredCount(s.statQuiz)}/${TOTAL})`}
              </button>
              <button
                type="button"
                className={sure ? 'btn danger' : 'btn'}
                onClick={() => (sure ? onStart() : setSure(true))}
                onBlur={() => setSure(false)}
              >
                {sure ? 'Discard progress and restart' : 'Start over'}
              </button>
            </>
          ) : (
            <button type="button" className="btn pri" disabled={!s.ready} onClick={onStart}>
              <Icon n={latest ? 'reset' : 'play'} s={14} />
              {latest ? 'Retake the test' : 'Start'}
            </button>
          )}
          {latest ? (
            <button type="button" className="btn ghost" onClick={onSeeLast}>
              See last result
            </button>
          ) : null}
        </div>
      </section>

      <Panel label="Stat web">
        <StatWeb values={latest?.values ?? {}} />
        <div className="st-level">
          {!s.ready ? (
            <>
              <b className="n">Lv. ?</b>
              <span className="c">Loading your saved data…</span>
            </>
          ) : latest ? (
            <>
              <b className="n">{`Lv. ${level(latest.values)}`}</b>
              <span className="c">{className(latest.values)}</span>
              <span className="s">
                {`Last checked ${fmtDay(ymd(new Date(latest.date)))}${before ? ` · was Lv. ${level(before.values)} before` : ''}`}
              </span>
            </>
          ) : (
            <>
              <b className="n">Lv. ?</b>
              <span className="c">No character yet</span>
              <span className="s">Ten stats, each 0–100: what you’re good at now and what to train next.</span>
            </>
          )}
        </div>
      </Panel>

      <Panel label="What you get">
        <ul className="st-list">
          {GETS.map((g) => (
            <li key={g.text}>
              <span className="st-list-ic" aria-hidden="true">
                <Icon n={g.icon} s={18} />
              </span>
              <span>{g.text}</span>
            </li>
          ))}
        </ul>
        <p className="st-note">
          Retake every month or two to watch your stats move. For a reality check, ask a friend to answer the questions about you.
        </p>
      </Panel>
    </div>
  )
}
