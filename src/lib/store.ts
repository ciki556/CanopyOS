/**
 * The app's single store.
 *
 * State lives in one immutable snapshot (`getState()`); every change replaces it and notifies
 * subscribers. Changes are applied on screen first, then handed to a storage adapter:
 *   - "local": the whole snapshot in this browser's localStorage (the normal web app)
 *   - "cloud": the Claude artifact database, when the app runs as a Claude artifact
 */
import { useSyncExternalStore } from 'react'
import { createCloudAdapter, type CloudDb } from './storage/cloud'
import { loadLocal, saveLocal } from './storage/local'
import type { CollectionName, Collections, DeepPartial, DocName, Docs, ID, ModalState } from './types'

export const COLLECTIONS: CollectionName[] = [
  'habits', 'projects', 'tasks', 'goals', 'routine', 'events', 'statRuns', 'quests',
]

export const DOC_DEFAULTS: Docs = {
  focus: { days: {} },
  wheel: { scores: {} },
  statQuiz: { active: false, index: 0, answers: [], order: [], startedAt: 0 },
  training: { cycleStart: null, baselineRunId: null, retakeDismissed: null },
}
export const DOC_NAMES = Object.keys(DOC_DEFAULTS) as DocName[]

export type CollectionState = { [K in CollectionName]: Collections[K][] }

export interface AppState extends CollectionState, Docs {
  /** false until saved data has loaded */
  ready: boolean
  backend: 'pending' | 'cloud' | 'local'
  /** saved data is taking long to arrive */
  slow: boolean
  /** saved data could not be loaded */
  failed: boolean
  /** this viewer cannot change the workspace (artifact shared read-only) */
  readOnly: boolean
  toast: string | null
  modal: ModalState | null
}

/** The data part of the state, as written to storage and to backup files. */
export type DataSnapshot = CollectionState & Docs

const emptyData = (): DataSnapshot => ({
  habits: [], projects: [], tasks: [], goals: [], routine: [], events: [], statRuns: [], quests: [],
  focus: DOC_DEFAULTS.focus,
  wheel: DOC_DEFAULTS.wheel,
  statQuiz: DOC_DEFAULTS.statQuiz,
  training: DOC_DEFAULTS.training,
})

let state: AppState = {
  ...emptyData(),
  ready: false, backend: 'pending', slow: false, failed: false, readOnly: false, toast: null, modal: null,
}

const listeners = new Set<() => void>()

export const getState = (): AppState => state

export function setState(patch: Partial<AppState>): void {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** React hook: the current snapshot; the component re-renders whenever it changes. */
export function useStore(): AppState {
  return useSyncExternalStore(subscribe, getState, getState)
}

/* ---------- storage ---------- */

export interface Adapter {
  setRow(col: CollectionName, id: ID, data: object): void
  patchRow(col: CollectionName, id: ID, patch: object): void
  removeRow(col: CollectionName, id: ID): void
  setDoc(name: DocName, data: object): void
}

let adapter: Adapter | null = null

const pickData = (s: AppState): DataSnapshot => {
  const out = {} as Record<string, unknown>
  for (const c of COLLECTIONS) out[c] = s[c]
  for (const d of DOC_NAMES) out[d] = s[d]
  return out as unknown as DataSnapshot
}

const localAdapter: Adapter = {
  setRow: () => saveLocal(pickData(state)),
  patchRow: () => saveLocal(pickData(state)),
  removeRow: () => saveLocal(pickData(state)),
  setDoc: () => saveLocal(pickData(state)),
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Merge like the database does: nested objects merge, everything else (arrays included) replaces. */
export function merge<T>(a: T, p: DeepPartial<T>): T {
  const out = { ...a } as Record<string, unknown>
  const src = a as Record<string, unknown>
  for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
    out[k] = isObj(v) && isObj(src[k]) ? merge(src[k], v as never) : v
  }
  return out as T
}

export const uid = (): ID => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/* ---------- actions ---------- */

let toastTimer: ReturnType<typeof setTimeout> | undefined
export function toast(message: string): void {
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => setState({ toast: null }), 4200)
  setState({ toast: message })
}

export function add<K extends CollectionName>(col: K, data: Omit<Collections[K], 'id'>): ID {
  const id = uid()
  const row = { ...data, id } as Collections[K]
  setState({ [col]: [...state[col], row] } as unknown as Partial<AppState>)
  adapter?.setRow(col, id, data)
  return id
}

export function patch<K extends CollectionName>(col: K, id: ID, p: DeepPartial<Omit<Collections[K], 'id'>>): void {
  const rows = (state[col] as Collections[K][]).map((r) => (r.id === id ? merge(r, p as DeepPartial<Collections[K]>) : r))
  setState({ [col]: rows } as unknown as Partial<AppState>)
  adapter?.patchRow(col, id, p as object)
}

export function remove(col: CollectionName, id: ID): void {
  const rows = (state[col] as { id: ID }[]).filter((r) => r.id !== id)
  setState({ [col]: rows } as unknown as Partial<AppState>)
  adapter?.removeRow(col, id)
}

