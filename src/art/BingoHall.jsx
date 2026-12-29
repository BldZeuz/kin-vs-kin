import { useEffect, useRef } from 'react'
import { animate } from 'animejs'
import { Ball, LETTER_COLORS } from '../components/BingoBits.jsx'
import { calm } from '../components/motion.js'

// The bingo hall on a big night: a curtain and marquee bulbs around the caller's
// machine. Shapes run past 1600x900 for wide and tall screens.
export function BingoBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="hall-wall"><stop offset="0" stopColor="#ff5c98" /><stop offset=".5" stopColor="#b3195f" /><stop offset="1" stopColor="#3d0630" /></radialGradient>
        <linearGradient id="hall-fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1d0217" stopOpacity=".5" /><stop offset=".5" stopColor="#ff9cc2" stopOpacity=".22" /><stop offset="1" stopColor="#1d0217" stopOpacity=".5" /></linearGradient>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#3d0630" />
      <ellipse cx="800" cy="400" rx="1400" ry="820" fill="url(#hall-wall)" />
      {Array.from({ length: 76 }, (_, i) => <rect key={i} x={-3000 + i * 100} y="-3000" width="100" height="3790" fill="url(#hall-fold)" />)}
      <rect x="-3000" y="790" width="7600" height="3200" fill="#240318" />
      <path d="M-3000 790h7600" stroke="#ffd24a" strokeWidth="7" />
      {Array.from({ length: 28 }, (_, i) => <circle key={i} cx={-70 + i * 64} cy="16" r="9" fill="#fff3c0" className="animate-twinkle" style={{ animationDelay: `${-(i % 4) * 0.45}s` }} />)}
      {Array.from({ length: 28 }, (_, i) => <circle key={i} cx={-70 + i * 64} cy="884" r="9" fill="#fff3c0" className="animate-twinkle" style={{ animationDelay: `${-(i % 4) * 0.45}s` }} />)}
    </svg>
  )
}

// Loose balls in the glass drum. They race around while a number is on its way.
const BALLS = Array.from({ length: 18 }, (_, i) => ({ x: 135 + ((i * 67) % 190), y: 100 + ((i * 41) % 100), c: LETTER_COLORS[i % 5][0] }))
export function Drum({ fast }) {
  const ref = useRef(null)
  useEffect(() => {
    if (calm() || !ref.current) return
    const moves = [...ref.current.children].map((el, i) => animate(el, {
      x: [0, ((i * 53) % 120) - 60, ((i * 97) % 130) - 65, 0], y: [0, ((i * 71) % 100) - 60, ((i * 29) % 90) - 40, 0],
      duration: (fast ? 620 : 5200) + (i % 5) * (fast ? 70 : 600), loop: true, ease: 'inOutSine',
    }))
    return () => moves.forEach((m) => m.revert())
  }, [fast])
  return (
    <svg viewBox="0 0 460 330" className="absolute inset-x-0 top-0 w-full" aria-hidden="true">
      <path d="M30 0h400v170a200 140 0 0 1-400 0z" fill="#fff" fillOpacity=".12" />
      <g ref={ref}>{BALLS.map((b, i) => <g key={i}><circle cx={b.x} cy={b.y} r="24" fill={b.c} stroke="#17100b" strokeWidth="3" /><circle cx={b.x} cy={b.y} r="12" fill="#fff" /></g>)}</g>
      <path d="M30 0v170a200 140 0 0 0 400 0V0" fill="none" stroke="#fff" strokeWidth="7" opacity=".75" />
      <path d="M62 24v130" stroke="#fff" strokeWidth="14" strokeLinecap="round" opacity=".35" />
    </svg>
  )
}

export const BingoTitle = () => (
  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
    <div className="flex">{[['B', 7], ['I', 22], ['N', 38], ['G', 54], ['O', 71]].map(([l, n], i) => <div key={l} className="animate-hop" style={{ animationDelay: `${i * 0.14}s` }}><Ball number={n} size={230} /></div>)}</div>
    <h1 className="mt-6 font-sign text-[260px] leading-none text-[#ffd24a] [text-shadow:0_0_60px_#ff2f7c,0_9px_0_#240318]">Bingo</h1>
    <p className="mt-6 rounded-full bg-white px-12 text-[44px] leading-[76px] font-extrabold text-[#5c0f3c]">Get your phone ready to scan</p>
  </div>
)
