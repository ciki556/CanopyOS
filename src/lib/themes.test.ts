import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import viteConfig from '../../vite.config.ts?raw'
import baseCss from '../styles/base.css?raw'
import themesCss from '../styles/themes.css?raw'
import bootJs from '../../public/theme-boot.js?raw'
import { DEFAULT_THEME } from './theme'
import { THEMES } from './themes'

/** The variables of one CSS block, e.g. the :root block of base.css or html[data-scheme="dusk"]. */
function vars(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) return {}
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]))
}

const graphite = vars(baseCss, ':root')
const scheme = (id: string) => (id === 'graphite' ? graphite : { ...graphite, ...vars(themesCss, `html[data-scheme="${id}"]`) })

/** What every scheme sets: its accent (the light pill, the accent as text and fill, the solid steps), a tint of the page and its haze. */
const ACCENT = [
  '--accent', '--accent-text', '--accent-soft', '--pill-from', '--pill-mid', '--pill-to', '--on-accent', '--glow-rgb',
  '--accent-50', '--accent-100', '--accent-200', '--accent-600', '--accent-700', '--accent-800', '--bg', '--top', '--haze-1',
]
const TONES = ['gray', 'green', 'amber', 'red', 'blue', 'violet', 'pink', 'teal', 'clay']
/** The lightest surface text sits on (a list row on a glass card). */
const LIGHTEST = '#333333'
/** A glass card, about. */
const CARD = '#262626'
/** A light tile on a card (a fill-3 chip or row over the glass), about. */
const TILE = '#3a3a3a'
/** The lit top corner of the "photo" well of a Home tool card, about (measured in a screenshot). */
const WELL_LIT = '#4c4c4c'

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const luminance = (hex: string): number => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** A translucent white, "rgba(255, 255, 255, a)", laid over a solid background: the solid colour you see. */
const over = (rgba: string, bg: string): string => {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number)
  return '#' + [r, g, b].map((c, i) => Math.round(c * a + rgb(bg)[i] * (1 - a)).toString(16).padStart(2, '0')).join('')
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

/** A scheme's value for a variable, following var(--x) references. */
const resolve = (v: Record<string, string>, name: string): string => {
  const raw = v[name]
  const ref = /^var\((--[\w-]+)\)$/.exec(raw ?? '')
  return ref ? resolve(v, ref[1]) : raw
}

