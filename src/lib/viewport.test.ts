import { describe, expect, it } from 'vitest'
import { standaloneHeight } from './viewport'

const iphone = { standalone: true, innerHeight: 797, screenWidth: 390, screenHeight: 844, landscape: false }

describe('fitting the installed app to the screen', () => {
  it('fills the whole screen when iOS reports a height short by the status bar', () => {
    expect(standaloneHeight(iphone)).toBe(844)
  })

  it('leaves the height alone in a browser tab, when it is already right, or when the gap is not a status bar', () => {
    expect(standaloneHeight({ ...iphone, standalone: false })).toBeNull()
    expect(standaloneHeight({ ...iphone, innerHeight: 844 })).toBeNull()
    expect(standaloneHeight({ ...iphone, innerHeight: 500 })).toBeNull() // e.g. iPad split view
  })

  it('uses the short side of the screen in landscape', () => {
    expect(standaloneHeight({ ...iphone, landscape: true, innerHeight: 370 })).toBe(390)
  })
})
