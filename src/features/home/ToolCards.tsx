/**
 * Home's tool cards, in the reference's property-card layout: an icon circle with the tool's name and a
 * one-line summary, a few fact tags, then a "photo" well holding a live picture of the tool's data, with a
 * frosted caption strip and a light pill that opens the tool. The numbers come from tools.ts.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { Clock, TimeBars } from '../../components/TimeWidgets'
import { clockText, MON, parseYmd, WD } from '../../lib/dates'
import { patch, useStore } from '../../lib/store'
import { focusToday, MODES, pauseTimer, remaining, startTimer, useTimer } from '../../lib/timer'
import type { Habit } from '../../lib/types'
import { sorted } from '../../lib/selectors'
import { useToday } from '../../lib/useToday'
import { STATS } from '../stats/data/stats'
import {
  goalsInfo,
  habitsInfo,
  longDate,
  plural,
  projectsInfo,
  remindersInfo,
  statsInfo,
  tasksInfo,
  timeGone,
  todayInfo,
  TOOL_META,
  type ToolId,
} from './tools'

/* ---------- the card ---------- */

interface Fact {
  text: string
  tone?: 'red'
}

/** The light pill at the right of the caption strip: a link to the tool. */
function Action({ href, label, name }: { href: string; label: string; name: string }) {
  return (
    <a className="tool-go" href={href} aria-label={name}>
      {label}
    </a>
  )
}

function ToolCard({
  id,
  sub,
  facts,
  visual,
  caption,
  action,
  index,
  enter,
}: {
  id: ToolId
  sub: string
  facts: Fact[]
  visual: ReactNode
  caption: ReactNode
  action: ReactNode
  index: number
  enter: boolean
}) {
  const meta = TOOL_META[id]
  return (
    <li className={'tool-card' + (enter ? ' enter' : '')} style={{ '--i': index } as CSSProperties}>
      <article className="tool" aria-labelledby={`tool-${id}-h`} data-tool={id}>
        <div className="tool-head">
          <span className="tool-ic" aria-hidden="true">
            <Icon n={meta.icon} s={22} />
          </span>
          <div className="tool-tt">
            <h2 id={`tool-${id}-h`}>{meta.title}</h2>
            <p>{sub}</p>
          </div>
        </div>
        {facts.length ? (
          <ul className="facts">
            {facts.map((f) => (
              <li key={f.text} className={'fact' + (f.tone ? ` t-${f.tone}` : '')}>
                {f.text}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="visual">
          <div className="visual-in">{visual}</div>
          <div className="overlay">
            <p className="cap">{caption}</p>
            {action}
          </div>
        </div>
      </article>
    </li>
  )
}

/** A ring: `part` (0-1) of it drawn in the accent, the rest faint. */
function Ring({ size, stroke, part, children, label }: { size: number; stroke: number; part: number; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="v-ring" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="prog"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, part)))}
        />
      </svg>
      <div className="v-ring-in">{children}</div>
    </div>
  )
}

/* ---------- each tool ---------- */

type CardProps = { index: number; enter: boolean }

function TodayCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const t = todayInfo(s, day)
  const facts: Fact[] = [
    { text: `${plural(t.tasks, 'task')} due` },
    { text: plural(t.habits, 'habit') },
    { text: plural(t.reminders, 'reminder') },
  ]
  if (t.overdue) facts.push({ text: `${t.overdue} overdue`, tone: 'red' })
  return (
    <ToolCard
      id="today"
      sub={longDate(day)}
      facts={facts}
      {...p}
      visual={
        <div className="v-today" role="img" aria-label={`${t.done} of ${t.total} done today${t.next.length ? `. Next: ${t.next.map((n) => n.title).join(', ')}` : ''}`}>
          <Ring size={120} stroke={9} part={t.total ? t.done / t.total : 0}>
            <b className="num">{t.done}</b>
            <small className="num">of {t.total}</small>
          </Ring>
          <ul className="v-next">
            {t.next.length ? (
              t.next.map((n, i) => (
                <li key={i} className={`k-${n.kind}`}>
                  <i aria-hidden="true" />
                  <span>{n.title}</span>
                </li>
              ))
            ) : (
              <li className="k-none">
                <i aria-hidden="true" />
                <span>{s.ready ? 'All clear for today.' : 'Loading…'}</span>
              </li>
            )}
          </ul>
        </div>
      }
      caption={
        <>
          <b className="num">
            {t.done} of {t.total}
          </b>{' '}
          done today
        </>
      }
      action={<Action href="#home-today" label="See today" name="See today's schedule" />}
    />
  )
}

