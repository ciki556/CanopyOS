import { useEffect, useState } from 'react'
import { today } from './dates'

/**
 * Today's date ("YYYY-MM-DD") that stays correct while the app is left open: the component re-renders
 * shortly after midnight, and whenever the app comes back to the foreground.
 */
export function useToday(): string {
  const [day, setDay] = useState(today)
  useEffect(() => {
    const check = () => setDay((d) => (d === today() ? d : today()))
    const id = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [])
  return day
}
