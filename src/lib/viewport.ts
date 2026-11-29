/**
 * Full-screen fit for the app installed on an iPhone home screen.
 *
 * Installed with a see-through status bar, iOS lays the page out from the very top of the screen but
 * reports a height that is short by the status bar's height, which leaves an empty band at the bottom.
 * Here the real height is worked out and handed to CSS as --app-h (see base.css). Nothing changes in a
 * normal browser tab, on Android, or when iOS reports the right height.
 */

export interface ViewportFacts {
  /** iOS sets navigator.standalone when the app was opened from the home screen */
  standalone: boolean
  innerHeight: number
  screenWidth: number
  screenHeight: number
  landscape: boolean
}

/** The largest gap that can only be the status bar (anything bigger is e.g. iPad split view). */
const MAX_STATUS_BAR = 80

/** The height the app should fill, or null to leave it to the browser. */
export function standaloneHeight(f: ViewportFacts): number | null {
  if (!f.standalone) return null
  const full = f.landscape ? Math.min(f.screenWidth, f.screenHeight) : Math.max(f.screenWidth, f.screenHeight)
  const gap = full - f.innerHeight
  return gap > 0 && gap <= MAX_STATUS_BAR ? full : null
}

function apply(): void {
  const h = standaloneHeight({
    standalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    innerHeight: window.innerHeight,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    landscape: window.matchMedia('(orientation: landscape)').matches,
  })
  const root = document.documentElement.style
  if (h) root.setProperty('--app-h', `${h}px`)
  else root.removeProperty('--app-h')
}

/** The phone's status bar sits over the top of the page; once the page scrolls, a band behind it keeps it readable. */
function watchScroll(): void {
  const scroller = document.getElementById('root')
  if (!scroller) return
  const update = () => document.documentElement.classList.toggle('scrolled', scroller.scrollTop > 4)
  scroller.addEventListener('scroll', update, { passive: true })
  update()
}

export function fitViewport(): void {
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', apply)
  watchScroll()
}
