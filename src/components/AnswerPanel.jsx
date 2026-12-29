import { animate } from 'animejs'
import { useEnter } from './motion.js'

const fontFor = (text, w, h) => {
  const oneLine = w / (text.length * 0.53)
  if (oneLine >= 34) return Math.floor(Math.min(h * 0.6, oneLine))
  const longest = Math.max(...text.split(' ').map((x) => x.length))
  return Math.floor(Math.min(h * 0.43, w / (longest * 0.55), Math.sqrt((w * h * 0.86) / (text.length * 0.6))))
}

const FACE = 'absolute inset-0 flex items-center overflow-hidden rounded-[12px] border-[4px] backface-hidden'
const GLOSS = 'linear-gradient(180deg, #5d9bf0 0%, #2a62c4 46%, #173f94 52%, #0f2c70 100%)'

function Face({ answer, w, h }) {
  const shine = useEnter((el) => [
    animate(el.querySelector('[data-shine]'), { x: ['-120%', '520%'], duration: 900, delay: 380, ease: 'inOutQuad' }),
    animate(el.querySelector('[data-points]'), { scale: [0, 1], duration: 700, delay: 420, ease: 'outElastic(1, .55)' }),
  ])
  const box = h * 1.16
  return (
    <div ref={shine} className="flex h-full w-full items-stretch">
      <span className="flex min-w-0 flex-1 items-center justify-center px-3 text-center leading-[0.98] font-extrabold text-white uppercase text-balance [text-shadow:2px_3px_0_#0b1330]" style={{ fontSize: fontFor(answer.text, w - box - 34, h) }}>{answer.text}</span>
      <span className="flex shrink-0 items-center justify-center border-l-[4px] border-[#dbe9ff] bg-[#0c1c52]" style={{ width: box }}>
        <span data-points className="font-extrabold text-[#ffe08a] tabular-nums" style={{ fontSize: h * 0.68 }}>{answer.points}</span>
      </span>
      <span data-shine className="motion-only absolute inset-y-0 left-0 w-[22%] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent)]" style={{ transform: 'translateX(-120%)' }} aria-hidden="true" />
    </div>
  )
}

// One numbered slot on the board. It flips over when its answer is found.
export function AnswerPanel({ answer, n, w, h }) {
  return (
    <div data-slot className="perspective-[1100px]" style={{ width: w, height: h }}>
      <div className={`relative h-full w-full transition-transform duration-600 ease-[cubic-bezier(.4,1.4,.5,1)] transform-3d ${answer ? 'rotate-x-180' : ''}`}>
        <div className={`${FACE} justify-center border-[#dbe9ff]`} style={{ background: GLOSS }} aria-label={answer ? undefined : `Answer ${n} is covered`}>
          <span className="flex items-center justify-center rounded-full border-[4px] border-[#dbe9ff] bg-[#0c1c52] font-extrabold text-white" style={{ width: h * 1.25, height: h * 0.76, fontSize: h * 0.58 }}>{n}</span>
        </div>
        <div className={`${FACE} rotate-x-180 border-[#dbe9ff]`} style={{ background: GLOSS }}>{answer && <Face answer={answer} w={w} h={h} />}</div>
      </div>
    </div>
  )
}

export const EmptyPanel = ({ w, h }) => <div data-slot className="rounded-[12px] border-[4px] border-[#24367c] bg-[#101d54]" style={{ width: w, height: h }} />
