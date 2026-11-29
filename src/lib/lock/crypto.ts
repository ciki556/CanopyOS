/**
 * The cryptography behind the PIN lock (Web Crypto, nothing home-made).
 *
 *   - A random 256-bit data key encrypts everything that is saved (AES-GCM, a fresh nonce per write).
 *   - The PIN never leaves the device and is never stored. It is stretched with PBKDF2-SHA256 into a
 *     second key whose only job is to wrap (encrypt) the data key. That wrapped key, the salt and the
 *     iteration count are the "lock record".
 *   - Checking a PIN means trying to unwrap the data key with it: AES-GCM fails loudly on a wrong key.
 *   - Changing the PIN re-wraps the same data key, so the saved data itself is never rewritten.
 *
 * A short PIN can be guessed by someone who copies the lock record off the device and tries every
 * combination; the slow key stretching makes each guess expensive, it cannot make it impossible.
 */

/** OWASP's recommended minimum for PBKDF2-HMAC-SHA256 (2023). About a second on a phone. */
export const PBKDF2_ITERATIONS = 600_000

export interface Box {
  /** 96-bit nonce, base64 */
  iv: string
  /** ciphertext with its authentication tag, base64 */
  ct: string
}

export interface LockRecord {
  v: 1
  kdf: 'PBKDF2-SHA256'
  iterations: number
  /** base64 */
  salt: string
  /** the data key, encrypted with the key stretched from the PIN */
  wrapped: Box
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const cryptoAvailable = (): boolean =>
  typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined' && typeof crypto.getRandomValues === 'function'

/** PINs are 4 to 12 digits. */
export const validPin = (pin: string): boolean => /^\d{4,12}$/.test(pin)

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

const random = (n: number): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(n))

const isBox = (v: unknown): v is Box =>
  !!v && typeof v === 'object' && typeof (v as Box).iv === 'string' && typeof (v as Box).ct === 'string'

export const validRecord = (v: unknown): v is LockRecord => {
  const r = v as LockRecord
  return (
    !!r && typeof r === 'object' && r.v === 1 && r.kdf === 'PBKDF2-SHA256' && Number.isInteger(r.iterations) && r.iterations >= 1 &&
    typeof r.salt === 'string' && isBox(r.wrapped)
  )
}

async function wrappingKey(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
}

async function seal(key: CryptoKey, data: Uint8Array<ArrayBuffer>): Promise<Box> {
  const iv = random(12)
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data))
  return { iv: toBase64(iv), ct: toBase64(ct) }
}

/** Throws when the key is wrong or the data was altered. */
async function unseal(key: CryptoKey, box: Box): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(box.iv) }, key, fromBase64(box.ct)))
}

const importDataKey = (raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])

/** Sets a PIN for the first time: makes a new data key and the lock record that guards it. */
export async function createLock(pin: string, iterations: number = PBKDF2_ITERATIONS): Promise<{ record: LockRecord; key: CryptoKey }> {
  const salt = random(16)
  const raw = random(32)
  const wrapped = await seal(await wrappingKey(pin, salt, iterations), raw)
  const key = await importDataKey(raw)
  raw.fill(0)
  return { record: { v: 1, kdf: 'PBKDF2-SHA256', iterations, salt: toBase64(salt), wrapped }, key }
}

/** Returns the data key when the PIN is right, null when it is wrong. */
export async function openLock(pin: string, record: LockRecord): Promise<CryptoKey | null> {
  try {
    const raw = await unseal(await wrappingKey(pin, fromBase64(record.salt), record.iterations), record.wrapped)
    const key = await importDataKey(raw)
    raw.fill(0)
    return key
  } catch {
    return null
  }
}

/** Changes the PIN: the same data key, wrapped again under the new PIN with a new salt. Null when `currentPin` is wrong. */
export async function rewrapLock(currentPin: string, newPin: string, record: LockRecord, iterations: number = PBKDF2_ITERATIONS): Promise<LockRecord | null> {
  let raw: Uint8Array<ArrayBuffer>
  try {
    raw = await unseal(await wrappingKey(currentPin, fromBase64(record.salt), record.iterations), record.wrapped)
  } catch {
    return null
  }
  const salt = random(16)
  const wrapped = await seal(await wrappingKey(newPin, salt, iterations), raw)
  raw.fill(0)
  return { v: 1, kdf: 'PBKDF2-SHA256', iterations, salt: toBase64(salt), wrapped }
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<Box> {
  return seal(key, encoder.encode(JSON.stringify(value)))
}

/** Throws when the key is wrong, the data was altered, or it is not JSON. */
export async function decryptJson(key: CryptoKey, box: Box): Promise<unknown> {
  return JSON.parse(decoder.decode(await unseal(key, box)))
}

export { isBox }
