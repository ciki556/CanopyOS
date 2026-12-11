/**
 * The shareable character card: one Stat Check result drawn as a 1080x1350 PNG.
 *
 * It is drawn in the app's glass look, in the colours of the scheme in use: a near-black page with a soft
 * haze, the app's header (round photo, a small grey line over the name), and one glass sheet (a light-to-dark
 * sheen, a thin rim and a bright top edge) with the level, the class beside a round light-pill badge, the
 * stat web in the accent and the ten stats with their grade chips.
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
/** The header on the page keeps this far from the edges; the sheet comes a little closer. */
export const SAFE = 64
/** Left and right edge of everything drawn on the sheet. */
export const INSET = 88

/**
 * The card's fallback colours (a light page with a white sheet), used only for a value the page's style
 * sheet cannot give. When the card is drawn, each one is replaced by the value of its CSS variable
 * (CARD_VARS, the glass tokens of src/styles/base.css and themes.css), so the card matches the scheme in use.
 */
export const CARD_COLORS = {
  ground: '#f6f8f4',
  glowSage: '#dbeacc',
  glowLime: '#f0f4d7',
  glowMint: '#dbf0e2',
  sheet: '#ffffff',
  tint: '#f2f7ed',
  tint2: '#e5efdc',
  /** the letter on the A chip (the green tag's text) */
  tint2Ink: '#537138',
  line: '#e5eae1',
  line2: '#d6dcd1',
  fg: '#1c2117',
  fg2: '#646c5d',
  fg3: '#a3aa9d',
  moss: '#97ba77',
  moss600: '#799f56',
  moss700: '#537138',
  amber: '#e3a63e',
  amberInk: '#85570c',
  gradFrom: '#a9c88c',
  gradTo: '#7fa55c',
  onAccent: '#ffffff',
  glowRgb: '121, 159, 86',
  shadowRgb: '55, 76, 36',
  card: '#f3f6f1',
  card2: '#ecefe8',
  gray: '#eef0ea',
  grayInk: '#59604f',
  /** how strongly the radar fills its shape (the app's 0.3 is drawn a little stronger on the card) */
  radarFill: '0.3',
} as const

export type CardColors = { -readonly [K in keyof typeof CARD_COLORS]: string }

/** The CSS variable each card colour follows. */
export const CARD_VARS: { [K in keyof typeof CARD_COLORS]: string } = {
  ground: '--bg',
  // the soft haze on the page: the scheme's darkest accent tints
  glowSage: '--accent-100',
  glowLime: '--accent-50',
  glowMint: '--accent-50',
  // the opaque glass card; the sheen, rim and top edge are drawn over it
  sheet: '--glass-solid',
  tint: '--accent-50',
  tint2: '--t-green-bg',
  tint2Ink: '--t-green-fg',
  line: '--line',
  line2: '--line-2',
  fg: '--text',
  fg2: '--text-2',
  fg3: '--text-3',
  moss: '--accent',
  moss600: '--accent-text',
  moss700: '--pill-mid',
  amber: '--amber',
  amberInk: '--t-amber-fg',
  gradFrom: '--pill-from',
  gradTo: '--pill-to',
  onAccent: '--on-accent',
  glowRgb: '--glow-rgb',
  shadowRgb: '--shadow-rgb',
  card: '--card',
  card2: '--card-2',
  gray: '--t-gray-bg',
  grayInk: '--t-gray-fg',
  radarFill: '--radar-fill',
}

const HEX = /^#[0-9a-f]{6}$/i
const RGB = /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/
const SHARE = /^(0(\.\d+)?|1(\.0+)?|\.\d+)$/
const FORMAT: Partial<Record<keyof typeof CARD_COLORS, RegExp>> = { glowRgb: RGB, shadowRgb: RGB, radarFill: SHARE }

/**
 * The card colours of the scheme in use: each CSS variable that holds a usable value (a 6-digit hex colour,
 * "r, g, b" for the two shadow tints, a number from 0 to 1 for the radar fill), the default for anything else.
 */
