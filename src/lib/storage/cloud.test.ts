import { describe, expect, it } from 'vitest'
import type { CloudDb, CloudHandlers } from './cloud'
import { createCloudAdapter, overlayRows } from './cloud'

describe('overlayRows', () => {
  const rows = [
    { id: 'a', n: 1, log: { mon: 1 } },
    { id: 'b', n: 2 },
  ]

  it('returns the server rows when nothing is pending', () => {
    expect(overlayRows('quests', rows, new Map())).toEqual(rows)
  })

  it('lays pending patches, sets and deletes over the server rows', () => {
    const pending = new Map([
      ['quests/a', [{ kind: 'patch' as const, data: { log: { tue: 1 } } }, { kind: 'patch' as const, data: { n: 5 } }]],
      ['quests/b', [{ kind: 'delete' as const }]],
      ['quests/c', [{ kind: 'set' as const, data: { n: 9 } }]],
      ['habits/a', [{ kind: 'delete' as const }]], // another collection: ignored
    ])
    expect(overlayRows('quests', rows, pending)).toEqual([
      { id: 'a', n: 5, log: { mon: 1, tue: 1 } },
      { id: 'c', n: 9 },
    ])
  })

  it('does not change the rows it was given', () => {
    overlayRows('quests', rows, new Map([['quests/a', [{ kind: 'patch' as const, data: { n: 7 } }]]]))
    expect(rows[0].n).toBe(1)
  })
})

/** A tiny stand-in for the artifact database: writes resolve when the test says so. */
function fakeDb() {
  const colListeners = new Map<string, (s: { docs: { id: string; exists: boolean; data(): Record<string, unknown> }[]; metadata: { fromCache: boolean } }) => void>()
  const waiting: { path: string; kind: string; data?: object; resolve: () => void; reject: (e: unknown) => void }[] = []
  const write = (path: string, kind: string, data?: object) => new Promise<void>((resolve, reject) => waiting.push({ path, kind, data, resolve, reject }))
  const db: CloudDb = {
    doc: (path) => ({ set: (d) => write(path, 'set', d), update: (d) => write(path, 'update', d), delete: () => write(path, 'delete'), onSnapshot: () => () => {} }),
    collection: (col) => ({
      doc: (id) => ({ set: (d) => write(`${col}/${id}`, 'set', d), update: (d) => write(`${col}/${id}`, 'update', d), delete: () => write(`${col}/${id}`, 'delete'), onSnapshot: () => () => {} }),
      onSnapshot: (next) => {
        colListeners.set(col, next)
        return () => {}
      },
    }),
  }
  const push = (col: string, rows: Record<string, unknown>[]) =>
    colListeners.get(col)!({ docs: rows.map((r) => ({ id: r.id as string, exists: true, data: () => r })), metadata: { fromCache: false } })
  return { db, waiting, push }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('cloud adapter', () => {
  const setup = () => {
    const { db, waiting, push } = fakeDb()
    const seen: Record<string, Record<string, unknown>[]> = {}
    const errors: (string | undefined)[] = []
    const handlers: CloudHandlers = {
      onRows: (col, rows) => (seen[col] = rows),
      onDoc: () => {},
      onReady: () => {},
      onFresh: () => {},
      onSlow: () => {},
      onFail: () => {},
      onWriteError: (code) => errors.push(code),
    }
    const adapter = createCloudAdapter(db, handlers)
    return { adapter, waiting, push, seen, errors }
  }

  it('sends one write at a time per document, in order', async () => {
    const { adapter, waiting } = setup()
    adapter.patchRow('quests', 'q', { log: { mon: 1 } })
    adapter.patchRow('quests', 'q', { log: { mon: 2 } })
    adapter.patchRow('habits', 'h', { name: 'x' })
    await tick()
    expect(waiting.map((w) => w.path)).toEqual(['quests/q', 'habits/h'])
    waiting[0].resolve()
    await tick()
    expect(waiting.map((w) => w.path)).toEqual(['quests/q', 'habits/h', 'quests/q'])
    expect(waiting[2].data).toEqual({ log: { mon: 2 } })
  })

  it('a snapshot that arrives while a later write is still queued does not undo it', async () => {
    const { adapter, waiting, push, seen } = setup()
    push('quests', [{ id: 'q', log: { mon: 0 } }])
    adapter.patchRow('quests', 'q', { log: { mon: 1 } }) // in flight
    adapter.patchRow('quests', 'q', { log: { mon: 2 } }) // queued behind it
    await tick()
    waiting[0].resolve()
    // the server confirms only the first write
    push('quests', [{ id: 'q', log: { mon: 1 } }])
    expect(seen.quests).toEqual([{ id: 'q', log: { mon: 2 } }])
  })

  it('a refused write is reported and the stored value is shown again', async () => {
    const { adapter, waiting, push, seen, errors } = setup()
    push('quests', [{ id: 'q', log: { mon: 1 } }])
    adapter.patchRow('quests', 'q', { log: { mon: 5 } })
    push('quests', [{ id: 'q', log: { mon: 1 } }])
    expect(seen.quests).toEqual([{ id: 'q', log: { mon: 5 } }])
    await tick()
    waiting[0].reject({ code: 'invalid_argument' })
    await tick()
    expect(errors).toEqual(['invalid_argument'])
    expect(seen.quests).toEqual([{ id: 'q', log: { mon: 1 } }])
  })
})
