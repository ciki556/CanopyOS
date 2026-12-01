import { ROUTES, type Route } from '../lib/router'
import { Icon } from './Icon'

/** Left to right; Home is the raised button in the middle. */
const ORDER: Route[] = ['habits', 'projects', 'home', 'goals', 'stats']

/** The bottom bar: four tabs and Home as a raised green circle in the middle. */
export function BottomBar({ route }: { route: Route }) {
  return (
    <nav className="dock" aria-label="Sections">
      <div className="dock-in">
        {ORDER.map((id) => {
          const r = ROUTES.find((x) => x.id === id)!
          const on = r.id === route
          const home = r.id === 'home'
          return (
            <a
              key={r.id}
              href={`#${r.id}`}
              className={'dock-item' + (home ? ' home' : '') + (on ? ' on' : '')}
              aria-current={on ? 'page' : undefined}
              aria-label={r.label}
              title={r.label}
            >
              <Icon n={r.icon} s={home ? 26 : 23} />
              <span className="dock-label">{r.label}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}