export function schemeColors(read: (name: string) => string = cssVar): CardColors {
  const out: CardColors = { ...CARD_COLORS }
  for (const key of Object.keys(CARD_VARS) as (keyof CardColors)[]) {
    const value = read(CARD_VARS[key]).trim()
    if ((FORMAT[key] ?? HEX).test(value)) out[key] = value
  }
  return out
}

/**
 * A CSS variable of the page. The built style sheet writes colours in their shortest form (#eee, a colour
 * name), so a colour is handed to the browser to read and comes back as #rrggbb; anything it cannot read
 * as an opaque colour is returned as written (and schemeColors keeps the default for it).
 */
function cssVar(name: string): string {
  if (typeof document === 'undefined') return ''
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (!raw || HEX.test(raw) || RGB.test(raw) || SHARE.test(raw)) return raw
  return opaqueHex(raw) ?? raw
}

function opaqueHex(color: string): string | null {
  const probe = document.createElement('span')
  probe.style.color = color
  if (!probe.style.color) return null
  probe.hidden = true
  document.documentElement.append(probe)
  const read = getComputedStyle(probe).color
  probe.remove()
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(read)
  if (!m || (m[4] !== undefined && Number(m[4]) < 1)) return null
  return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')
}

/** The colours the card is being drawn with (set by renderCard). */
let colors: CardColors = CARD_COLORS

