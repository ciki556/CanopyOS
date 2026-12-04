import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import viteConfig from '../../vite.config.ts?raw'
import baseCss from '../styles/base.css?raw'
import themesCss from '../styles/themes.css?raw'
import { THEMES } from './themes'

/** The variables of one CSS block, e.g. the :root block of base.css or html[data-scheme="dusk"]. */
function vars(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) return {}
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]))
}

const sage = vars(baseCss, ':root')
const scheme = (id: string) => (id === 'sage' ? sage : { ...sage, ...vars(themesCss, `html[data-scheme="${id}"]`) })

/** Everything a scheme has to set, so no colour of the default scheme leaks into another one. */
const PALETTE = [
  '--accent-50', '--accent-100', '--accent-200', '--accent', '--accent-600', '--accent-700', '--accent-800',
  '--grad-from', '--grad-to', '--on-accent', '--glow-rgb',
  '--bg', '--top', '--glow-1', '--glow-2', '--glow-3',
  '--surface', '--card', '--card-2', '--line', '--line-2', '--shadow-rgb',
  '--fg', '--fg-2', '--fg-3', '--t-gray-bg', '--t-gray-fg',
]

/** Set by a dark scheme on top of the palette: what the light schemes take from base.css as it is. */
const DARK_EXTRA = [
  '--surface-glass', '--glass-edge', '--dock-bg', '--scrim-color', '--scrim-mix', '--shadow', '--shadow-lg', '--glow',
  '--ink-on-accent', '--ink-on-accent-hover', '--off-filter', '--off-filter-hover', '--radar-fill', '--area-fill', '--amber',
]
const TONES = ['gray', 'green', 'amber', 'red', 'blue', 'violet', 'pink', 'teal', 'clay']

/** Whether a scheme is dark (its block sets color-scheme: dark). */
const isDark = (id: string): boolean => {
  const start = themesCss.indexOf(`html[data-scheme="${id}"] {`)
  return start >= 0 && /^\s*color-scheme: dark;/m.test(themesCss.slice(start, themesCss.indexOf('\n}', start)))
}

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