function FocusCard(p: CardProps) {
  const t = useTimer()
  useStore()
  const left = remaining()
  const total = t.mins[t.mode] * 60
  const part = total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0
  const started = left < total
  const done = focusToday()
  return (
    <ToolCard
      id="focus"
      sub={`${MODES[t.mode]} · ${t.mins[t.mode]} min`}
      facts={[
        { text: `Focus ${t.mins.focus}` },
        { text: `Short ${t.mins.short}` },
        { text: `Long ${t.mins.long}` },
        { text: plural(done.n, 'session') + ' today' },
      ]}
      {...p}
      visual={
        <div className="v-focus">
          <Ring size={150} stroke={8} part={part}>
            <span className="time num" role="timer" aria-label={`${MODES[t.mode]} time left`}>
              {clockText(left)}
            </span>
            <small>{t.running ? 'Running' : started ? 'Paused' : MODES[t.mode]}</small>
          </Ring>
          <button
            type="button"
            className="round-btn green v-play"
            onClick={t.running ? pauseTimer : startTimer}
            aria-label={t.running ? 'Pause focus timer' : started ? 'Resume focus timer' : 'Start focus timer'}
          >
            <Icon n={t.running ? 'pause' : 'play'} s={18} />
          </button>
        </div>
      }
      caption={
        t.running ? (
          <>
            <b className="num">{clockText(left)}</b> left
          </>
        ) : (
          <>
            <b className="num">{done.n}</b> {done.n === 1 ? 'session' : 'sessions'} today
          </>
        )
      }
      action={<Action href="#home-focus" label="Open timer" name="Open the focus timer" />}
    />
  )
}

/** Today's dot of a habit's row: a real checkbox (named after the habit), so a habit can be ticked right here. */
function TodayDot({ h, day }: { h: Habit; day: string }) {
  const done = !!h.log?.[day]
  return (
    <label className="hit v-dot-hit">
      <input
        type="checkbox"
        className="v-dot-ck"
        checked={done}
        onChange={(e) => patch('habits', h.id, { log: { [day]: e.target.checked ? 1 : 0 } })}
        aria-label={h.name}
      />
    </label>
  )
}

function HabitsCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const info = habitsInfo(s.habits, day)
  const list = sorted(s.habits)
  return (
    <ToolCard
      id="habits"
      sub={info.total ? `${info.doneToday} of ${info.total} done today` : 'No habits yet'}
      facts={[{ text: `Best streak ${info.bestStreak}` }, { text: `${info.weekPct}% this week` }, { text: plural(info.total, 'habit') }]}
      {...p}
      visual={
        <div className="v-habits" role="group" aria-label="This week's habits">
          {info.rows.length ? (
            <>
              <div className="v-hrow v-hhead" aria-hidden="true">
                <span />
                {WD.map((w, i) => (
                  <span key={w} className={i === info.todayIndex ? 'cur' : ''}>
                    {w[0]}
                  </span>
                ))}
              </div>
              {info.rows.map((r, ri) => (
                <div key={ri} className={`v-hrow c-${r.color}`}>
                  <span className="v-hname">{r.name}</span>
                  {r.days.map((d, i) =>
                    i === info.todayIndex ? (
                      <TodayDot key={i} h={list[ri]} day={day} />
                    ) : (
                      <i key={i} className={`v-dot ${d}`} aria-hidden="true" />
                    ),
                  )}
                </div>
              ))}
              {info.more ? <p className="v-more">+{info.more} more</p> : null}
            </>
          ) : (
            <p className="v-empty">{s.ready ? 'Add a habit and tick it off here every day.' : 'Loading…'}</p>
          )}
        </div>
      }
      caption={
        <>
          <b className="num">{info.bestStreak}</b> day best streak
        </>
      }
      action={<Action href="#home-habits" label="Tick today" name="Tick today's habits" />}
    />
  )
}

function TasksCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const t = tasksInfo(s.tasks, day)
  const facts: Fact[] = []
  if (t.overdue) facts.push({ text: `${t.overdue} overdue`, tone: 'red' })
  facts.push({ text: `${t.high} high` }, { text: plural(t.quick, 'quick to-do') })
  return (
    <ToolCard
      id="tasks"
      sub={`${t.open} open · ${t.thisWeek} this week`}
      facts={facts}
      {...p}
      visual={
        <div className="v-tasks" role="img" aria-label={t.next.length ? `Next: ${t.next.map((n) => n.title + (n.due ? `, ${n.due}` : '')).join('; ')}` : 'No open tasks'}>
          {t.next.length ? (
            t.next.map((n, i) => (
              <div key={i} className="v-task" style={{ '--k': i } as CSSProperties}>
                <i className="v-circle" />
                <span className="v-tt">{n.title}</span>
                {n.due ? <span className={`v-due ${n.tone}`}>{n.due}</span> : null}
              </div>
            ))
          ) : (
            <p className="v-empty">{s.ready ? 'Nothing open. Add a task with the + button.' : 'Loading…'}</p>
          )}
        </div>
      }
      caption={
        <>
          <b className="num">{t.thisWeek}</b> due this week
        </>
      }
      action={<Action href="#home-tasks" label="See tasks" name="See tasks" />}
    />
  )
}

function RemindersCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const r = remindersInfo(s.events, day)
  const first = r.next[0]
  const d = first ? parseYmd(first.date) : null
  const facts: Fact[] = [{ text: `${r.upcoming} coming up` }]
  if (r.inDays != null) facts.push({ text: r.inDays === 0 ? 'Next today' : r.inDays === 1 ? 'Next tomorrow' : `Next in ${r.inDays} days` })
  return (
    <ToolCard
      id="reminders"
      sub={first ? first.title : 'Nothing coming up'}
      facts={facts}
      {...p}
      visual={
        <div className="v-rem" role="img" aria-label={r.next.length ? r.next.map((n) => `${n.title}: ${n.when}`).join('; ') : 'No reminders coming up'}>
          <div className="v-date">
            <b className="num">{d ? d.getDate() : '–'}</b>
            <small>{d ? MON[d.getMonth()] : 'None'}</small>
          </div>
          <ul className="v-next">
            {r.next.slice(0, 2).map((n, i) => (
              <li key={i}>
                <span>{n.title}</span>
                <small>{n.when}</small>
              </li>
            ))}
            {!r.next.length ? (
              <li>
                <span>{s.ready ? 'Add birthdays and appointments.' : 'Loading…'}</span>
              </li>
            ) : null}
          </ul>
        </div>
      }
      caption={
        first ? (
          <>
            <b>{first.when}</b>: {first.title}
          </>
        ) : (
          <>
            <b>0</b> coming up
          </>
        )
      }
      action={<Action href="#home-reminders" label="See reminders" name="See reminders" />}
    />
  )
}

function ProjectsCard(p: CardProps) {
  const s = useStore()
  const info = projectsInfo(s.projects, s.tasks)
  return (
    <ToolCard
      id="projects"
      sub={`${plural(info.count, 'project')} · ${plural(info.openTasks, 'open task')}`}
      facts={info.rows.slice(0, 3).map((r) => ({ text: `${r.name} ${r.done}/${r.total}` }))}
      {...p}
      visual={
        <div className="v-proj" role="img" aria-label={info.rows.length ? info.rows.map((r) => `${r.name}: ${r.done} of ${r.total} done`).join('; ') : 'No projects yet'}>
          {info.rows.length ? (
            info.rows.slice(0, 4).map((r, i) => (
              <div key={i} className={`v-prow c-${r.color}`}>
                <span className="v-pname">{r.name}</span>
                <span className="num">
                  {r.done}/{r.total}
                </span>
                <span className="v-pbar">
                  <i style={{ width: `${r.total ? Math.round((r.done / r.total) * 100) : 0}%` }} />
                </span>
              </div>
            ))
          ) : (
            <p className="v-empty">{s.ready ? 'Group tasks into a project and watch the progress add up.' : 'Loading…'}</p>
          )}
        </div>
      }
      caption={
        <>
          <b className="num">{info.pct}%</b> of all tasks done
        </>
      }
      action={<Action href="#projects" label="Open projects" name="Open projects" />}
    />
  )
}

function GoalsCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const g = goalsInfo(s.goals, day)
  return (
    <ToolCard
      id="goals"
      sub={`Q${g.quarter} · ${g.months}`}
      facts={[{ text: `${plural(g.total, 'goal')} this quarter` }, { text: `${g.doneYear} done this year` }, { text: `${plural(g.daysLeft, 'day')} left` }]}
      {...p}
      visual={
        <div className="v-goals" role="img" aria-label={`Q${g.quarter}: ${g.done} of ${g.total} goals done (${g.pct}%)`}>
          <Ring size={120} stroke={9} part={g.pct / 100}>
            <b className="num">{g.pct}%</b>
            <small>Q{g.quarter}</small>
          </Ring>
          <div className="v-qs">
            {g.quarters.map((pct, i) => (
              <div key={i} className={'v-q' + (i + 1 === g.quarter ? ' cur' : '')}>
                <span className="v-qbar">
                  <i style={{ height: `${pct ?? 0}%` }} />
                </span>
                <small>Q{i + 1}</small>
              </div>
            ))}
          </div>
        </div>
      }
      caption={
        <>
          <b className="num">
            {g.done} of {g.total}
          </b>{' '}
          goals done
        </>
      }
      action={<Action href="#goals" label="Open goals" name="Open goals" />}
    />
  )
}

