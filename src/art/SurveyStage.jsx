const INK = '#0b1330'
const GOLD = '#ffc93c'

// The survey game studio. Shapes run past 1600x900 so odd screens have no bars.
export function SurveyStage() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="stage-wall" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ff9a2e" /><stop offset=".22" stopColor="#e2521d" /><stop offset=".5" stopColor="#8d1f3a" /><stop offset="1" stopColor="#1b1446" />
        </radialGradient>
        <linearGradient id="stage-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2a86" /><stop offset="1" stopColor="#120d33" /></linearGradient>
        <linearGradient id="stage-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" stopOpacity=".34" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0" /></linearGradient>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#1b1446" />
      <ellipse cx="800" cy="430" rx="1250" ry="760" fill="url(#stage-wall)" />
      <g fill="#ffd36b" opacity=".13">{Array.from({ length: 18 }, (_, i) => <path key={i} d="M800 430L730 -1500h140z" transform={`rotate(${i * 20} 800 430)`} />)}</g>
      <rect x="-3000" y="770" width="7600" height="3100" fill="url(#stage-floor)" />
      <path d="M-3000 770h7600" stroke={GOLD} strokeWidth="6" />
      {[0, 1, 2, 3].map((i) => <ellipse key={i} cx="800" cy="880" rx={420 + i * 230} ry={34 + i * 24} fill="none" stroke="#6b55c9" strokeWidth="4" opacity={0.6 - i * 0.12} />)}
      {/* light towers */}
      {[-96, 1616].map((x) => (
        <g key={x}><path d={`M${x} -40h80v820h-80z`} fill="#2a1f66" stroke={INK} strokeWidth="6" />
          {Array.from({ length: 13 }, (_, i) => <circle key={i} cx={x + 40} cy={30 + i * 60} r="13" fill={GOLD} className="animate-twinkle" style={{ animationDelay: `${-i * 0.3}s` }} />)}</g>
      ))}
      {[[120, 24], [420, 12], [1180, -12], [1480, -24]].map(([x, tilt]) => (
        <g key={x} transform={`rotate(${tilt} ${x} 0)`}><path d={`M${x - 22} 20h44L${x + 150} 760H${x - 150}z`} fill="url(#stage-beam)" /><path d={`M${x - 26} -30h52v44h-52z`} fill={INK} /></g>
      ))}
    </svg>
  )
}

// The big board's rim: gold, rounded, with chasing bulbs.
export function BoardFrame({ x, y, w, h, children }) {
  const across = Math.floor(w / 46)
  const down = Math.floor(h / 46)
  const bulbs = [
    ...Array.from({ length: across }, (_, i) => [46 + (i * (w - 92)) / (across - 1), 14]),
    ...Array.from({ length: down }, (_, i) => [w - 14, 46 + (i * (h - 92)) / (down - 1)]),
    ...Array.from({ length: across }, (_, i) => [w - 46 - (i * (w - 92)) / (across - 1), h - 14]),
    ...Array.from({ length: down }, (_, i) => [14, h - 46 - (i * (h - 92)) / (down - 1)]),
  ]
  return (
    <div className="absolute" style={{ left: x, top: y, width: w, height: h }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs><linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset=".5" stopColor="#f2a31b" /><stop offset="1" stopColor="#b8650d" /></linearGradient></defs>
        <rect x="6" y="12" width={w} height={h} rx="46" fill="#0b0826" opacity=".55" />
        <rect width={w} height={h} rx="46" fill="url(#rim)" stroke={INK} strokeWidth="6" />
        <rect x="28" y="28" width={w - 56} height={h - 56} rx="24" fill="#0c1640" stroke={INK} strokeWidth="5" />
        {bulbs.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="7" fill="#fffbe6" stroke="#8a4a08" strokeWidth="2" className="animate-twinkle" style={{ animationDuration: '0.6s', animationDelay: `${-(i % 4) * 0.3}s` }} />)}
      </svg>
      <div className="absolute inset-[34px]">{children}</div>
    </div>
  )
}

// A lit number display, used for the bank and the scores.
export const Digits = ({ children, size, className = '' }) => (
  <div className={`flex items-center justify-center rounded-[12px] border-[5px] border-[#ffc93c] bg-[#0a0d24] font-extrabold text-[#fff6d6] tabular-nums shadow-[inset_0_0_22px_#000] ${className}`} style={{ fontSize: size, lineHeight: 1 }}>{children}</div>
)

// The line of text under the board that says what happens next.
export const StatusBar = ({ children, hot }) => (
  <div className="absolute bottom-[20px] left-0 flex w-full justify-center">
    <div key={children} role="status" className={`animate-pop rounded-full border-[5px] px-12 py-1.5 text-[38px] leading-[46px] font-extrabold whitespace-nowrap ${hot ? 'border-[#fff6d6] bg-[#d3222a] text-white' : 'border-[#ffc93c] bg-[#0c1640] text-white'}`}>{children}</div>
  </div>
)