/** Where each block of the card sits, top to bottom. Heights and sizes are in card pixels. */
export const LAYOUT = {
  /** the round photo of the header, on the page above the sheet */
  markTop: SAFE,
  markSize: 104,
  /** the glass sheet that holds everything else */
  sheet: { x: 40, top: 204, bottom: CARD_H - 40, r: 56 },
  /** baseline and size of "Lv. N" */
  levelBase: 358,
  levelSize: 136,
  /** baseline and size of the class */
  classBase: 416,
  classSize: 42,
  /** the round light-pill badge beside the level */
  badge: { cx: CARD_W - INSET - 52, cy: 338, r: 52 },
  /** the line under the level and class */
  ruleY: 452,
  web: { cx: CARD_W / 2, cy: 728, r: 168 },
  /** vertical middle of the "Stats ... to train" line over the rows */
  legendMid: 1006,
  /** the two columns of stat rows */
  rowsTop: 1030,
  rowH: 46,
  colGap: 48,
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
/** How opaque the radar's fill is drawn (0 to 255) for a --radar-fill share: the accent at 34% (0x57) in
    the default scheme's 0.3, and in proportion for any other. */
export function webFillAlpha(share: string): number {
  const n = Number(share)
  return Number.isFinite(n) ? Math.max(0, Math.min(255, Math.round((0x57 * n) / 0.3))) : 0x57
}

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

/** Grade chip colours, as in the app: S the light pill, A the tinted tag, B, C and D stepping back into the greys. */
export function gradeColors(g: Grade, c: CardColors = colors): ChipColors {
  const chips: Record<Grade, ChipColors> = {
    S: { bg: c.moss700, fg: c.onAccent },
    A: { bg: c.tint2, fg: c.tint2Ink },
    B: { bg: c.gray, fg: c.grayInk },
    C: { bg: c.card2, fg: c.fg2 },
    D: { bg: c.card, fg: c.fg2 },
  }
  return chips[g]
}

/** The stats in the card's two columns: down the first column, then down the second. */
export function statColumns<T>(items: readonly T[]): [T[], T[]] {
  const half = Math.ceil(items.length / 2)
  return [items.slice(0, half), items.slice(half)]
}

/** Width of one column of stat rows. */
export const columnWidth = (): number => (CARD_W - 2 * INSET - LAYOUT.colGap) / 2

/** Top-left corner of the stat row at `row` in `col` (0 or 1). */
export const rowOrigin = (col: number, row: number): Point => [INSET + col * (columnWidth() + LAYOUT.colGap), LAYOUT.rowsTop + row * LAYOUT.rowH]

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

/** "Nov 29, 2026" */
export function cardDate(ms: number): string {
  const d = new Date(ms)
  return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

/* ---------- drawing (browser only) ---------- */

/** The app's header photo (components/Headers.tsx). */
const PHOTO = 'img/avatar.jpg'
const DISPLAY = 'Poppins, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
/** The weights the card draws with. They are the ones the page bundles (300 to 600). */
const FONTS = ['300 136px Poppins', '400 26px Poppins', '500 42px Poppins', '600 26px Poppins']
/** The app's "stats" icon (components/Icon), drawn on a 24x24 grid. */
const MARK_ICON = 'M12 3 20 7.5v9L12 21l-8-4.5v-9Z'
const MARK_ICON_FILL = 'm12 8 3.5 2.2-.6 4.3-5.4.9-1.4-4.6Z'

type Ctx = CanvasRenderingContext2D

/* The glass recipe of the app's cards (--glass-1/--glass-2, --rim, --rim-2, --highlight in base.css): white at
   low opacity, the same in every scheme. */
const SHEEN: readonly (readonly [number, string])[] = [
  [0, 'rgba(255, 255, 255, 0.10)'],
  [0.55, 'rgba(255, 255, 255, 0.035)'],
  [1, 'rgba(255, 255, 255, 0.03)'],
]
const RIM = 'rgba(255, 255, 255, 0.08)'
const RIM_2 = 'rgba(255, 255, 255, 0.12)'
const HIGHLIGHT = 'rgba(255, 255, 255, 0.12)'
const DIVIDER = 'rgba(255, 255, 255, 0.08)'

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

/** Sets the font to `weight size family`, shrinking the size until `text` fits in `maxWidth`. */
function fitFont(ctx: Ctx, text: string, weight: number, size: number, family: string, maxWidth: number): void {
  ctx.font = `${weight} ${size}px ${family}`
  const fitted = fitSize(ctx.measureText(text).width, size, maxWidth)
  if (fitted !== size) ctx.font = `${weight} ${fitted}px ${family}`
}

/** Fills the shape most recently traced with a soft shadow under it, like the app's cards. */
function fillWithShadow(ctx: Ctx, fill: string, shadow: string, blur: number, offsetY: number): void {
  ctx.save()
  ctx.shadowColor = shadow
  ctx.shadowBlur = blur
  ctx.shadowOffsetY = offsetY
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
}

/** The app's stats icon, `size` pixels across, centred on (cx, cy). */
function markIcon(ctx: Ctx, cx: number, cy: number, size: number, color: string): void {
  ctx.save()
  const scale = size / 24
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(scale, scale)
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.globalAlpha = 0.25
  ctx.fill(new Path2D(MARK_ICON_FILL))
  ctx.globalAlpha = 1
  ctx.stroke(new Path2D(MARK_ICON))
  ctx.stroke(new Path2D(MARK_ICON_FILL))
  ctx.restore()
}

/** A soft round glow of `color`, fading out at `radius`. */
function glow(ctx: Ctx, x: number, y: number, radius: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  // the same colour, fully transparent (so the fade does not pass through grey)
  g.addColorStop(1, `${color}00`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, CARD_W, CARD_H)
}

/** The pale sage page with the app's three glows: sage at the top right, lime in the middle, mint at the bottom left. */
function drawPage(ctx: Ctx): void {
  const C = colors
  ctx.fillStyle = C.ground
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  glow(ctx, CARD_W * 0.92, 0, CARD_W * 0.78, C.glowSage)
  glow(ctx, CARD_W * 0.06, CARD_H * 0.46, CARD_W * 0.6, C.glowLime)
  glow(ctx, CARD_W * 0.2, CARD_H, CARD_W * 0.78, C.glowMint)
}

/** As the app's header: the round photo, then "Stat Check · date" over "Harmony OS". */
function drawHeader(ctx: Ctx, run: StatRun, photo: HTMLImageElement | null): void {
  const C = colors
  const L = LAYOUT
  const d = L.markSize
  const cx = SAFE + d / 2
  const cy = L.markTop + d / 2

  // the photo in a thin glass ring, as the app's round header buttons
  dot(ctx, cx, cy, d / 2 + 6)
  fillWithShadow(ctx, C.sheet, `rgba(${C.shadowRgb}, 0.5)`, 30, 10)
  ctx.lineWidth = 2
  ctx.strokeStyle = RIM_2
  ctx.stroke()
  ctx.save()
  dot(ctx, cx, cy, d / 2)
  ctx.clip()
  if (photo) {
    const src = coverRect(photo.naturalWidth, photo.naturalHeight, d, d)
    ctx.drawImage(photo, src.sx, src.sy, src.sw, src.sh, SAFE, L.markTop, d, d)
  } else {
    ctx.fillStyle = C.tint
    ctx.fillRect(SAFE, L.markTop, d, d)
    markIcon(ctx, cx, cy, 52, C.moss700)
  }
  ctx.restore()

  const textX = SAFE + d + 28
  const textW = CARD_W - SAFE - textX
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const line = `Stat Check · ${cardDate(run.date)}`
  fitFont(ctx, line, 400, 26, DISPLAY, textW)
  ctx.fillStyle = C.fg2
  ctx.fillText(line, textX, cy - 22)
  fitFont(ctx, 'Harmony OS', 500, 44, DISPLAY, textW)
  ctx.fillStyle = C.fg
  ctx.fillText('Harmony OS', textX, cy + 20)
}

/** The glass sheet: the opaque card colour with a deep soft shadow, then the light-to-dark sheen, the thin
    rim and the bright top edge of the app's glass cards. */
function drawSheet(ctx: Ctx): void {
  const S = LAYOUT.sheet
  const w = CARD_W - 2 * S.x
  const h = S.bottom - S.top
  roundedRect(ctx, S.x, S.top, w, h, S.r)
  fillWithShadow(ctx, colors.sheet, `rgba(${colors.shadowRgb}, 0.6)`, 90, 30)
  roundedRect(ctx, S.x, S.top, w, h, S.r)
  const sheen = ctx.createLinearGradient(S.x, S.top, S.x + w * 0.42, S.top + h * 0.9)
  SHEEN.forEach(([at, color]) => sheen.addColorStop(at, color))
  ctx.fillStyle = sheen
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = RIM
  ctx.stroke()
  // the bright top edge
  ctx.save()
  roundedRect(ctx, S.x, S.top, w, h, S.r)
  ctx.clip()
  roundedRect(ctx, S.x, S.top + 2, w, h, S.r)
  ctx.lineWidth = 2
  ctx.strokeStyle = HIGHLIGHT
  ctx.stroke()
  ctx.restore()
}

/** "Lv. N" in light figures, the class in the accent, the round light-pill badge, and the line under them. */
function drawLevel(ctx: Ctx, run: StatRun): void {
  const C = colors
  const L = LAYOUT
  const width = L.badge.cx - L.badge.r - 32 - INSET

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const lv = `Lv. ${level(run.values)}`
  fitFont(ctx, lv, 300, L.levelSize, DISPLAY, width)
  ctx.fillStyle = C.fg
  ctx.fillText(lv, INSET - 4, L.levelBase)

  const cls = className(run.values)
  fitFont(ctx, cls, 500, L.classSize, DISPLAY, width)
  ctx.fillStyle = C.moss600
  ctx.fillText(cls, INSET, L.classBase)

  // the round light-pill badge, as the app's primary buttons
  const { cx, cy, r } = L.badge
  const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  grad.addColorStop(0, C.gradFrom)
  grad.addColorStop(0.45, C.moss)
  grad.addColorStop(1, C.gradTo)
  dot(ctx, cx, cy, r)
  ctx.save()
  ctx.shadowColor = `rgba(${C.glowRgb}, 0.55)`
  ctx.shadowBlur = 36
  ctx.shadowOffsetY = 16
  ctx.fillStyle = grad
  ctx.fill()
  ctx.restore()
  markIcon(ctx, cx, cy, 52, C.onAccent)

  ctx.fillStyle = DIVIDER
  ctx.fillRect(INSET, L.ruleY, CARD_W - 2 * INSET, 2)
}

function drawWeb(ctx: Ctx, run: StatRun, weak: ReadonlySet<StatKey>): void {
  const C = colors
  const { cx, cy, r } = LAYOUT.web
  const n = STATS.length

  // a faint tinted ground inside the outer ring, then the guide rings and spokes
  polygon(ctx, ringPoints(n, cx, cy, r))
  ctx.fillStyle = C.tint
  ctx.fill()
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
  ctx.fillStyle = C.moss + webFillAlpha(C.radarFill).toString(16).padStart(2, '0')
  ctx.fill()
  ctx.strokeStyle = C.moss600
  ctx.lineWidth = 5
  ctx.stroke()

  points.forEach(([x, y], i) => {
    dot(ctx, x, y, 10)
    ctx.fillStyle = weak.has(STATS[i].key) ? C.amber : C.moss600
    ctx.fill()
    ctx.strokeStyle = C.sheet
    ctx.lineWidth = 4
    ctx.stroke()
  })

  ctx.textBaseline = 'middle'
  STATS.forEach((s, i) => {
    const spot = labelSpot(i, n, cx, cy, r)
    ctx.textAlign = spot.align
    ctx.font = `500 25px ${DISPLAY}`
    ctx.fillStyle = C.fg2
    ctx.fillText(s.short, spot.x, spot.y - LABEL_LINE)
    ctx.font = `600 27px ${DISPLAY}`
    ctx.fillStyle = weak.has(s.key) ? C.amberInk : C.fg
    ctx.fillText(String(run.values[s.key]), spot.x, spot.y + LABEL_LINE)
  })
}

function drawRows(ctx: Ctx, run: StatRun, weak: ReadonlySet<StatKey>): void {
  const C = colors
  const L = LAYOUT
  const colW = columnWidth()
  const chipW = 54
  const chipH = 34

  // "Stats" on the left, what the amber dots mean on the right
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = `500 30px ${DISPLAY}`
  ctx.fillStyle = C.fg
  ctx.fillText('Stats', INSET, L.legendMid)
  ctx.textAlign = 'right'
  ctx.font = `500 23px ${DISPLAY}`
  ctx.fillStyle = C.fg2
  const legend = 'to train'
  ctx.fillText(legend, CARD_W - INSET, L.legendMid + 1)
  dot(ctx, CARD_W - INSET - ctx.measureText(legend).width - 16, L.legendMid, 7)
  ctx.fillStyle = C.amber
  ctx.fill()

  statColumns(STATS).forEach((column, col) => {
    column.forEach((s, row) => {
      const [x, top] = rowOrigin(col, row)
      const mid = top + L.rowH / 2 + 1
      const value = run.values[s.key]
      const low = weak.has(s.key)

      ctx.fillStyle = DIVIDER
      ctx.fillRect(x, top, colW, 2)

      dot(ctx, x + 8, mid, 7)
      ctx.fillStyle = low ? C.amber : C.moss
      ctx.fill()

      const g = grade(value)
      const chip = gradeColors(g)
      roundedRect(ctx, x + colW - chipW, mid - chipH / 2, chipW, chipH, chipH / 2)
      ctx.fillStyle = chip.bg
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.font = `600 21px ${DISPLAY}`
      ctx.fillStyle = chip.fg
      ctx.fillText(g, x + colW - chipW / 2, mid + 1)

      ctx.textAlign = 'right'
      ctx.font = `600 28px ${DISPLAY}`
      ctx.fillStyle = low ? C.amberInk : C.fg
      const valueRight = x + colW - chipW - 16
      ctx.fillText(String(value), valueRight, mid + 1)

      ctx.textAlign = 'left'
      fitFont(ctx, s.name, 500, 28, DISPLAY, valueRight - 60 - (x + 28))
      ctx.fillStyle = C.fg
      ctx.fillText(s.name, x + 28, mid + 1)
    })
  })
}

function drawCard(ctx: Ctx, run: StatRun, photo: HTMLImageElement | null): void {
  const weak: ReadonlySet<StatKey> = new Set(weakest(run.values).map((s) => s.key))
  drawPage(ctx)
  drawHeader(ctx, run, photo)
  drawSheet(ctx)
  drawLevel(ctx, run)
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
  colors = schemeColors()
  const [photo] = await Promise.all([loadPhoto(PHOTO), loadFonts()])
  try {
    return await paint(run, photo)
  } catch (err) {
    if (!photo) throw err
    // A photo the browser will not let us export: draw the card again without it.
    return paint(run, null)
  }
}
