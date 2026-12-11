import { useEffect, useRef, useState, type ReactNode } from 'react'
import { COLORS } from '../lib/constants'
import { getState } from '../lib/store'
import type { ColorName } from '../lib/types'
import { Icon } from './Icon'

/** A centered dialog. Closes on Escape, on the X, and on a click outside. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () =>
      [...(ref.current?.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])') ?? [])].filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
      )
    const onKey = (e: KeyboardEvent) => {
      // While the lock screen is on top the dialog is hidden underneath and the keys belong to the lock screen.
      const lock = getState().lock
      if (lock === 'locked' || lock === 'setup') return
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      // Keep Tab inside the dialog: wrap from the last control to the first and back.
      const items = focusable()
      if (!items.length) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!ref.current?.contains(active)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    // The first field the user can reach (not a hidden one, like the backup file picker at the end of
    // Settings: focusing that would open the sheet scrolled to its bottom), else the first control.
    const fields = focusable().filter((el) => el.matches('input,select,textarea') && el.tabIndex >= 0)
    ;(fields[0] ?? focusable()[0])?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      // Hand focus back to whatever opened the dialog.
      if (opener && document.contains(opener)) opener.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={'modal' + (wide ? ' wide' : '')} ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button type="button" className="round-btn sm modal-x" aria-label="Close" onClick={onClose}>
            <Icon n="x" s={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Cancel / primary action row for a form inside a Modal, with an optional two-click Delete. */
export function ModalFooter({ cta, onCancel, onDelete }: { cta: string; onCancel: () => void; onDelete?: (() => void) | null }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="modal-f">
      {onDelete ? (
        <button type="button" className="btn danger" onClick={() => (sure ? onDelete() : setSure(true))}>
          <Icon n="trash" s={14} />
          {sure ? 'Click again to delete' : 'Delete'}
        </button>
      ) : (
        <span />
      )}
      <span className="chips">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn pri">
          {cta}
        </button>
      </span>
    </div>
  )
}

export function Swatches({ value, onPick }: { value: ColorName; onPick: (c: ColorName) => void }) {
  return (
    <div className="swatches" role="group" aria-label="Color">
      {COLORS.map((c) => (
        <button key={c} type="button" className={`swatch c-${c}`} aria-pressed={value === c} aria-label={c} onClick={() => onPick(c)} />
      ))}
    </div>
  )
}
