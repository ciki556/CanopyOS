/**
 * Small helpers for phones: no zooming, and the app installed on the home screen.
 *
 * The full-height fix itself is CSS (see base.css, "Installed app"): current iOS starts an installed app
 * that draws under the status bar with a screen one status bar too short, and only corrects it once the
 * page is at least as tall as the screen. Making the page exactly screen-tall there does that.
 */

/** Marks the page as running as an installed app on iOS (for browsers that do not report display-mode). */
function markStandalone(): void {
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) document.documentElement.classList.add('standalone')
}

/**
 * Marks the page as scrolled (html.scrolled) once the screen's header, with its round buttons, has gone up
 * behind the status bar. The fade behind the status bar (base.css, body::before) shows only then, so it never
 * lies over the header's buttons while they are on screen.
 */
function watchScroll(): void {
  const scroller = document.getElementById('root')
  if (!scroller) return
  const update = () => {
    const head = scroller.querySelector<HTMLElement>('.app-head, .screen-head')
    // the header sits 8px below the status bar (.shell padding), so it is behind it once scrolled past 8px + its height
    const past = head ? 8 + head.offsetHeight : 4
    document.documentElement.classList.toggle('scrolled', scroller.scrollTop >= past)
  }
  scroller.addEventListener('scroll', update, { passive: true })
  update()
}

/**
 * No zooming, so the app always stays at its normal size. The viewport tag (maximum-scale=1,
 * user-scalable=no) and touch-action in base.css cover most browsers, including iOS zooming in on a text
 * box; iOS Safari ignores user-scalable for pinching, so its pinch gesture is cancelled here too.
 */
function blockZoom(): void {
  const cancel = (e: Event) => e.preventDefault()
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, cancel, { passive: false })
  // Two fingers moving on a touch screen is a pinch.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault()
    },
    { passive: false },
  )
}

export function fitViewport(): void {
  markStandalone()
  blockZoom()
  watchScroll()
}
