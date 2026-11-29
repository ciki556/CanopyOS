/**
 * The five top-level tabs, routed on the URL hash (#home, #habits, ...). A tab may take a sub-view after
 * a hyphen, e.g. "#stats-training" opens the Stats tab on Training.
 */
import { useSyncExternalStore } from 'react'
import type { IconName } from '../components/Icon'

export type Route = 'home' | 'habits' | 'projects' | 'goals' | 'stats'

export const ROUTES: readonly { id: Route; icon: IconName; label: string }[] = [
  { id: 'home', icon: 'home', label: 'Home' },
  { id: 'habits', icon: 'habit', label: 'Habits' },
  { id: 'projects', icon: 'target', label: 'Projects' },
  { id: 'goals', icon: 'flag', label: 'Goals' },
  { id: 'stats', icon: 'stats', label: 'Stats' },
]

/** Splits a hash like "#stats-training" into the tab and its sub-view. Unknown tabs fall back to Home. */
export function parseHash(hash: string): { route: Route; sub: string | null } {
  const h = hash.replace(/^#/, '')
  const i = h.indexOf('-')
  const base = i < 0 ? h : h.slice(0, i)
  const known = ROUTES.some((r) => r.id === base)
  return { route: known ? (base as Route) : 'home', sub: known && i >= 0 && i < h.length - 1 ? h.slice(i + 1) : null }
}

export const getRoute = (): Route => parseHash(window.location.hash).route
export const getSubRoute = (): string | null => parseHash(window.location.hash).sub

const subscribe = (l: () => void): (() => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}

export const useRoute = (): Route => useSyncExternalStore(subscribe, getRoute, () => 'home' as Route)
export const useSubRoute = (): string | null => useSyncExternalStore(subscribe, getSubRoute, () => null)

export const go = (route: Route): void => {
  window.location.hash = route
}

/** Drops the sub-view from the address (e.g. after the user picked another sub-tab by hand). */
export function clearSubRoute(): void {
  const { route, sub } = parseHash(window.location.hash)
  if (!sub) return
  window.history.replaceState(null, '', `#${route}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
