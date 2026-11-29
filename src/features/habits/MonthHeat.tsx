import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Panel } from '../../components/Panel'
import { fmtDay, MONTHS, parseYmd, startOfWeek, today, WD, ymd } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { doneCount, heatLevel, monthGrid } from './week'

/** Legend swatches, lightest to darkest: the same five shades the day cells use (.heat .l0 to .l4). */
const SHADES = ['var(--card)', '#2c3f27', '#446534', '#659049', 'var(--moss)']

/** A month at a glance: each day is shaded by the share of habits done. Picking a day shows its week in the grid. */
export function MonthHeat({ onPick }: { onPick: (weekStart: string) => void }) {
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

  const nav = (
    <span className="weeknav">
      <button className="iconbtn" aria-label="Previous month" onClick={() => move(-1)}>
        <Icon n="left" s={15} />
      </button>
      <span className="num">
        {MONTHS[month]} {year}
      </span>
      <button className="iconbtn" aria-label="Next month" onClick={() => move(1)}>
        <Icon n="right" s={15} />
      </button>
    </span>
  )

  return (
    <Panel label="Calendar" aside={nav}>
      <div className="heat">
        {WD.map((w) => (
          <span key={w} className="wd">
            {w[0]}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={i} />
        ))}
        {days.map((d, i) => {
          const n = doneCount(habits, d)
          const summary = `${fmtDay(d)}: ${n} of ${habits.length} habits`
          return (
            <button
              key={d}
              className={`l${heatLevel(n, habits.length)}${d === td ? ' today' : ''}${d > td ? ' future' : ''}`}
              title={summary}
              aria-label={`${summary} done`}
              onClick={() => {
                if (d <= td) onPick(ymd(startOfWeek(parseYmd(d))))
              }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="legend">
        <span>Fewer</span>
        {SHADES.map((background) => (
          <i key={background} style={{ background }} />
        ))}
        <span>All habits done</span>
      </div>
    </Panel>
  )
}
