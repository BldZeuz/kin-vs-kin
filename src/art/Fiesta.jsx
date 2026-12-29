// A sunny noon-show set with banderitas and a light-up floor.
// Shapes extend past 1600x900 so wide or tall TV screens have no black bars.
const INK = '#17100b'
const PAPER = ['#c8331f', '#ffd36b', '#2f7a5b', '#fbf5e6', '#f08a24', '#4b86bd']

function Banderitas({ y, dip, from = -400, to = 2000, shift = 0 }) {
  const span = 800
  const flags = []
  for (let x0 = from; x0 < to; x0 += span) {
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12
      flags.push({ x: x0 + t * span, y: y + 4 * dip * t * (1 - t), c: PAPER[(i + shift + x0 / span + 12) % PAPER.length | 0] })
    }
  }
  const line = Array.from({ length: Math.ceil((to - from) / span) }, (_, k) => `M${from + k * span} ${y}q${span / 2} ${dip * 2} ${span} 0`).join('')
  return (
    <g>
      <path d={line} fill="none" stroke={INK} strokeWidth="4" />
      {flags.map((f, i) => <path key={i} d={`M${f.x - 20} ${f.y}h40l-20 44z`} fill={f.c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />)}
    </g>
  )
}

const RAYS = Array.from({ length: 18 }, (_, i) => `rotate(${i * 20} 800 470)`)

export function FiestaBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="noon-wall"><stop offset="0" stopColor="#ffe45c" /><stop offset=".45" stopColor="#ff9d1e" /><stop offset="1" stopColor="#e0402a" /></radialGradient>
        <linearGradient id="noon-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a2be0" /><stop offset="1" stopColor="#3c0d78" /></linearGradient>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#e0402a" />
      <ellipse cx="800" cy="470" rx="1500" ry="1000" fill="url(#noon-wall)" />
      {/* the sun behind the stage */}
      {RAYS.map((r) => <path key={r} d="M800 470L590 -2600h420z" fill="#fff3b0" opacity=".3" transform={r} />)}
      <circle cx="800" cy="470" r="420" fill="#ffd93b" opacity=".55" />
      {[-40, 1500].map((x, k) => (
        <g key={x}>
          <rect x={x} y="120" width="140" height="620" rx="16" fill="#12a5b5" stroke={INK} strokeWidth="6" />
          {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={x + 70} cy={172 + i * 86} r="24" fill={PAPER[(i + k) % PAPER.length]} stroke={INK} strokeWidth="5" className="animate-twinkle" style={{ animationDelay: `${-i * 0.4}s` }} />)}
        </g>
      ))}
      <rect x="-3000" y="730" width="7600" height="3200" fill="url(#noon-floor)" />
      <path d="M-3000 730h7600" stroke="#ffe45c" strokeWidth="10" />
      <ellipse cx="800" cy="860" rx="640" ry="80" fill="#fff" opacity=".12" />
      <Banderitas y={-14} dip={40} />
    </svg>
  )
}

// A five-pointed Christmas lantern, used on the title screen and the poster.
export function Parol({ size = 120 }) {
  return (
    <svg viewBox="0 0 120 150" width={size} height={size * 1.25} aria-hidden="true">
      <path d="M60 6l14 36 38 2-30 24 11 38-33-22-33 22 11-38L8 44l38-2z" fill="#ffd36b" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="60" cy="58" r="15" fill="#c8331f" stroke={INK} strokeWidth="5" />
      <path d="M27 106l-7 36M34 106l4 36M93 106l7 36M86 106l-4 36" stroke="#f08a24" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}
