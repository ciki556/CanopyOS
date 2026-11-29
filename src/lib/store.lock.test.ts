/** The PIN lock end to end, against a stand-in for the browser's storage. */
import { beforeEach, describe, expect, it } from 'vitest'
import { TRIES_KEY } from './lock/attempts'
import { LOCK_KEY, VAULT_KEY } from './lock/vault'
import { newTask } from './selectors'
import { DATA_KEY } from './storage/local'
import { add, changePin, getState, resetForTests, savesSettledForTests, setupPin, unlock } from './store'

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

beforeEach(() => {
  disk.clear()
  resetForTests()
})

describe('setting a PIN', () => {
  it('rejects PINs that are not 4 to 12 digits', async () => {
    expect(await setupPin('12')).toMatch(/4 to 12 digits/)
    expect(disk.has(LOCK_KEY)).toBe(false)
  })

  it('encrypts data saved before the lock existed and removes the unencrypted copy', async () => {
    disk.set(DATA_KEY, JSON.stringify({ tasks: [{ id: 't1', title: 'Reply to landlord', status: 'todo' }] }))
    expect(await setupPin(PIN)).toBeNull()
    expect(getState()).toMatchObject({ lock: 'open', ready: true })
    expect(getState().tasks.map((t) => t.title)).toEqual(['Reply to landlord'])
    expect(disk.has(DATA_KEY)).toBe(false)
    expect(disk.has(VAULT_KEY) && disk.has(LOCK_KEY)).toBe(true)
    const everything = [...disk.values()].join(' ')
    expect(everything).not.toContain('landlord')
    expect(everything).not.toContain(PIN)
  })

  it('refuses to set a second PIN over an existing one', async () => {
    await setupPin(PIN)
    expect(await setupPin('135790')).toMatch(/already set/)
  })
})

describe('unlocking', () => {
  it('brings back what was saved, including changes made after setup', async () => {
    await setupPin(PIN)
    add('tasks', newTask({ title: 'Book dentist' }))
    await savesSettledForTests()
    expect([...disk.values()].join(' ')).not.toContain('dentist')
    reload()
    expect(getState().tasks).toEqual([])
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(getState().tasks.map((t) => t.title)).toEqual(['Book dentist'])
    expect(getState().lock).toBe('open')
  })

  it('a wrong PIN opens nothing and uses up a try', async () => {
    await setupPin(PIN)
    reload()
    expect(await unlock('000000')).toEqual({ ok: false, reason: 'wrong', waitMs: 0, triesLeft: 3 })
    expect(getState().tasks).toEqual([])
    expect(getState().lock).not.toBe('open')
    expect(await unlock(PIN)).toEqual({ ok: true })
    expect(disk.get(TRIES_KEY)).toBe(JSON.stringify({ fails: 0, until: 0 }))
  })

  it('makes you wait after five wrong tries, even with the right PIN', async () => {
    await setupPin(PIN)
    reload()
    let last = await unlock('000000')
    for (let i = 0; i < 4; i++) last = await unlock('111111')
    expect(last).toMatchObject({ ok: false, reason: 'wrong' })
    expect((last as { waitMs: number }).waitMs).toBeGreaterThan(25_000)
    expect(await unlock(PIN)).toMatchObject({ ok: false, reason: 'wait' })
    expect(getState().lock).not.toBe('open')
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
})
