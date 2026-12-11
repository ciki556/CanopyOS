import { useEffect, useRef } from 'react'
import { Icon } from '../../components/Icon'
import { Radar } from '../../components/Radar'
import { AREAS } from '../../lib/constants'
import { fmtDay } from '../../lib/dates'
import { useStore } from '../../lib/store'
import type { AreaKey } from '../../lib/types'
import { setScore } from './wheel'

/** Colours the slider's track up to the thumb (the CSS reads --fill). */
const paint = (el: HTMLInputElement) => el.style.setProperty('--fill', `${((Number(el.value) - 1) / 9) * 100}%`)

/**
 * One 1-10 slider. The score is saved when the slider is let go (or on each arrow-key step), not on
 * every pixel of a drag: React's onChange fires continuously, so this listens for the browser's own
 * "change" event and leaves the thumb to the browser in between (only the track's colour follows it).
 */
function AreaSlider({ area, label, score }: { area: AreaKey; label: string; score: number | undefined }) {
  const input = useRef<HTMLInputElement>(null)
  const shown = score || 1

  useEffect(() => {
    const el = input.current
    if (!el) return
    const save = () => setScore(area, Number(el.value))
    const follow = () => paint(el)
    el.addEventListener('change', save)
    el.addEventListener('input', follow)
    return () => {
      el.removeEventListener('change', save)
      el.removeEventListener('input', follow)
    }
  }, [area])

  // Follow the saved score when it changes from elsewhere (sync, restore, cleared examples).
  useEffect(() => {
    const el = input.current
    if (!el) return
    if (el.value !== String(shown)) el.value = String(shown)
    paint(el)
  }, [shown])

  return (
    <div className={'slider' + (score ? '' : ' unset')}>
      <label htmlFor={`wheel-${area}`}>{label}</label>
      <input id={`wheel-${area}`} ref={input} type="range" min={1} max={10} step={1} defaultValue={shown} />
      <span className="num">{score || '–'}</span>
    </div>
  )
}

/** The wheel of life: the radar chart with a slider per area under it. */
export function WheelPanel() {
  const { wheel } = useStore()
  const scores = wheel.scores ?? {}
  return (
    <section className="panel wheel-card" aria-labelledby="wheel-h">
      <div className="wheel-h">
        <span className="gl-ico" aria-hidden="true">
          <Icon n="sun" s={22} />
        </span>
        <div className="wheel-t">
          <h2 id="wheel-h">Wheel of life</h2>
          <p className="aside">{wheel.updated ? `Updated ${fmtDay(wheel.updated)}` : 'Score each area from 1 to 10'}</p>
        </div>
      </div>
      <div className="wheel-well">
        <Radar axes={AREAS} values={scores} max={10} title="Wheel of life" />
        <p className="wheel-hint">1 = neglected · 10 = thriving</p>
      </div>
      <div className="sliders">
        {AREAS.map((a) => (
          <AreaSlider key={a.key} area={a.key} label={a.label} score={scores[a.key]} />
        ))}
      </div>
    </section>
  )
}
