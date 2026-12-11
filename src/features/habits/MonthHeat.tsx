import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { MONTHS, today, WD } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { dayName, doneCount, heatLevel, monthGrid } from './week'

interface Props {
  /** the day selected above, ringed here too */
  selected: string
  /** picks a day up to today: the strip above moves to it */
  onPick: (day: string) => void
}

/** A month at a glance: each day is shaded by the share of habits done (faint to the full accent). */
export function MonthHeat({ selected, onPick }: Props) {
  const s = useStore()
  const [[year, month], setMonth] = useState<[number, number]>(() => {
    const d = new Date()
    return [d.getFullYear(), d.getMonth()]
  })
  const td = today()
  const habits = s.habits
  const { lead, days } = monthGrid(year, month)
  const move = (n: number) => {
    const d = new Date(year, month + n, 1)
    setMonth([d.getFullYear(), d.getMonth()])
  }

  return (
    <section className="panel hb-card-sec hb-cal">
      <div className="label">
        <span className="hb-title">
          <span className="hb-ico" aria-hidden="true">
            <Icon n="cal" s={20} />
          </span>
          <h2>Calendar</h2>
        </span>
        <span className="hb-monthnav">
          <button type="button" className="round-btn sm" aria-label="Previous month" onClick={() => move(-1)}>
            <Icon n="left" s={18} />
          </button>
          <span className="num">
            {MONTHS[month].slice(0, 3)} {year}
          </span>
          <button type="button" className="round-btn sm" aria-label="Next month" onClick={() => move(1)}>
            <Icon n="right" s={18} />
          </button>
        </span>
      </div>
      <div className="hb-heat" aria-label={`${MONTHS[month]} ${year}`} role="group">
        {WD.map((w) => (
          <span key={w} className="wd" aria-hidden="true">
            {w[0]}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={i} />
        ))}
        {days.map((d, i) => {
          const n = doneCount(habits, d)
          const summary = `${dayName(d)}: ${n} of ${habits.length} habits`
          const cls = [`l${heatLevel(n, habits.length)}`, d === td ? 'today' : '', d > td ? 'future' : ''].filter(Boolean).join(' ')
          return (
            <button
              type="button"
              key={d}
              className={cls}
              title={summary}
              aria-label={`${summary} done${d === td ? ', today' : ''}`}
              aria-pressed={d === selected}
              aria-disabled={d > td || undefined}
              onClick={() => {
                if (d <= td) onPick(d)
              }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="hb-legend" aria-hidden="true">
        <span>None</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <i key={l} className={`l${l}`} />
        ))}
        <span>All done</span>
      </div>
    </section>
  )
}
