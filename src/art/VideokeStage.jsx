// Teal-midnight videoke neon stage backdrop for Videoke Showdown.
// Shapes extend past 1600x900 so wide/tall TV screens have no black bars.
const BULB_XS = Array.from({ length: 20 }, (_, i) => 40 + i * 80)

export function VideokeBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      {/* Bleed background */}
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#081d22" />
      <rect x="-200" y="0" width="2000" height="720" fill="#0b262c" />

      {/* Warm retro acoustic slats */}
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={i * 100} y="0" width="46" height="720" fill="#123a42" opacity={i % 2 ? 0.5 : 0.28} />
      ))}

      {/* Stage spotlights */}
      <polygon points="240,0 580,720 40,720" fill="#ffd36b" opacity="0.06" />
      <polygon points="1360,0 1560,720 1020,720" fill="#e2583f" opacity="0.06" />
      <ellipse cx="800" cy="360" rx="680" ry="300" fill="#1a6f78" opacity="0.22" />

      {/* Speaker stacks on far edges */}
      <g stroke="#081216" strokeWidth="6">
        <rect x="-26" y="180" width="66" height="530" fill="#1d2c31" />
        <circle cx="10" cy="300" r="24" fill="#0e181b" />
        <circle cx="10" cy="460" r="28" fill="#0e181b" />
        <rect x="1560" y="180" width="66" height="530" fill="#1d2c31" />
        <circle cx="1590" cy="300" r="24" fill="#0e181b" />
        <circle cx="1590" cy="460" r="28" fill="#0e181b" />
      </g>

      {/* Top marquee bulbs */}
      <rect x="-40" y="0" width="1680" height="30" fill="#145c63" stroke="#081216" strokeWidth="5" />
      {BULB_XS.map((x, i) => (
        <circle key={x} cx={x} cy="15" r="7" fill={i % 2 ? '#ffd36b' : '#e2583f'} className="animate-twinkle" style={{ animationDelay: `${-i * 0.23}s` }} />
      ))}

      {/* Polished wood stage deck */}
      <rect x="-3000" y="704" width="7600" height="3200" fill="#2a1911" />
      <rect x="-3000" y="692" width="7600" height="22" fill="#e6a91f" stroke="#17100b" strokeWidth="5" />
      <path d="M-3000 714h7600" stroke="#17100b" strokeWidth="5" />
    </svg>
  )
}
