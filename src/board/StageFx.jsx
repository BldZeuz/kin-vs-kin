// Broadcast visual FX overlay on the 1600x900 TV stage.
// Purely decorative, never intercepts clicks, respects prefers-reduced-motion.

const PAPER = ['#c8331f', '#e6a91f', '#fbf5e6', '#2f7a5b', '#4b86bd', '#ffd36b', '#70355a']

const RED_FLASH = new Set(['strike', 'wrong', 'caseHigh', 'dup', 'timeup'])
const GOLD_FLASH = new Set(['reveal', 'points', 'award', 'stealWin', 'stealFail', 'safe', 'deal', 'dailyDouble', 'bidLock', 'win', 'lifeline', 'caseLow', 'applause', 'airhorn'])
const SPARK_FX = new Set(['award', 'stealWin', 'stealFail', 'safe', 'deal', 'dailyDouble', 'win', 'lifeline', 'applause', 'airhorn', 'caseLow'])

const STINGERS = {
  deal: { text: 'DEAL!', cls: 'bg-bottle text-[#ffd36b] border-[#17100b]' },
  nodeal: { text: 'NO DEAL!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  safe: { text: '★ SAFE FLOOR!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  dailyDouble: { text: '★ DAILY DOUBLE! ★', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  dup: { text: 'DUPLICATE!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  timeup: { text: 'TIME’S UP!', cls: 'bg-tomato text-chalk border-[#17100b]' },
  applause: { text: 'CHEERS!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  airhorn: { text: 'HYPE!', cls: 'bg-tomato text-[#ffd36b] border-[#17100b]' },
  drumroll: { text: 'DRUMROLL…', cls: 'bg-chalk text-[#17100b] border-[#17100b]' },
  sad: { text: 'WAAAH…', cls: 'bg-blue text-chalk border-[#17100b]' },
  rimshot: { text: 'BA-DUM-TSS!', cls: 'bg-mustard text-[#17100b] border-[#17100b]' },
  tension: { text: 'OH-OH…', cls: 'bg-plum text-[#ffd36b] border-[#17100b]' },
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

export function tensionLevel(view) {
  const { classic, quick, millionaire, deal, jeopardy, tune, henyo, bingo } = view ?? {}
  if (bingo?.rolling) return 'high'
  if (classic?.phase === 'steal') return 'high'
  if (millionaire?.phase === 'locked') return 'high'
  if (['offer', 'final_choice', 'reveal_own'].includes(deal?.phase)) return 'high'
  if (['dd_wager', 'dd_clue', 'final_clue'].includes(jeopardy?.phase)) return 'high'
  if (['bid_play', 'answer'].includes(tune?.phase)) return 'high'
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

      {/* Stamped cut-paper reaction banner */}
      {stinger && (
        <div key={`st-${id}`} className="motion-only absolute inset-x-0 top-[96px] z-30 flex justify-center">
          <div className={`animate-stinger border-[8px] px-12 py-3 font-sign text-[78px] leading-none shadow-[10px_12px_0_#17100b] ${stinger.cls}`}>
            {stinger.text}
          </div>
        </div>
      )}
    </div>
  )
}
