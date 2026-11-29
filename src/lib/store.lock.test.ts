/** The PIN lock end to end, against a stand-in for the browser's storage. */
import { beforeEach, describe, expect, it } from 'vitest'
import { TRIES_KEY } from './lock/attempts'
import { createLock, encryptJson } from './lock/crypto'
import { makeGate, setGateForTests } from './lock/gate'
import { DAMAGED_VAULT_KEY, readVaultRecord, VAULT_KEY } from './lock/vault'
import { newTask } from './selectors'
import { DATA_KEY, UNREADABLE_KEY } from './storage/local'
import { add, getState, lockNow, resetForTests, savesSettledForTests, unlock } from './store'

const disk = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, String(v)),
    removeItem: (k: string) => void disk.delete(k),
    key: (i: number) => [...disk.keys()][i] ?? null,
    get length() {
      return disk.size
    },
  },
})

const PIN = '246810'
/** What a page reload does to the app: memory is gone, storage stays. */
const reload = () => resetForTests()
const everything = () => [...disk.entries()].map(([k, v]) => `${k}=${v}`).join(' ')

beforeEach(async () => {
  disk.clear()
  resetForTests()
  // These tests use their own PIN, not the app's.
  setGateForTests(await makeGate(PIN, 1000))
})

/** The first open on a fresh device. */
const firstOpen = (pin: string = PIN) => unlock(pin)

describe('the first open on a device', () => {
  it('only the app\'s PIN opens it; nothing is written for a wrong one', async () => {
    expect(await firstOpen('135790')).toEqual({ ok: false, reason: 'wrong', waitMs: 0, triesLeft: 4 })
    expect(await firstOpen('12')).toMatchObject({ ok: false, reason: 'error' })
    expect(disk.has(VAULT_KEY)).toBe(false)
    expect(getState().lock).not.toBe('open')
    expect(await firstOpen()).toEqual({ ok: true })
    expect(getState().lock).toBe('open')
    expect(disk.has(VAULT_KEY)).toBe(true)
  })

  it('encrypts data saved before the lock existed and removes every unencrypted copy', async () => {
    disk.set(DATA_KEY, JSON.stringify({ tasks: [{ id: 't1', title: 'Reply to landlord', status: 'todo' }] }))
    disk.set(UNREADABLE_KEY, '{"habits": [{"name": "Old private habit"')
    expect(await firstOpen()).toEqual({ ok: true })
    expect(getState()).toMatchObject({ lock: 'open', ready: true })
    expect(getState().tasks.map((t) => t.title)).toEqual(['Reply to landlord'])
    expect([...disk.keys()].sort()).toEqual([TRIES_KEY, VAULT_KEY].sort())
    expect(everything()).not.toContain('landlord')
    expect(everything()).not.toContain('Old private habit')
    expect(everything()).not.toContain(PIN)
  })

  it('when the browser refuses to store both copies, replaces the old copy instead, and offers a backup if even that fails', async () => {
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'h', name: 'Read', color: 'moss', log: {} }] }))
    const real = globalThis.localStorage.setItem
    let refuse = 1
    globalThis.localStorage.setItem = (k: string, v: string) => {
      if (k === VAULT_KEY && refuse-- > 0) throw new Error('quota')
      real(k, v)
    }
    expect(await firstOpen()).toEqual({ ok: true })
    expect(getState().habits.map((h) => h.name)).toEqual(['Read'])
    expect(disk.has(DATA_KEY)).toBe(false)

    disk.clear()
    resetForTests()
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'h', name: 'Read', color: 'moss', log: {} }] }))
    refuse = 99
    expect(await firstOpen()).toMatchObject({ ok: false, reason: 'error', message: expect.stringMatching(/refused to save/), offerBackup: true })
    expect(disk.has(DATA_KEY)).toBe(true) // the old copy is still there
    globalThis.localStorage.setItem = real
  })
})

describe('unlocking', () => {
  it('brings back what was saved, including changes made after setup', async () => {
    await firstOpen()
    add('tasks', newTask({ title: 'Book dentist' }))
    await savesSettledForTests()
    expect(everything()).not.toContain('dentist')
    reload()
    expect(getState().tasks).toEqual([])
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(getState().tasks.map((t) => t.title)).toEqual(['Book dentist'])
    expect(getState().lock).toBe('open')
  })

  it('a wrong PIN opens nothing and uses up a try; something that is not a PIN does not count', async () => {
    await firstOpen()
    reload()
    expect(await unlock('000000')).toEqual({ ok: false, reason: 'wrong', waitMs: 0, triesLeft: 4 })
    expect(await unlock('12')).toMatchObject({ ok: false, reason: 'error' })
    expect(JSON.parse(disk.get(TRIES_KEY)!).fails).toBe(1)
    expect(getState().tasks).toEqual([])
    expect(getState().lock).not.toBe('open')
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(JSON.parse(disk.get(TRIES_KEY)!)).toEqual({ fails: 0, until: 0 })
  })

  it('makes you wait after five wrong tries, even with the right PIN', async () => {
    await firstOpen()
    reload()
    let last = await unlock('000000')
    for (let i = 0; i < 4; i++) last = await unlock('111111')
    expect(last).toMatchObject({ ok: false, reason: 'wrong', triesLeft: 0 })
    expect((last as { waitMs: number }).waitMs).toBeGreaterThan(25_000)
    expect(await unlock(PIN)).toMatchObject({ ok: false, reason: 'wait' })
    expect(getState().lock).not.toBe('open')
  })

  it('counts tries sent at the same moment (several tabs) one by one', async () => {
    await firstOpen()
    reload()
    await Promise.all(['000001', '000002', '000003'].map((p) => unlock(p)))
    expect(JSON.parse(disk.get(TRIES_KEY)!).fails).toBe(3)
  })

  it('after "Lock now", only the PIN of this session lifts the screen, not one made for a swapped-in lock', async () => {
    await firstOpen()
    add('habits', { name: 'Private', color: 'moss', createdAt: 1, log: {} })
    await savesSettledForTests()
    lockNow()
    expect(getState().lock).toBe('locked')
    // someone replaces the stored lock with one for a PIN they know
    const theirs = await createLock('999999', 1000)
    const stored = readVaultRecord().record!
    disk.set(VAULT_KEY, JSON.stringify({ ...stored, lock: theirs.record }))
    expect(await unlock('999999')).toMatchObject({ ok: false, reason: 'error' })
    expect(getState().lock).toBe('locked')
  })

  it('keeps a vault that will not decrypt aside instead of letting the next save overwrite it', async () => {
    await firstOpen()
    const record = readVaultRecord().record!
    const { key } = await createLock('555555', 1000)
    disk.set(VAULT_KEY, JSON.stringify({ ...record, data: await encryptJson(key, { other: true }) }))
    const damaged = disk.get(VAULT_KEY)
    reload()
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(getState().unreadable).toBe(true)
    expect(disk.get(DAMAGED_VAULT_KEY)).toBe(damaged)
  })

  it('encrypts away an unencrypted copy that shows up after the PIN was set', async () => {
    await firstOpen()
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'x', name: 'Written by an old tab' }] }))
    reload()
    expect(await unlock(PIN)).toEqual({ ok: true })
    await savesSettledForTests()
    expect(disk.has(DATA_KEY)).toBe(false)
    expect(everything()).not.toContain('Written by an old tab')
  })
})
