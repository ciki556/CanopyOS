/**
 * The shareable character card: one Stat Check result drawn as a 1080x1350 PNG.
 *
 * The first half of this file is geometry and colour: small pure functions, covered by card.test.ts.
 * The second half paints with them on a canvas, so it only runs in a browser.
 */
import { MON } from '../../../lib/dates'
import type { StatKey, StatRun } from '../../../lib/types'
import { STATS } from '../data/stats'
import { className, grade, level, weakest, type Grade } from './scoring'

/* ---------- geometry and colour (pure) ---------- */

export const CARD_W = 1080
export const CARD_H = 1350
/** Only the photo and the ground come closer to an edge than this. */
export const SAFE = 64

/** The app's tokens (src/styles/base.css), which a canvas cannot read from CSS. */
export const CARD_COLORS = {
  ground: '#171917',
  strip: '#222821',
  line: '#30352f',
  line2: '#444b42',
  fg: '#e6e8e2',
  fg2: '#b3b8ad',
  fg3: '#8a9084',
  moss: '#8dbb6f',
  mossInk: '#10140e',
  amber: '#d8a747',
} as const

/** Where each block of the card sits, top to bottom. Heights and sizes are in card pixels. */
export const LAYOUT = {
  /** the photo strip, which fades into the ground at its lower edge */
  stripH: 340,
  /** the moss mark and the "STAT CHECK" label beside it */
  markTop: SAFE,
  markSize: 48,
  /** baseline and size of "Lv. N" */
  levelBase: 272,
  levelSize: 160,
  /** baseline and size of the class */
  classBase: 330,
  classSize: 44,
  web: { cx: CARD_W / 2, cy: 652, r: 192 },
  /** vertical middle of the "to train" legend */
  legendMid: 952,
  /** the two columns of stat rows */
  rowsTop: 978,
  rowH: 52,
  colGap: 48,
  /** vertical middle of the footer text, under the rule that closes the rows */
  footMid: 1265,
} as const

/** The smallest share of the radius a stat is drawn at, so a very low stat still shows on the web. */
export const WEB_FLOOR = 0.04

/** How far outside the outer ring an axis label is anchored. */
const LABEL_GAP = 30
/** Labels are two lines tall, so the ones above and below the web sit this much further out. */
const LABEL_PUSH = 28
/** Half the distance between a label's name line and its value line. */
export const LABEL_LINE = 17
/** Half the height of a two-line label. */
export const LABEL_HALF = 32

export type Point = readonly [x: number, y: number]

/** Direction of axis `i` of `n`: the first points straight up and the rest follow clockwise. */
export const axisAngle = (i: number, n: number): number => -Math.PI / 2 + (i * 2 * Math.PI) / n

/** The share of the radius (floor to 1) a value is drawn at. */
export function webShare(value: number, max = 100, floor = WEB_FLOOR): number {
  if (!Number.isFinite(value) || max <= 0) return floor
  return Math.max(floor, Math.min(1, value / max))
}

/** Corners of a guide ring: `n` points at `share` of the radius around (cx, cy). */
export function ringPoints(n: number, cx: number, cy: number, radius: number, share = 1): Point[] {
  return Array.from({ length: n }, (_, i): Point => {
    const a = axisAngle(i, n)
    return [cx + radius * share * Math.cos(a), cy + radius * share * Math.sin(a)]
  })
}

