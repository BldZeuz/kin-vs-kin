// The trivia studio: violet light columns behind a wall of blue screens.
// Shapes run past 1600x900 so odd screens have no bars.
export function QuizBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="quiz-wall"><stop offset="0" stopColor="#7a5bff" /><stop offset=".4" stopColor="#3a1fa8" /><stop offset="1" stopColor="#0d0730" /></radialGradient>
        <linearGradient id="quiz-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1a7a" /><stop offset="1" stopColor="#080420" /></linearGradient>
        <linearGradient id="quiz-col" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b9a6ff" stopOpacity="0" /><stop offset=".5" stopColor="#d7ccff" stopOpacity=".55" /><stop offset="1" stopColor="#b9a6ff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#0d0730" />
      <ellipse cx="800" cy="380" rx="1350" ry="720" fill="url(#quiz-wall)" />
      {Array.from({ length: 27 }, (_, i) => <rect key={i} x={-520 + i * 100} y="-400" width="34" height="1110" fill="url(#quiz-col)" />)}
      {[14, 1586].map((x) => Array.from({ length: 9 }, (_, i) => <circle key={`${x}${i}`} cx={x} cy={40 + i * 78} r="8" fill="#fff" className="animate-twinkle" style={{ animationDelay: `${-i * 0.35}s` }} />))}
      <rect x="-3000" y="708" width="7600" height="3200" fill="url(#quiz-floor)" />
      <path d="M-3000 708h7600" stroke="#c9bcff" strokeWidth="5" />
      {[0, 1, 2].map((i) => <ellipse key={i} cx="800" cy="880" rx={520 + i * 240} ry={52 + i * 30} fill="none" stroke="#a78fff" strokeWidth="4" opacity={0.5 - i * 0.14} />)}
    </svg>
  )
}
