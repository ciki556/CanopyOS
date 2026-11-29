import { useEffect } from 'react'
import { lockNow } from '../store'

/**
 * The app is locked every time it is opened from scratch: the key that decrypts the data is only ever in
 * memory, so a fresh start has nothing to open with until the PIN is entered. Switching to another app and
 * back does not lock it (use "Lock now" for that).
 *
 * The one case that looks like a fresh start but is not is the browser restoring the page from its
 * back/forward cache with everything still in memory; that locks too.
 */
export function useAutoLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) lockNow()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [active])
}
