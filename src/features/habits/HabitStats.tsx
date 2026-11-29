import { Empty, Panel } from '../../components/Panel'
import { bestStreak, rate30, sorted, streak } from '../../lib/selectors'
import { useStore } from '../../lib/store'

/** Per habit: the 30-day completion rate as a bar, the best streak ever and the current one. */
export function HabitStats() {
  const s = useStore()
  const habits = sorted(s.habits)
  return (
    <Panel label="Consistency" aside="last 30 days">
      {habits.length ? (
        habits.map((h) => {
          const rate = rate30(h)
          return (
            <div className="stat-row" key={h.id}>
              <span>{h.name}</span>
              <span className="num">{rate}%</span>
              <div className="bar moss">
                <i style={{ width: `${rate}%` }} />
              </div>
              <span className="sub">Best streak {bestStreak(h)} days</span>
              <span className="sub num">now {streak(h)}</span>
            </div>
          )
        })
      ) : (
        <Empty>Each habit's 30-day completion rate and best streak will be listed here.</Empty>
      )}
    </Panel>
  )
}
