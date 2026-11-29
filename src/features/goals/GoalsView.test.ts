import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { AREAS } from '../../lib/constants'
import { addDaysYmd, fmtDay, quarterNow, today } from '../../lib/dates'
import { getState, resetForTests } from '../../lib/store'
import type { Goal } from '../../lib/types'
import { GoalsView } from './GoalsView'
import { setScore } from './wheel'

const render = (): string => renderToStaticMarkup(createElement(GoalsView))

/** The markup of each quarter panel, Q1 first. */
const quarters = (html: string): string[] => html.split('<section class="panel quarter').slice(1).map((part) => part.split('</section>')[0])

const year = new Date().getFullYear()
const goal = (id: string, o: Partial<Goal> = {}): Goal => ({ id, title: id, year, q: 1, done: false, createdAt: 1, ...o })

beforeEach(() => resetForTests())

describe('GoalsView', () => {
  it('shows the year, four quarters and marks the current one', () => {
    const html = render()
    expect(html).toContain('<h2 class="vh">Goals</h2>')
    expect(html).toContain(`<span class="num year">${year}</span>`)
    expect(html).toContain('aria-label="Previous year"')
    expect(html).toContain('aria-label="Next year"')
    const qs = quarters(html)
    expect(qs).toHaveLength(4)
    qs.forEach((panel, i) => {
      const now = i + 1 === quarterNow()
      expect(panel.startsWith(' now"')).toBe(now)
      expect(panel.includes('<span class="pill t-green">Now</span>')).toBe(now)
      expect(panel).toContain(`<b>Q${i + 1}</b> <span class="muted">${['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'][i]}</span>`)
      expect(panel).toContain(now ? 'What should be true by the end of this quarter?' : 'No goals set.')
      expect(panel).toContain(`id="goal-add-${i + 1}"`)
      expect(panel).toContain('placeholder="Add a goal"')
    })
  })

  it('lists each quarter’s goals oldest first, with its progress', () => {
    const other = quarterNow() === 1 ? 2 : 1
    resetForTests({
      goals: [
        goal('Second', { q: other, createdAt: 2, done: true }),
        goal('First', { q: other, createdAt: 1 }),
        goal('Third', { q: other, createdAt: 3 }),
        goal('Last year', { q: other, year: year - 1 }),
        goal('This quarter', { q: quarterNow() }),
      ],
    })
    const qs = quarters(render())
    const panel = qs[other - 1]
    expect([...panel.matchAll(/<span class="grow">([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(['First', 'Second', 'Third'])
    expect(panel).toContain('<span class="num muted">33%</span>')
    expect(panel).toContain('<i style="width:33%"></i>')
    expect(panel).toContain('<li class="done"><label class="hit"><input type="checkbox" class="ck" aria-label="Second" checked=""/>')
    expect(panel).toContain('aria-label="Remove Second"')
    expect(panel).not.toContain('No goals set.')
    expect(qs[quarterNow() - 1]).toContain('<span class="grow">This quarter</span>')
    expect(render()).not.toContain('Last year')
  })

  it('draws the wheel of life beside a slider per area', () => {
    const html = render()
    expect(html).toContain('<span>Wheel-of-Life</span><span class="aside">1 = neglected · 10 = thriving</span>')
    expect(html).toContain('aria-label="Wheel of life. Health not scored')
    for (const a of AREAS) {
      expect(html).toContain(
        `<div class="slider"><label for="wheel-${a.key}">${a.label}</label><input id="wheel-${a.key}" type="range" min="1" max="10" step="1" value="1"/><span class="num">–</span></div>`,
      )
    }
  })

  it('shows saved scores and when they were last changed', () => {
    const day = addDaysYmd(today(), -3)
    resetForTests({ wheel: { scores: { health: 7, mind: 10 }, updated: day } })
    const html = render()
    expect(html).toContain(`<span class="aside">updated ${fmtDay(day)}</span>`)
    expect(html).toContain('id="wheel-health" type="range" min="1" max="10" step="1" value="7"/><span class="num">7</span>')
    expect(html).toContain('id="wheel-mind" type="range" min="1" max="10" step="1" value="10"/><span class="num">10</span>')
    expect(html).toContain('id="wheel-money" type="range" min="1" max="10" step="1" value="1"/><span class="num">–</span>')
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
