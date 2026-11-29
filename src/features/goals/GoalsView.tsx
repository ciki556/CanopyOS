/** The Goals tab: a year of quarterly goals, and the wheel of life. */
import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { quarterNow } from '../../lib/dates'
import { QuarterPanel } from './QuarterPanel'
import { QUARTERS } from './quarters'
import { WheelPanel } from './WheelPanel'

export function GoalsView() {
  const thisYear = new Date().getFullYear()
  const thisQuarter = quarterNow()
  const [year, setYear] = useState(thisYear)
  return (
    <>
      <div className="pv-head">
        <h2 className="vh">Goals</h2>
        <span className="weeknav">
          <button className="iconbtn" aria-label="Previous year" onClick={() => setYear(year - 1)}>
            <Icon n="left" s={15} />
          </button>
          <span className="num year">{year}</span>
          <button className="iconbtn" aria-label="Next year" onClick={() => setYear(year + 1)}>
            <Icon n="right" s={15} />
          </button>
        </span>
      </div>
      <div className="quarters">
        {QUARTERS.map((q) => (
          <QuarterPanel key={q} year={year} q={q} now={year === thisYear && q === thisQuarter} />
        ))}
      </div>
      <WheelPanel />
    </>
  )
}
