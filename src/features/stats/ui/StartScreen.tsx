import { useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Panel } from '../../../components/Panel'
import { fmtDay, ymd } from '../../../lib/dates'
import { useStore } from '../../../lib/store'
import { className, level, QUESTIONS } from '../logic/scoring'
import { answeredCount, inProgress, latestRun, previousRun } from '../logic/session'
import type { StartScreenProps } from './contracts'
import { StatWeb } from './StatWeb'

const TOTAL = QUESTIONS.length

/** The Test tab before (or between) tests: the latest stat web beside what the test gives you. */
export function StartScreen({ onStart, onContinue, onSeeLast }: StartScreenProps) {
  const s = useStore()
  /** "Start over" throws answers away, so it asks for a second click */
  const [sure, setSure] = useState(false)
  const latest = latestRun(s.statRuns)
  const before = latest ? previousRun(s.statRuns, latest) : null
  const resumable = inProgress(s.statQuiz)

  return (
    <div className="st-start">
      <Panel label="Stat-Web">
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

      <Panel label="Character-Sheet">
        <h3 className="st-h">{latest ? 'Your character sheet' : 'Build your character sheet'}</h3>
        <p className="st-intro">
          {TOTAL} questions, about 8 minutes. Answer with what you <b>actually did</b>, not what you'd like to do. That's what makes the numbers
          useful.
        </p>
        <ul className="st-list">
          <li>Ten stats scored 0–100 with a grade from D to S</li>
          <li>Your class, from your two strongest stats</li>
          <li>The ways to earn money that fit you best, and what’s holding each back</li>
          <li>Quests to train your three weakest stats</li>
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
        <p className="st-note">
          Retake every month or two to watch your stats move. For a reality check, ask a friend to answer the questions about you.
        </p>
      </Panel>
    </div>
  )
}
