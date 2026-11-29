import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysYmd, fmtDay, startOfWeek, today, WD, ymd } from '../../lib/dates'
import { resetForTests } from '../../lib/store'
import type { Habit } from '../../lib/types'
import { HabitsView } from './HabitsView'
import { doneCount, heatLevel, monthGrid, tickRate, weekDays } from './week'

/** The view as static HTML, with React's escaped apostrophes turned back into plain ones. */
const render = (): string => renderToStaticMarkup(createElement(HabitsView)).replaceAll('&#x27;', "'")

const habit = (id: string, days: string[], o: Partial<Habit> = {}): Habit => ({
  id, name: id, color: 'moss', createdAt: 1, log: Object.fromEntries(days.map((d) => [d, 1])), ...o,
})

beforeEach(() => resetForTests())

describe('week helpers', () => {
  it('lists Monday to Sunday', () => {
    expect(weekDays('2026-11-23')).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
    expect(weekDays('2026-12-28').at(-1)).toBe('2027-01-03')
  })

  it('counts ticks and turns them into a rate', () => {
    const hs = [habit('a', ['2026-11-23', '2026-11-24']), habit('b', ['2026-11-23'], { log: { '2026-11-23': 1, '2026-11-24': 0 } })]
    expect(doneCount(hs, '2026-11-23')).toBe(2)
    expect(doneCount(hs, '2026-11-24')).toBe(1)
    expect(tickRate(hs, ['2026-11-23', '2026-11-24'])).toBe(75)
    expect(tickRate(hs, [])).toBe(0)
    expect(tickRate([], ['2026-11-23'])).toBe(0)
  })

  it('shades a day in five levels', () => {
    expect(heatLevel(0, 0)).toBe(0)
    expect(heatLevel(0, 3)).toBe(0)
    expect(heatLevel(1, 3)).toBe(1)
    expect(heatLevel(2, 3)).toBe(2)
    expect(heatLevel(3, 4)).toBe(3)
    expect(heatLevel(9, 10)).toBe(3)
    expect(heatLevel(4, 4)).toBe(4)
  })

  it('lays a month out on a Monday-first grid', () => {
    const nov = monthGrid(2026, 10) // 1 November 2026 is a Sunday
    expect(nov.lead).toBe(6)
    expect(nov.days).toHaveLength(30)
    expect(nov.days[0]).toBe('2026-11-01')
    expect(monthGrid(2028, 1).days.at(-1)).toBe('2028-02-29')
    expect(monthGrid(2027, 1).lead).toBe(0) // 1 February 2027 is a Monday
  })
})

