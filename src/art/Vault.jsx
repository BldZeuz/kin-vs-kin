const INK = '#120a06'
const GOLD = '#ffcf5a'

// The briefcase studio: gold light, a dark floor, and the Banker's window up high.
// Shapes run past 1600x900 so odd screens have no bars.
export function VaultBackdrop({ banker = false }) {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="vault-wall"><stop offset="0" stopColor="#ffb03a" /><stop offset=".3" stopColor="#c4511b" /><stop offset=".65" stopColor="#55122b" /><stop offset="1" stopColor="#180818" /></radialGradient>
        <linearGradient id="vault-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0c0" stopOpacity=".4" /><stop offset="1" stopColor="#fff0c0" stopOpacity="0" /></linearGradient>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#180818" />
      <ellipse cx="800" cy="300" rx="1300" ry="760" fill="url(#vault-wall)" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${200 + i * 100} -400V640`} stroke="#ffdf95" strokeWidth="4" opacity=".16" />)}
      {[[260, 20], [560, 9], [1040, -9], [1340, -20]].map(([x, a]) => <path key={x} d={`M${x - 18} -40h36l120 760h-276z`} fill="url(#vault-beam)" transform={`rotate(${a} ${x} 0)`} />)}
      {/* the Banker, watching from the window */}
      <g>
        <rect x="690" y="-14" width="220" height="86" rx="10" fill="#0b0508" stroke={GOLD} strokeWidth="5" />
        <path d="M700 -6h200v70H700z" style={{ fill: banker ? '#ffb547' : '#2b1418', transition: 'fill .5s' }} />
        <path d="M752 64q4-30 32-34a17 19 0 1 1 32 0q28 4 32 34z" fill="#0b0508" />
      </g>
      <rect x="-3000" y="664" width="7600" height="3200" fill="#1d0a18" />
      <path d="M-3000 664h7600" stroke={GOLD} strokeWidth="6" />
      {[0, 1, 2].map((i) => <ellipse key={i} cx="800" cy="770" rx={330 + i * 210} ry={44 + i * 26} fill="none" stroke={GOLD} strokeWidth="4" opacity={0.55 - i * 0.16} />)}
    </svg>
  )
}

// The Banker's telephone.
export function RotaryPhone({ size = 80, ringing = false }) {
  return (
    <svg viewBox="0 0 120 110" width={size} height={size * 0.92} className="overflow-visible" aria-hidden="true">
      {ringing && (
        <g stroke={GOLD} strokeWidth="5" strokeLinecap="round" fill="none" className="animate-twinkle">
          <path d="M8 20Q-6 36 8 54M112 20Q126 36 112 54M-6 12Q-26 36 -6 62M126 12Q146 36 126 62" />
        </g>
      )}
      <g className={ringing ? 'animate-ring' : ''} style={{ transformOrigin: '60px 30px' }}>
        <path d="M18 32Q60 4 102 32l8 16q-10 8-22 2l-4-12Q60 28 36 38l-4 12q-12 6-22-2z" fill="#d3222a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
      <path d="M26 52h68l10 42H16z" fill="#d3222a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <circle cx="60" cy="70" r="18" fill="#fff" stroke={INK} strokeWidth="4" /><circle cx="60" cy="70" r="7" fill={INK} />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={60 + Math.cos((i * Math.PI) / 4) * 12.5} cy={70 + Math.sin((i * Math.PI) / 4) * 12.5} r="2.2" fill={INK} />)}
    </svg>
  )
}

// A brushed-metal case. `look`: steel, player (gold), selected (lit) or open.
const METAL = { steel: ['#f4f7fb', '#9aa6b5'], player: ['#ffe9a6', '#d8941d'], selected: ['#ffffff', '#ffd25e'], open: ['#6a5560', '#38242f'] }
export function BriefcaseIcon({ num, look = 'steel', size = 120, children }) {
  const [light, dark] = METAL[look]
  const id = `case-${look}`
  return (
    <svg viewBox="0 0 120 92" width={size} height={size * 0.767} className="overflow-visible" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor={light} /><stop offset=".5" stopColor={dark} /><stop offset=".56" stopColor={light} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      {look === 'selected' && <rect x="-6" y="8" width="132" height="90" rx="14" fill="#ffe28a" opacity=".55" className="animate-twinkle" />}
      <path d="M42 22V11q0-6 6-6h24q6 0 6 6v11" fill="none" stroke="#2a2630" strokeWidth="7" />
      <rect x="4" y="18" width="112" height="70" rx="8" fill={`url(#${id})`} stroke="#2a2630" strokeWidth="4" />
      <path d="M4 34h112" stroke="#2a2630" strokeWidth="2.5" opacity=".5" />
      {[22, 86].map((x) => <rect key={x} x={x} y="28" width="12" height="12" rx="2" fill="#fff" stroke="#2a2630" strokeWidth="2.5" />)}
      {num !== undefined && look !== 'open' && <>
        <circle cx="60" cy="57" r="24" fill="#1a1119" stroke={GOLD} strokeWidth="3" />
        <text x="60" y="68" textAnchor="middle" fontWeight="800" fontSize="31" fill="#fff">{num}</text>
      </>}
      {children}
    </svg>
  )
}

// The glass-covered button.
export const DealButton = ({ lit, size = 130 }) => (
  <svg viewBox="0 0 130 110" width={size} height={size * 0.846} aria-hidden="true">
    <path d="M8 70h114l8 36H0z" fill="#c9d2dc" stroke={INK} strokeWidth="4" /><ellipse cx="65" cy="70" rx="40" ry="13" fill="#6d0f15" stroke={INK} strokeWidth="4" />
    <path d="M27 66q0-24 38-24t38 24q0 12-38 12T27 66z" fill={lit ? '#ff3b3b' : '#b3131b'} stroke={INK} strokeWidth="4" className={lit ? 'animate-twinkle' : ''} />
    <path d="M14 70V24q0-10 10-10h82q10 0 10 10v46" fill="#d9f1ff" fillOpacity=".18" stroke="#e8f6ff" strokeWidth="4" style={{ transform: lit ? 'rotate(-34deg)' : 'none', transformOrigin: '14px 70px', transition: 'transform .5s' }} />
  </svg>
)
