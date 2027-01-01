import { useEffect, useState } from 'react'
import { play } from '../audio/sfx.js'

// `at` is when this clock reading was taken, on this screen's own timer.
export function Clock({ clock, at, size = 130, muted }) {
  const read = () => Math.max(0, clock.left - (clock.running ? performance.now() - at : 0))
  const [left, setLeft] = useState(read)
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, clock.left - (clock.running ? performance.now() - at : 0)))
    tick()
    if (!clock.running) return
    const id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [clock.left, clock.running, at])
  const seconds = Math.ceil(left / 1000)
  const urgent = clock.running && seconds <= 5 && seconds > 0
  useEffect(() => { if (urgent && !muted) play('tick', { pitch: 1 + (5 - seconds) * 0.08 }) }, [urgent, seconds, muted])
  const turn = 2 * Math.PI * 25
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="timer" aria-label={`${seconds} seconds`}
      className={urgent ? 'animate-heartbeat' : ''}>
      <path d="M42 2h16v10H42z" fill="#2e1d14" />
      <circle cx="50" cy="54" r="44" fill="#2e1d14" />
      <circle cx="50" cy="54" r="38" fill="#fbf5e6" />
      <circle cx="50" cy="54" r="25" fill="none" strokeWidth="25" stroke={urgent ? '#c8331f' : '#e6a91f'}
        strokeDasharray={`${(turn * left) / clock.total} ${turn}`} transform="rotate(-90 50 54)" />
      <text x="50" y="66" textAnchor="middle" fontSize="36" fontFamily="Shrikhand" fill="#2e1d14">{seconds}</text>
    </svg>
  )
}