/** Corners of the stat web for `values`, one per axis in axis order. */
export function webPoints(values: readonly number[], cx: number, cy: number, radius: number, max = 100, floor = WEB_FLOOR): Point[] {
  const n = values.length
  return values.map((value, i): Point => {
    const a = axisAngle(i, n)
    const r = radius * webShare(value, max, floor)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
}

export interface LabelSpot {
  /** the edge (or middle, for "center") the text is aligned to */
  x: number
  /** the vertical middle of the two-line label */
  y: number
  align: 'left' | 'center' | 'right'
}

/** Where the label of axis `i` goes: outside the outer ring, growing away from the web. */
export function labelSpot(i: number, n: number, cx: number, cy: number, radius: number): LabelSpot {
  const a = axisAngle(i, n)
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  return {
    x: cx + (radius + LABEL_GAP) * cos,
    y: cy + (radius + LABEL_GAP + LABEL_PUSH) * sin,
    align: cos > 0.3 ? 'left' : cos < -0.3 ? 'right' : 'center',
  }
}

export interface ChipColors {
  bg: string
  fg: string
}

/** Grade chip colours. S and A stand out in green; B, C and D step back into the greys. */
const GRADE_COLORS: Record<Grade, ChipColors> = {
  S: { bg: '#8dbb6f', fg: '#10140e' },
  A: { bg: '#264a2f', fg: '#9fd9a8' },
  B: { bg: '#373b36', fg: '#cbcfc6' },
  C: { bg: '#2c312b', fg: '#b3b8ad' },
  D: { bg: '#242824', fg: '#8a9084' },
}

export const gradeColors = (g: Grade): ChipColors => GRADE_COLORS[g]

/** The stats in the card's two columns: down the first column, then down the second. */
export function statColumns<T>(items: readonly T[]): [T[], T[]] {
  const half = Math.ceil(items.length / 2)
  return [items.slice(0, half), items.slice(half)]
}

/** Width of one column of stat rows. */
export const columnWidth = (): number => (CARD_W - 2 * SAFE - LAYOUT.colGap) / 2

/** Top-left corner of the stat row at `row` in `col` (0 or 1). */
export const rowOrigin = (col: number, row: number): Point => [SAFE + col * (columnWidth() + LAYOUT.colGap), LAYOUT.rowsTop + row * LAYOUT.rowH]

export interface SourceRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

/**
 * The part of an image to draw so it fills a box without distortion (like CSS object-fit: cover).
 * `focus` (0 to 1) picks which part survives the crop: 0 keeps the top or left, 1 the bottom or right.
 */
export function coverRect(imgW: number, imgH: number, boxW: number, boxH: number, focus = 0.5): SourceRect {
  const scale = Math.max(boxW / imgW, boxH / imgH)
  const sw = boxW / scale
  const sh = boxH / scale
  return { sx: (imgW - sw) * focus, sy: (imgH - sh) * focus, sw, sh }
}

/** The font size at which text that measured `width` at `size` fits in `maxWidth`. */
export const fitSize = (width: number, size: number, maxWidth: number): number =>
  width <= maxWidth || width <= 0 ? size : Math.floor((size * maxWidth) / width)

/** Width of letter-spaced text, given the width of each glyph. */
export const spacedWidth = (glyphs: readonly number[], spacing: number): number =>
  glyphs.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, glyphs.length - 1)

/** "Nov 29, 2026" */
export function cardDate(ms: number): string {
  const d = new Date(ms)
  return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

/* ---------- drawing (browser only) ---------- */

const PHOTO = 'img/stats.jpg'
const DISPLAY = '"Bricolage Grotesque", "Inter", system-ui, sans-serif'
const BODY = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const MONO = '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace'
/** The weights the card draws with. They are the ones the page already loads. */
const FONTS = ['800 160px "Bricolage Grotesque"', '600 44px "Bricolage Grotesque"', '500 30px "Inter"', '500 26px "JetBrains Mono"']
/** The app's "stats" icon (components/Icon), drawn on a 24x24 grid. */
const MARK_ICON = 'M12 3 20 7.5v9L12 21l-8-4.5v-9Z'
const MARK_ICON_FILL = 'm12 8 3.5 2.2-.6 4.3-5.4.9-1.4-4.6Z'

type Ctx = CanvasRenderingContext2D

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Waits for the page's web fonts, but never for long: the card is still fine in system fonts. */
async function loadFonts(): Promise<void> {
  try {
    await Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f, 'Stat Check Lv. 0123456789'))), wait(2500)])
  } catch {
    /* the fallbacks in the font stacks take over */
  }
}

/** The photo, or null when it cannot be loaded (offline, blocked, too slow). */
function loadPhoto(src: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = setTimeout(() => resolve(null), timeoutMs)
    const done = (result: HTMLImageElement | null) => {
      clearTimeout(timer)
      resolve(result)
    }
    img.onload = () => done(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null)
    img.onerror = () => done(null)
    // Lets the canvas be exported if the picture is ever served from another origin.
    img.crossOrigin = 'anonymous'
    img.src = src
  })
}

