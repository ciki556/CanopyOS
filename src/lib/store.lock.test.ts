/** The PIN lock end to end, against a stand-in for the browser's storage. */
import { beforeEach, describe, expect, it } from 'vitest'
import { TRIES_KEY } from './lock/attempts'
import { createLock, encryptJson } from './lock/crypto'
import { DAMAGED_VAULT_KEY, readVaultRecord, VAULT_KEY } from './lock/vault'
import { newTask } from './selectors'
import { DATA_KEY, UNREADABLE_KEY } from './storage/local'
import { add, changePin, getState, lockNow, resetForTests, savesSettledForTests, setupPin, unlock } from './store'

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

beforeEach(() => {
  disk.clear()
  resetForTests()
})

describe('setting a PIN', () => {
  it('rejects PINs that are not 4 to 12 digits', async () => {
    expect((await setupPin('12')).error).toMatch(/4 to 12 digits/)
    expect(disk.has(VAULT_KEY)).toBe(false)
  })

  it('encrypts data saved before the lock existed and removes every unencrypted copy', async () => {
    disk.set(DATA_KEY, JSON.stringify({ tasks: [{ id: 't1', title: 'Reply to landlord', status: 'todo' }] }))
    disk.set(UNREADABLE_KEY, '{"habits": [{"name": "Old private habit"')
    expect((await setupPin(PIN)).error).toBeNull()
    expect(getState()).toMatchObject({ lock: 'open', ready: true })
    expect(getState().tasks.map((t) => t.title)).toEqual(['Reply to landlord'])
    expect([...disk.keys()].sort()).toEqual([VAULT_KEY])
    expect(everything()).not.toContain('landlord')
    expect(everything()).not.toContain('Old private habit')
    expect(everything()).not.toContain(PIN)
  })

  it('refuses to set a second PIN over an existing one, and switches to the PIN screen', async () => {
    await setupPin(PIN)
    reload()
    expect((await setupPin('135790')).error).toMatch(/already set/)
    expect(getState().lock).toBe('locked')
    expect((await unlock(PIN)).ok).toBe(true)
  })

  it('when the browser refuses to store both copies, replaces the old copy instead, and offers a backup if even that fails', async () => {
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'h', name: 'Read', color: 'moss', log: {} }] }))
    const real = globalThis.localStorage.setItem
    let refuse = 1
    globalThis.localStorage.setItem = (k: string, v: string) => {
      if (k === VAULT_KEY && refuse-- > 0) throw new Error('quota')
      real(k, v)
    }
    expect((await setupPin(PIN)).error).toBeNull()
    expect(getState().habits.map((h) => h.name)).toEqual(['Read'])
    expect(disk.has(DATA_KEY)).toBe(false)

    disk.clear()
    resetForTests()
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'h', name: 'Read', color: 'moss', log: {} }] }))
    refuse = 99
    const result = await setupPin(PIN)
    expect(result.error).toMatch(/refused to save/)
    expect(result.offerBackup).toBe(true)
    expect(disk.has(DATA_KEY)).toBe(true) // the old copy is still there
    globalThis.localStorage.setItem = real
  })
})

describe('unlocking', () => {
  it('brings back what was saved, including changes made after setup', async () => {
    await setupPin(PIN)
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
    await setupPin(PIN)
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
    await setupPin(PIN)
    reload()
    let last = await unlock('000000')
    for (let i = 0; i < 4; i++) last = await unlock('111111')
    expect(last).toMatchObject({ ok: false, reason: 'wrong', triesLeft: 0 })
    expect((last as { waitMs: number }).waitMs).toBeGreaterThan(25_000)
    expect(await unlock(PIN)).toMatchObject({ ok: false, reason: 'wait' })
    expect(getState().lock).not.toBe('open')
  })

  it('counts tries sent at the same moment (several tabs) one by one', async () => {
    await setupPin(PIN)
    reload()
    await Promise.all(['000001', '000002', '000003'].map((p) => unlock(p)))
    expect(JSON.parse(disk.get(TRIES_KEY)!).fails).toBe(3)
  })

  it('after "Lock now", only the PIN of this session lifts the screen, not one made for a swapped-in lock', async () => {
    await setupPin(PIN)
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
    await setupPin(PIN)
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
    await setupPin(PIN)
    disk.set(DATA_KEY, JSON.stringify({ habits: [{ id: 'x', name: 'Written by an old tab' }] }))
    reload()
    expect(await unlock(PIN)).toEqual({ ok: true })
    await savesSettledForTests()
    expect(disk.has(DATA_KEY)).toBe(false)
    expect(everything()).not.toContain('Written by an old tab')
  })
})

describe('changing the PIN', () => {
  it('needs the current PIN, keeps the data, and retires the old PIN', async () => {
    await setupPin(PIN)
    add('habits', { name: 'Read', color: 'moss', createdAt: 1, log: {} })
    await savesSettledForTests()
    expect(await changePin('000000', '135790')).toMatch(/current PIN is not right/)
    expect(await changePin(PIN, '12')).toMatch(/4 to 12 digits/)
    expect(await changePin(PIN, '135790')).toBeNull()
    reload()
    expect(await unlock(PIN)).toMatchObject({ ok: false, reason: 'wrong' })
    expect(await unlock('135790')).toEqual({ ok: true })
    expect(getState().habits.map((h) => h.name)).toEqual(['Read'])
  })

  it('makes a new data key: an old copy of the lock and the old PIN cannot open anything saved afterwards', async () => {
    await setupPin(PIN)
    const before = readVaultRecord().record!
    expect(await changePin(PIN, '135790')).toBeNull()
    add('tasks', newTask({ title: 'Written after the change' }))
    await savesSettledForTests()
    const after = readVaultRecord().record!
    expect(after.lock.salt).not.toBe(before.lock.salt)
    // the old lock, with the old PIN, against the new data
    disk.set(VAULT_KEY, JSON.stringify({ ...after, lock: before.lock }))
    reload()
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(getState().unreadable).toBe(true)
    expect(getState().tasks).toEqual([])
  })

  it('a save queued during the change goes out under the new PIN', async () => {
    await setupPin(PIN)
    const change = changePin(PIN, '135790')
    add('tasks', newTask({ title: 'Typed while changing' }))
    expect(await change).toBeNull()
    add('tasks', newTask({ title: 'Typed after' }))
    await savesSettledForTests()
    reload()
    expect(await unlock('135790')).toEqual({ ok: true })
    expect(getState().tasks.map((t) => t.title).sort()).toEqual(['Typed after', 'Typed while changing'])
  })
})