/** How different two colours look (CIEDE2000; about 2 is barely visible, 6 and more is plainly different). */
function deltaE(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = rgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
    const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * bl) / 0.95047)
    const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * bl)
    const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * bl) / 1.08883)
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
  }
  const deg = Math.PI / 180
  const [L1, a1, b1] = lab(a)
  const [L2, a2, b2] = lab(b)
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
  const [p1, p2] = [(1 + G) * a1, (1 + G) * a2]
  const [C1, C2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)]
  const hue = (bb: number, aa: number) => ((Math.atan2(bb, aa) / deg) + 360) % 360
  const [h1, h2] = [hue(b1, p1), hue(b2, p2)]
  let dh = C1 * C2 ? h2 - h1 : 0
  if (dh > 180) dh -= 360
  else if (dh < -180) dh += 360
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh * deg) / 2)
  const Lm = (L1 + L2) / 2
  const Cm = (C1 + C2) / 2
  let hm = h1 + h2
  if (C1 * C2) hm = Math.abs(h1 - h2) > 180 ? (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2 : (h1 + h2) / 2
  const T = 1 - 0.17 * Math.cos((hm - 30) * deg) + 0.24 * Math.cos(2 * hm * deg) + 0.32 * Math.cos((3 * hm + 6) * deg) - 0.2 * Math.cos((4 * hm - 63) * deg)
  const SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2)
  const SC = 1 + 0.045 * Cm
  const SH = 1 + 0.015 * Cm * T
  const RT = -Math.sin(2 * 30 * Math.exp(-(((hm - 275) / 25) ** 2)) * deg) * 2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7))
  return Math.sqrt(((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * ((C2 - C1) / SC) * (dH / SH))
}

/** A scheme's value for a variable, following var(--x) references (e.g. --t-green-bg is var(--accent-100)). */
const value = (v: Record<string, string>, name: string): string => {
  const raw = v[name]
  const ref = /^var\((--[\w-]+)\)$/.exec(raw ?? '')
  return ref ? value(v, ref[1]) : raw
}

describe('colour schemes', () => {
  it('lists the default and four more, each with a CSS block that sets the whole palette', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['sage', 'lagoon', 'dusk', 'mist', 'volt'])
    const blocks = [...themesCss.matchAll(/html\[data-scheme="([a-z]+)"\]/g)].map((m) => m[1])
    expect(blocks).toEqual(THEMES.slice(1).map((t) => t.id))
    for (const t of THEMES) {
      const own = t.id === 'sage' ? sage : vars(themesCss, `html[data-scheme="${t.id}"]`)
      for (const name of PALETTE) expect(own[name], `${t.id} sets ${name}`).toMatch(/^#[0-9a-f]{6}$|^\d{1,3}, \d{1,3}, \d{1,3}$/)
    }
  })

  it('has a logo for every scheme (public/img/logo-<scheme>.jpg)', () => {
    const logos = Object.keys(import.meta.glob('../../public/img/logo-*.jpg')).map((p) => p.match(/logo-([a-z]+)\.jpg$/)![1])
    expect(logos.sort()).toEqual(THEMES.map((t) => t.id).sort())
  })

  it('has names the start-up script accepts (public/theme-boot.js) and previews taken from the scheme itself', () => {
    for (const t of THEMES) {
      expect(t.id).toMatch(/^[a-z]{2,24}$/)
      const v = scheme(t.id)
      // a dark scheme shows its brass tint instead of the page glow, which would not show on black
      expect(t.swatch, t.id).toEqual([v['--accent'], isDark(t.id) ? v['--accent-200'] : v['--glow-1'], v['--bg']])
    }
  })

  it('keeps text readable in every scheme', () => {
    for (const t of THEMES.slice(1)) {
      const v = scheme(t.id)
      const check = (fg: string, bg: string, min: number) => expect(contrast(v[fg], v[bg]), `${t.id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
      check('--fg', '--top', 7) // text over the top of the screen, which also picks the phone's clock colour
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

  it('has one dark scheme, which sets everything a light page takes for granted', () => {
    expect(THEMES.filter((t) => isDark(t.id)).map((t) => t.id)).toEqual(['volt'])
    for (const t of THEMES.filter((x) => isDark(x.id))) {
      const own = vars(themesCss, `html[data-scheme="${t.id}"]`)
      for (const name of [...PALETTE, ...DARK_EXTRA]) expect(own[name], `${t.id} sets ${name}`).toBeTruthy()
      for (const tone of TONES) for (const part of ['bg', 'fg']) expect(own[`--t-${tone}-${part}`], `${t.id} sets the ${tone} tag`).toMatch(/^#[0-9a-f]{6}$/)
      expect(own['--amber']).toMatch(/^#[0-9a-f]{6}$/) // the share card reads it
      for (const share of ['--radar-fill', '--area-fill']) {
        expect(Number(own[share]), `${t.id} ${share}`).toBeGreaterThan(0)
        expect(Number(own[share]), `${t.id} ${share}`).toBeLessThanOrEqual(1)
      }
      // a disabled button stays toned down under the pointer
      expect(own['--off-filter-hover']).toBe(own['--off-filter'])
      expect(luminance(own['--top']), 'the top of the screen is dark, so the phone draws the clock light').toBeLessThan(0.02)

      const v = scheme(t.id)
      const check = (fg: string, bg: string, min: number) => expect(contrast(v[fg], v[bg]), `${t.id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
      check('--fg', '--surface', 7)
      check('--fg-2', '--surface', 4.5)
      for (const fill of ['--grad-from', '--accent', '--grad-to', '--accent-600', '--accent-700']) check('--on-accent', fill, 4.5)
      check('--ink-on-accent', '--accent', 4.5)
      check('--accent-700', '--accent-50', 4.5)
      check('--accent-700', '--surface', 4.5)
      check('--accent-800', '--accent-100', 4.5)
      check('--accent-800', '--accent-200', 4.5)
      check('--accent', '--surface', 3)
      check('--amber', '--surface', 3)
      check('--line-2', '--surface', 1.6)
      // the "to train" marker sits right next to the accent on the radar
      expect(deltaE(v['--amber'], v['--accent']), `${t.id}: marker vs accent`).toBeGreaterThanOrEqual(20)
      for (const [a, b] of [['--accent-50', '--accent-100'], ['--accent-100', '--accent-200']]) expect(deltaE(v[a], v[b]), `${t.id}: ${a} vs ${b}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('keeps the status tags (Not started, In progress, Done) and the priority tags (High, Medium, Low) easy to tell apart', () => {
    // "Done" and "Low" use the green tone, which follows the scheme's accent; the others are fixed or set per scheme.
    const trios = [
      ['gray', 'blue', 'green'],
      ['red', 'amber', 'green'],
    ]
    for (const t of THEMES) {
      const v = scheme(t.id)
      for (const trio of trios)
        for (const [i, x] of trio.entries())
          for (const y of trio.slice(i + 1)) {
            const fill = deltaE(value(v, `--t-${x}-bg`), value(v, `--t-${y}-bg`))
            const text = deltaE(value(v, `--t-${x}-fg`), value(v, `--t-${y}-fg`))
            expect(fill, `${t.id}: ${x} and ${y} fills`).toBeGreaterThanOrEqual(6)
            expect(text, `${t.id}: ${x} and ${y} text`).toBeGreaterThanOrEqual(10)
          }
      for (const tone of ['gray', 'blue', 'green', 'red', 'amber'])
        expect(contrast(value(v, `--t-${tone}-fg`), value(v, `--t-${tone}-bg`)), `${t.id}: ${tone} tag text`).toBeGreaterThanOrEqual(4.5)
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
