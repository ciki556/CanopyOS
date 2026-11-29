import type { ReactNode } from 'react'
import { useStore } from '../lib/store'

/** A bordered block with a letter-spaced label, the basic building block of every view. */
export function Panel({ label, aside, className, children }: { label: string; aside?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <section className={'panel' + (className ? ' ' + className : '')}>
      <div className="label">
        <span>{label}</span>
        {aside != null && aside !== false ? <span className="aside">{aside}</span> : null}
      </div>
      {children}
    </section>
  )
}

/** Empty-state text. While saved data is still loading it says so instead. */
export function Empty({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  const { ready } = useStore()
  return (
    <p className="empty" style={style}>
      {ready ? children : 'Loading your saved data…'}
    </p>
  )
}

export function Pill({ tone, dot, children }: { tone: string; dot?: boolean; children: ReactNode }) {
  return <span className={`pill t-${tone}${dot ? ' dot' : ''}`}>{children}</span>
}
