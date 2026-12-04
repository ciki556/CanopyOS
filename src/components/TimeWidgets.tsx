/** Small time widgets for Home: an analog clock and how much of the year, month, week and day has gone. */
import { useEffect, useState } from 'react'
import { addDays, MON, pad, startOfWeek, WEEKDAYS } from '../lib/dates'

function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** Colours come from the scheme's CSS variables (set through style, as SVG attributes cannot read them). */
const INK = 'var(--fg)'
const rad = (deg: number): number => (deg * Math.PI) / 180

function Hand({ deg, len, w, col }: { deg: number; len: number; w: number; col: string }) {
  return <line x1={80} y1={80} x2={80 + len * Math.sin(rad(deg))} y2={80 - len * Math.cos(rad(deg))} style={{ stroke: col }} strokeWidth={w} strokeLinecap="round" />
}

export function Clock() {
  const now = useNow(1000)
  const s = now.getSeconds()
  const m = now.getMinutes() + s / 60
  const h = (now.getHours() % 12) + m / 60
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  return (
    <div className="clock">
      <svg viewBox="0 0 160 160" role="img" aria-label={`Clock showing ${hhmm}`}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = rad(i * 30)
          const r1 = i % 3 === 0 ? 62 : 67
          const r2 = 73
          return (
            <line
              key={i}
              x1={80 + r1 * Math.sin(a)}
              y1={80 - r1 * Math.cos(a)}
              x2={80 + r2 * Math.sin(a)}
              y2={80 - r2 * Math.cos(a)}
              style={{ stroke: INK }}
              strokeWidth={i % 3 === 0 ? 2 : 1.3}
              strokeLinecap="round"
            />
          )
        })}
        <Hand deg={h * 30} len={34} w={2.4} col={INK} />
        <Hand deg={m * 6} len={52} w={1.8} col={INK} />
        <Hand deg={s * 6} len={58} w={1} col="var(--accent)" />
        {/* Drawn after the hands: the CSS gives the text a halo, so the hands pass behind it. */}
        <text x={80} y={104} textAnchor="middle" style={{ fill: INK, font: '700 13px var(--f-body)' }}>
          {`${hhmm}:${pad(s)}`}
        </text>
        <text x={80} y={119} textAnchor="middle" style={{ fill: 'var(--fg-2)', font: '11px var(--f-body)' }}>
          {`${WEEKDAYS[now.getDay()].slice(0, 3)} ${MON[now.getMonth()]} ${now.getDate()}`}
        </text>
        <circle cx={80} cy={80} r={2.6} style={{ fill: INK }} />
      </svg>
    </div>
  )
}

export function TimeBars() {
  const now = useNow(30000)
  const y = now.getFullYear()
  const frac = (a: Date, b: Date): number => Math.max(0, Math.min(1, (now.getTime() - a.getTime()) / (b.getTime() - a.getTime())))
  const ws = startOfWeek(now)
  ws.setHours(0, 0, 0, 0)
  const rows: [string, number][] = [
    ['Year', frac(new Date(y, 0, 1), new Date(y + 1, 0, 1))],
    ['Month', frac(new Date(y, now.getMonth(), 1), new Date(y, now.getMonth() + 1, 1))],
    ['Week', frac(ws, addDays(ws, 7))],
    ['Day', (now.getHours() * 60 + now.getMinutes()) / 1440],
  ]
  return (
    <div className="batts">
      {rows.map(([name, part]) => {
        const pc = Math.round(part * 100)
        return (
          <div key={name} className="batt">
            <div className="cell" role="img" aria-label={`${name} ${pc}% gone`}>
              <i style={{ width: `${pc}%` }} />
            </div>
            <span>
              {name}: <span className="num">{pc}%</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
