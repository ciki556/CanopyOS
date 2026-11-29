/**
 * Storage in the Claude artifact database (used only when the app is opened as a Claude artifact).
 * Each collection is a set of documents; the single docs live under "meta/<name>".
 */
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

interface Handlers {
  onRows(col: CollectionName, rows: never[]): void
  onDoc(name: DocName, data: Record<string, unknown> | null): void
  onReady(): void
  onSlow(slow: boolean): void
  onFail(): void
  onWriteError(code: string | undefined): void
}

const COLS: CollectionName[] = ['habits', 'projects', 'tasks', 'goals', 'routine', 'events', 'statRuns', 'quests']
const DOCS: DocName[] = ['focus', 'wheel', 'statQuiz', 'training']
const docPath = (name: DocName): string => `meta/${name}`

export function createCloudAdapter(db: CloudDb, h: Handlers): Adapter {
  // One write at a time per document, in order.
  const queues = new Map<string, Promise<void>>()
  const attempt = async (fn: () => Promise<void>): Promise<void> => {
    try {
      await fn()
    } catch (e) {
      if ((e as DbError)?.code !== 'unavailable') throw e
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 700))
      await fn()
    }
  }
  const enqueue = (path: string, fn: () => Promise<void>): void => {
    const next = (queues.get(path) ?? Promise.resolve()).then(() => attempt(fn)).catch((e: DbError) => h.onWriteError(e?.code))
    queues.set(path, next)
  }

  // Live subscriptions: one per collection and per doc, opened once.
  const keys = [...COLS, ...DOCS] as string[]
  const seen = new Set<string>()
  const fresh = new Set<string>()
  let failed = false
  const mark = (key: string, fromCache: boolean | undefined): void => {
    seen.add(key)
    if (!fromCache) fresh.add(key)
    if (keys.every((k) => seen.has(k))) h.onReady()
    if (keys.every((k) => fresh.has(k))) h.onSlow(false)
  }
  const fail = (): void => {
    failed = true
    h.onFail()
  }
  for (const col of COLS) {
    db.collection(col).onSnapshot((snap) => {
      h.onRows(col, snap.docs.map((d) => ({ ...d.data(), id: d.id })) as never[])
      mark(col, snap.metadata?.fromCache)
    }, fail)
  }
  for (const name of DOCS) {
    db.doc(docPath(name)).onSnapshot((snap) => {
      h.onDoc(name, snap.exists ? (snap.data() ?? null) : null)
      mark(name, snap.metadata?.fromCache)
    }, fail)
  }
  setTimeout(() => {
    if (!failed && !keys.every((k) => fresh.has(k))) h.onSlow(true)
  }, 10_000)

  return {
    setRow: (col, id, data) => enqueue(`${col}/${id}`, () => db.collection(col).doc(id).set(data)),
    patchRow: (col, id, patch) => enqueue(`${col}/${id}`, () => db.collection(col).doc(id).update(patch)),
    removeRow: (col, id) => enqueue(`${col}/${id}`, () => db.collection(col).doc(id).delete()),
    setDoc: (name, data) => enqueue(docPath(name), () => db.doc(docPath(name)).set(data)),
  }
}
