import { useEffect, useRef, useState } from 'react'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useCountUp(value, ms = 900) {
  const [shown, setShown] = useState(value)
  const current = useRef(value)
  useEffect(() => {
    const from = current.current
    if (from === value) return
    const began = performance.now()
    let frame
    const step = (t) => {
      const k = still() ? 1 : Math.min(1, (t - began) / ms)
      current.current = Math.round(from + (value - from) * k)
      setShown(current.current)
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, ms])
  return shown
}

// Scales the fixed 1600x900 stage to any screen.
export function useStageScale() {
  const measure = () => Math.min(window.innerWidth / 1600, window.innerHeight / 900)
  const [scale, setScale] = useState(measure)
  useEffect(() => {
    const on = () => setScale(measure())
    on()
    const watch = new ResizeObserver(on)
    watch.observe(document.documentElement)
    window.addEventListener('resize', on)
    return () => { watch.disconnect(); window.removeEventListener('resize', on) }
  }, [])
  return scale
}
