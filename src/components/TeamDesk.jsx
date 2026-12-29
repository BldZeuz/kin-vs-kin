import { animate } from 'animejs'
import { Person } from '../art/Person.jsx'
import { Digits } from '../art/SurveyStage.jsx'
import { paint } from './palette.js'
import { useCountUp } from './hooks.js'
import { useEnter, useFleeting } from './motion.js'

// Long names take two lines at the size their longest word allows.
const fit = (name) => {
  const longest = Math.max(4, ...name.split(' ').map((w) => w.length))
  return name.length <= 8 ? Math.min(52, 200 / (Math.max(4, name.length) * 0.6)) : Math.min(name.length > 18 ? 28 : 40, 204 / (longest * 0.6))
}

// Points won, floating off the score. It is gone after two seconds.
function Won({ points }) {
  const here = useFleeting(2600)
  const ref = useEnter((el) => animate(el, { y: [{ from: 40, to: -14, duration: 500, ease: 'outBack' }, { to: -60, duration: 500, delay: 1100, ease: 'inQuad' }], opacity: [{ from: 0, to: 1, duration: 200 }, { to: 0, duration: 400, delay: 1500 }] }))
  return here && <div ref={ref} className="absolute inset-x-0 -top-[46px] z-20 text-center font-sign text-[58px] leading-none text-[#ffe08a] [text-shadow:4px_4px_0_#0b1330]">+{points}</div>
}

// A family at its desk: score on top, players behind, name on the front.
export function TeamDesk({ family, side, active, hopping, score = true, badge, winner = false, dimmed = false, won = null }) {
  const { hex, ink } = paint(family.color)
  const shown = useCountUp(family.score ?? 0, 1100)
  const n = family.players.length
  const gap = n > 1 ? Math.min(84, 164 / (n - 1)) : 0
  const start = (262 - (gap * (n - 1) + 98)) / 2
  const lit = Boolean(badge) || winner
  return (
    <section aria-label={family.name} className={`absolute top-[250px] h-[650px] w-[262px] transition-[filter] duration-500 ${dimmed ? 'brightness-60 saturate-60' : ''}`} style={{ [side ? 'right' : 'left']: 14 }}>
      {score && (
        <div className="absolute inset-x-[16px] top-0">
          {won !== null && <Won points={won} />}
          <Digits size={104} className={`h-[128px] transition-shadow duration-500 ${lit ? 'shadow-[0_0_34px_8px_#ffc93c]!' : ''}`}><span aria-live="polite">{shown}</span></Digits>
        </div>
      )}
      <div className="absolute top-[150px] flex w-full justify-center">
        {badge && <span key={badge} className="animate-pop rounded-full border-[4px] border-[#0b1330] bg-[#ffc93c] px-5 text-[28px] leading-[38px] font-extrabold text-[#0b1330]">{badge}</span>}
      </div>
      {family.players.map((p, i) => (
        <div key={i} className="absolute top-[258px] flex w-[98px] flex-col items-center" style={{ left: start + i * gap, zIndex: active === i ? 10 : 5 - i }}>
          <Person seed={side * 5 + i + 1} size={98} hop={active === i || hopping} style={{ animationDelay: `${i * 0.13}s` }} />
        </div>
      ))}
      {active !== null && active !== undefined && family.players[active] && (
        <div key={active} className="absolute top-[206px] z-10 flex w-full justify-center">
          <span className="max-w-full animate-pop truncate rounded-[10px] border-[4px] border-[#0b1330] bg-white px-4 text-[30px] leading-[38px] font-extrabold text-[#0b1330]">{family.players[active]}</span>
        </div>
      )}
      <svg viewBox="0 0 262 270" className="absolute bottom-0 left-0 z-10 h-[270px] w-full overflow-visible" aria-hidden="true">
        <path d="M14 26H248L236 420H26z" fill={hex} stroke="#0b1330" strokeWidth="6" />
        <path d="M-4 0H266V34H-4z" fill="#ffc93c" stroke="#0b1330" strokeWidth="6" />
        <path d="M34 136H228M36 250H226" stroke="#0b1330" strokeWidth="4" opacity=".3" />
        {[60, 107, 155, 202].map((x, i) => <circle key={x} cx={x} cy="17" r="6" fill="#fffbe6" className="animate-twinkle" style={{ animationDelay: `${-i * 0.5}s` }} />)}
      </svg>
      <div className="absolute bottom-[130px] z-10 flex h-[108px] w-full items-center justify-center px-6 text-center font-sign leading-[1.02] wrap-anywhere" style={{ color: ink, fontSize: fit(family.name) }}>{family.name}</div>
    </section>
  )
}
