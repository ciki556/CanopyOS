import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysYmd, pad, parseYmd, startOfWeek, today, WD, ymd } from '../../lib/dates'
import { resetForTests } from '../../lib/store'
import type { Habit } from '../../lib/types'
import { HabitsView } from './HabitsView'
import { dayName, days, doneCount, heatLevel, longDate, monthGrid, shiftWeek, tickRate, titleDate, weekDays, weekRange, weekStartOf } from './week'

/** The view as static HTML, with React's escaped apostrophes turned back into plain ones. */
const render = (): string => renderToStaticMarkup(createElement(HabitsView)).replaceAll('&#x27;', "'")

const habit = (id: string, ticked: string[], o: Partial<Habit> = {}): Habit => ({
  id, name: id, color: 'moss', createdAt: 1, log: Object.fromEntries(ticked.map((d) => [d, 1])), ...o,
})

beforeEach(() => resetForTests())

describe('week helpers', () => {
  it('lists Monday to Sunday', () => {
    expect(weekDays('2026-11-23')).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
    expect(weekDays('2026-12-28').at(-1)).toBe('2027-01-03')
  })

  it('finds the Monday of a day and moves a week at a time, never past the last day allowed', () => {
    expect(weekStartOf('2026-12-01')).toBe('2026-11-30')
    expect(weekStartOf('2026-11-30')).toBe('2026-11-30')
    expect(weekStartOf('2026-12-06')).toBe('2026-11-30')
    expect(shiftWeek('2026-12-01', -1, '2026-12-01')).toBe('2026-11-24')
    expect(shiftWeek('2026-11-26', 1, '2026-12-01')).toBe('2026-12-01') // Thursday next week is still to come
    expect(shiftWeek('2026-11-24', 1, '2026-12-05')).toBe('2026-12-01')
  })

  it('writes days and weeks out', () => {
    expect(longDate('2026-12-01')).toBe('Tuesday, 1 December 2026')
    expect(titleDate('2026-12-01', 2026)).toBe('Tuesday, 1 Dec')
    expect(titleDate('2025-12-29', 2026)).toBe('Monday, 29 Dec 2025')
    expect(dayName('2026-11-29')).toBe('Sunday 29 November')
    expect(weekRange('2026-11-23', 2026)).toBe('23 – 29 Nov')
    expect(weekRange('2026-11-30', 2026)).toBe('30 Nov – 6 Dec')
    expect(weekRange('2025-03-03', 2026)).toBe('3 – 9 Mar 2025')
    expect(weekRange('2025-12-29', 2026)).toBe('29 Dec 2025 – 4 Jan 2026')
    expect(days(1)).toBe('1 day')
    expect(days(0)).toBe('0 days')
    expect(days(12)).toBe('12 days')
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
  it('shows the header, every card, their empty states and the stable input ids on a fresh workspace', () => {
    const html = render()
    expect(html).toContain('<header class="screen-head">')
    expect(html).toContain('<h1>Habits</h1>')
    // the title's grey first line names the selected day (today); the done count joins it once there are habits
    expect(html).toContain(`<p class="title-1">${titleDate(today())}</p><div class="tb-row"><h1>Habits</h1>`)
    expect(html).not.toContain('hb-note')
    expect(html).toContain('<section class="card hb-day" id="hb-day" aria-label="Week">')
    for (const title of ['Morning routine', 'Calendar', 'Consistency']) expect(html).toContain(`<h2>${title}</h2>`)
    expect(html).toContain('No habits yet. Add one below, then tick it off each day you do it. Streaks and the calendar fill in from there.')
    expect(html).toContain('A short checklist that resets every morning. Add the steps that start your day.')
    expect(html).toContain("Each habit's 30-day completion rate and best streak will be listed here.")
    expect(html).toContain('id="habit-add"')
    expect(html).toContain('placeholder="New habit, e.g. Read 20 pages"')
    expect(html).toContain('id="routine-add"')
    expect(html).toContain('<span class="aside">Last 30 days</span>')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('hb-card ')
  })

  it('opens on today in the current week: today filled, days to come off, the next-week button off', () => {
    const td = today()
    const ws = ymd(startOfWeek(new Date()))
    const html = render()
    expect(html).toContain(`<b class="num">${weekRange(ws)}</b><small>This week</small>`)
    expect(html).toContain('<button type="button" class="round-btn sm" aria-label="Previous week">')
    expect(html).toContain('<button type="button" class="round-btn sm" aria-label="Next week" disabled="">')
    expect(html).toContain('aria-label="Previous month"')
    expect(html).toContain('aria-label="Next month"')

    const pills = [...html.matchAll(/<button type="button" class="date-pill[^"]*"[^>]*>.*?<\/button>/g)].map((m) => m[0])
    expect(pills).toHaveLength(7)
    weekDays(ws).forEach((d, i) => {
      expect(pills[i]).toContain(`<small>${WD[i]}</small><span class="rule"></span><b>${pad(parseYmd(d).getDate())}</b>`)
      expect(pills[i].includes('class="date-pill today"')).toBe(d === td)
      expect(pills[i].includes('aria-pressed="true"')).toBe(d === td)
      expect(pills[i].includes(' disabled=""')).toBe(d > td)
    })
  })

  it("lists the day's habits as cards, oldest first, each ticking the selected day", () => {
    const td = today()
    const ws = ymd(startOfWeek(new Date()))
    const elapsed = weekDays(ws).filter((d) => d <= td).length
    resetForTests({ habits: [habit('h2', [], { name: 'Stretch', color: 'sky', createdAt: 2 }), habit('h1', [td], { name: 'Read 20 pages', color: 'violet' })] })
    const html = render()

    expect(html).toContain(`<p class="title-1">${titleDate(td)}<span class="t-date hb-note num"> · 1 of 2 done</span></p>`)
    expect(html).toContain(`<small>This week · ${Math.round((1 / (2 * elapsed)) * 100)}% done so far</small>`)
    expect(html).toContain(`aria-label="${dayName(td)}, today: 1 of 2 done"`)

    // the name opens the editor, the colour bar takes the habit's colour, the card shows it as done
    expect(html.indexOf('>Read 20 pages</button>')).toBeGreaterThan(-1)
    expect(html.indexOf('>Read 20 pages</button>')).toBeLessThan(html.indexOf('>Stretch</button>'))
    expect(html).toContain('<article class="hb-card c-violet done"><div class="hb-top"><div class="hb-main"><button type="button" class="linkish hb-name bar-l">Read 20 pages</button>')
    expect(html).toContain('<article class="hb-card c-sky"><div class="hb-top">')

    const boxes = [...html.matchAll(/<input type="checkbox" class="hb-ck"[^>]*>/g)].map((m) => m[0])
    expect(boxes).toEqual([
      `<input type="checkbox" class="hb-ck" aria-label="Read 20 pages, ${dayName(td)}" checked=""/>`,
      `<input type="checkbox" class="hb-ck" aria-label="Stretch, ${dayName(td)}"/>`,
    ])

    expect(html).toContain(`<span class="num">1 of ${days(elapsed)}</span>`)
    expect(html).toContain(`<span class="num">0 of ${days(elapsed)}</span>`)
    expect(html.match(/<span class="hb-dots" aria-hidden="true">/g)).toHaveLength(2)
    expect(html.match(/<i class="future"><\/i>/g) ?? []).toHaveLength(2 * (7 - elapsed))
    expect(html).toMatch(/<span class="hot"><svg[^>]*>.*?<\/svg>1-day streak<\/span>/)
    expect(html).toMatch(/<span><svg[^>]*>.*?<\/svg>No current streak<\/span>/)
  })

  it('shades the calendar and lists consistency per habit', () => {
    const td = today()
    resetForTests({ habits: [habit('h1', [td], { name: 'Read 20 pages', createdAt: Date.now() }), habit('h2', [], { name: 'Stretch', createdAt: Date.now() })] })
    const html = render()
    expect(html).toContain(
      `<button type="button" class="l2 today" title="${dayName(td)}: 1 of 2 habits" aria-label="${dayName(td)}: 1 of 2 habits done, today" aria-pressed="true">${Number(td.slice(8))}</button>`,
    )
    expect(html.match(/<span class="wd" aria-hidden="true">/g)).toHaveLength(7)
    expect(html).toContain('<div class="hb-legend" aria-hidden="true"><span>None</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>All done</span></div>')
    expect(html).toMatch(
      /<li class="c-moss"><div class="hb-rate-top"><span class="dotc"><\/span><span class="hb-rate-name">Read 20 pages<\/span><b class="num">100%<\/b><\/div><div class="bar moss" aria-hidden="true"><i style="width:100%"><\/i><\/div><div class="meta"><span><svg[^>]*>.*?<\/svg>Best streak 1 day<\/span><span><svg[^>]*>.*?<\/svg>Now 1 day<\/span><\/div><\/li>/,
    )
    expect(html).toContain('<span class="hb-rate-name">Stretch</span><b class="num">0%</b>')
    expect(html).toContain(
      '<dl class="hb-tiles"><div><dt>Average rate</dt><dd class="num">50%</dd></div><div><dt>Best streak</dt><dd class="num">1 day</dd></div></dl>',
    )
  })

  it('leaves days to come in the calendar unpickable', () => {
    const td = today()
    const html = render()
    const later = monthGrid(new Date().getFullYear(), new Date().getMonth()).days.filter((d) => d > td)
    expect(html.match(/aria-disabled="true"/g) ?? []).toHaveLength(later.length)
    if (later.length) expect(html).toContain(`aria-label="${dayName(later[0])}: 0 of 0 habits done" aria-pressed="false" aria-disabled="true"`)
    // yesterday is pickable (when it is in this month)
    const y = addDaysYmd(td, -1)
    if (y.slice(0, 7) === td.slice(0, 7)) expect(html).toContain(`aria-label="${dayName(y)}: 0 of 0 habits done" aria-pressed="false">`)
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
    expect(html).toContain('<span class="aside num">1 of 2 done</span>')
    expect(html).toContain('<i style="width:50%"></i>')
    expect(html).toContain('<li class="done"><label class="hit"><input type="checkbox" class="ck" aria-label="Make the bed" checked=""/>')
    expect(html).toContain('<li><label class="hit"><input type="checkbox" class="ck" aria-label="Drink water"/>')
    expect(html).toContain('aria-label="Remove Drink water"')
  })
})
