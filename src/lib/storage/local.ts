/** Browser storage: the whole data snapshot under one key, plus small JSON helpers. */

export const DATA_KEY = 'canopy-os:data'
/** Where a saved snapshot is parked when it can no longer be read, so it is not overwritten. */
export const UNREADABLE_KEY = 'canopy-os:data:unreadable'

export function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

/** Returns false when the browser refused the write (storage full, blocked, or a private window). */
export function lsSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export interface LoadedLocal {
  data: Record<string, unknown> | null
  /** saved data existed but was not valid; a copy was kept under UNREADABLE_KEY */
  unreadable: boolean
}

export function parseSnapshot(raw: string | null): Record<string, unknown> | null {
  if (raw == null) return null
  try {
    const v: unknown = JSON.parse(raw)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function loadLocal(): LoadedLocal {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(DATA_KEY)
  } catch {
    return { data: null, unreadable: false }
  }
  const data = parseSnapshot(raw)
  if (raw != null && !data) {
    try {
      localStorage.setItem(UNREADABLE_KEY, raw)
    } catch {
      /* nothing more we can do */
    }
    return { data: null, unreadable: true }
  }
  return { data, unreadable: false }
}

export const saveLocal = (data: object): boolean => lsSet(DATA_KEY, data)
