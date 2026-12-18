// Cut-paper neighbors. The seed picks a stable look for each player.
const SKIN = ['#f0c9a0', '#c98d5d', '#8a5635', '#e3ad7d', '#5e3a26']
const HAIR = ['#2e1d14', '#6b3a1c', '#1d2430', '#8d8577', '#b5622a']
const TOP = ['#e6a91f', '#1f4d3a', '#fbf5e6', '#2b5c8a', '#c8331f', '#70355a']

const hairShapes = [
  <path key="a" d="M18 34 Q16 10 40 10 Q64 10 62 34 L56 26 Q40 18 24 28z" />,
  <g key="b"><circle cx="40" cy="22" r="23" /><circle cx="20" cy="32" r="10" /><circle cx="60" cy="32" r="10" /></g>,
  <path key="c" d="M16 58 Q12 8 40 9 Q68 8 64 58 L55 56 L56 28 L24 28 L25 56z" />,
  <path key="d" d="M20 28 L22 12 L32 17 L40 7 L48 17 L58 12 L60 28z" />,
  <g key="e"><circle cx="40" cy="8" r="9" /><path d="M19 32 Q18 12 40 12 Q62 12 61 32 Q40 18 19 32z" /></g>,
]

export function Person({ seed, size = 80, hop = false, style }) {
  const pick = (list, salt) => list[(seed * 7 + salt * 3) % list.length]
  return (
    <svg viewBox="0 0 80 130" width={size} height={size * 1.625} style={style} className={hop ? 'animate-hop' : ''} aria-hidden="true">
      <path d="M8 130 L14 78 Q40 60 66 78 L72 130z" fill={pick(TOP, 1)} />
      {seed % 2 ? <path d="M12 98h56M10 114h60" stroke="#2e1d14" strokeWidth="5" opacity=".35" /> : <path d="M28 70 L40 88 L52 70" fill="none" stroke="#2e1d14" strokeWidth="4" opacity=".5" />}
      <rect x="33" y="56" width="14" height="18" fill={pick(SKIN, 2)} />
      <ellipse cx="40" cy="40" rx="20" ry="23" fill={pick(SKIN, 2)} />
      <g fill={pick(HAIR, seed % 5)}>{hairShapes[seed % hairShapes.length]}</g>
      <g fill="#2e1d14"><circle cx="32" cy="41" r="2.6" /><circle cx="48" cy="41" r="2.6" /></g>
      <path d={hop ? 'M31 49 Q40 61 49 49z' : 'M33 51 Q40 56 47 51'} fill={hop ? '#2e1d14' : 'none'} stroke="#2e1d14" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}
