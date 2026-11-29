import type { DeepPartial } from './types'

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Merge like the database does: nested objects merge, everything else (arrays included) replaces. */
export function merge<T>(a: T, p: DeepPartial<T>): T {
  const out = { ...a } as Record<string, unknown>
  const src = a as Record<string, unknown>
  for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
    out[k] = isObj(v) && isObj(src[k]) ? merge(src[k], v as never) : v
  }
  return out as T
}
