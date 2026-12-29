import { createTimeline } from 'animejs'
import { useEnter, useFleeting } from '../components/motion.js'
import { paint } from '../components/palette.js'

const IN = 480
const OUT = 380

// Announces a round's winner across the board, then clears itself away.
export function RoundWinner({ family, points, label, wait = 0, hold = 2100 }) {
  const here = useFleeting(wait + IN + hold + OUT)
  const { hex, ink } = paint(family.color)
  const ref = useEnter((el) => {
    const q = (s) => el.querySelectorAll(s)
    return createTimeline({ delay: wait })
      .add(q('[data-band]'), { scaleX: [0, 1], duration: IN, ease: 'outExpo' }, 0)
      .add(q('[data-name]'), { x: [-420, 0], opacity: [0, 1], duration: 520, ease: 'outBack(1.4)' }, 130)
      .add(q('[data-points]'), { scale: [0, 1], rotate: [-25, 0], duration: 620, ease: 'outElastic(1, .6)' }, 420)
      .add(q('[data-row]'), { opacity: [1, 0], duration: 200, ease: 'linear' }, IN + hold)
      .add(q('[data-band]'), { scaleY: [1, 0], duration: OUT, ease: 'inExpo' }, IN + hold)
  })
  if (!here) return null
  return (
    <div ref={ref} className="pointer-events-none absolute inset-x-0 top-[360px] z-20 h-[212px]">
      <div data-band className="absolute inset-y-0 -right-[1200px] -left-[1200px] border-y-[12px] border-[#ffc93c]" style={{ background: hex }} />
      <div data-row className="relative flex h-full items-center justify-center gap-10" style={{ color: ink }}>
        <div data-name>
          <div className="text-[36px] leading-none font-extrabold">{label}</div>
          <div className="mt-2 font-sign leading-none whitespace-nowrap" style={{ fontSize: Math.min(104, 1500 / Math.max(8, family.name.length)) }}>{family.name}</div>
        </div>
        <div data-points className="rounded-[18px] border-[7px] border-[#ffc93c] bg-[#0a0d24] px-8 py-3 text-[92px] leading-none font-extrabold text-[#fff6d6] tabular-nums">+{points}</div>
      </div>
    </div>
  )
}