function polygon(ctx: Ctx, points: readonly Point[]): void {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function dot(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.closePath()
}

/** Letter-spaced text, placed glyph by glyph because canvas letter-spacing is not available everywhere. */
function spacedText(ctx: Ctx, text: string, x: number, y: number, spacing: number): void {
  ctx.textAlign = 'left'
  let at = x
  for (const glyph of text) {
    ctx.fillText(glyph, at, y)
    at += ctx.measureText(glyph).width + spacing
  }
}

/** Sets the font to `weight size family`, shrinking the size until `text` fits in `maxWidth`. */
function fitFont(ctx: Ctx, text: string, weight: number, size: number, family: string, maxWidth: number): void {
  ctx.font = `${weight} ${size}px ${family}`
  const fitted = fitSize(ctx.measureText(text).width, size, maxWidth)
  if (fitted !== size) ctx.font = `${weight} ${fitted}px ${family}`
}

function drawStrip(ctx: Ctx, photo: HTMLImageElement | null): void {
  const C = CARD_COLORS
  const h = LAYOUT.stripH
  if (photo) {
    const src = coverRect(photo.naturalWidth, photo.naturalHeight, CARD_W, h, 0.42)
    ctx.drawImage(photo, src.sx, src.sy, src.sw, src.sh, 0, 0, CARD_W, h)
  } else {
    ctx.fillStyle = C.strip
    ctx.fillRect(0, 0, CARD_W, h)
  }
  // Darker at the very top for the label, then fading out into the ground.
  const fade = ctx.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, 'rgba(23, 25, 23, 0.55)')
  fade.addColorStop(0.3, 'rgba(23, 25, 23, 0.38)')
  fade.addColorStop(0.72, 'rgba(23, 25, 23, 0.86)')
  fade.addColorStop(1, 'rgba(23, 25, 23, 1)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, CARD_W, h + 1)
}

function drawHeader(ctx: Ctx, run: StatRun): void {
  const C = CARD_COLORS
  const L = LAYOUT
  const width = CARD_W - 2 * SAFE

  // the moss mark, as in the app's header
  roundedRect(ctx, SAFE, L.markTop, L.markSize, L.markSize, 11)
  ctx.fillStyle = C.moss
  ctx.fill()
  ctx.save()
  const iconScale = 1.3
  const inset = (L.markSize - 24 * iconScale) / 2
  ctx.translate(SAFE + inset, L.markTop + inset)
  ctx.scale(iconScale, iconScale)
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.strokeStyle = C.mossInk
  ctx.fillStyle = 'rgba(16, 20, 14, 0.25)'
  ctx.fill(new Path2D(MARK_ICON_FILL))
  ctx.stroke(new Path2D(MARK_ICON))
  ctx.stroke(new Path2D(MARK_ICON_FILL))
  ctx.restore()

  ctx.font = `500 26px ${MONO}`
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.fg
  spacedText(ctx, 'STAT CHECK', SAFE + L.markSize + 18, L.markTop + L.markSize / 2 + 1, 26 * 0.3)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const lv = `Lv. ${level(run.values)}`
  fitFont(ctx, lv, 800, L.levelSize, DISPLAY, width)
  ctx.fillStyle = C.fg
  ctx.fillText(lv, SAFE - 4, L.levelBase)

  const cls = className(run.values)
  fitFont(ctx, cls, 600, L.classSize, DISPLAY, width)
  ctx.fillStyle = C.moss
  ctx.fillText(cls, SAFE, L.classBase)
}

function drawWeb(ctx: Ctx, run: StatRun, weak: ReadonlySet<StatKey>): void {
  const C = CARD_COLORS
  const { cx, cy, r } = LAYOUT.web
  const n = STATS.length

  ctx.lineJoin = 'round'
  ctx.lineWidth = 2
  for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
    polygon(ctx, ringPoints(n, cx, cy, r, share))
    ctx.strokeStyle = share === 1 ? C.line2 : C.line
    ctx.stroke()
  }
  ctx.strokeStyle = C.line
  for (const [x, y] of ringPoints(n, cx, cy, r)) {
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const points = webPoints(STATS.map((s) => run.values[s.key]), cx, cy, r)
  polygon(ctx, points)
  ctx.fillStyle = 'rgba(141, 187, 111, 0.3)'
  ctx.fill()
  ctx.strokeStyle = C.moss
  ctx.lineWidth = 5
  ctx.stroke()

  points.forEach(([x, y], i) => {
    dot(ctx, x, y, 10)
    ctx.fillStyle = weak.has(STATS[i].key) ? C.amber : C.moss
    ctx.fill()
    ctx.strokeStyle = C.ground
    ctx.lineWidth = 4
    ctx.stroke()
  })

  ctx.textBaseline = 'middle'
  STATS.forEach((s, i) => {
    const spot = labelSpot(i, n, cx, cy, r)
    ctx.textAlign = spot.align
    ctx.font = `500 26px ${BODY}`
    ctx.fillStyle = C.fg2
    ctx.fillText(s.short, spot.x, spot.y - LABEL_LINE)
    ctx.font = `500 26px ${MONO}`
    ctx.fillStyle = weak.has(s.key) ? C.amber : C.fg
    ctx.fillText(String(run.values[s.key]), spot.x, spot.y + LABEL_LINE)
  })
}

function drawRows(ctx: Ctx, run: StatRun, weak: ReadonlySet<StatKey>): void {
  const C = CARD_COLORS
  const L = LAYOUT
  const colW = columnWidth()
  const chipW = 50
  const chipH = 36

  // what the amber dots mean
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'right'
  ctx.font = `500 22px ${BODY}`
  ctx.fillStyle = C.fg3
  const legend = 'to train'
  ctx.fillText(legend, CARD_W - SAFE, L.legendMid + 1)
  dot(ctx, CARD_W - SAFE - ctx.measureText(legend).width - 16, L.legendMid, 7)
  ctx.fillStyle = C.amber
  ctx.fill()

  statColumns(STATS).forEach((column, col) => {
    column.forEach((s, row) => {
      const [x, top] = rowOrigin(col, row)
      const mid = top + L.rowH / 2 + 1
      const value = run.values[s.key]

      ctx.fillStyle = C.line
      ctx.fillRect(x, top, colW, 2)

      dot(ctx, x + 8, mid, 7)
      ctx.fillStyle = weak.has(s.key) ? C.amber : C.moss
      ctx.fill()

      const g = grade(value)
      const chip = gradeColors(g)
      roundedRect(ctx, x + colW - chipW, mid - chipH / 2, chipW, chipH, 9)
      ctx.fillStyle = chip.bg
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.font = `500 24px ${MONO}`
      ctx.fillStyle = chip.fg
      ctx.fillText(g, x + colW - chipW / 2, mid + 1)

      ctx.textAlign = 'right'
      ctx.font = `500 30px ${MONO}`
      ctx.fillStyle = C.fg
      const valueRight = x + colW - chipW - 18
      ctx.fillText(String(value), valueRight, mid + 1)

      ctx.textAlign = 'left'
      fitFont(ctx, s.name, 500, 30, BODY, valueRight - 70 - (x + 30))
      ctx.fillStyle = C.fg
      ctx.fillText(s.name, x + 30, mid + 1)
    })
  })

  // the rule that closes both columns, and the footer under it
  const bottom = L.rowsTop + L.rowH * Math.ceil(STATS.length / 2)
  ctx.fillStyle = C.line
  ctx.fillRect(SAFE, bottom, CARD_W - 2 * SAFE, 2)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = `600 28px ${DISPLAY}`
  ctx.fillStyle = C.fg2
  ctx.fillText('Canopy OS', SAFE, L.footMid)
  ctx.textAlign = 'right'
  ctx.font = `500 22px ${MONO}`
  ctx.fillStyle = C.fg3
  ctx.fillText(cardDate(run.date), CARD_W - SAFE, L.footMid + 1)
}

function drawCard(ctx: Ctx, run: StatRun, photo: HTMLImageElement | null): void {
  const weak: ReadonlySet<StatKey> = new Set(weakest(run.values).map((s) => s.key))
  ctx.fillStyle = CARD_COLORS.ground
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  drawStrip(ctx, photo)
  drawHeader(ctx, run)
  drawWeb(ctx, run, weak)
  drawRows(ctx, run, weak)
}

async function paint(run: StatRun, photo: HTMLImageElement | null): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot draw the card.')
  drawCard(ctx, run, photo)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The card could not be turned into a picture.'))), 'image/png')
  })
}

/** Draws the character card for a run and returns it as a PNG. */
export async function renderCard(run: StatRun): Promise<Blob> {
  const [photo] = await Promise.all([loadPhoto(PHOTO), loadFonts()])
  try {
    return await paint(run, photo)
  } catch (err) {
    if (!photo) throw err
    // A photo the browser will not let us export: draw the card again without it.
    return paint(run, null)
  }
}
