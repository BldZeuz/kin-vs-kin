// Deep royal-blue quiz-show stage backdrop for Block Trivia.
// Shapes extend past 1600x900 so wide/tall TV screens have no black bars.
const BULB_XS = Array.from({ length: 20 }, (_, i) => 40 + i * 80)

export function QuizBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      {/* Bleed background */}
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#0d1e30" />

      {/* Main theater wall */}
      <rect x="-200" y="0" width="2000" height="720" fill="#102338" />

      {/* Subtle vertical ribbed lighting panels */}
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={i * 100} y="0" width="44" height="720" fill="#17324f" opacity={i % 2 ? 0.45 : 0.25} />
      ))}

      {/* Soft central stage glow */}
      <ellipse cx="800" cy="360" rx="760" ry="340" fill="#2b5c8a" opacity="0.24" />

      {/* Architectural side columns */}
      <g stroke="#0a1522" strokeWidth="6">
        <rect x="-30" y="0" width="54" height="720" fill="#183654" />
        <rect x="1576" y="0" width="54" height="720" fill="#183654" />
      </g>

      {/* Subtle scalloped valance & warm twinkling stage lights */}
      <path d="M-40 0h1680v28q-42 20-84 0t-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0-84 0z" fill="#193b5c" stroke="#09131f" strokeWidth="5" />
      {BULB_XS.map((x, i) => (
        <circle key={x} cx={x} cy="16" r="7" fill="#ffd36b" className="animate-twinkle" style={{ animationDelay: `${-i * 0.27}s` }} />
      ))}

      {/* Warm wood stage floor */}
      <rect x="-3000" y="704" width="7600" height="3200" fill="#2a1911" />
      <rect x="-3000" y="692" width="7600" height="22" fill="#e6a91f" stroke="#17100b" strokeWidth="5" />
      <path d="M-3000 714h7600" stroke="#17100b" strokeWidth="5" />
    </svg>
  )
}
