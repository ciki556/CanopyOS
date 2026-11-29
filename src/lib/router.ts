/** The five top-level tabs, routed on the URL hash (#home, #habits, ...). */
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

export const getRoute = (): Route => {
  const h = window.location.hash.replace('#', '')
  return ROUTES.some((r) => r.id === h) ? (h as Route) : 'home'
}

const subscribe = (l: () => void): (() => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}

export const useRoute = (): Route => useSyncExternalStore(subscribe, getRoute, () => 'home' as Route)

export const go = (route: Route): void => {
  window.location.hash = route
}
