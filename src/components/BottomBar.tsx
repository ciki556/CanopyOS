import { ROUTES, type Route } from '../lib/router'
import { Icon } from './Icon'

/** Left to right, Home first. */
export const DOCK_ORDER: readonly Route[] = ['home', 'habits', 'projects', 'goals', 'stats']

/**
 * The bottom bar: a floating glass capsule with the five sections. The open one is a light pill showing
 * its icon and name; the others are round glass buttons (their names are their accessible names).
 */
export function BottomBar({ route }: { route: Route }) {
  return (
    <nav className="dock" aria-label="Sections">
      <div className="dock-in">
        {DOCK_ORDER.map((id) => {
          const r = ROUTES.find((x) => x.id === id)!
          const on = r.id === route
          return (
            <a
              key={r.id}
              href={`#${r.id}`}
              className={'dock-item' + (on ? ' on' : '')}
              aria-current={on ? 'page' : undefined}
              aria-label={r.label}
              title={r.label}
            >
              <Icon n={r.icon} s={22} />
              <span className="dock-label" aria-hidden="true">
                {r.label}
              </span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}
