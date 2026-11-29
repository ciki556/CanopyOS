import { useRef, type FormEvent } from 'react'
import { Icon } from './Icon'

interface Props {
  /** stable id for the text input (the date input gets `${id}-date`) */
  id: string
  placeholder: string
  /** when set, a date is required too and is passed as the second argument */
  withDate?: boolean
  onAdd: (text: string, date: string | null) => void
}

/** The one-line "type and press Add" row used under lists. */
export function AddForm({ id, placeholder, withDate, onAdd }: Props) {
  const text = useRef<HTMLInputElement>(null)
  const date = useRef<HTMLInputElement>(null)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = text.current?.value.trim() ?? ''
    if (!value) return
    if (withDate && !date.current?.value) {
      date.current?.focus()
      return
    }
    onAdd(value, withDate ? (date.current?.value ?? null) : null)
    if (text.current) text.current.value = ''
    if (date.current) date.current.value = ''
  }
  return (
    <form className="add" onSubmit={submit}>
      <Icon n="plus" s={14} />
      <input id={id} ref={text} type="text" placeholder={placeholder} aria-label={placeholder} maxLength={140} autoComplete="off" />
      {withDate ? <input id={`${id}-date`} ref={date} type="date" aria-label="Date" /> : null}
      <button className="btn sm" type="submit">
        Add
      </button>
    </form>
  )
}