/** A small ten-sided web of the latest Stat Check run (or its empty outline with a "?"). */
function MiniWeb({ values }: { values: Partial<Record<string, number | null>> | null }) {
  const n = STATS.length
  const R = 70
  const at = (i: number, share: number): string => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return `${(80 + R * share * Math.cos(a)).toFixed(1)},${(80 + R * share * Math.sin(a)).toFixed(1)}`
  }
  const ring = (share: number) => STATS.map((_, i) => at(i, share)).join(' ')
  return (
    <svg className="v-web" viewBox="0 0 160 160" aria-hidden="true">
      {[1, 0.66, 0.33].map((r) => (
        <polygon key={r} points={ring(r)} className="grid" />
      ))}
      {values ? (
        <polygon className="shape" points={STATS.map((st, i) => at(i, Math.max(0.04, (values[st.key] ?? 0) / 100))).join(' ')} />
      ) : (
        <text x={80} y={92} textAnchor="middle" className="q">
          ?
        </text>
      )}
    </svg>
  )
}

function StatsCard(p: CardProps) {
  const s = useStore()
  const day = useToday()
  const st = statsInfo(s, day)
  const facts: Fact[] = []
  if (st.level != null) facts.push({ text: `Level ${st.level}` })
  facts.push({ text: plural(st.runs, 'run') })
  if (st.cycleDay != null) facts.push({ text: `Day ${st.cycleDay} of 30` })
  const label = st.latest ? `Stat web of the latest run: ${STATS.map((x) => `${x.short} ${st.latest!.values[x.key] ?? 0}`).join(', ')}` : 'No Stat Check result yet'
  return (
    <ToolCard
      id="stats"
      sub={st.className && st.level != null ? `${st.className} · Lv ${st.level}` : 'No result yet'}
      facts={facts}
      {...p}
      visual={
        <div className="v-stats" role="img" aria-label={label}>
          <MiniWeb values={st.latest ? st.latest.values : null} />
        </div>
      }
      caption={
        st.quests ? (
          <>
            <b className="num">{st.questsLeft}</b> {st.questsLeft === 1 ? 'quest' : 'quests'} left today
          </>
        ) : st.latest ? (
          <>
            <b className="num">{st.runs}</b> {st.runs === 1 ? 'run' : 'runs'} saved
          </>
        ) : (
          <>
            <b>8 minutes</b> to your stats
          </>
        )
      }
      action={st.latest ? <Action href="#stats-results" label="See results" name="See Stat Check results" /> : <Action href="#stats-test" label="Take the test" name="Take the Stat Check test" />}
    />
  )
}

function TimeCard(p: CardProps) {
  const g = timeGone(new Date())
  return (
    <ToolCard
      id="time"
      sub="How much has gone"
      facts={[{ text: `Year ${g.year}%` }, { text: `Month ${g.month}%` }, { text: `Week ${g.week}%` }]}
      {...p}
      visual={
        <div className="v-time">
          <Clock />
          <TimeBars />
        </div>
      }
      caption={
        <>
          <b className="num">{g.year}%</b> of the year gone
        </>
      }
      action={<Action href="#home-time" label="See time" name="See how much time has gone" />}
    />
  )
}

const CARDS: Record<ToolId, (p: CardProps) => React.JSX.Element> = {
  today: TodayCard,
  focus: FocusCard,
  habits: HabitsCard,
  tasks: TasksCard,
  reminders: RemindersCard,
  projects: ProjectsCard,
  goals: GoalsCard,
  stats: StatsCard,
  time: TimeCard,
}

/** The cards, in the given order. `enter` fades them in, one after the other (the first time Home shows). */
export function ToolCards({ ids, enter }: { ids: readonly ToolId[]; enter: boolean }) {
  return (
    <ul className="tools" aria-label="Tools">
      {ids.map((id, i) => {
        const Card = CARDS[id]
        return <Card key={id} index={i} enter={enter} />
      })}
    </ul>
  )
}
