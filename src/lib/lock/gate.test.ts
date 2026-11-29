import { afterEach, describe, expect, it } from 'vitest'
import { fromBase64 } from './crypto'
import { builtInGate, gateMatches, makeGate, setGateForTests } from './gate'

afterEach(() => setGateForTests(builtInGate()))

describe("the app's PIN", () => {
  it('is stored only as a strong one-way fingerprint', () => {
    const g = builtInGate()
    expect(g.iterations).toBeGreaterThanOrEqual(600_000)
    expect(fromBase64(g.salt)).toHaveLength(16)
    expect(fromBase64(g.hash)).toHaveLength(32)
  })

  it('accepts exactly the PIN the fingerprint was made from', async () => {
    setGateForTests(await makeGate('246810', 1000))
    expect(await gateMatches('246810')).toBe(true)
    for (const wrong of ['246811', '24681', '2468100', '', '000000']) expect(await gateMatches(wrong)).toBe(false)
  })

  it('does not accept common PINs', async () => {
    for (const common of ['0000', '1234', '123456', '000000', '111111', '654321']) expect(await gateMatches(common)).toBe(false)
  }, 60_000)
})
