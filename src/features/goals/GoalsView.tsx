/** The Goals tab: the year switcher, this quarter as the big card, the year's other quarters, and the wheel of life. */
import { useState } from 'react'
import { ScreenHeader } from '../../components/Headers'
import { Icon } from '../../components/Icon'
import { quarterNow } from '../../lib/dates'
import { useStore } from '../../lib/store'
import { QuarterPanel } from './QuarterPanel'
import { QUARTERS } from './quarters'
import { WheelPanel } from './WheelPanel'

/** "This year · 3 of 8 done": line 1 of the title, over the heading. */
function yearNote(year: number, thisYear: number, total: number, done: number): string {
  const which = year === thisYear ? 'This year' : year === thisYear - 1 ? 'Last year' : year === thisYear + 1 ? 'Next year' : ''
  const count = total ? `${done} of ${total} ${total === 1 ? 'goal' : 'goals'} done` : 'No goals yet'
  return which ? `${which} · ${count}` : count
}

export function GoalsView() {
  const { goals } = useStore()
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  // The quarter we are in leads the page, but only while this year is shown.
  const current = year === thisYear ? quarterNow() : null
  const rest = QUARTERS.filter((q) => q !== current)
  const ofYear = goals.filter((g) => g.year === year)
  const done = ofYear.filter((g) => g.done).length

  return (
    <>
      <ScreenHeader title="Goals" sub={yearNote(year, thisYear, ofYear.length, done)} />
      <div className="gl-year" role="group" aria-label="Year">
        <button type="button" className="round-btn sm" aria-label="Previous year" onClick={() => setYear(year - 1)}>
          <Icon n="left" s={18} />
        </button>
        <span className="num year" aria-live="polite">
          {year}
        </span>
        <button type="button" className="round-btn sm" aria-label="Next year" onClick={() => setYear(year + 1)}>
          <Icon n="right" s={18} />
        </button>
      </div>
      {current ? <QuarterPanel year={year} q={current} now /> : null}
      <section className="gl-rest" aria-labelledby="gl-rest-h">
        <div className="sec-head">
          <h2 id="gl-rest-h">{current ? 'Rest of the year' : 'Quarters'}</h2>
        </div>
        <div className="quarters">
          {rest.map((q) => (
            <QuarterPanel key={q} year={year} q={q} now={false} />
          ))}
        </div>
      </section>
      <WheelPanel />
    </>
  )
}
