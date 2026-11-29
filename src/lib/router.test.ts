import { describe, expect, it } from 'vitest'
import { parseHash } from './router'

describe('parseHash', () => {
  it('reads the tab', () => {
    expect(parseHash('#habits')).toEqual({ route: 'habits', sub: null })
    expect(parseHash('')).toEqual({ route: 'home', sub: null })
  })

  it('reads a sub-view after a hyphen', () => {
    expect(parseHash('#stats-training')).toEqual({ route: 'stats', sub: 'training' })
    expect(parseHash('#stats-')).toEqual({ route: 'stats', sub: null })
  })

  it('falls back to Home for anything unknown', () => {
    expect(parseHash('#nope')).toEqual({ route: 'home', sub: null })
    expect(parseHash('#nope-training')).toEqual({ route: 'home', sub: null })
  })
})