describe('HabitsView', () => {
  it('shows every panel, its empty state and the stable input ids on a fresh workspace', () => {
    const html = render()
    expect(html).toContain('<h2 class="vh">Habit Tracker</h2>')
    expect(html).toMatch(/<div class="tiles" role="img" aria-label="Today is \w+, \w+ \d+">/)
    expect(html).toContain('<div class="quote"><img src="img/quote.jpg" alt="" loading="lazy"/><p>Small steps, every day.</p></div>')
    for (const label of ['Habit-Tracker', 'Morning-Routine', 'Calendar', 'Consistency']) expect(html).toContain(`<span>${label}</span>`)
    expect(html).toContain('No habits yet. Type one below, then tick a box each day you do it. Streaks and the calendar fill in from there.')
    expect(html).toContain('A short checklist that resets every morning. Add the steps that start your day.')
    expect(html).toContain("Each habit's 30-day completion rate and best streak will be listed here.")
    expect(html).toContain('id="habit-add"')
    expect(html).toContain('placeholder="New habit, e.g. Read 20 pages"')
    expect(html).toContain('id="routine-add"')
    expect(html).toContain('<span class="aside">last 30 days</span>')
    expect(html).not.toContain('<table')
  })

  it('opens on the current week with the next-week button off', () => {
    const html = render()
    const ws = ymd(startOfWeek(new Date()))
    expect(html).toContain(`<span class="num">${fmtDay(ws)} – ${fmtDay(addDaysYmd(ws, 6))}</span>`)
    expect(html).toContain('<button class="iconbtn" aria-label="Previous week">')
    expect(html).toContain('<button class="iconbtn" aria-label="Next week" disabled="" style="opacity:0.3">')
    expect(html).toContain('aria-label="Previous month"')
    expect(html).toContain('aria-label="Next month"')
  })

  it('draws the week grid: ticks, today highlighted, days to come disabled, counts in the footer', () => {
    const td = today()
    const ws = ymd(startOfWeek(new Date()))
    const days = weekDays(ws)
    const past = days.filter((d) => d <= td)
    resetForTests({ habits: [habit('h2', [], { name: 'Stretch', color: 'sky', createdAt: 2 }), habit('h1', [td], { name: 'Read 20 pages', color: 'violet' })] })
    const html = render()

    // oldest habit first, name is a button, dot takes the habit's colour
    expect(html.indexOf('>Read 20 pages</button>')).toBeGreaterThan(-1)
    expect(html.indexOf('>Read 20 pages</button>')).toBeLessThan(html.indexOf('>Stretch</button>'))
    expect(html).toContain('<div class="hname"><span class="dotc c-violet"></span><button class="linkish">Read 20 pages</button></div>')

    const boxes = [...html.matchAll(/<input type="checkbox" class="ck lg"[^>]*>/g)].map((m) => m[0])
    expect(boxes).toHaveLength(14)
    days.forEach((d, i) => {
      expect(boxes[i]).toContain(`aria-label="Read 20 pages, ${WD[i]} ${fmtDay(d)}"`)
      expect(boxes[i].includes(' disabled=""')).toBe(d > td)
      expect(boxes[i].includes(' checked=""')).toBe(d === td)
      expect(boxes[i + 7]).toContain(`aria-label="Stretch, ${WD[i]} ${fmtDay(d)}"`)
      expect(boxes[i + 7]).not.toContain(' checked=""')
    })

    expect(html.match(/<th class="today">/g)).toHaveLength(1)
    expect(html.match(/<td class="today">/g)).toHaveLength(3) // two habit rows and the footer
    expect(html).toContain(`<td>Week so far: ${Math.round((1 / (2 * past.length)) * 100)}%</td>`)
    expect(html).toContain('<td class="today">1/2</td>')
    expect(html.match(/<td>0\/2<\/td>/g) ?? []).toHaveLength(past.length - 1)
  })

  it('shades the calendar and lists consistency per habit', () => {
    const td = today()
    resetForTests({ habits: [habit('h1', [td], { name: 'Read 20 pages', createdAt: Date.now() }), habit('h2', [], { name: 'Stretch', createdAt: Date.now() })] })
    const html = render()
    expect(html).toContain(`<button class="l2 today" title="${fmtDay(td)}: 1 of 2 habits" aria-label="${fmtDay(td)}: 1 of 2 habits done">${Number(td.slice(8))}</button>`)
    expect(html.match(/<span class="wd">/g)).toHaveLength(7)
    expect(html.match(/<i style="background:[^"]+"><\/i>/g)).toHaveLength(5)
    expect(html).toContain('<span>Fewer</span>')
    expect(html).toContain('<span>All habits done</span>')
    expect(html).toContain(
      '<div class="stat-row"><span>Read 20 pages</span><span class="num">100%</span><div class="bar moss"><i style="width:100%"></i></div><span class="sub">Best streak 1 days</span><span class="sub num">now 1</span></div>',
    )
    expect(html).toContain('<span>Stretch</span><span class="num">0%</span>')
  })

  it('counts a routine step as done only on the day it was ticked', () => {
    const td = today()
    resetForTests({
      routine: [
        { id: 'r1', title: 'Make the bed', lastDone: td, createdAt: 1 },
        { id: 'r2', title: 'Drink water', lastDone: addDaysYmd(td, -1), createdAt: 2 },
      ],
    })
    const html = render()
    expect(html).toContain('<span class="aside"><span class="num">1/2</span></span>')
    expect(html).toContain('<li class="done"><label class="hit"><input type="checkbox" class="ck" aria-label="Make the bed" checked=""/>')
    expect(html).toContain('<li><label class="hit"><input type="checkbox" class="ck" aria-label="Drink water"/>')
    expect(html).toContain('aria-label="Remove Drink water"')
  })
})
