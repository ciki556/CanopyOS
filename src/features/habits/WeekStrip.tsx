import { Icon } from '../../components/Icon'
import { addDaysYmd, pad, parseYmd, today, WD } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { dayName, doneCount, shiftWeek, tickRate, weekDays, weekRange, weekStartOf } from './week'

interface Props {
  /** the selected day, "YYYY-MM-DD" (never later than today) */
  day: string
  setDay: (day: string) => void
}

/**
 * The week as a glass card (the selected day itself is the title's grey first line): the week's range and how
 * much of it is done between buttons to the previous and next week, then the seven days as pills. The selected
 * day is the light pill; days still to come are dimmed and can't be picked.
 */
export function WeekStrip({ day, setDay }: Props) {
  const s = useStore()
  const habits = s.habits
  const td = today()
  const ws = weekStartOf(day)
  const days = weekDays(ws)
  const thisWeek = weekStartOf(td)
  const past = days.filter((d) => d <= td)
  const when = ws === thisWeek ? 'This week' : ws === addDaysYmd(thisWeek, -7) ? 'Last week' : ''
  const summary = habits.length ? [when, `${tickRate(habits, past)}% done${ws === thisWeek ? ' so far' : ''}`] : [when]

  return (
    <section className="card hb-day" id="hb-day" aria-label="Week">
      <div className="hb-weeknav">
        <button type="button" className="round-btn sm" aria-label="Previous week" onClick={() => setDay(shiftWeek(day, -1, td))}>
          <Icon n="left" s={18} />
        </button>
        <p className="hb-range">
          <b className="num">{weekRange(ws)}</b>
          <small>{summary.filter(Boolean).join(' · ')}</small>
        </p>
        <button
          type="button"
          className="round-btn sm"
          aria-label="Next week"
          disabled={ws >= thisWeek}
          onClick={() => setDay(shiftWeek(day, 1, td))}
        >
          <Icon n="right" s={18} />
        </button>
      </div>

      <div className="date-strip hb-strip" role="group" aria-label={`Days, ${weekRange(ws)}`}>
        {days.map((d, i) => {
          const n = doneCount(habits, d)
          const level = !habits.length || !n ? '' : n === habits.length ? ' all' : ' some'
          const count = habits.length && d <= td ? `: ${n} of ${habits.length} done` : ''
          return (
            <button
              type="button"
              key={d}
              className={`date-pill${d === td ? ' today' : ''}`}
              aria-pressed={d === day}
              disabled={d > td}
              aria-label={`${dayName(d)}${d === td ? ', today' : ''}${count}`}
              onClick={() => setDay(d)}
            >
              <small>{WD[i]}</small>
              <span className="rule" />
              <b>{pad(parseYmd(d).getDate())}</b>
              <i className={`hb-lvl${level}`} />
            </button>
          )
        })}
      </div>
    </section>
  )
}
