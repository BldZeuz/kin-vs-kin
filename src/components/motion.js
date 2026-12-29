import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Runs an anime.js animation on an element when it appears. `run` gets the element
// and returns the animation, which is undone if the element goes away early.
export function useEnter(run) {
  const ref = useRef(null)
  const latest = useRef(run)
  useLayoutEffect(() => {
    if (calm() || !ref.current) return
    const motion = latest.current(ref.current)
    return () => { [motion].flat().forEach((m) => m?.revert()) }
  }, [])
  return ref
}

// True for a moment, then false. A timer ends it, not the animation, so nothing
// can stay stuck on the TV.
export function useFleeting(ms) {
  const [here, setHere] = useState(true)
  useEffect(() => {
    const id = setTimeout(() => setHere(false), ms)
    return () => clearTimeout(id)
  }, [ms])
  return here
}
