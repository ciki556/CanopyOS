import { describe, expect, it } from 'vitest'
import bootJs from '../../public/theme-boot.js?raw'
import baseCss from '../styles/base.css?raw'
import { ICONS } from '../components/Icon'
import { DEFAULT_ICONS, ICON_PREVIEW, ICON_STYLES, ICONS_KEY } from './iconStyle'

describe('icon style', () => {
  it('offers Rounded Bold (the default) and Soft Line, with the weights in CSS', () => {
    expect(ICON_STYLES.map((s) => [s.id, s.name])).toEqual([
      ['bold', 'Rounded Bold'],
      ['line', 'Soft Line'],
    ])
    expect(DEFAULT_ICONS).toBe('bold')
    const root = baseCss.slice(baseCss.indexOf(':root {'), baseCss.indexOf('\n}', baseCss.indexOf(':root {')))
    expect(root).toMatch(/--icon-bold: 2\.4;/)
    expect(root).toMatch(/--icon-line: 1\.4;/)
    expect(root).toMatch(/--icon-stroke: var\(--icon-bold\);/)
    expect(baseCss).toMatch(/html\[data-icons="line"\] \{\s*--icon-stroke: var\(--icon-line\);\s*\}/)
    expect(baseCss).toMatch(/\.ic \{[^}]*stroke-width: var\(--icon-stroke\);/)
  })

  it('is applied before the first paint by the start-up script, which accepts nothing but the known style', () => {
    expect(bootJs).toContain(`localStorage.getItem('${ICONS_KEY}') === 'line'`)
    for (const s of ICON_STYLES.filter((x) => x.id !== DEFAULT_ICONS)) expect(bootJs).toContain(`'data-icons', '${s.id}'`)
  })

  it('previews icons that exist', () => {
    for (const n of ICON_PREVIEW) expect(ICONS[n]).toBeTruthy()
  })
})

describe('icon drawings', () => {
  const ELEMENTS = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse'])
  const ATTRS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points'])

  it('are plain outlines on the 24-unit grid: no colours, weights or styles of their own', () => {
    for (const [name, markup] of Object.entries(ICONS)) {
      // nothing but self-closed shape elements
      expect(markup.replace(/<(\w+)((?:\s+[\w-]+="[^"]*")*)\s*\/>/g, ''), name).toBe('')
      for (const [, tag, attrs] of markup.matchAll(/<(\w+)((?:\s+[\w-]+="[^"]*")*)\s*\/>/g)) {
        expect(ELEMENTS.has(tag), `${name}: <${tag}>`).toBe(true)
        for (const [, attr, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) {
          expect(ATTRS.has(attr), `${name}: ${attr}`).toBe(true)
          // every number stays on (or just around) the grid
          for (const n of value.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []) expect(Math.abs(Number(n)), `${name}: ${attr}="${value}"`).toBeLessThanOrEqual(24)
        }
      }
    }
  })
})
