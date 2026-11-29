/**
 * "Minimal chrome": a view can ask the shell to hide the banner, side rail and footer so one thing
 * fills the screen (used by the Stat Check quiz).
 */
import { useEffect, useSyncExternalStore } from 'react'

let minimal = false
const listeners = new Set<() => void>()
const set = (v: boolean): void => {
  if (minimal === v) return
  minimal = v
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Read by the shell. */
export const useIsMinimalChrome = (): boolean => useSyncExternalStore(subscribe, () => minimal, () => false)

/** Call from a view: while `active` is true and the view is mounted, the shell hides its chrome. */
export function useMinimalChrome(active: boolean): void {
  useEffect(() => {
    set(active)
    return () => set(false)
  }, [active])
}
