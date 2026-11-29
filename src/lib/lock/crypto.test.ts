import { describe, expect, it } from 'vitest'
import { createLock, decryptJson, encryptJson, fromBase64, openLock, rewrapLock, toBase64, validPin, validRecord } from './crypto'

// Few iterations keep the tests fast; the app uses PBKDF2_ITERATIONS.
const FAST = 1000

describe('PINs', () => {
  it('are 4 to 12 digits', () => {
    expect(['1234', '246810', '123456789012'].every(validPin)).toBe(true)
    expect(['', '123', '1234567890123', '12a4', ' 1234', '12 34'].some(validPin)).toBe(false)
  })
})

describe('base64', () => {
  it('round-trips bytes, including arrays too large for one call', () => {
    const big = new Uint8Array(200_000).map((_, i) => (i * 31) % 256)
    expect(fromBase64(toBase64(big))).toEqual(big)
    expect(fromBase64(toBase64(new Uint8Array([])))).toEqual(new Uint8Array([]))
  })
})

describe('the lock', () => {
  it('opens with the right PIN and with no other', async () => {
    const { record, key } = await createLock('246810', FAST)
    expect(validRecord(record)).toBe(true)
    const box = await encryptJson(key, { habits: ['read'] })
    const again = await openLock('246810', record)
    expect(again).not.toBeNull()
    expect(await decryptJson(again!, box)).toEqual({ habits: ['read'] })
    expect(await openLock('246811', record)).toBeNull()
    expect(await openLock('', record)).toBeNull()
  })

  it('keeps nothing of the PIN or the data in the record or the ciphertext', async () => {
    const { record, key } = await createLock('246810', FAST)
    const box = await encryptJson(key, { secret: 'Reply to landlord' })
    const stored = JSON.stringify([record, box])
    expect(stored).not.toContain('246810')
    expect(stored).not.toContain('landlord')
    expect(atob(box.ct)).not.toContain('landlord')
  })

  it('uses a fresh salt per lock and a fresh nonce per write', async () => {
    const a = await createLock('246810', FAST)
    const b = await createLock('246810', FAST)
    expect(a.record.salt).not.toBe(b.record.salt)
    expect(a.record.wrapped.ct).not.toBe(b.record.wrapped.ct)
    const one = await encryptJson(a.key, { x: 1 })
    const two = await encryptJson(a.key, { x: 1 })
    expect(one.iv).not.toBe(two.iv)
    expect(one.ct).not.toBe(two.ct)
  })

  it('rejects data that was altered or encrypted under another key', async () => {
    const { key } = await createLock('246810', FAST)
    const other = await createLock('246810', FAST)
    const box = await encryptJson(key, { x: 1 })
    const bytes = fromBase64(box.ct)
    bytes[0] ^= 1
    await expect(decryptJson(key, { iv: box.iv, ct: toBase64(bytes) })).rejects.toBeDefined()
    await expect(decryptJson(other.key, box)).rejects.toBeDefined()
  })

  it('changing the PIN keeps the data readable, and the old PIN stops working', async () => {
    const { record, key } = await createLock('246810', FAST)
    const box = await encryptJson(key, { tasks: 3 })
    const next = await rewrapLock('246810', '135790', record, FAST)
    expect(next).not.toBeNull()
    expect(next!.salt).not.toBe(record.salt)
    expect(await openLock('246810', next!)).toBeNull()
    const newKey = await openLock('135790', next!)
    expect(await decryptJson(newKey!, box)).toEqual({ tasks: 3 })
    expect(await rewrapLock('000000', '135790', record, FAST)).toBeNull()
  })

  it('recognises a valid record and refuses anything else', () => {
    expect(validRecord(null)).toBe(false)
    expect(validRecord({ v: 1, kdf: 'PBKDF2-SHA256', iterations: 0, salt: 'x', wrapped: { iv: 'a', ct: 'b' } })).toBe(false)
    expect(validRecord({ v: 2, kdf: 'PBKDF2-SHA256', iterations: 10, salt: 'x', wrapped: { iv: 'a', ct: 'b' } })).toBe(false)
    expect(validRecord({ v: 1, kdf: 'PBKDF2-SHA256', iterations: 10, salt: 'x', wrapped: { iv: 'a' } })).toBe(false)
  })
})
