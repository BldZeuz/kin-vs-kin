const INK = '#17100b'
const LAMP = '#ffd36b'

// Corner Bank & Vault backdrop on the 1600x900 stage.
// Shapes extend past the viewBox so odd screen ratios have no letterbox bars.
export function VaultBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <rect x="-3000" y="-3000" width="7600" height="7600" fill="#22162b" />
      <path d="M220 900V240Q220 30 800 30T1380 240V900z" fill="#321f3f" stroke={INK} strokeWidth="6" />
      <path d="M280 900V260Q280 86 800 86T1320 260V900z" fill="#291a34" stroke="#4d2e60" strokeWidth="4" />
      {/* subtle vault rivets */}
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={`l${i}`} cx={248} cy={220 + i * 48} r="5" fill="#4d2e60" />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={`r${i}`} cx={1352} cy={220 + i * 48} r="5" fill="#4d2e60" />
      ))}
      {/* marquee rail lights */}
      <path d="M0 32h1600" stroke="#4d2e60" strokeWidth="4" />
      {Array.from({ length: 21 }, (_, i) => (
        <circle
          key={i}
          cx={36 + i * 76}
          cy={32}
          r="7"
          fill={i % 2 ? LAMP : '#e2583f'}
          className="animate-twinkle"
          style={{ animationDelay: `${-(i * 0.4)}s` }}
        />
      ))}
      {/* stage floor */}
      <rect x="-3000" y="756" width="7600" height="3200" fill="#3b2417" />
      <path d="M-3000 756h7600" stroke="#e6a91f" strokeWidth="6" />
      <path d="M-3000 762h7600" stroke={INK} strokeWidth="5" />
    </svg>
  )
}

// Vintage cut-paper rotary telephone for the Banker.
export function RotaryPhone({ size = 80, ringing = false }) {
  return (
    <svg viewBox="0 0 120 110" width={size} height={size * 0.92} className="overflow-visible" aria-hidden="true">
      {ringing && (
        <g stroke={LAMP} strokeWidth="5" strokeLinecap="round" fill="none" className="animate-twinkle">
          <path d="M12 24Q2 38 12 52" />
          <path d="M108 24Q118 38 108 52" />
        </g>
      )}
      <g className={ringing ? 'animate-ring' : ''} style={{ transformOrigin: '60px 30px' }}>
        <path d="M18 32Q60 4 102 32l8 16q-10 8-22 2l-4-12Q60 28 36 38l-4 12q-12 6-22-2z" fill="#c8331f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
      <path d="M26 52h68l10 42H16z" fill="#c8331f" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <circle cx="60" cy="70" r="18" fill="#fbf5e6" stroke={INK} strokeWidth="4" />
      <circle cx="60" cy="70" r="7" fill={INK} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const ang = (i * Math.PI * 2) / 8
        return <circle key={i} cx={60 + Math.cos(ang) * 12.5} cy={70 + Math.sin(ang) * 12.5} r="2.2" fill={INK} />
      })}
    </svg>
  )
}

// Painted tin briefcase tile used for standalone displays and titles.
export function BriefcaseIcon({ num, look = 'gold', size = 120 }) {
  const fill = look === 'player' ? '#70355a' : look === 'selected' ? '#ffd36b' : look === 'dark' ? '#33243f' : '#e6a91f'
  const ink = look === 'player' || look === 'dark' ? '#fbf5e6' : INK
  return (
    <svg viewBox="0 0 120 96" width={size} height={size * 0.8} aria-hidden="true">
      <path d="M40 24V12q0-6 6-6h28q6 0 6 6v12" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <rect x="6" y="22" width="108" height="66" rx="6" fill={fill} stroke={INK} strokeWidth="6" />
      <rect x="18" y="32" width="84" height="46" rx="3" fill="none" stroke={ink} strokeWidth="2.5" opacity=".45" />
      <rect x="20" y="18" width="14" height="10" rx="2" fill="#fbf5e6" stroke={INK} strokeWidth="3.5" />
      <rect x="86" y="18" width="14" height="10" rx="2" fill="#fbf5e6" stroke={INK} strokeWidth="3.5" />
      {num !== undefined && (
        <text x="60" y="67" textAnchor="middle" fontFamily="Shrikhand" fontSize="36" fill={ink}>
          {num}
        </text>
      )}
    </svg>
  )
}
