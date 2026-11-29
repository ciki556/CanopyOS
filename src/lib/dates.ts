/** Date helpers. Days are stored as local "YYYY-MM-DD" strings; weeks start on Monday. */

export const pad = (n: number): string => String(n).padStart(2, '0')

export const ymd = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Parses "YYYY-MM-DD" at local noon, which keeps day arithmetic safe across DST changes. */
export const parseYmd = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export const today = (): string => ymd(new Date())

export const addDaysYmd = (s: string, n: number): string => ymd(addDays(parseYmd(s), n))

/** Monday of the week containing `d`, at local noon. */
export const startOfWeek = (d: Date): Date => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)
  return addDays(x, -((x.getDay() + 6) % 7))
}

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const
export const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
export const QUARTER_NAMES = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'] as const

/** "Nov 29", with the year added when it is not the current one. */
export const fmtDay = (s: string): string => {
  const d = parseYmd(s)
  const year = d.getFullYear() !== new Date().getFullYear() ? `, ${d.getFullYear()}` : ''
  return `${MON[d.getMonth()]} ${d.getDate()}${year}`
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export const daysBetween = (a: string, b: string): number =>
  Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5)

export const quarterNow = (): 1 | 2 | 3 | 4 => (Math.floor(new Date().getMonth() / 3) + 1) as 1 | 2 | 3 | 4

/** mm:ss for a number of seconds. */
export const clockText = (s: number): string => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