describe('colour schemes', () => {
  it('lists Graphite (the default) and five accent variants, each with a CSS block that sets its whole accent', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['graphite', 'sage', 'lagoon', 'dusk', 'mist', 'volt'])
    const blocks = [...themesCss.matchAll(/html\[data-scheme="([a-z]+)"\]/g)].map((m) => m[1])
    expect(blocks).toEqual(THEMES.slice(1).map((t) => t.id))
    for (const t of THEMES) {
      const own = t.id === 'graphite' ? graphite : vars(themesCss, `html[data-scheme="${t.id}"]`)
      for (const name of ACCENT) expect(own[name], `${t.id} sets ${name}`).toMatch(/^#[0-9a-f]{6}$|^\d{1,3}, \d{1,3}, \d{1,3}$|^rgba\(/)
    }
  })

  it('is all dark glass: the whole palette is in base.css, and a scheme changes nothing but its accent', () => {
    expect(baseCss.slice(0, baseCss.indexOf('\n}'))).toMatch(/^\s*color-scheme: dark;/m)
    const allowed = new Set([...ACCENT, '--t-green-bg', '--t-green-fg', '--amber'])
    for (const t of THEMES.slice(1)) for (const name of Object.keys(vars(themesCss, `html[data-scheme="${t.id}"]`))) expect(allowed.has(name), `${t.id} sets ${name}`).toBe(true)
  })

  it('defaults to Graphite, which has no attribute; every other stored scheme, Sage included, is set before the first paint', () => {
    expect(DEFAULT_THEME).toBe('graphite')
    expect(THEMES[0].id).toBe(DEFAULT_THEME)
    expect(bootJs).toContain("scheme !== 'graphite'")
    expect(bootJs).not.toContain("'sage'")
  })

  it('has one logo for every scheme (public/img/logo.png), with no per-scheme copies left', () => {
    expect(Object.keys(import.meta.glob('../../public/img/logo.png'))).toHaveLength(1)
    expect(Object.keys(import.meta.glob('../../public/img/logo-*')))
      .toEqual([])
  })

  it('has names the start-up script accepts (public/theme-boot.js) and previews taken from the scheme itself', () => {
    for (const t of THEMES) {
      expect(t.id).toMatch(/^[a-z]{2,24}$/)
      const v = scheme(t.id)
      expect(t.swatch[0], t.id).toBe(v['--accent'])
      expect(t.swatch[2], t.id).toBe(v['--bg'])
    }
  })

  it('keeps text readable in every scheme (WCAG AA)', () => {
    for (const t of THEMES) {
      const v = scheme(t.id)
      const check = (fg: string, bg: string, min: number) => expect(contrast(resolve(v, fg) ?? fg, resolve(v, bg) ?? bg), `${t.id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
      check('--text', '--top', 7) // text over the top of the screen, which also picks the phone's clock colour
      check('--text', '--bg', 7)
      check('--text', LIGHTEST, 7)
      check('--text-2', LIGHTEST, 4.5)
      check('--text-3', LIGHTEST, 4.5)
      check('--text-3', TILE, 4.5)
      // inside a Home card's well, whose lit corner is lighter than any card
      check(over(v['--visual-text-2'], WELL_LIT), WELL_LIT, 4.5)
      check('--visual-red', WELL_LIT, 4.5)
      check(over(v['--visual-ink'], WELL_LIT), WELL_LIT, 7)
      check('--text-title-1', '--bg', 4.5)
      // ink on the light pill, at both ends of its gradient
      for (const end of ['--pill-from', '--pill-mid', '--pill-to']) check('--on-accent', end, 4.5)
      check('--accent-text', CARD, 4.5)
      check('--accent', CARD, 3)
      // the solid accent steps the older style sheets use: light ink on the dark tinted fills
      check('--accent-700', '--accent-50', 4.5)
      check('--accent-700', '--accent-100', 4.5)
      check('--accent-800', '--accent-200', 4.5)
      check('--accent-600', '--surface', 4.5)
      check('--amber', '--surface', 3)
      check('--badge', '--float-solid', 3)
      for (const tone of TONES) check(`--t-${tone}-fg`, `--t-${tone}-bg`, 4.5)
      expect(luminance(v['--top']), `${t.id}: the top of the screen is dark, so the phone draws the clock light`).toBeLessThan(0.02)
      // the "to train" marker sits right next to the accent on the stat web
      expect(deltaE(v['--amber'], v['--accent']), `${t.id}: marker vs accent`).toBeGreaterThanOrEqual(20)
    }
  })

  it('keeps the status tags (Not started, In progress, Done) and the priority tags (High, Medium, Low) easy to tell apart', () => {
    const trios = [
      ['gray', 'blue', 'green'],
      ['red', 'amber', 'green'],
    ]
    for (const t of THEMES) {
      const v = scheme(t.id)
      for (const trio of trios)
        for (const [i, x] of trio.entries())
          for (const y of trio.slice(i + 1)) {
            const fill = deltaE(resolve(v, `--t-${x}-bg`), resolve(v, `--t-${y}-bg`))
            const text = deltaE(resolve(v, `--t-${x}-fg`), resolve(v, `--t-${y}-fg`))
            expect(fill, `${t.id}: ${x} and ${y} fills`).toBeGreaterThanOrEqual(6)
            expect(text, `${t.id}: ${x} and ${y} text`).toBeGreaterThanOrEqual(10)
          }
    }
  })

  it("starts the phone and browser bars in the default scheme's top colour, dark", () => {
    expect(indexHtml).toContain(`<meta name="theme-color" content="${graphite['--top']}" />`)
    expect(indexHtml).toContain('<meta name="color-scheme" content="dark" />')
    expect(viteConfig).toContain(`theme_color: '${graphite['--top']}'`)
    expect(viteConfig).toContain(`background_color: '${graphite['--bg']}'`)
  })

  it('loads no fonts or anything else from other sites', () => {
    expect(indexHtml).not.toMatch(/https?:\/\//)
    const csp = viteConfig.slice(viteConfig.indexOf('const CONTENT_SECURITY_POLICY'), viteConfig.indexOf("].join('; ')"))
    expect(csp).not.toMatch(/https?:/)
    expect(csp).toContain(`"font-src 'self'"`)
    expect(csp).toContain(`"connect-src 'self'"`)
    expect(viteConfig).toMatch(/globPatterns: \[[^\]]*woff2/)
  })

  it('paints the page colour as a picture and the top colour as background-color (what an iPhone uses behind the clock)', () => {
    const body = baseCss.slice(baseCss.indexOf('\nbody {'), baseCss.indexOf('\n}', baseCss.indexOf('\nbody {')))
    expect(body).toMatch(/background-color: var\(--top\);/)
    expect(body).toMatch(/background-image: var\(--page-art\), linear-gradient\(var\(--bg\), var\(--bg\)\);/)
    expect(graphite['--page-art']).toMatch(/^linear-gradient\(180deg, var\(--top\) 0,/)
  })
})
