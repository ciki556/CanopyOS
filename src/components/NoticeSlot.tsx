/**
 * App-level notices (data slow or failed, saves failing, the training reminder) belong under the header row
 * of whichever screen is open. The screens draw their own headers, so each header leaves a `NoticeSlot`
 * and the shell renders its notices into it through a portal. With no slot on screen (a screen that failed
 * to draw), the notices render where the shell put them instead, so they are never lost.
 */
import { useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

let slot: HTMLElement | null = null
const listeners = new Set<() => void>()

function setSlot(el: HTMLElement | null) {
  // React detaches the old header's ref before it attaches the new one's, so the last call wins.
  if (el === slot) return
  slot = el
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Where the open screen wants the app's notices: right under its header row. */
export function NoticeSlot() {
  return <div className="head-notices" ref={setSlot} />
}

/** Renders `children` into the open screen's notice slot (or in place when there is none). */
export function AppNotices({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribe,
    () => slot,
    () => null,
  )
  return target ? createPortal(children, target) : <>{children}</>
}
