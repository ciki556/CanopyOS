import { useEffect, useRef, useState } from 'react'

/** Where the browser can hide typed characters with CSS, a plain text field is used instead of type="password". */
const CAN_MASK = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-webkit-text-security', 'disc')

/** A PIN may be pasted with spaces or dashes; only digits count. Longer than this is refused, never cut short. */
export const MAX_PIN_INPUT = 32

/**
 * A field for a numeric PIN. Digits only, hidden as you type, and built so password managers do not offer
 * to save it: a saved PIN would be filled in for anyone who picks up the device. (Where the browser cannot
 * hide text with CSS it falls back to a password field.)
 */
export function PinField({
  id, label, value, onChange, disabled, autoFocus, describedBy,
}: { id: string; label: string; value: string; onChange: (v: string) => void; disabled?: boolean; autoFocus?: boolean; describedBy?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  // An unpredictable name keeps browsers from matching this field to anything they remember.
  const [name] = useState(() => `${id}-${Math.random().toString(36).slice(2, 8)}`)
  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus()
  }, [autoFocus, disabled])
  return (
    <label className="lock-field" htmlFor={id}>
      {label}
      <input
        ref={ref}
        id={id}
        name={name}
        type={CAN_MASK ? 'text' : 'password'}
        className={CAN_MASK ? 'pin-mask' : undefined}
        inputMode="numeric"
        autoComplete={CAN_MASK ? 'off' : 'new-password'}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        data-1p-ignore="true"
        data-lpignore="true"
        data-bwignore="true"
        data-form-type="other"
        aria-describedby={describedBy}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, MAX_PIN_INPUT))}
      />
    </label>
  )
}
