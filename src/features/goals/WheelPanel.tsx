import { useEffect, useRef } from 'react'
import { Panel } from '../../components/Panel'
import { Radar } from '../../components/Radar'
import { AREAS } from '../../lib/constants'
import { fmtDay } from '../../lib/dates'
import { useStore } from '../../lib/store'
import type { AreaKey } from '../../lib/types'
import { setScore } from './wheel'

/**
 * One 1-10 slider. The score is saved when the slider is let go (or on each arrow-key step), not on
 * every pixel of a drag: React's onChange fires continuously, so this listens for the browser's own
 * "change" event and leaves the thumb to the browser in between.
 */
function AreaSlider({ area, label, score }: { area: AreaKey; label: string; score: number | undefined }) {
  const input = useRef<HTMLInputElement>(null)
  const shown = score || 1

  useEffect(() => {
    const el = input.current
    if (!el) return
    const save = () => setScore(area, Number(el.value))
    el.addEventListener('change', save)
    return () => el.removeEventListener('change', save)
  }, [area])

  // Follow the saved score when it changes from elsewhere (sync, restore, cleared examples).
  useEffect(() => {
    const el = input.current
    if (el && el.value !== String(shown)) el.value = String(shown)
  }, [shown])

  return (
    <div className="slider">
      <label htmlFor={`wheel-${area}`}>{label}</label>
      <input id={`wheel-${area}`} ref={input} type="range" min={1} max={10} step={1} defaultValue={shown} />
      <span className="num">{score || '–'}</span>
    </div>
  )
}

/** The wheel of life: the radar chart beside a slider per area. */
export function WheelPanel() {
  const { wheel } = useStore()
  const scores = wheel.scores ?? {}
  return (
    <Panel label="Wheel-of-Life" aside={wheel.updated ? `updated ${fmtDay(wheel.updated)}` : '1 = neglected · 10 = thriving'}>
      <div className="wheel">
        <Radar axes={AREAS} values={scores} max={10} title="Wheel of life" />
        <div className="sliders">
          {AREAS.map((a) => (
            <AreaSlider key={a.key} area={a.key} label={a.label} score={scores[a.key]} />
          ))}
        </div>
      </div>
    </Panel>
  )
}
