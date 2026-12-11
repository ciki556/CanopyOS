import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { AREAS } from '../../lib/constants'
import { addDaysYmd, daysBetween, fmtDay, quarterNow, today, ymd } from '../../lib/dates'
import { getState, resetForTests } from '../../lib/store'
import type { Goal } from '../../lib/types'
import { GoalsView } from './GoalsView'
import { QuarterPanel } from './QuarterPanel'
import { setScore } from './wheel'

const render = (): string => renderToStaticMarkup(createElement(GoalsView))

/** The markup of each quarter card, in page order (this quarter first). */
const cards = (html: string): string[] => html.split('<section class="panel quarter').slice(1).map((part) => part.split('</section>')[0])
/** The card of quarter `q`. */
const card = (html: string, q: number): string => cards(html).find((c) => c.includes(`id="goal-add-${q}"`)) ?? ''

const NAMES = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec']
const COLORS = ['sky', 'moss', 'amber', 'clay']
const year = new Date().getFullYear()
const goal = (id: string, o: Partial<Goal> = {}): Goal => ({ id, title: id, year, q: 1, done: false, createdAt: 1, ...o })

beforeEach(() => resetForTests())

describe('GoalsView', () => {
  it('shows the year, this quarter first as the big card, then the rest of the year', () => {
    const html = render()
    expect(html).toContain('<h1>Goals</h1>')
    expect(html).toContain('<p class="title-1">This year · No goals yet</p>')
    expect(html).toContain(`<span class="num year" aria-live="polite">${year}</span>`)
    expect(html).toContain('aria-label="Previous year"')
    expect(html).toContain('aria-label="Next year"')
    expect(html).toContain('<h2 id="gl-rest-h">Rest of the year</h2>')
    const now = quarterNow()
    const order = [now, ...[1, 2, 3, 4].filter((q) => q !== now)]
    const qs = cards(html)
    expect(qs).toHaveLength(4)
    qs.forEach((panel, i) => {
      const q = order[i]
      expect(panel.startsWith(' now"')).toBe(i === 0)
      expect(panel.includes('<span class="pill now-pill">Now</span>')).toBe(i === 0)
      expect(panel).toContain(`<b>Q${q}</b> <span class="muted">${NAMES[q - 1]}</span>`)
      expect(panel).toContain(i === 0 ? 'What should be true by the end of this quarter?' : 'No goals set.')
      expect(panel).toContain(`id="goal-add-${q}"`)
      expect(panel).toContain('placeholder="Add a goal"')
      if (i > 0) expect(panel).toContain(`<h3 class="q-name bar-l c-${COLORS[q - 1]}">`)
    })
  })

  it('lists each quarter’s goals oldest first, with its progress', () => {
    const now = quarterNow()
    const other = now === 1 ? 2 : 1
    resetForTests({
      goals: [
        goal('Second', { q: other, createdAt: 2, done: true }),
        goal('First', { q: other, createdAt: 1 }),
        goal('Third', { q: other, createdAt: 3 }),
        goal('Last year', { q: other, year: year - 1 }),
        goal('This quarter', { q: now }),
      ],
    })
    const html = render()
    expect(html).toContain('<p class="title-1">This year · 1 of 4 goals done</p>')
    const panel = card(html, other)
    expect([...panel.matchAll(/<span class="grow">([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(['First', 'Second', 'Third'])
    expect(panel).toContain('<span class="pill num q-pct">33%</span>')
    expect(panel).toContain('<i style="width:33%"></i>')
    expect(panel).toContain('<li class="done"><label class="hit"><input type="checkbox" class="ck lg" aria-label="Second" checked=""/>')
    expect(panel).toContain('aria-label="Remove Second"')
    expect(panel).not.toContain('No goals set.')
    const hero = card(html, now)
    expect(hero).toContain('<span class="grow">This quarter</span>')
    expect(hero).toContain('<div class="q-big"><b class="num">0%</b><small>done</small></div>')
    expect(hero).toContain('0 of 1 done')
    expect(html).not.toContain('Last year')
  })

  it('counts the days left in this quarter, today included', () => {
    const q = quarterNow()
    const left = daysBetween(today(), ymd(new Date(year, q * 3, 0))) + 1
    const html = renderToStaticMarkup(createElement(QuarterPanel, { year, q, now: true }))
    expect(html).toContain(`${left} ${left === 1 ? 'day' : 'days'} left</span>`)
    expect(html).toContain('No goals yet</span>')
  })

  it('draws the wheel of life with a slider per area under it', () => {
    const html = render()
    expect(html).toContain('<h2 id="wheel-h">Wheel of life</h2><p class="aside">Score each area from 1 to 10</p>')
    expect(html).toContain('<p class="wheel-hint">1 = neglected · 10 = thriving</p>')
    expect(html).toContain('aria-label="Wheel of life. Health not scored')
    for (const a of AREAS) {
      expect(html).toContain(
        `<div class="slider unset"><label for="wheel-${a.key}">${a.label}</label><input id="wheel-${a.key}" type="range" min="1" max="10" step="1" value="1"/><span class="num">–</span></div>`,
      )
    }
  })

  it('shows saved scores and when they were last changed', () => {
    const day = addDaysYmd(today(), -3)
    resetForTests({ wheel: { scores: { health: 7, mind: 10 }, updated: day } })
    const html = render()
    expect(html).toContain(`<p class="aside">Updated ${fmtDay(day)}</p>`)
    expect(html).toContain('<div class="slider"><label for="wheel-health">Health</label><input id="wheel-health" type="range" min="1" max="10" step="1" value="7"/><span class="num">7</span>')
    expect(html).toContain('id="wheel-mind" type="range" min="1" max="10" step="1" value="10"/><span class="num">10</span>')
    expect(html).toContain('<div class="slider unset"><label for="wheel-money">Money</label><input id="wheel-money" type="range" min="1" max="10" step="1" value="1"/><span class="num">–</span>')
    expect(html).toContain('aria-label="Wheel of life. Health 7, Career not scored')
  })
})

describe('setScore', () => {
  it('saves one area, keeps the others, stamps the day and makes example scores the user’s own', () => {
    resetForTests({ wheel: { scores: { health: 7 }, updated: '2020-01-01', example: true } })
    setScore('money', 4)
    expect(getState().wheel).toEqual({ scores: { health: 7, money: 4 }, updated: today() })
    setScore('health', 2)
    expect(getState().wheel.scores).toEqual({ health: 2, money: 4 })
  })
})
