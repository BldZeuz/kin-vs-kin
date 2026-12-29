// The music studio: a neon concert stage with moving lights and a light-up floor.
// Shapes run past 1600x900 so odd screens have no bars.
const BEAMS = [[180, 24, '#ff3fbf'], [480, 10, '#43e8ff'], [1120, -10, '#ffd24a'], [1420, -24, '#ff3fbf']]

export function VideokeBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="tune-wall"><stop offset="0" stopColor="#c0269c" /><stop offset=".42" stopColor="#5a1487" /><stop offset="1" stopColor="#12042b" /></radialGradient>
        <linearGradient id="tune-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a1080" /><stop offset="1" stopColor="#10032a" /></linearGradient>
        {BEAMS.map(([x, , c]) => <linearGradient key={x} id={`tune-beam-${x}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".5" /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient>)}
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#12042b" />
      <ellipse cx="800" cy="360" rx="1300" ry="720" fill="url(#tune-wall)" />
      {/* neon sound waves around the stage */}
      {[0, 1, 2, 3].map((i) => <ellipse key={i} cx="800" cy="700" rx={760 + i * 130} ry={640 + i * 110} fill="none" stroke={i % 2 ? '#43e8ff' : '#ff62c8'} strokeWidth="7" opacity={0.75 - i * 0.15} />)}
      {BEAMS.map(([x, a, c]) => (
        <g key={x} transform={`rotate(${a} ${x} 0)`}>
          <path d={`M${x - 16} -40h32l130 800h-292z`} fill={`url(#tune-beam-${x})`} />
          <circle cx={x} cy="6" r="14" fill={c} />
        </g>
      ))}
      <rect x="-3000" y="708" width="7600" height="3200" fill="url(#tune-floor)" />
      {Array.from({ length: 23 }, (_, i) => <path key={i} d={`M${800 + (i - 11) * 110} 708L${800 + (i - 11) * 330} 1400`} stroke="#ff62c8" strokeWidth="3" opacity=".35" />)}
      {[738, 786, 860].map((y) => <path key={y} d={`M-3000 ${y}h7600`} stroke="#ff62c8" strokeWidth="3" opacity=".35" />)}
      <path d="M-3000 708h7600" stroke="#6ff3ff" strokeWidth="6" />
    </svg>
  )
}

export function Record({ size = 330, playing, reverse }) {
  const label = reverse ? '#ff3b4e' : '#ffd24a'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 280 280" className={`h-full w-full ${playing ? (reverse ? 'animate-spin-rev' : 'animate-spin-slow') : ''}`} aria-hidden="true">
        <circle cx="140" cy="140" r="134" fill="#0b0614" stroke="#ff62c8" strokeWidth="4" />
        {[116, 100, 84, 68].map((r) => <circle key={r} cx="140" cy="140" r={r} fill="none" stroke="#43305e" strokeWidth="3" />)}
        <path d="M140 20a120 120 0 0 1 85 35L166 114a37 37 0 0 0-26-11zM140 260a120 120 0 0 1-85-35l59-59a37 37 0 0 0 26 11z" fill="#fff" opacity=".13" />
        <circle cx="140" cy="140" r="50" fill={label} /><path d="M118 166v-44l46-10v44" fill="none" stroke="#160632" strokeWidth="8" /><circle cx="110" cy="166" r="11" fill="#160632" /><circle cx="156" cy="156" r="11" fill="#160632" />
        <circle cx="140" cy="140" r="7" fill="#fff" />
      </svg>
    </div>
  )
}

const LEVELS = [0.5, 0.72, 0.95, 0.6, 0.86, 1, 0.68, 0.9, 0.52, 0.8, 1, 0.74, 0.92, 0.58, 0.84, 0.66]
export const Equalizer = ({ playing, reverse, height = 150, width = 26 }) => (
  <div className="flex items-end gap-[8px]" style={{ height }} aria-hidden="true">
    {LEVELS.map((h, i) => (
      <span key={i} className={`origin-bottom rounded-[4px] ${playing ? 'animate-eq' : ''}`}
        style={{ width, height: h * height, background: reverse ? 'linear-gradient(#ffd24a, #ff3b4e)' : 'linear-gradient(#ff62c8, #6ff3ff)', transform: playing ? undefined : 'scaleY(.12)', transition: 'transform .3s', animationDelay: `${-i * 0.17}s` }} />
    ))}
  </div>
)
