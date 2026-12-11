/**
 * Colour schemes. Each one is a set of CSS variables in src/styles/themes.css, switched on with
 * <html data-scheme="...">; the default (graphite) is the set in base.css itself and has no attribute. (Not data-theme: the Claude artifact viewer
 * writes its own light/dark value into that one after the page loads.) The choice is a small,
 * non-personal setting kept on this device (unencrypted, like the timer lengths) and applied by
 * public/theme-boot.js before the page first paints, so a fresh start never flashes the default colours.
 */
import { useSyncExternalStore } from 'react'
import { THEMES, type Theme } from './themes'

export { THEMES, type Theme }

export const THEME_KEY = 'canopy-os:theme'
export const DEFAULT_THEME = 'graphite'

const known = (id: string | null): id is string => !!id && THEMES.some((t) => t.id === id)

/** The scheme chosen on this device, or the default. */
export function storedTheme(): string {
  try {
    const id = localStorage.getItem(THEME_KEY)
    return known(id) ? id : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

/**
 * Shows a scheme: sets the attribute the CSS keys on, then points the browser's theme colour (the phone's
 * status bar and the browser bar) at the scheme's top colour.
 */
export function applyTheme(id: string): void {
  const root = document.documentElement
  if (id === DEFAULT_THEME || !known(id)) root.removeAttribute('data-scheme')
  else root.setAttribute('data-scheme', id)
  const top = getComputedStyle(root).getPropertyValue('--top').trim()
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta && top) meta.content = top
  for (const fn of listeners) fn()
}

/** Remembers a scheme on this device and shows it. */
export function setTheme(id: string): void {
  if (!known(id)) return
  try {
    if (id === DEFAULT_THEME) localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, id)
  } catch {
    // Storage blocked (private mode): the scheme still applies until the app is closed.
  }
  applyTheme(id)
}

const listeners = new Set<() => void>()
const current = (): string => document.documentElement.getAttribute('data-scheme') ?? DEFAULT_THEME

/** The scheme being shown, for the picker in Settings. */
export function useTheme(): string {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    current,
    () => DEFAULT_THEME,
  )
}
