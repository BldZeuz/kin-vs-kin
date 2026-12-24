// Fiesta night on the block: banderitas, lanterns and a sari-sari store street.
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

export function FiestaBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#2b2350" />
      <rect x="-3000" y="420" width="7600" height="400" fill="#3f2f66" />
      {[[120, 190], [420, 110], [760, 170], [1090, 100], [1330, 210], [1520, 130]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r="4" fill="#ffd36b" className="animate-twinkle" style={{ animationDelay: `${-i * 0.5}s` }} />
      ))}
      {/* Rooftops along the street */}
      <path d="M-3000 640h2960l110-90 130 90h150v-70h180v70h230l100-80 120 80h260v-90h190v90h140l120-90 130 90h2700v300H-3000z" fill="#1f193b" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      {[[40, 670], [250, 610], [330, 610], [870, 600], [960, 600], [1240, 670]].map(([x, y]) => <rect key={x} x={x} y={y} width="34" height="38" fill="#ffd36b" stroke={INK} strokeWidth="4" />)}
      <rect x="-3000" y="800" width="7600" height="3100" fill="#4a3324" />
      <path d="M-3000 800h7600" stroke={INK} strokeWidth="7" />
      <Banderitas y={-14} dip={46} />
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
