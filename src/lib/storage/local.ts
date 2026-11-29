/** Browser storage: the whole data snapshot under one key, plus small JSON helpers. */

const DATA_KEY = 'canopy-os:data'

export function lsGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

export function lsSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private window or storage full: the app keeps working for this visit */
  }
}

export const loadLocal = (): Record<string, unknown> | null => lsGet<Record<string, unknown>>(DATA_KEY)

export const saveLocal = (data: object): void => lsSet(DATA_KEY, data)
