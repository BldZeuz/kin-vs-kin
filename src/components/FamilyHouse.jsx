import { Person } from '../art/Person.jsx'
import { paint } from './palette.js'
import { useCountUp } from './hooks.js'

const fit = (name, max, width) => Math.min(max, width / (Math.max(4, name.length) * 0.62))
const LINE = '#17100b'

function Facade({ hex, trim, lit }) {
  return (
    <>
      <path d="M0 26h232v610H0z" fill={hex} stroke={LINE} strokeWidth="5" />
      {/* bricks */}
      <g stroke={LINE} strokeWidth="4" opacity=".28"><path d="M14 168h26M196 190h24M10 300h22M206 318h18M18 352h20M192 560h26M16 520h26M198 600h22M10 590h20M14 440h22" /></g>
      {/* cornice */}
      <path d="M-4 0h258v20H-4z" fill={LINE} /><path d="M0 20h244v14H0z" fill={trim} stroke={LINE} strokeWidth="4" />
      {[14, 62, 110, 158, 206].map((x) => <path key={x} d={`M${x} 34h14v12l-7 8-7-8z`} fill={trim} stroke={LINE} strokeWidth="3" />)}
      {/* upstairs windows */}
      {[24, 136].map((x) => (
        <g key={x}>
          <path d={`M${x} 328h72v74h-72z`} fill={lit ? '#ffd36b' : '#f0bf55'} stroke={LINE} strokeWidth="5" />
          <path d={`M${x + 3} 331h24q-2 34-24 44zM${x + 69} 331h-24q2 34 24 44z`} fill={trim} />
          <path d={`M${x + 36} 328v74M${x} 366h72`} stroke={LINE} strokeWidth="4" />
          <path d={`M${x - 6} 400h84v11h-84z`} fill={trim} stroke={LINE} strokeWidth="4" />
        </g>
      ))}
      {/* awning */}
      {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${18 + i * 28} 430h28v34q-14 16-28 0z`} fill={i % 2 ? '#fbf5e6' : trim} stroke={LINE} strokeWidth="3" />)}
      {/* door and lamp */}
      <path d="M72 478h92v158H72z" fill="#3b2417" stroke={LINE} strokeWidth="5" />
      <path d="M84 490h68v50H84z" fill="#ffd36b" stroke={LINE} strokeWidth="4" /><path d="M118 490v50" stroke={LINE} strokeWidth="4" />
      <circle cx="148" cy="572" r="6" fill="#ffd36b" />
      <path d="M190 486h18l6 28h-30z" fill="#ffd36b" stroke={LINE} strokeWidth="4" />
      {/* stoop */}
      <path d="M-4 630h268v30H-4zM-4 660h296v70H-4z" fill="#b5ab94" stroke={LINE} strokeWidth="5" />
    </>
  )
}

// A row house with the family out on its stoop.
export function FamilyHouse({ family, side, active, hopping, score = true, badge, seeds, winner = false, dimmed = false, awardPoints = null }) {
  const { hex, ink, trim } = paint(family.color)
  const shown = useCountUp(family.score ?? 0)
  const left = side === 0
  const edge = left ? 'left' : 'right'
  const gap = family.players.length > 3 ? 60 : 84
  return (
    <section className={`absolute top-[172px] h-[728px] w-[290px] transition-all duration-300 ${dimmed ? 'opacity-65 saturate-75' : ''}`} style={{ [edge]: 0 }} aria-label={family.name}>
      <svg viewBox="0 0 290 728" className="absolute inset-0 overflow-visible" style={{ transform: left ? undefined : 'scaleX(-1)' }} aria-hidden="true">
        <Facade hex={hex} trim={trim} lit={Boolean(badge) || winner} />
      </svg>
      <div className="absolute top-[58px] flex h-[84px] w-[232px] items-center justify-center text-center font-sign leading-none" style={{ [edge]: 0, color: ink, fontSize: fit(family.name, 52, 206) }}>{family.name}</div>
      {score && (
        <div className="absolute top-[148px] w-[196px]" style={{ [edge]: 16 }}>
          {winner && (
            <>
              <div className="motion-only pointer-events-none absolute top-1/2 left-1/2 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2 animate-burst rounded-full border-[10px] border-[#ffd36b]" aria-hidden="true" />
              {awardPoints !== null && (
                <div key={`rise-${awardPoints}-${family.score}`} className="pointer-events-none absolute inset-x-0 -top-[46px] z-20 flex justify-center">
                  <div className="animate-score-rise whitespace-nowrap border-[4px] border-[#17100b] bg-mustard px-3 py-0.5 font-sign text-[34px] leading-none text-[#17100b] shadow-[4px_4px_0_#17100b]">
                    +{awardPoints}
                  </div>
                </div>
              )}
            </>
          )}
          <div className={`relative w-full border-[6px] border-[#17100b] bg-chalk text-center ${badge || winner ? 'animate-pulse-glow' : ''} ${winner ? 'shimmer-sweep' : ''}`}>
            <div key={badge || 'score'} className={`text-[26px] leading-[36px] font-extrabold ${badge || winner ? 'animate-stamp bg-mustard' : 'bg-[#17100b] text-chalk'}`}>{badge || 'Score'}</div>
            <div className="font-sign text-[82px] leading-[106px]" aria-live="polite">{shown}</div>
          </div>
        </div>
      )}
      <div className="absolute bottom-[26px] flex" style={{ [edge]: 20 }}>
        {family.players.map((p, i) => (
          <div key={i} className="relative flex flex-col items-center" style={{ width: gap, zIndex: active === i ? 10 : 5 - i }}>
            {active === i && (
              <div className="absolute -top-12 animate-pop border-[5px] border-[#17100b] bg-mustard px-3 text-[28px] leading-[32px] font-extrabold whitespace-nowrap"
                style={i === 0 ? { [edge]: 0 } : undefined}>{p}</div>
            )}
            <Person seed={seeds?.[i] ?? (side * 5 + i + 1)} size={92} hop={active === i || hopping} style={{ animationDelay: `${i * 0.13}s` }} />
          </div>
        ))}
      </div>
    </section>
  )
}
