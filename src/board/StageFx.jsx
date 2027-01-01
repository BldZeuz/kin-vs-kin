// Broadcast visual FX overlay on the 1600x900 TV stage.
// Purely decorative, never intercepts clicks, respects prefers-reduced-motion.

import { animate, createTimeline, stagger } from 'animejs'
import { useState } from 'react'
import { useEnter, useFleeting } from '../components/motion.js'

const PAPER = ['#c8331f', '#e6a91f', '#fbf5e6', '#2f7a5b', '#4b86bd', '#ffd36b', '#70355a']

const RED_FLASH = new Set(['strike', 'wrong', 'caseHigh', 'dup', 'timeup'])
const GOLD_FLASH = new Set(['reveal', 'points', 'award', 'right', 'stealWin', 'stealFail', 'safe', 'deal', 'dailyDouble', 'bidLock', 'win', 'lifeline', 'caseLow', 'applause', 'airhorn'])
const SPARK_FX = new Set(['safe', 'dailyDouble', 'lifeline', 'caseLow'])
const CANNON_FX = new Set(['award', 'stealWin', 'win', 'deal', 'safe', 'applause', 'airhorn'])

const STINGERS = {
  deal: { text: 'DEAL!', cls: 'bg-bottle text-[#ffd36b] border-[#17100b]' },
  nodeal: { text: 'NO DEAL!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  safe: { text: '★ SAFE!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  dup: { text: 'DUPLICATE!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  timeup: { text: 'TIME’S UP!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  applause: { text: 'CHEERS!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  airhorn: { text: 'HYPE!', cls: 'bg-tomato text-[#ffd36b] border-[#17100b]' },
  drumroll: { text: 'DRUMROLL…', cls: 'bg-chalk text-[#17100b] border-[#17100b]' },
  sad: { text: 'WAAAH…', cls: 'bg-blue text-chalk border-[#17100b]' },
  rimshot: { text: 'BA-DUM-TSS!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  tension: { text: 'OH-OH…', cls: 'bg-plum text-[#ffd36b] border-[#17100b]' },
  crowdAww: { text: 'AWWW…', cls: 'bg-blue text-chalk border-[#17100b]' },
  gasp: { text: 'GASP!', cls: 'bg-plum text-[#ffd36b] border-[#17100b]' },
}

export function Confetti() {
  return (
    <div className="motion-only pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 84 }, (_, i) => {
        const shape = i % 6
        const color = PAPER[i % PAPER.length]
        const left = (i * 137) % 1600
        const duration = `${2.6 + (i % 7) * 0.42}s`
        const delay = `${-(i % 13) * 0.45}s`
        if (shape === 0) {
          return (
            <svg
              key={i}
              viewBox="0 0 24 24"
              width="24"
              height="24"
              className="absolute top-0 animate-fall"
              style={{ left, animationDuration: duration, animationDelay: delay }}
            >
              <path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill={color} stroke="#17100b" strokeWidth="1.5" />
            </svg>
          )
        }
        const width = shape === 1 ? 8 : 12 + (i % 3) * 7
        const height = shape === 1 ? 30 : 14 + (i % 4) * 5
        return (
          <span
            key={i}
            className="absolute top-0 animate-fall border border-[#17100b]/35"
            style={{ left, width, height, background: color, borderRadius: shape === 2 ? '999px' : '1px', animationDuration: duration, animationDelay: delay }}
          />
        )
      })}
    </div>
  )
}

function SparkBurst({ id }) {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <div key={`spark-${id}`} className="motion-only pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute top-1/2 left-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 animate-burst rounded-full border-[8px] border-[#ffd36b]"
      />
      {rays.map((ang, i) => (
        <svg
          key={ang}
          viewBox="0 0 24 24"
          width={i % 2 ? 28 : 40}
          height={i % 2 ? 28 : 40}
          className="absolute top-1/2 left-1/2 animate-spark"
          style={{ '--ang': `${ang}deg`, animationDelay: `${(i % 3) * 0.04}s` }}
        >
          <path d="M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8z" fill={i % 2 ? '#fbf5e6' : '#ffd36b'} stroke="#17100b" strokeWidth="1.5" />
        </svg>
      ))}
    </div>
  )
}

function RingWaves({ id }) {
  return (
    <div key={`ring-${id}`} className="motion-only pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {[0, 0.25, 0.5].map((d) => (
        <div
          key={d}
          className="absolute top-1/2 left-1/2 h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2 animate-burst rounded-full border-[6px] border-[#ffd36b]"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
    </div>
  )
}

// Paper shot from both bottom corners, so it never covers the middle of the board.
function Cannons() {
  const here = useFleeting(2600)
  const ref = useEnter((el) => animate(el.children, {
    x: { to: (_, i) => (i % 2 ? -1 : 1) * (120 + ((i * 71) % 620)), ease: 'outCubic' },
    y: [{ to: (_, i) => -(360 + ((i * 97) % 460)), duration: 800, ease: 'outCubic' }, { to: 160, duration: 1300, ease: 'inQuad' }],
    rotate: { to: (_, i) => (i % 2 ? -1 : 1) * (260 + ((i * 53) % 620)) },
    opacity: { from: 1, to: 0, delay: 1500, duration: 600 },
    duration: 2100, delay: stagger(9), ease: 'linear',
  }))
  return here && (
    <div ref={ref} className="motion-only absolute inset-0">
      {Array.from({ length: 56 }, (_, i) => (
        <span key={i} className="absolute -bottom-[30px]" style={{ [i % 2 ? 'right' : 'left']: 20, width: 14 + (i % 4) * 5, height: 12 + (i % 3) * 8, background: PAPER[i % PAPER.length], borderRadius: i % 5 === 0 ? 99 : 2 }} />
      ))}
    </div>
  )
}

// Coloured panels slide away to show the next screen.
// Only for a change of game, never when the TV has just opened.
export function Wipe({ place }) {
  const [last, setLast] = useState({ place, id: 0 })
  if (place !== last.place) setLast({ place, id: last.place ? last.id + 1 : 0 })
  return last.id > 0 && <Curtain key={last.id} />
}
function Curtain() {
  const here = useFleeting(700)
  const ref = useEnter((el) => animate(el.children, { y: ['0%', '-104%'], duration: 420, delay: stagger(35, { from: 'center' }), ease: 'inOutQuad' }))
  return here && (
    <div ref={ref} className="motion-only pointer-events-none absolute inset-y-[-400px] -right-[600px] -left-[600px] z-50 flex overflow-hidden" aria-hidden="true">
      {['#c8331f', '#e6a91f', '#2f7a5b', '#2b5c8a', '#70355a', '#e6a91f', '#c8331f'].map((c, i) => <span key={i} className="-mx-px flex-1 border-b-[14px] border-[#17100b]" style={{ background: c }} />)}
    </div>
  )
}

function Stinger({ text, cls }) {
  const here = useFleeting(1900)
  const ref = useEnter((el) => createTimeline()
    .add(el, { scale: [2.2, 1], rotate: [-9, -1.5], opacity: [0, 1], duration: 420, ease: 'outBack(2)' }, 0)
    .add(el, { y: -60, opacity: 0, duration: 320, ease: 'inBack' }, 1450))
  return here && (
    <div className="absolute inset-x-0 top-[96px] z-30 flex justify-center">
      <div ref={ref} className={`border-[8px] px-12 py-3 font-sign text-[78px] leading-none shadow-[10px_12px_0_#17100b] ${cls}`}>{text}</div>
    </div>
  )
}

// A gain or loss that floats off a score, then goes away.
export function ScorePop({ value, format = String }) {
  const [last, setLast] = useState({ value, change: 0, id: 0 })
  if (value !== last.value) setLast({ value, change: value - last.value, id: last.id + 1 })
  return last.id > 0 && last.change !== 0 && <Pop key={last.id} text={`${last.change > 0 ? '+' : ''}${format(last.change)}`} good={last.change > 0} />
}
function Pop({ text, good }) {
  const here = useFleeting(1800)
  const ref = useEnter((el) => createTimeline()
    .add(el, { y: [50, -10], scale: [0.4, 1], opacity: [0, 1], duration: 460, ease: 'outBack(2)' }, 0)
    .add(el, { y: -70, opacity: 0, duration: 420, ease: 'inQuad' }, 1250))
  return here && <div ref={ref} className={`pointer-events-none absolute inset-x-0 -top-[58px] z-20 text-center font-sign text-[56px] leading-none whitespace-nowrap [text-shadow:4px_4px_0_#17100b] ${good ? 'text-[#ffd36b]' : 'text-[#ff8a73]'}`} aria-hidden="true">{text}</div>
}

export function tensionLevel(view) {
  const { classic, quick, millionaire, deal, jeopardy, tune, henyo, bingo } = view ?? {}
  if (bingo?.rolling) return 'high'
  if (classic?.phase === 'steal') return 'high'
  if (millionaire?.phase === 'locked') return 'high'
  if (['offer', 'final_choice', 'reveal_own'].includes(deal?.phase)) return 'high'
  if (['dd_wager', 'dd_clue', 'final_clue'].includes(jeopardy?.phase)) return 'high'
  if (['bid_play', 'answer'].includes(tune?.phase)) return 'high'
  if (millionaire?.phase === 'question' && !millionaire.clock) return 'mild'
  if (quick?.phase === 'run' || henyo?.clock?.running) return 'mild'
  if (deal?.phase === 'banker_ring') return 'mild'
  if (jeopardy?.phase === 'clue_buzz') return 'mild'
  if (tune?.phase === 'bidding' || (tune?.phase === 'play' && !tune?.playback?.playing)) return 'mild'
  if (millionaire?.phoneClock?.running) return 'mild'
  return 'off'
}

export function StageFx({ view, tension = 'off' }) {
  const fx = view?.fx
  const id = fx?.id ?? 0
  const type = id > 0 ? fx?.type : null
  const stinger = type ? STINGERS[type] : null
  const red = type && RED_FLASH.has(type)
  const gold = type && GOLD_FLASH.has(type)
  const sparks = type && SPARK_FX.has(type)
  const cannons = type && CANNON_FX.has(type)

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Dynamic spotlight vignette during tense moments */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: tension === 'high' ? 0.65 : tension === 'mild' ? 0.34 : 0,
          background: 'radial-gradient(ellipse at center, transparent 42%, rgba(10, 10, 18, 0.92) 100%)',
        }}
      />

      {/* Edge impact flash on wrong/strike/big reveal */}
      {red && (
        <div
          key={`red-${id}`}
          className="motion-only absolute inset-0 animate-flash"
          style={{ boxShadow: 'inset 0 0 110px 36px rgba(200, 51, 31, 0.85)' }}
        />
      )}
      {gold && (
        <div
          key={`gold-${id}`}
          className="motion-only absolute inset-0 animate-flash"
          style={{ boxShadow: 'inset 0 0 100px 28px rgba(255, 211, 107, 0.72)' }}
        />
      )}

      {sparks && <SparkBurst id={id} />}
      {type === 'ring' && <RingWaves id={id} />}

      {cannons && <Cannons key={`cn-${id}`} />}
      {stinger && <Stinger key={`st-${id}`} {...stinger} />}
    </div>
  )
}
