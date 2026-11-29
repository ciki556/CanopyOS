import { useEffect } from 'react'
import { lockNow } from '../store'

/** After this long in the background (another app, another tab, screen off) the PIN is asked for again. */
export const LOCK_AFTER_HIDDEN_MS = 30_000

/** Locks the app when it comes back from the background. Opening it fresh always starts locked anyway. */
export function useAutoLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    let hiddenAt = document.hidden ? Date.now() : 0
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
        return
      }
      if (hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER_HIDDEN_MS) lockNow()
      hiddenAt = 0
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [active])
}
