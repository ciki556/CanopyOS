/**
 * The encrypted store on this device.
 *
 * Everything lives under ONE localStorage key, as one record: the lock (how to turn the PIN into the
 * data key), the encrypted data, and optionally an encrypted "set aside" box. A single key means every
 * write replaces all of it at once, so a crash or a closed tab can never leave a lock that does not
 * match its data (for example half-way through changing the PIN).
 */
import { decryptJson, encryptJson, isBox, validRecord, type Box, type LockRecord } from './crypto'

export const VAULT_KEY = 'canopy-os:vault'
/** A vault that could not be read is moved here (as it was, still encrypted) instead of being overwritten. */
export const DAMAGED_VAULT_KEY = 'canopy-os:vault:damaged'

export interface VaultRecord {
  v: 2
  lock: LockRecord
  /** the app's data snapshot, encrypted with the data key */
  data: Box
  /** anything found unencrypted on the device and set aside (old copies), encrypted with the data key */
  aside?: Box
}

export function validVault(v: unknown): v is VaultRecord {
  const r = v as VaultRecord
  return !!r && typeof r === 'object' && r.v === 2 && validRecord(r.lock) && isBox(r.data) && (r.aside === undefined || isBox(r.aside))
}

export interface VaultRead {
  record: VaultRecord | null
  /** something is stored under the key but it is not a valid vault */
  damaged: boolean
  /** the stored text, as it was */
  raw: string | null
}

export function readVaultRecord(): VaultRead {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(VAULT_KEY)
  } catch {
    return { record: null, damaged: false, raw: null }
  }
  if (raw == null) return { record: null, damaged: false, raw: null }
  try {
    const v: unknown = JSON.parse(raw)
    return validVault(v) ? { record: v, damaged: false, raw } : { record: null, damaged: true, raw }
  } catch {
    return { record: null, damaged: true, raw }
  }
}

/** Writes the whole record in one go. False when the browser refused. */
export function writeVaultRecord(record: VaultRecord): boolean {
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

/** Moves whatever is stored under VAULT_KEY to DAMAGED_VAULT_KEY, untouched. */
export function setDamagedVaultAside(raw: string): void {
  try {
    localStorage.setItem(DAMAGED_VAULT_KEY, raw)
    localStorage.removeItem(VAULT_KEY)
  } catch {
    /* nothing more we can do */
  }
}

export interface Session {
  /** the data key */
  key: CryptoKey
  lock: LockRecord
  /** what was set aside, still encrypted with `key` */
  aside?: Box
  /** a value encrypted with `key`, used to check that a later PIN entry opens the same key */
  check: Box
}

/** Encrypts a snapshot into a full record for the given session. */
export async function sealRecord(session: Session, data: object): Promise<VaultRecord> {
  const box = await encryptJson(session.key, data)
  return { v: 2, lock: session.lock, data: box, ...(session.aside ? { aside: session.aside } : {}) }
}

/** Decrypts the data of a record. `data` is null and `unreadable` true when it would not decrypt or is not an object. */
export async function openRecord(key: CryptoKey, record: VaultRecord): Promise<{ data: Record<string, unknown> | null; unreadable: boolean }> {
  try {
    const v = await decryptJson(key, record.data)
    return v && typeof v === 'object' && !Array.isArray(v) ? { data: v as Record<string, unknown>, unreadable: false } : { data: null, unreadable: true }
  } catch {
    return { data: null, unreadable: true }
  }
}

/** The texts set aside in a record, or [] when there are none or they cannot be read. */
export async function readAside(key: CryptoKey, aside: Box | undefined): Promise<string[]> {
  if (!aside) return []
  try {
    const v = (await decryptJson(key, aside)) as { texts?: unknown }
    return Array.isArray(v?.texts) ? v.texts.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}

export interface VaultWriter {
  /** Queue the latest snapshot. Several calls in a row collapse into one write of the newest data. */
  save(data: object): void
  /** Run `task` with nothing else writing at the same time (used to change the PIN). */
  exclusive<T>(task: () => Promise<T>): Promise<T>
  /** Resolves once nothing is waiting to be written. */
  idle(): Promise<void>
}

/**
 * Encryption is asynchronous, so writes go through one queue: one at a time, always ending with the
 * newest snapshot. Each write uses the session as it is at that moment, so a write queued just before
 * a PIN change goes out under the new PIN, never the old one.
 */
export function createVaultWriter(getSession: () => Session | null, onResult: (ok: boolean) => void): VaultWriter {
  let chain: Promise<unknown> = Promise.resolve()
  let next: object | null = null
  let scheduled = false
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const run = chain.then(task)
    chain = run.catch(() => undefined)
    return run
  }
  return {
    save(data) {
      next = data
      if (scheduled) return
      scheduled = true
      void enqueue(async () => {
        scheduled = false
        const snapshot = next
        next = null
        const session = getSession()
        if (!snapshot || !session) return
        try {
          onResult(writeVaultRecord(await sealRecord(session, snapshot)))
        } catch {
          onResult(false)
        }
      })
    },
    exclusive: (task) => enqueue(task),
    idle: () => chain.then(() => undefined),
  }
}

/** Every key the app keeps in this browser starts with this. */
export const ALL_KEYS_PREFIX = 'canopy-os:'

/** Erases everything the app saved on this device (used by "Forgot your PIN"). */
export function eraseDevice(): void {
  try {
    const doomed: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(ALL_KEYS_PREFIX)) doomed.push(k)
    }
    for (const k of doomed) localStorage.removeItem(k)
  } catch {
    /* storage unavailable: nothing to erase */
  }
}

/**
 * Runs `task` while holding a device-wide lock (all tabs), where the browser offers one, so two tabs
 * setting a PIN at the same moment cannot both go ahead.
 */
export async function withDeviceLock<T>(name: string, task: () => Promise<T>): Promise<T> {
  const locks = (navigator as Navigator & { locks?: { request<R>(name: string, cb: () => Promise<R>): Promise<R> } }).locks
  return locks ? locks.request(name, task) : task()
}
