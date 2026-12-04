import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import viteConfig from '../../vite.config.ts?raw'
import baseCss from '../styles/base.css?raw'
import themesCss from '../styles/themes.css?raw'
import { THEMES } from './themes'

/** The variables of one CSS block, e.g. the :root block of base.css or html[data-theme="dusk"]. */
function vars(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) return {}
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]))
}

const sage = vars(baseCss, ':root')
const scheme = (id: string) => (id === 'sage' ? sage : { ...sage, ...vars(themesCss, `html[data-theme="${id}"]`) })

/** Everything a scheme has to set, so no colour of the default scheme leaks into another one. */
const PALETTE = [
  '--accent-50', '--accent-100', '--accent-200', '--accent', '--accent-600', '--accent-700', '--accent-800',
  '--grad-from', '--grad-to', '--on-accent', '--glow-rgb',
  '--bg', '--top', '--glow-1', '--glow-2', '--glow-3',
  '--surface', '--card', '--card-2', '--line', '--line-2', '--shadow-rgb',
  '--fg', '--fg-2', '--fg-3', '--t-gray-bg', '--t-gray-fg',
]

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const luminance = (hex: string): number => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('colour schemes', () => {
  it('lists the default and three more, each with a CSS block that sets the whole palette', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['sage', 'lagoon', 'dusk', 'mist'])
    const blocks = [...themesCss.matchAll(/html\[data-theme="([a-z]+)"\]/g)].map((m) => m[1])
    expect(blocks).toEqual(THEMES.slice(1).map((t) => t.id))
    for (const t of THEMES) {
      const own = t.id === 'sage' ? sage : vars(themesCss, `html[data-theme="${t.id}"]`)
      for (const name of PALETTE) expect(own[name], `${t.id} sets ${name}`).toMatch(/^#[0-9a-f]{6}$|^\d{1,3}, \d{1,3}, \d{1,3}$/)
    }
  })

  it('has names the start-up script accepts (public/theme-boot.js) and previews taken from the scheme itself', () => {
    for (const t of THEMES) {
      expect(t.id).toMatch(/^[a-z]{2,24}$/)
      const v = scheme(t.id)
      expect(t.swatch, t.id).toEqual([v['--accent'], v['--glow-1'], v['--bg']])
    }
  })

  it('keeps text readable in every scheme', () => {
    for (const t of THEMES.slice(1)) {
      const v = scheme(t.id)
      const check = (fg: string, bg: string, min: number) => expect(contrast(v[fg], v[bg]), `${t.id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
      check('--fg', '--top', 7) // the top of the screen stays light, so the phone keeps the clock dark
      check('--fg', '--bg', 7)
      check('--fg-2', '--bg', 4.5)
      check('--fg-2', '--card-2', 4.5)
      check('--fg-3', '--surface', 3)
      check('--on-accent', '--grad-to', 4.5) // the filled buttons
      check('--on-accent', '--accent', 3)
      check('--accent-700', '--accent-100', 4.5) // the "Done" tag
      check('--accent-600', '--surface', 3)
      check('--t-gray-fg', '--t-gray-bg', 4.5)
    }
  })

  it('starts the phone and browser bars in the default scheme\'s top colour', () => {
    expect(indexHtml).toContain(`<meta name="theme-color" content="${sage['--top']}" />`)
    expect(viteConfig).toContain(`theme_color: '${sage['--top']}'`)
  })

  it('paints the page colour as a picture and the top colour as background-color (what an iPhone uses behind the clock)', () => {
    const body = baseCss.slice(baseCss.indexOf('\nbody {'), baseCss.indexOf('\n}', baseCss.indexOf('\nbody {')))
    expect(body).toMatch(/background-color: var\(--top\);/)
    expect(body).toMatch(/background-image: var\(--page-art\), linear-gradient\(var\(--bg\), var\(--bg\)\);/)
    expect(sage['--page-art']).toMatch(/^linear-gradient\(180deg, var\(--top\) 0,/)
  })
})