export function setDoc<K extends DocName>(name: K, data: Docs[K]): void {
  setState({ [name]: data } as unknown as Partial<AppState>)
  adapter?.setDoc(name, data)
}

export const openModal = (modal: ModalState): void => setState({ modal })
export const closeModal = (): void => setState({ modal: null })

/* ---------- example data ---------- */

export function hasExamples(s: AppState = state): boolean {
  return (
    COLLECTIONS.some((c) => (s[c] as { example?: boolean }[]).some((r) => r.example)) ||
    !!s.wheel.example ||
    Object.values(s.focus.days).some((d) => d && d.ex)
  )
}

export function clearExamples(): void {
  for (const c of COLLECTIONS) {
    for (const r of state[c] as { id: ID; example?: boolean }[]) if (r.example) remove(c, r.id)
  }
  if (state.wheel.example) setDoc('wheel', { scores: {} })
  const days = Object.fromEntries(Object.entries(state.focus.days).filter(([, v]) => v && !v.ex))
  if (Object.keys(days).length !== Object.keys(state.focus.days).length) setDoc('focus', { days })
  toast('Example data cleared. The workspace is yours.')
}

/* ---------- backup ---------- */

const BACKUP_KIND = 'canopy-os-backup'

export function exportData(): string {
  return JSON.stringify({ kind: BACKUP_KIND, version: 1, exportedAt: new Date().toISOString(), data: pickData(state) }, null, 1)
}

/** Replaces everything with the contents of a backup file. Returns an error message, or null on success. */
export function importData(json: string): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return 'That file is not a Canopy OS backup (it is not valid JSON).'
  }
  const data = isObj(parsed) && parsed.kind === BACKUP_KIND && isObj(parsed.data) ? parsed.data : null
  if (!data) return 'That file is not a Canopy OS backup.'
  for (const c of COLLECTIONS) {
    const incoming = Array.isArray(data[c]) ? (data[c] as { id?: unknown }[]).filter((r) => isObj(r) && typeof r.id === 'string') : []
    for (const r of state[c] as { id: ID }[]) remove(c, r.id)
    for (const r of incoming as { id: ID }[]) {
      const { id, ...body } = r
      setState({ [c]: [...(state[c] as unknown[]), r] } as unknown as Partial<AppState>)
      adapter?.setRow(c, id, body)
    }
  }
  for (const d of DOC_NAMES) setDoc(d, { ...DOC_DEFAULTS[d], ...(isObj(data[d]) ? data[d] : {}) } as never)
  return null
}

/* ---------- boot ---------- */

interface ClaudeHost {
  use(name: string): Promise<unknown>
}
declare global {
  interface Window {
    claude?: ClaudeHost
  }
}

let booted = false

/** Loads saved data. Uses the Claude artifact database when the app runs inside Claude, else this browser. */
export async function boot(): Promise<void> {
  if (booted) return
  booted = true
  let db: CloudDb | null = null
  try {
    db = window.claude?.use ? ((await window.claude.use('db')) as CloudDb | null) : null
  } catch {
    db = null
  }
  if (!db) {
    const saved = loadLocal()
    const data: Record<string, unknown> = { ...emptyData() }
    for (const c of COLLECTIONS) if (Array.isArray(saved?.[c])) data[c] = saved[c]
    for (const d of DOC_NAMES) data[d] = { ...DOC_DEFAULTS[d], ...(isObj(saved?.[d]) ? saved[d] : {}) }
    adapter = localAdapter
    setState({ ...(data as unknown as DataSnapshot), backend: 'local', ready: true })
    // Ask the browser not to evict the data under storage pressure (it may say no; that is fine).
    void navigator.storage?.persist?.().catch(() => false)
    return
  }
  adapter = createCloudAdapter(db, {
    onRows: (col, rows) => setState({ [col]: rows } as unknown as Partial<AppState>),
    onDoc: (name, data) => setState({ [name]: { ...DOC_DEFAULTS[name], ...(data ?? {}) } } as unknown as Partial<AppState>),
    onReady: () => setState({ ready: true }),
    onSlow: (slow) => setState({ slow }),
    onFail: () => setState({ failed: true, ready: true }),
    onWriteError: (code) =>
      toast(
        state.readOnly
          ? 'Only the owner can change this workspace.'
          : code === 'quota_exceeded'
            ? 'Storage is full. Delete a few items and try again.'
            : "That change wasn't saved. Check your connection and try again.",
      ),
  })
  setState({ backend: 'cloud' })
  try {
    const user = (await window.claude!.use('user')) as { canEdit(): Promise<boolean> } | null
    if (user && (await user.canEdit()) === false) setState({ readOnly: true })
  } catch {
    /* no viewer information: leave the workspace editable and let refused writes speak */
  }
}

/** Test helper: reset the store to an empty, ready, in-memory state. */
export function resetForTests(data: Partial<DataSnapshot> = {}): void {
  adapter = null
  booted = true
  state = { ...emptyData(), ...data, ready: true, backend: 'local', slow: false, failed: false, readOnly: false, toast: null, modal: null }
  listeners.forEach((l) => l())
}
