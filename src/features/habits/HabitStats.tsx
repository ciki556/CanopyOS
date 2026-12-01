import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { bestStreak, rate30, sorted, streak } from '../../lib/selectors'
import { useStore } from '../../lib/store'
import { days } from './week'

/** Per habit: the 30-day completion rate as a bar, the best streak ever and the current one. */
export function HabitStats() {
  const s = useStore()
  const habits = sorted(s.habits)
  return (
    <section className="panel hb-card-sec hb-stats">
      <div className="label">
        <span className="hb-title">
          <span className="hb-ico" aria-hidden="true">
            <Icon n="chart" s={18} />
          </span>
          <h2>Consistency</h2>
        </span>
        <span className="aside">Last 30 days</span>
      </div>
      {habits.length ? (
        <ul className="hb-rates">
          {habits.map((h) => {
            const rate = rate30(h)
            return (
              <li key={h.id} className={`c-${h.color || 'moss'}`}>
                <div className="hb-rate-top">
                  <span className="dotc" />
                  <span className="hb-rate-name">{h.name}</span>
                  <b className="num">{rate}%</b>
                </div>
                <div className="bar moss" aria-hidden="true">
                  <i style={{ width: `${rate}%` }} />
                </div>
                <div className="meta">
                  <span>
                    <Icon n="trophy" s={14} />
                    Best streak {days(bestStreak(h))}
                  </span>
                  <span>
                    <Icon n="flame" s={14} />
                    Now {days(streak(h))}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>Each habit's 30-day completion rate and best streak will be listed here.</Empty>
      )}
    </section>
  )
}
