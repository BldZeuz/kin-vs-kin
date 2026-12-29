import { Person } from './Person.jsx'

const INK = '#04081c'
const LINE = '#a9c0ff'
const ORANGE = '#ff9f1c'

// Where the lamps point. They swing down onto the hot seat for a question.
const BEAMS = [40, 260, 470, 690, 910, 1130, 1340, 1560]
const AIM = {
  wide: [-34, 26, -20, 12, -12, 20, -26, 34],
  seat: [-38, -26, -12, 2, 14, 26, 36, 44],
}
const MOOD = {
  open: { aim: 'wide', beam: '#6fa0ff', glow: '#2c55d8', light: 0.34 },
  ask: { aim: 'seat', beam: '#4f7bff', glow: '#16309a', light: 0.26 },
  locked: { aim: 'seat', beam: '#ffb347', glow: '#3a2169', light: 0.3 },
  right: { aim: 'wide', beam: '#7dffb0', glow: '#1f7a6a', light: 0.36 },
  wrong: { aim: 'seat', beam: '#ff5c5c', glow: '#5b1230', light: 0.26 },
  party: { aim: 'wide', beam: '#ffd36b', glow: '#8a5a12', light: 0.42 },
}

export function moodOf(v) {
  if (!v || v.phase === 'intro' || v.phase === 'standings') return v?.celebrate ? 'party' : 'open'
  if (v.phase === 'over') return v.celebrate ? 'party' : 'open'
  if (v.phase === 'locked') return 'locked'
  if (v.phase === 'result') return v.lastOutcome === 'wrong' ? 'wrong' : 'right'
  return v.phase === 'walked' ? 'open' : 'ask'
}

// The quiz studio. Shapes run past 1600x900 so odd screens have no bars.
export function HotSeatStage({ mood = 'open' }) {
  const { aim, beam, glow, light } = MOOD[mood]
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="seat-glow"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".45" stopColor="#fff" stopOpacity=".45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <mask id="seat-soft"><ellipse cx="590" cy="330" rx="1300" ry="720" fill="url(#seat-glow)" /></mask>
        <linearGradient id="seat-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="seat-beam" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#seat-fade)" /></mask>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#050a24" />
      <rect x="-3000" y="-3000" width="7600" height="6900" mask="url(#seat-soft)" style={{ fill: glow, transition: 'fill 1s' }} />
      {/* rings of light behind the seats */}
      {[250, 360, 480].map((r, i) => <circle key={r} cx="590" cy="300" r={r} fill="none" stroke={LINE} strokeWidth={5 - i} opacity={0.34 - i * 0.09} strokeDasharray={i === 1 ? '60 22' : undefined} />)}
      <path d="M-3000 520h7600v3400h-7600z" fill="#060b2a" />
      <path d="M-3000 520h7600" stroke={LINE} strokeWidth="4" opacity=".5" />
      {[0, 1, 2].map((i) => <ellipse key={i} cx="590" cy="520" rx={330 + i * 190} ry={34 + i * 22} fill={i ? 'none' : '#0f1f66'} stroke={LINE} strokeWidth="4" opacity={0.75 - i * 0.22} />)}
      {BEAMS.map((x, i) => (
        <g key={x} style={{ transform: `rotate(${AIM[aim][i]}deg)`, transformOrigin: `${x}px -20px`, transition: `transform 1.3s ${i * 40}ms cubic-bezier(.6,0,.2,1)` }}>
          <path d={`M${x - 14} 0h28L${x + 105} 860H${x - 105}z`} mask="url(#seat-beam)" style={{ fill: beam, opacity: light, transition: 'fill .8s, opacity .8s' }} />
          <path d={`M${x - 24} -40h48v46h-48z`} fill={INK} stroke={LINE} strokeWidth="3" />
        </g>
      ))}
    </svg>
  )
}

// A long pointed panel with a thin line running out to both sides of the TV.
const LOOK = {
  dark: ['#0a1448', '#040822', '#fff'],
  picked: ['#ffc05a', '#f28705', '#1a0e00'],
  right: ['#49d07c', '#138043', '#fff'],
  gold: ['#ffe08a', '#f2a31b', '#1a0e00'],
}
export function Lozenge({ x, y, w, h, look = 'dark', tails = true, className = '', children, ...rest }) {
  const [top, bottom, ink] = LOOK[look]
  const tip = h * 0.42
  const id = `loz-${look}`
  return (
    <div className={`absolute ${className}`} style={{ left: x, top: y, width: w, height: h, color: ink }} {...rest}>
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient></defs>
        {tails && <path d={`M-3000 ${h / 2}H0M${w} ${h / 2}h3000`} stroke={LINE} strokeWidth="4" />}
        <path d={`M0 ${h / 2}L${tip} 3H${w - tip}L${w} ${h / 2}L${w - tip} ${h - 3}H${tip}z`} fill={`url(#${id})`} stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
      </svg>
      <div className="relative flex h-full items-center" style={{ paddingLeft: tip + 14, paddingRight: tip + 14 }}>{children}</div>
    </div>
  )
}

// A person behind a lit desk in the middle of the studio.
export function Seat({ x, seed, hop, children }) {
  return (
    <div className="absolute top-[136px] w-[250px]" style={{ left: x }}>
      <div className="flex justify-center"><Person seed={seed} size={156} hop={hop} /></div>
      <svg viewBox="0 0 250 160" className="absolute top-[196px] left-0 w-[250px] overflow-visible" aria-hidden="true">
        <path d="M22 26h206l-22 134H44z" fill="#0c1a5c" stroke={LINE} strokeWidth="4" />
        <path d="M0 4h250l-14 24H14z" fill="#dfe8ff" stroke={INK} strokeWidth="4" />
      </svg>
      <div className="absolute top-[232px] left-[30px] w-[190px] text-center">{children}</div>
    </div>
  )
}

export { INK, LINE, ORANGE }
