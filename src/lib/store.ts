/**
 * The app's single store.
 *
 * State lives in one immutable snapshot (`getState()`); every change replaces it and notifies
 * subscribers. Changes are applied on screen first, then handed to a storage adapter:
 *   - "local": the whole snapshot in this browser's localStorage (the normal web app), encrypted and
 *     locked with a PIN (see the "PIN lock" section below and lib/lock/)
 *   - "cloud": the Claude artifact database, when the app runs as a Claude artifact
 */
import { useSyncExternalStore } from 'react'
import { afterFailure, loadAttempts, NO_ATTEMPTS, saveAttempts, triesLeft, waitLeft } from './lock/attempts'
import { createLock, cryptoAvailable, openLock, rewrapLock, validPin } from './lock/crypto'
import {
  createVaultWriter, decryptVault, eraseDevice, LOCK_KEY, parkUnreadableVault, readLock, readVault, VAULT_KEY, writeLock, writeVault,
  type VaultWriter,
} from './lock/vault'
import { isObj, merge } from './merge'
import { normalizeDoc, normalizeRows } from './normalize'
import { createCloudAdapter, type CloudDb } from './storage/cloud'
import { DATA_KEY, loadLocal, lsGet, parseSnapshot, saveLocal } from './storage/local'
import type { CollectionName, Collections, DeepPartial, DocName, Docs, ID, ModalState } from './types'

export { merge } from './merge'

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
  /** true once what is on screen is confirmed to be the stored data (not a cached copy) */
  synced: boolean
  backend: 'pending' | 'cloud' | 'local'
  /** saved data is taking long to arrive */
  slow: boolean
  /** saved data could not be loaded */
  failed: boolean
  /** this viewer cannot change the workspace (artifact shared read-only) */
  readOnly: boolean
  /** the browser is refusing to store changes (storage full or blocked) */
  saveFailed: boolean
  /** saved data existed but could not be read; a copy was set aside */
  unreadable: boolean
  /**
   * The PIN lock: "off" where it does not apply (inside Claude, or a page not served over https),
   * "setup" before a PIN has been chosen on this device, "locked" until the PIN is entered, "open" after.
   */
  lock: 'off' | 'setup' | 'locked' | 'open'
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

const FLAGS = {
  ready: false, synced: false, backend: 'pending', slow: false, failed: false, readOnly: false, saveFailed: false, unreadable: false, lock: 'off',
  toast: null, modal: null,
} as const

let state: AppState = { ...emptyData(), ...FLAGS }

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

/** Turns anything read from storage or a backup into a complete, safe snapshot. */
function toSnapshot(raw: Record<string, unknown> | null): DataSnapshot {
  const out = {} as Record<string, unknown>
  for (const c of COLLECTIONS) out[c] = normalizeRows(c, raw?.[c])
  for (const d of DOC_NAMES) out[d] = normalizeDoc(d, raw?.[d])
  return out as unknown as DataSnapshot
}

const noteSaveResult = (ok: boolean): void => {
  if (ok === state.saveFailed) setState({ saveFailed: !ok })
}

/** The encrypted writer, present once the PIN has been entered. */
let vault: VaultWriter | null = null

/** Browser storage: every change writes the whole snapshot (encrypted whenever the PIN lock is on). */
function persistLocal(): void {
  if (vault) vault.save(pickData(state))
  else noteSaveResult(saveLocal(pickData(state)))
}
const localAdapter: Adapter = { setRow: persistLocal, patchRow: persistLocal, removeRow: persistLocal, setDoc: persistLocal }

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
const BACKUP_VERSION = 1

export function exportData(): string {
  return JSON.stringify({ kind: BACKUP_KIND, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: pickData(state) }, null, 1)
}

/**
 * Replaces everything with the contents of a backup file. Returns an error message, or null on success.
 * Rows from the backup are written first and rows that are not in it are removed afterwards, so a
 * write that fails part-way never leaves less data than before.
 */
