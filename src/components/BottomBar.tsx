import { ROUTES, type Route } from '../lib/router'
import { Icon } from './Icon'

/** The floating bottom bar. The current tab is a wider pill with its name; the others are icons. */
export function BottomBar({ route }: { route: Route }) {
  return (
    <nav className="dock" aria-label="Sections">
      <div className="dock-in">
        {ROUTES.map((r) => {
          const on = r.id === route
          return (
            <a key={r.id} href={`#${r.id}`} className={'dock-item' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined} aria-label={r.label} title={r.label}>
              <Icon n={r.icon} s={22} />
              <span className="dock-label">{r.label}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}
