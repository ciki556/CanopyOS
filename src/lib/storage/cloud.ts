/**
 * Storage in the Claude artifact database (used only when the app is opened as a Claude artifact).
 * Each collection is a set of documents; the single docs live under "meta/<name>".
 *
 * Writes go out one at a time per document. Until a write has gone through, it is also kept here and
 * laid over every incoming snapshot, so a snapshot that arrives in between can never undo something
 * the user just did (for example the second of two quick taps on a counter).
 */
import { merge } from '../merge'
import type { Adapter } from '../store'
import type { CollectionName, DocName } from '../types'

interface DbError {
  code?: string
}
interface DocSnap {
  id: string
  exists: boolean
  data(): Record<string, unknown> | undefined
  metadata?: { fromCache?: boolean }
}
interface QuerySnap {
  docs: DocSnap[]
  metadata?: { fromCache?: boolean }
}
interface DocRef {
  set(data: object): Promise<void>
  update(data: object): Promise<void>
  delete(): Promise<void>
  onSnapshot(next: (s: DocSnap) => void, error?: (e: DbError) => void): () => void
}
interface CollectionRef {
  doc(id: string): DocRef
  onSnapshot(next: (s: QuerySnap) => void, error?: (e: DbError) => void): () => void
}
export interface CloudDb {
  doc(path: string): DocRef
  collection(path: string): CollectionRef
}

export interface CloudHandlers {
  onRows(col: CollectionName, rows: Record<string, unknown>[]): void
  onDoc(name: DocName, data: Record<string, unknown> | null): void
  /** every collection and doc has delivered something (possibly a cached copy) */
  onReady(): void
  /** every collection and doc has been confirmed by the server */
  onFresh(): void
  onSlow(slow: boolean): void
  onFail(): void
  onWriteError(code: string | undefined): void
}

type Op = { kind: 'set'; data: object } | { kind: 'patch'; data: object } | { kind: 'delete' }
type Row = Record<string, unknown> & { id: string }

const COLS: CollectionName[] = ['habits', 'projects', 'tasks', 'goals', 'routine', 'events', 'statRuns', 'quests']
const DOCS: DocName[] = ['focus', 'wheel', 'statQuiz', 'training']
const docPath = (name: DocName): string => `meta/${name}`

/** Lays the not-yet-confirmed writes of one collection over the rows the server sent. */
export function overlayRows(col: string, rows: readonly Row[], pending: ReadonlyMap<string, readonly Op[]>): Row[] {
  const byId = new Map<string, Row>(rows.map((r) => [r.id, r]))
  for (const [path, ops] of pending) {
    if (!path.startsWith(`${col}/`)) continue
    const id = path.slice(col.length + 1)
    let row = byId.get(id)
    for (const op of ops) {
      if (op.kind === 'set') row = { ...(op.data as Record<string, unknown>), id }
      else if (op.kind === 'patch') row = row ? merge(row, op.data as never) : row
      else row = undefined
    }
    if (row) byId.set(id, row)
    else byId.delete(id)
  }
  return [...byId.values()]
}

export function createCloudAdapter(db: CloudDb, h: CloudHandlers): Adapter {
  const queues = new Map<string, Promise<void>>()
  const pending = new Map<string, Op[]>()
  const lastRows = new Map<CollectionName, Row[]>()
  const lastDoc = new Map<DocName, Record<string, unknown> | null>()

  const emitRows = (col: CollectionName): void => h.onRows(col, overlayRows(col, lastRows.get(col) ?? [], pending))
  const emitDoc = (name: DocName): void => {
    const ops = pending.get(docPath(name)) ?? []
    const lastSet = [...ops].reverse().find((op) => op.kind === 'set')
    h.onDoc(name, lastSet && lastSet.kind === 'set' ? (lastSet.data as Record<string, unknown>) : (lastDoc.get(name) ?? null))
  }
  const refresh = (path: string): void => {
    const [head, tail] = path.split('/')
    if (head === 'meta') {
      if (lastDoc.has(tail as DocName)) emitDoc(tail as DocName)
    } else if (lastRows.has(head as CollectionName)) emitRows(head as CollectionName)
  }

  const attempt = async (fn: () => Promise<void>): Promise<void> => {
    try {
      await fn()
    } catch (e) {
      if ((e as DbError)?.code !== 'unavailable') throw e
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 700))
      await fn()
    }
  }

  /** One write at a time per document, in order; the op stays in `pending` until it has settled. */
  const enqueue = (path: string, op: Op, fn: () => Promise<void>): void => {
    pending.set(path, [...(pending.get(path) ?? []), op])
    const settle = (failed: boolean, code?: string): void => {
      const rest = (pending.get(path) ?? []).filter((x) => x !== op)
      if (rest.length) pending.set(path, rest)
      else pending.delete(path)
      if (failed) {
        h.onWriteError(code)
        refresh(path) // show what is really stored again
      }
    }
    const next = (queues.get(path) ?? Promise.resolve()).then(() => attempt(fn)).then(
      () => settle(false),
      (e: DbError) => settle(true, e?.code),
    )
    queues.set(path, next)
  }

  // Live subscriptions: one per collection and per doc, opened once.
  const keys = [...COLS, ...DOCS] as string[]
  const seen = new Set<string>()
  const fresh = new Set<string>()
  let failed = false
  let announcedReady = false
  let announcedFresh = false
  const mark = (key: string, fromCache: boolean | undefined): void => {
    seen.add(key)
    if (!fromCache) fresh.add(key)
    if (!announcedReady && keys.every((k) => seen.has(k))) {
      announcedReady = true
      h.onReady()
    }
    if (!announcedFresh && keys.every((k) => fresh.has(k))) {
      announcedFresh = true
      h.onSlow(false)
      h.onFresh()
    }
  }
  const fail = (): void => {
    failed = true
    h.onFail()
  }
  for (const col of COLS) {
    db.collection(col).onSnapshot((snap) => {
      lastRows.set(col, snap.docs.map((d) => ({ ...d.data(), id: d.id })))
      emitRows(col)
      mark(col, snap.metadata?.fromCache)
    }, fail)
  }
  for (const name of DOCS) {
    db.doc(docPath(name)).onSnapshot((snap) => {
      lastDoc.set(name, snap.exists ? (snap.data() ?? null) : null)
      emitDoc(name)
      mark(name, snap.metadata?.fromCache)
    }, fail)
  }
  setTimeout(() => {
    if (!failed && !announcedFresh) h.onSlow(true)
  }, 10_000)

  return {
    setRow: (col, id, data) => enqueue(`${col}/${id}`, { kind: 'set', data }, () => db.collection(col).doc(id).set(data)),
    patchRow: (col, id, patch) => enqueue(`${col}/${id}`, { kind: 'patch', data: patch }, () => db.collection(col).doc(id).update(patch)),
    removeRow: (col, id) => enqueue(`${col}/${id}`, { kind: 'delete' }, () => db.collection(col).doc(id).delete()),
    setDoc: (name, data) => enqueue(docPath(name), { kind: 'set', data }, () => db.doc(docPath(name)).set(data)),
  }
}
