/**
 * Makes saved data safe to render. Everything read from storage or from a backup file passes through
 * here, so a damaged or hand-edited row can never crash a screen: missing fields get defaults, wrong
 * types are replaced, and rows that cannot be repaired are dropped.
 */
import { isObj } from './merge'
import type { CollectionName, Collections, ColorName, DocName, Docs, FocusDay } from './types'

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const COLORS: readonly string[] = ['moss', 'amber', 'orchid', 'sky', 'violet', 'clay', 'teal', 'stone']

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)
const dayOrNull = (v: unknown): string | null => (typeof v === 'string' && DAY_RE.test(v) ? v : null)
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.map((x) => num(x, -1)) : [])
const color = (v: unknown): ColorName => (COLORS.includes(v as string) ? (v as ColorName) : 'moss')
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** day -> whole, non-negative amount; anything else is dropped. */
export function cleanLog(v: unknown): Record<string, number> {
  if (!isObj(v)) return {}
  const out: Record<string, number> = {}
  for (const [k, n] of Object.entries(v)) {
    if (DAY_RE.test(k) && typeof n === 'number' && Number.isFinite(n)) out[k] = Math.max(0, Math.round(n))
  }
  return out
}

const example = (r: Record<string, unknown>): { example?: boolean } => (r.example === true ? { example: true } : {})

type Fixer<K extends CollectionName> = (r: Record<string, unknown>, id: string) => Collections[K] | null

const FIX: { [K in CollectionName]: Fixer<K> } = {
  habits: (r, id) => ({ id, name: str(r.name, 'Habit'), color: color(r.color), createdAt: num(r.createdAt), log: cleanLog(r.log), ...example(r) }),
  projects: (r, id) => ({ id, name: str(r.name, 'Project'), color: color(r.color), createdAt: num(r.createdAt), ...example(r) }),
  tasks: (r, id) => ({
    id,
    title: str(r.title, 'Task'),
    projectId: strOrNull(r.projectId),
    status: r.status === 'doing' || r.status === 'done' ? r.status : 'todo',
    priority: r.priority === 'low' || r.priority === 'med' || r.priority === 'high' ? r.priority : null,
    due: dayOrNull(r.due),
    tags: strings(r.tags),
    blockedBy: strings(r.blockedBy),
    notes: str(r.notes),
    createdAt: num(r.createdAt),
    doneAt: typeof r.doneAt === 'number' && Number.isFinite(r.doneAt) ? r.doneAt : null,
    ...example(r),
  }),
  goals: (r, id) => ({
    id,
    title: str(r.title, 'Goal'),
    year: Math.round(num(r.year, new Date().getFullYear())),
    q: clamp(Math.round(num(r.q, 1)), 1, 4) as 1 | 2 | 3 | 4,
    done: r.done === true,
    createdAt: num(r.createdAt),
    ...example(r),
  }),
  routine: (r, id) => ({ id, title: str(r.title, 'Step'), lastDone: dayOrNull(r.lastDone), createdAt: num(r.createdAt), ...example(r) }),
  events: (r, id) => {
    const date = dayOrNull(r.date)
    return date ? { id, title: str(r.title, 'Reminder'), date, createdAt: num(r.createdAt), ...example(r) } : null
  },
  statRuns: (r, id) => {
    if (!isObj(r.values)) return null
    const values: Record<string, number> = {}
    for (const [k, v] of Object.entries(r.values)) values[k] = clamp(Math.round(num(v)), 0, 100)
    return { id, date: num(r.date), values: values as Collections['statRuns']['values'], answers: numbers(r.answers) }
  },
  quests: (r, id) => {
    const stat = str(r.stat)
    if (!stat) return null
    const log = cleanLog(r.log)
    const firstLogged = Object.keys(log).sort()[0]
    return {
      id,
      stat: stat as Collections['quests']['stat'],
      title: str(r.title, 'Quest'),
      custom: r.custom === true,
      kind: r.kind === 'count' ? 'count' : 'daily',
      unit: str(r.unit),
      weeklyTarget: Math.max(0, Math.round(num(r.weeklyTarget))),
      log,
      startedAt: dayOrNull(r.startedAt) ?? firstLogged ?? '1970-01-01',
      runId: strOrNull(r.runId),
      active: r.active !== false,
      endedAt: dayOrNull(r.endedAt),
      createdAt: num(r.createdAt),
    }
  },
}

/** Repairs the rows of one collection; rows without a usable id (or beyond repair) are dropped. */
export function normalizeRows<K extends CollectionName>(col: K, rows: unknown): Collections[K][] {
  if (!Array.isArray(rows)) return []
  const out: Collections[K][] = []
  const seen = new Set<string>()
  for (const r of rows) {
    if (!isObj(r) || typeof r.id !== 'string' || !r.id || seen.has(r.id)) continue
    const fixed = FIX[col](r, r.id)
    if (fixed) {
      seen.add(r.id)
      out.push(fixed)
    }
  }
  return out
}

const DOC_FIX: { [K in DocName]: (d: Record<string, unknown>) => Docs[K] } = {
  focus: (d) => {
    const days: Record<string, FocusDay> = {}
    if (isObj(d.days)) {
      for (const [k, v] of Object.entries(d.days)) {
        if (!DAY_RE.test(k) || !isObj(v)) continue
        days[k] = { n: Math.max(0, Math.round(num(v.n))), min: Math.max(0, Math.round(num(v.min))), ...(v.ex ? { ex: 1 } : {}) }
      }
    }
    return { days }
  },
  wheel: (d) => {
    const scores: Record<string, number> = {}
    if (isObj(d.scores)) {
      for (const [k, v] of Object.entries(d.scores)) if (typeof v === 'number' && Number.isFinite(v)) scores[k] = clamp(Math.round(v), 0, 10)
    }
    const updated = dayOrNull(d.updated)
    return { scores, ...(updated ? { updated } : {}), ...(d.example === true ? { example: true } : {}) }
  },
  statQuiz: (d) => ({
    active: d.active === true,
    index: Math.max(0, Math.round(num(d.index))),
    answers: numbers(d.answers),
    order: strings(d.order),
    startedAt: num(d.startedAt),
  }),
  training: (d) => ({ cycleStart: dayOrNull(d.cycleStart), baselineRunId: strOrNull(d.baselineRunId), retakeDismissed: dayOrNull(d.retakeDismissed) }),
}

/** Repairs one of the single docs; anything unusable becomes its empty default. */
export function normalizeDoc<K extends DocName>(name: K, data: unknown): Docs[K] {
  return DOC_FIX[name](isObj(data) ? data : {})
}