export function importData(json: string): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return 'That file is not a Canopy OS backup (it is not valid JSON).'
  }
  if (!isObj(parsed) || parsed.kind !== BACKUP_KIND || !isObj(parsed.data)) return 'That file is not a Canopy OS backup.'
  if (typeof parsed.version === 'number' && parsed.version > BACKUP_VERSION) {
    return 'That backup was made by a newer version of Canopy OS. Update the app, then import it.'
  }
  const data = toSnapshot(parsed.data)
  for (const c of COLLECTIONS) {
    const incoming = data[c] as { id: ID }[]
    const keep = new Set(incoming.map((r) => r.id))
    const stale = (state[c] as { id: ID }[]).filter((r) => !keep.has(r.id))
    setState({ [c]: incoming } as unknown as Partial<AppState>)
    for (const r of incoming) {
      const { id, ...body } = r
      adapter?.setRow(c, id, body)
    }
    for (const r of stale) adapter?.removeRow(c, r.id)
  }
  for (const d of DOC_NAMES) setDoc(d, data[d] as never)
  return null
}

/* ---------- PIN lock (web app only) ---------- */

/** The key that decrypts the saved data. Only in memory, and only after the right PIN was entered. */
let dataKey: CryptoKey | null = null

const REFUSED = 'This browser refused to save. Free up some storage, or leave private browsing, and try again.'

function openWith(key: CryptoKey, snapshot: DataSnapshot, unreadable: boolean): void {
  dataKey = key
  vault = createVaultWriter(key, noteSaveResult)
  adapter = localAdapter
  setState({ ...snapshot, lock: 'open', ready: true, synced: true, unreadable })
}

/** Another tab (or the installed app) changed something: follow it instead of overwriting it later. */
function watchOtherTabs(): void {
  window.addEventListener('storage', (e) => {
    if (e.key === LOCK_KEY && e.newValue == null) {
      // The data on this device was erased in another tab.
      window.location.reload()
      return
    }
    if (e.key !== VAULT_KEY || e.newValue == null || !dataKey) return
    let raw: unknown = null
    try {
      raw = JSON.parse(e.newValue)
    } catch {
      return
    }
    void decryptVault(dataKey, raw).then((v) => {
      if (v.data) setState(toSnapshot(v.data))
    })
  })
}

/**
 * First run: sets the PIN and encrypts whatever was already saved on this device.
 * Returns an error message, or null when the app is now open.
 */
export async function setupPin(pin: string): Promise<string | null> {
  if (!validPin(pin)) return 'Use 4 to 12 digits.'
  if (readLock()) return 'A PIN is already set on this device. Reload the page and enter it.'
  const { record, key } = await createLock(pin)
  const legacy = loadLocal()
  const snapshot = toSnapshot(legacy.data)
  // Encrypted copy first, then the lock record; the old unencrypted copy goes only once the new one reads back.
  if (!(await writeVault(key, snapshot)) || !writeLock(record)) {
    removeKeys(VAULT_KEY, LOCK_KEY)
    return REFUSED
  }
  const check = await readVault(key)
  if (!check.data) {
    removeKeys(VAULT_KEY, LOCK_KEY)
    return REFUSED
  }
  removeKeys(DATA_KEY)
  openWith(key, snapshot, legacy.unreadable)
  return null
}

export type UnlockResult =
  | { ok: true }
  /** wrong PIN; `waitMs` is how long the next try has to wait (0 while tries are still free) */
  | { ok: false; reason: 'wrong'; waitMs: number; triesLeft: number }
  /** too many wrong tries: nothing was checked */
  | { ok: false; reason: 'wait'; waitMs: number }
  | { ok: false; reason: 'error'; message: string }

/** Checks a PIN against the lock record, counting wrong tries. Returns the data key when it is right. */
async function checkPin(pin: string): Promise<{ key: CryptoKey } | Exclude<UnlockResult, { ok: true }>> {
  const record = readLock()
  if (!record) return { ok: false, reason: 'error', message: 'No PIN is set on this device. Reload the page.' }
  const now = Date.now()
  const tries = loadAttempts()
  if (waitLeft(tries, now) > 0) return { ok: false, reason: 'wait', waitMs: waitLeft(tries, now) }
  const key = validPin(pin) ? await openLock(pin, record) : null
  if (!key) {
    const next = afterFailure(tries, Date.now())
    saveAttempts(next)
    return { ok: false, reason: 'wrong', waitMs: waitLeft(next, Date.now()), triesLeft: triesLeft(next) }
  }
  saveAttempts(NO_ATTEMPTS)
  return { key }
}

