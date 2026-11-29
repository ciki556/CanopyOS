/**
 * Small helpers for the app installed on a phone's home screen.
 *
 * The full-height fix itself is CSS (see base.css, "Installed app"): current iOS starts an installed app
 * that draws under the status bar with a screen one status bar too short, and only corrects it once the
 * page is at least as tall as the screen. Making the page exactly screen-tall there does that.
 */

/** Marks the page as running as an installed app on iOS (for browsers that do not report display-mode). */
function markStandalone(): void {
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) document.documentElement.classList.add('standalone')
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
  markStandalone()
  watchScroll()
}
