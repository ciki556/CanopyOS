/** Where the lock record and the encrypted data live in browser storage, and how they are written. */
import { lsGet, lsSet } from '../storage/local'
import { decryptJson, encryptJson, isBox, validRecord, type Box, type LockRecord } from './crypto'

export const LOCK_KEY = 'canopy-os:lock'
export const VAULT_KEY = 'canopy-os:vault'

export const readLock = (): LockRecord | null => {
  const r = lsGet<unknown>(LOCK_KEY)
  return validRecord(r) ? r : null
}

export const writeLock = (record: LockRecord): boolean => lsSet(LOCK_KEY, record)

export interface VaultRead {
  data: Record<string, unknown> | null
  /** a vault exists but could not be decrypted or parsed */
  unreadable: boolean
}

export async function decryptVault(key: CryptoKey, raw: unknown): Promise<VaultRead> {
  if (raw == null) return { data: null, unreadable: false }
  if (!isBox(raw)) return { data: null, unreadable: true }
  try {
    const v = await decryptJson(key, raw)
    return v && typeof v === 'object' && !Array.isArray(v) ? { data: v as Record<string, unknown>, unreadable: false } : { data: null, unreadable: true }
  } catch {
    return { data: null, unreadable: true }
  }
}

export const readVault = (key: CryptoKey): Promise<VaultRead> => decryptVault(key, lsGet<unknown>(VAULT_KEY))

/** Where a vault that would not decrypt is set aside (still encrypted), so the next save does not destroy it. */
export const UNREADABLE_VAULT_KEY = 'canopy-os:vault:unreadable'

export function parkUnreadableVault(): void {
  try {
    const raw = localStorage.getItem(VAULT_KEY)
    if (raw != null) localStorage.setItem(UNREADABLE_VAULT_KEY, raw)
  } catch {
    /* nothing more we can do */
  }
}

export async function writeVault(key: CryptoKey, data: object): Promise<boolean> {
  try {
    const box: Box = await encryptJson(key, data)
    return lsSet(VAULT_KEY, { v: 1, ...box })
  } catch {
    return false
  }
}

export interface VaultWriter {
  /** Queue the latest snapshot. Several calls in a row collapse into one write of the newest data. */
  save(data: object): void
  /** Resolves once nothing is waiting to be written. */
  idle(): Promise<void>
}

/** Encryption is asynchronous, so writes are serialised: one at a time, always ending with the newest snapshot. */
export function createVaultWriter(key: CryptoKey, onResult: (ok: boolean) => void): VaultWriter {
  let next: object | null = null
  let running: Promise<void> | null = null
  const run = async (): Promise<void> => {
    while (next) {
      const data = next
      next = null
      onResult(await writeVault(key, data))
    }
    running = null
  }
  return {
    save(data) {
      next = data
      running ??= run()
    },
    idle: () => running ?? Promise.resolve(),
  }
}

/** Every key the app keeps in this browser. */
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
