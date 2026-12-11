import { Icon } from '../../components/Icon'
import { Empty } from '../../components/Panel'
import { bestStreak, rate30, sorted, streak } from '../../lib/selectors'
import { useStore } from '../../lib/store'
import { days } from './week'

/**
 * Two figures for all habits together (the average 30-day rate and the best streak ever), then per habit the
 * 30-day completion rate as a bar, the best streak ever and the current one.
 */
export function HabitStats() {
  const s = useStore()
  const habits = sorted(s.habits)
  const avg = habits.length ? Math.round(habits.reduce((n, h) => n + rate30(h), 0) / habits.length) : 0
  const best = habits.reduce((n, h) => Math.max(n, bestStreak(h)), 0)
  return (
    <section className="panel hb-card-sec hb-stats">
      <div className="label">
        <span className="hb-title">
          <span className="hb-ico" aria-hidden="true">
            <Icon n="chart" s={20} />
          </span>
          <h2>Consistency</h2>
        </span>
        <span className="aside">Last 30 days</span>
      </div>
      {habits.length ? (
        <>
          <dl className="hb-tiles">
            <div>
              <dt>Average rate</dt>
              <dd className="num">{avg}%</dd>
            </div>
            <div>
              <dt>Best streak</dt>
              <dd className="num">{days(best)}</dd>
            </div>
          </dl>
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
        </>
      ) : (
        <Empty>Each habit's 30-day completion rate and best streak will be listed here.</Empty>
      )}
    </section>
  )
}