/** Enters the PIN: decrypts the saved data (first time after a load) or simply lifts the lock screen. */
export async function unlock(pin: string): Promise<UnlockResult> {
  const checked = await checkPin(pin)
  if (!('key' in checked)) return checked
  if (dataKey) {
    // Already decrypted earlier in this visit: the data is still in memory, only the screen was locked.
    setState({ lock: 'open' })
    return { ok: true }
  }
  const stored = await readVault(checked.key)
  // Right PIN but the saved data would not decrypt (damaged storage): keep the damaged copy before anything overwrites it.
  if (stored.unreadable) parkUnreadableVault()
  openWith(checked.key, toSnapshot(stored.data), stored.unreadable)
  return { ok: true }
}

/** Puts the lock screen back. The data stays in memory so the focus timer and reminders keep working. */
export function lockNow(): void {
  if (state.lock === 'open') setState({ lock: 'locked', modal: null })
}

/** Changes the PIN. Returns an error message, or null on success. */
export async function changePin(currentPin: string, newPin: string): Promise<string | null> {
  if (!validPin(newPin)) return 'Use 4 to 12 digits for the new PIN.'
  const checked = await checkPin(currentPin)
  if (!('key' in checked)) {
    if (checked.reason === 'wait') return 'Too many wrong tries. Wait a moment and try again.'
    return checked.reason === 'wrong' ? 'The current PIN is not right.' : checked.message
  }
  const record = readLock()
  const next = record ? await rewrapLock(currentPin, newPin, record) : null
  if (!next) return 'The PIN could not be changed. Try again.'
  return writeLock(next) ? null : REFUSED
}

/** "Forgot your PIN": erases everything saved on this device and starts over. */
export function eraseAndRestart(): void {
  eraseDevice()
  window.location.reload()
}

function removeKeys(...keys: string[]): void {
  try {
    for (const k of keys) localStorage.removeItem(k)
  } catch {
    /* storage unavailable */
  }
}

/** True when this device still holds data saved before the PIN lock existed. */
export const hasUnlockedData = (): boolean => lsGet<unknown>(DATA_KEY) != null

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
    adapter = localAdapter
    if (cryptoAvailable()) {
      // The data stays locked until the PIN is entered; a first visit (or data from before the lock existed) sets one up.
      setState({ backend: 'local', lock: readLock() ? 'locked' : 'setup' })
      watchOtherTabs()
    } else {
      // No Web Crypto (the page is not served over https): the lock cannot work here, so run without it.
      const { data, unreadable } = loadLocal()
      setState({ ...toSnapshot(data), backend: 'local', ready: true, synced: true, unreadable })
      window.addEventListener('storage', (e) => {
        if (e.key !== DATA_KEY || e.newValue == null) return
        const other = parseSnapshot(e.newValue)
        if (other) setState(toSnapshot(other))
      })
    }
    // Ask the browser not to evict the data under storage pressure (it may say no; that is fine).
    void navigator.storage?.persist?.().catch(() => false)
    return
  }
  // Cloud mode expects the artifact to be published with the db readable and writable by its editors
  // only (see scripts/build-artifact.mjs), which is what user.canEdit() reports.
  adapter = createCloudAdapter(db, {
    onRows: (col, rows) => setState({ [col]: normalizeRows(col, rows) } as unknown as Partial<AppState>),
    onDoc: (name, data) => setState({ [name]: normalizeDoc(name, data) } as unknown as Partial<AppState>),
    onReady: () => setState({ ready: true }),
    onFresh: () => setState({ synced: true }),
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
  vault = null
  dataKey = null
  state = { ...emptyData(), ...data, ...FLAGS, ready: true, synced: true, backend: 'local' }
  listeners.forEach((l) => l())
}

/** Test helper: route writes to a fake adapter. */
export function setAdapterForTests(a: Adapter | null): void {
  adapter = a
}

/** Test helper: resolves once every queued encrypted write has reached storage. */
export const savesSettledForTests = (): Promise<void> => vault?.idle() ?? Promise.resolve()
