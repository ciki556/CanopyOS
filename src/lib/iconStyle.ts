/**
 * Icon style: how thick the icons' lines are. Rounded Bold is the default; Soft Line is the thin version of the
 * same shapes. The weights live in CSS (--icon-bold and --icon-line in base.css) and every icon draws with
 * --icon-stroke, which <html data-icons="line"> switches to the thin one. Like the colour scheme, the choice is a
 * small, non-personal setting kept on this device (unencrypted) and applied by public/theme-boot.js before the
 * page first paints.
 */
import { useSyncExternalStore } from 'react'
import type { IconName } from '../components/Icon'

export type IconStyle = {
  id: string
  name: string
  mood: string
  /** the class that draws the preview in Settings at this weight */
  weight: 'bold' | 'line'
}

export const ICON_STYLES: readonly IconStyle[] = [
  { id: 'bold', name: 'Rounded Bold', mood: 'Thick, soft lines that read at a glance.', weight: 'bold' },
  { id: 'line', name: 'Soft Line', mood: 'The same shapes in a light, thin line.', weight: 'line' },
]

/** The icons shown in each style's preview card. */
export const ICON_PREVIEW: readonly IconName[] = ['home', 'habit', 'gear']

export const ICONS_KEY = 'canopy-os:icons'
export const DEFAULT_ICONS = 'bold'

const known = (id: string | null): id is string => !!id && ICON_STYLES.some((s) => s.id === id)

/** The icon style chosen on this device, or the default. */
export function storedIconStyle(): string {
  try {
    const id = localStorage.getItem(ICONS_KEY)
    return known(id) ? id : DEFAULT_ICONS
  } catch {
    return DEFAULT_ICONS
  }
}

/** Shows an icon style: sets the attribute the CSS keys on (none for the default). */
export function applyIconStyle(id: string): void {
  const root = document.documentElement
  if (id === DEFAULT_ICONS || !known(id)) root.removeAttribute('data-icons')
  else root.setAttribute('data-icons', id)
  for (const fn of listeners) fn()
}

/** Remembers an icon style on this device and shows it. */
export function setIconStyle(id: string): void {
  if (!known(id)) return
  try {
    if (id === DEFAULT_ICONS) localStorage.removeItem(ICONS_KEY)
    else localStorage.setItem(ICONS_KEY, id)
  } catch {
    // Storage blocked (private mode): the style still applies until the app is closed.
  }
  applyIconStyle(id)
}

const listeners = new Set<() => void>()
const current = (): string => document.documentElement.getAttribute('data-icons') ?? DEFAULT_ICONS

/** The icon style being shown, for the picker in Settings. */
export function useIconStyle(): string {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    current,
    () => DEFAULT_ICONS,
  )
}
