import { beforeEach, describe, expect, it } from 'vitest'
import { newTask } from './selectors'
import { add, clearExamples, exportData, getState, hasExamples, importData, merge, patch, remove, resetForTests, setAdapterForTests, setDoc } from './store'

beforeEach(() => resetForTests())

describe('merge', () => {
  it('merges nested objects and replaces arrays and scalars', () => {
    const a: { name: string; log: Record<string, number>; tags: string[] } = { name: 'x', log: { a: 1, b: 1 }, tags: ['p', 'q'] }
    expect(merge(a, { log: { b: 0, c: 1 }, tags: ['r'] })).toEqual({ name: 'x', log: { a: 1, b: 0, c: 1 }, tags: ['r'] })
    expect(a.log).toEqual({ a: 1, b: 1 })
  })
})

describe('rows', () => {
  it('adds, patches and removes without mutating earlier snapshots', () => {
    const id = add('habits', { name: 'Read', color: 'moss', createdAt: 1, log: {} })
    const before = getState()
    patch('habits', id, { log: { '2026-11-29': 1 } })
    expect(before.habits[0].log).toEqual({})
    expect(getState().habits[0].log).toEqual({ '2026-11-29': 1 })
    patch('habits', id, { log: { '2026-11-30': 1 } })
    expect(getState().habits[0].log).toEqual({ '2026-11-29': 1, '2026-11-30': 1 })
    remove('habits', id)
    expect(getState().habits).toEqual([])
  })
})

describe('example data', () => {
  it('is detected and cleared, leaving real data alone', () => {
    add('tasks', { ...newTask({ title: 'mine' }) })
    add('tasks', { ...newTask({ title: 'sample' }), example: true })
    setDoc('focus', { days: { '2026-11-28': { n: 2, min: 50, ex: 1 }, '2026-11-29': { n: 1, min: 25 } } })
    setDoc('wheel', { scores: { health: 6 }, example: true })
    expect(hasExamples()).toBe(true)
    clearExamples()
    const s = getState()
    expect(s.tasks.map((t) => t.title)).toEqual(['mine'])
    expect(Object.keys(s.focus.days)).toEqual(['2026-11-29'])
    expect(s.wheel.scores).toEqual({})
    expect(hasExamples()).toBe(false)
  })
})

describe('backup', () => {
  it('round-trips everything through export and import', () => {
    add('habits', { name: 'Read', color: 'sky', createdAt: 5, log: { '2026-11-29': 1 } })
    add('tasks', { ...newTask({ title: 'Ship' }) })
    setDoc('wheel', { scores: { mind: 7 }, updated: '2026-11-29' })
    const before = getState()
    const file = exportData()
    resetForTests()
    expect(importData(file)).toBeNull()
    const after = getState()
    expect(after.habits).toEqual(before.habits)
    expect(after.tasks).toEqual(before.tasks)
    expect(after.wheel).toEqual(before.wheel)
  })

  it('rejects files that are not backups and changes nothing', () => {
    add('habits', { name: 'Keep me', color: 'moss', createdAt: 1, log: {} })
    expect(importData('not json')).toMatch(/not a Harmony OS backup/)
    expect(importData('{"kind":"something-else","data":{}}')).toMatch(/not a Harmony OS backup/)
    expect(getState().habits).toHaveLength(1)
  })
})

describe('importing a backup into storage', () => {
  it('writes the backup rows first and removes the others afterwards', () => {
    add('habits', { name: 'Old', color: 'moss', createdAt: 1, log: {} })
    const oldId = getState().habits[0].id
    const file = JSON.stringify({ kind: 'canopy-os-backup', version: 1, data: { habits: [{ id: 'new1', name: 'New', color: 'sky', createdAt: 2, log: {} }] } })
    const calls: string[] = []
    setAdapterForTests({
      setRow: (col, id) => calls.push(`set ${col}/${id}`),
      patchRow: () => calls.push('patch'),
      removeRow: (col, id) => calls.push(`remove ${col}/${id}`),
      setDoc: (name) => calls.push(`doc ${name}`),
    })
    expect(importData(file)).toBeNull()
    expect(calls.slice(0, 2)).toEqual(['set habits/new1', `remove habits/${oldId}`])
    expect(getState().habits.map((h) => h.name)).toEqual(['New'])
  })

  it('refuses a backup from a newer version and repairs damaged rows', () => {
    expect(importData(JSON.stringify({ kind: 'canopy-os-backup', version: 99, data: {} }))).toMatch(/newer version/)
    const file = JSON.stringify({ kind: 'canopy-os-backup', version: 1, data: { tasks: [{ id: 't', title: 'Ship', status: 'nope' }, 'junk'], quests: [{ id: 'q', stat: 'dis', log: { bad: 'x' } }] } })
    expect(importData(file)).toBeNull()
    expect(getState().tasks).toHaveLength(1)
    expect(getState().tasks[0]).toMatchObject({ status: 'todo', tags: [], blockedBy: [] })
    expect(getState().quests[0].log).toEqual({})
  })
})
