import { useEffect } from 'react'
import { lockNow } from '../store'

/** After this long in the background (another app, another tab, screen off) the PIN is asked for again. */
export const LOCK_AFTER_HIDDEN_MS = 30_000

/**
 * Should the app lock on coming back? Both clocks are checked: the wall clock (which keeps running while a
 * phone sleeps) and the monotonic clock (which cannot be wound back in the settings). A wall clock that went
 * backwards always locks, so setting the time back cannot be used to skip the PIN.
 */
export function shouldLock(wallElapsed: number, monotonicElapsed: number, after: number = LOCK_AFTER_HIDDEN_MS): boolean {
  return wallElapsed < 0 || wallElapsed >= after || monotonicElapsed >= after
}

/**
 * Locks the app once it has been in the background for 30 seconds. Opening it fresh always starts locked
 * anyway. A timer also locks it while it is still in the background, so the lock screen is already in place
 * (and in the phone's app-switcher picture) when it comes back.
 */
export function useAutoLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    let wallAt = 0
    let monoAt = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const hide = () => {
      wallAt = Date.now()
      monoAt = performance.now()
      clearTimeout(timer)
      timer = setTimeout(lockNow, LOCK_AFTER_HIDDEN_MS)
    }
    const show = () => {
      clearTimeout(timer)
      if (wallAt && shouldLock(Date.now() - wallAt, performance.now() - monoAt)) lockNow()
      wallAt = 0
    }
    const onVisibility = () => (document.hidden ? hide() : show())
    // Restored from the back/forward cache: treat it as opening the app again.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) lockNow()
    }
    if (document.hidden) hide()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [active])
}
