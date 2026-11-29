import { AddForm } from '../../components/AddForm'
import { Icon } from '../../components/Icon'
import { Empty, Panel } from '../../components/Panel'
import { StreakBadge } from '../../components/TaskBits'
import { COLORS } from '../../lib/constants'
import { addDaysYmd, fmtDay, parseYmd, startOfWeek, today, WD, ymd } from '../../lib/dates'
import { doneOn, sorted } from '../../lib/selectors'
import { add, openModal, patch, useStore } from '../../lib/store'
import { doneCount, tickRate, weekDays } from './week'

interface Props {
  /** Monday of the week on show, "YYYY-MM-DD" */
  ws: string
  setWs: (weekStart: string) => void
}

/** One row per habit, one checkbox per day of the week on show. Days still to come can't be ticked. */
export function HabitGrid({ ws, setWs }: Props) {
  const s = useStore()
  const td = today()
  const days = weekDays(ws)
  const habits = sorted(s.habits)
  const isThisWeek = ws >= ymd(startOfWeek(new Date()))
  const past = days.filter((d) => d <= td)
  const pct = tickRate(habits, past)
  const todayCls = (d: string) => (d === td ? 'today' : undefined)

  const nav = (
    <span className="weeknav">
      <button className="iconbtn" aria-label="Previous week" onClick={() => setWs(addDaysYmd(ws, -7))}>
        <Icon n="left" s={15} />
      </button>
      <span className="num">
        {fmtDay(days[0])} – {fmtDay(days[6])}
      </span>
      <button
        className="iconbtn"
        aria-label="Next week"
        disabled={isThisWeek}
        style={isThisWeek ? { opacity: 0.3 } : undefined}
        onClick={() => setWs(addDaysYmd(ws, 7))}
      >
        <Icon n="right" s={15} />
      </button>
    </span>
  )

  return (
    <Panel label="Habit-Tracker" aside={nav}>
      {habits.length ? (
        <div className="scroll-x">
          <table className="hgrid">
            <thead>
              <tr>
                <th>Habit</th>
                {days.map((d, i) => (
                  <th key={d} className={todayCls(d)}>
                    {WD[i]} {parseYmd(d).getDate()}
                  </th>
                ))}
                <th>Streak</th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id}>
                  <td>
                    <div className="hname">
                      <span className={`dotc c-${h.color || 'moss'}`} />
                      <button className="linkish" onClick={() => openModal({ type: 'habit', id: h.id })}>
                        {h.name}
                      </button>
                    </div>
                  </td>
                  {days.map((d, i) => (
                    <td key={d} className={todayCls(d)}>
                      <label className="hit">
                        <input
                          type="checkbox"
                          className="ck lg"
                          checked={doneOn(h, d)}
                          disabled={d > td}
                          onChange={(e) => patch('habits', h.id, { log: { [d]: e.target.checked ? 1 : 0 } })}
                          aria-label={`${h.name}, ${WD[i]} ${fmtDay(d)}`}
                        />
                      </label>
                    </td>
                  ))}
                  <td>
                    <StreakBadge h={h} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>{past.length ? `Week so far: ${pct}%` : ''}</td>
                {days.map((d) => (
                  <td key={d} className={todayCls(d)}>
                    {d <= td ? `${doneCount(habits, d)}/${habits.length}` : ''}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <Empty>No habits yet. Type one below, then tick a box each day you do it. Streaks and the calendar fill in from there.</Empty>
      )}
      <AddForm
        id="habit-add"
        placeholder="New habit, e.g. Read 20 pages"
        onAdd={(name) => add('habits', { name, color: COLORS[s.habits.length % COLORS.length], createdAt: Date.now(), log: {} })}
      />
    </Panel>
  )
}
