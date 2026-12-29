import { Person } from './Person.jsx'

const INK = '#17100b'
const LAMP = '#ffd36b'
const art = 'block h-full w-full'
const People = ({ seeds, x, y, gap = 44, size = 62 }) => seeds.map((s, i) => (
  <g key={s} transform={`translate(${x + i * gap} ${y})`}><Person seed={s} size={size} /></g>
))

const Kin = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#8d1f3a" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M200 130L170 -260h60z" fill="#e2521d" opacity=".75" transform={`rotate(${i * 30} 200 130)`} />)}
    <path d="M0 262h400v38H0z" fill="#3b2a86" stroke="#ffc93c" strokeWidth="4" />
    <rect x="96" y="34" width="208" height="176" rx="20" fill="#f2a31b" stroke={INK} strokeWidth="6" /><rect x="110" y="48" width="180" height="148" rx="8" fill="#0c1640" stroke={INK} strokeWidth="3" />
    {[60, 82, 104, 126, 148, 170, 192].flatMap((n) => [[n + 74, 41], [n + 74, 203]]).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="#fffbe6" />)}
    {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <g key={`${r}${c}`}><rect x={117 + c * 85} y={56 + r * 34} width="81" height="28" rx="4" fill="#2a62c4" stroke="#dbe9ff" strokeWidth="2.5" />
      {r + c * 4 < 2 ? <><path d={`M${124 + c * 85} ${70 + r * 34}h40`} stroke="#fff" strokeWidth="7" /><path d={`M${174 + c * 85} ${70 + r * 34}h16`} stroke={LAMP} strokeWidth="9" /></> : <text x={157 + c * 85} y={78 + r * 34} textAnchor="middle" fontWeight="800" fontSize="21" fill="#fff">{r + 1 + c * 4}</text>}</g>))}
    <People seeds={[1, 2, 3]} x={0} y={158} gap={27} /><People seeds={[6, 7, 8]} x={284} y={158} gap={27} />
    {[[0, '#c8331f'], [284, '#2b5c8a']].map(([x, fill]) => <g key={x}><path d={`M${x + 4} 232h108l-6 80H${x + 10}z`} fill={fill} stroke={INK} strokeWidth="5" /><path d={`M${x - 3} 222h122v14h-122z`} fill="#ffc93c" stroke={INK} strokeWidth="4" /></g>)}
  </svg>
)

const Five = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#c8331f" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M200 150L168 -260h64z" fill="#d9492f" transform={`rotate(${i * 30} 200 150)`} />)}
    <path d="M184 18h32v30h-32z" fill={INK} /><path d="M284 62l20 20" stroke={INK} strokeWidth="16" />
    <circle cx="200" cy="154" r="112" fill={INK} /><circle cx="200" cy="154" r="98" fill="#fbf5e6" />
    <path d="M200 154V72A82 82 0 1 1 122 179z" fill="#e6a91f" />
    <text x="200" y="196" textAnchor="middle" fontSize="120" fontFamily="Shrikhand" fill={INK}>5</text>
    <People seeds={[9]} x={10} y={176} size={82} /><People seeds={[4]} x={308} y={176} size={82} />
  </svg>
)

const Climb = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#071033" /><circle cx="200" cy="90" r="120" fill="#2448c0" opacity=".55" />
    {[[30, -24], [120, -10], [280, 10], [370, 24]].map(([x, a]) => <path key={x} d={`M${x - 6} -10h12l46 240h-104z`} fill="#7ea8ff" opacity=".3" transform={`rotate(${a} ${x} 0)`} />)}
    <ellipse cx="200" cy="176" rx="170" ry="20" fill="#0f1f66" stroke="#a9c0ff" strokeWidth="3" />
    <People seeds={[2]} x={96} y={66} size={66} /><People seeds={[9]} x={238} y={66} size={66} />
    {[94, 236].map((x) => <g key={x}><path d={`M${x + 4} 140h62l-7 38h-48z`} fill="#0c1a5c" stroke="#a9c0ff" strokeWidth="3" /><path d={`M${x - 3} 130h76v11h-76z`} fill="#dfe8ff" stroke={INK} strokeWidth="3" /></g>)}
    {[[40, 194, 320, 40, '#0a1448'], [22, 246, 170, 26, '#ff9f1c'], [208, 246, 170, 26, '#0a1448'], [22, 280, 170, 26, '#0a1448'], [208, 280, 170, 26, '#0a1448']].map(([x, y, w, h, fill]) => (
      <g key={`${x}${y}`}><path d={`M0 ${y + h / 2}h400`} stroke="#a9c0ff" strokeWidth="2" /><path d={`M${x} ${y + h / 2}l${h / 2} -${h / 2}h${w - h}l${h / 2} ${h / 2}l-${h / 2} ${h / 2}h-${w - h}z`} fill={fill} stroke="#a9c0ff" strokeWidth="3" /></g>
    ))}
    <path d="M78 214h244M112 226" stroke="#fff" strokeWidth="8" />
    {[[46, 266], [232, 266], [46, 300], [232, 300]].map(([x, y], i) => <text key={i} x={x} y={y} fontSize="19" fontWeight="800" fill={i ? '#ff9f1c' : INK}>{'ABCD'[i]}</text>)}
  </svg>
)

const Deal = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#22162b" />
    <path d="M64 300V116Q64 24 200 24T336 116V300z" fill="#321f3f" stroke={INK} strokeWidth="6" />
    {[70, 115, 160, 200, 240, 285, 330].map((x, i) => <circle key={x} cx={x} cy="22" r="6" fill={i % 2 ? LAMP : '#e2583f'} />)}
    <path d="M0 258h400v42H0z" fill="#3b2417" stroke={INK} strokeWidth="5" />
    {/* glowing open briefcase */}
    <path d="M120 132l80-90 80 90z" fill={LAMP} opacity=".22" />
    <path d="M140 120V98q0-10 10-10h100q10 0 10 10v22z" fill="#c8331f" stroke={INK} strokeWidth="5" />
    <rect x="116" y="128" width="168" height="106" rx="8" fill="#e6a91f" stroke={INK} strokeWidth="6" />
    <rect x="134" y="144" width="132" height="74" rx="4" fill="none" stroke={INK} strokeWidth="3" opacity=".35" />
    <text x="200" y="198" textAnchor="middle" fontFamily="Shrikhand" fontSize="54" fill={INK}>7</text>
    {/* vintage phone on right */}
    <path d="M300 186Q334 166 368 186l6 12-16 2-4-8q-20-8-38 0l-4 8-16-2z" fill="#c8331f" stroke={INK} strokeWidth="4" />
    <path d="M306 202h56l8 36h-72z" fill="#c8331f" stroke={INK} strokeWidth="4" />
    <circle cx="334" cy="218" r="12" fill="#fbf5e6" stroke={INK} strokeWidth="3" />
    <People seeds={[6]} x={20} y={168} size={82} />
  </svg>
)

const Trivia = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#102338" />
    <path d="M0 0h400v26H0z" fill="#1c3b5e" stroke={INK} strokeWidth="4" />
    {[35, 90, 145, 200, 255, 310, 365].map((x) => <circle key={x} cx={x} cy="13" r="5" fill={LAMP} />)}
    {/* Clue board frame */}
    <rect x="44" y="42" width="312" height="178" fill="#17100b" stroke={INK} strokeWidth="6" />
    {[0, 1, 2].map((c) => (
      <g key={c}>
        <rect x={54 + c * 98} y="52" width="90" height="30" fill="#1d456b" stroke={INK} strokeWidth="3" />
        <rect x={68 + c * 98} y="63" width="62" height="8" rx="2" fill="#fbf5e6" opacity="0.85" />
        {[0, 1, 2].map((r) => {
          const dd = c === 1 && r === 1
          return (
            <g key={r}>
              <rect x={54 + c * 98} y={88 + r * 42} width="90" height="36" fill={dd ? '#e6a91f' : '#2b5c8a'} stroke={INK} strokeWidth="3" />
              <text x={99 + c * 98} y={114 + r * 42} textAnchor="middle" fontFamily="Shrikhand" fontSize="22" fill={dd ? INK : LAMP}>
                {dd ? '★' : (r + 1) * 200}
              </text>
            </g>
          )
        })}
      </g>
    ))}
    {/* Podiums and players */}
    <path d="M0 248h400v52H0z" fill="#3b2417" stroke={INK} strokeWidth="5" />
    <rect x="46" y="232" width="96" height="58" fill="#c8331f" stroke={INK} strokeWidth="5" />
    <rect x="258" y="232" width="96" height="58" fill="#e6a91f" stroke={INK} strokeWidth="5" />
    <People seeds={[2]} x={62} y={180} size={66} />
    <People seeds={[8]} x={274} y={180} size={66} />
  </svg>
)

const Videoke = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#0b262c" />
    {/* neon marquee top */}
    <path d="M0 0h400v26H0z" fill="#145c63" stroke={INK} strokeWidth="4" />
    {[35, 90, 145, 200, 255, 310, 365].map((x, i) => <circle key={x} cx={x} cy="13" r="5" fill={i % 2 ? '#e2583f' : LAMP} />)}
    {/* glow */}
    <circle cx="200" cy="146" r="118" fill="#1e808a" opacity="0.35" />
    {/* vinyl record */}
    <circle cx="176" cy="146" r="96" fill="#17100b" stroke={INK} strokeWidth="6" />
    <circle cx="176" cy="146" r="76" fill="none" stroke="#2c3e45" strokeWidth="3" />
    <circle cx="176" cy="146" r="58" fill="none" stroke="#2c3e45" strokeWidth="3" />
    <circle cx="176" cy="146" r="34" fill="#e6a91f" stroke={INK} strokeWidth="4" />
    <circle cx="176" cy="146" r="9" fill="#0b262c" />
    {/* retro mic */}
    <g transform="translate(262 72) rotate(12)">
      <rect x="0" y="0" width="46" height="72" rx="23" fill="#d9e2e2" stroke={INK} strokeWidth="5" />
      <path d="M6 24h34M4 36h38M6 48h34" stroke={INK} strokeWidth="3" />
      <rect x="16" y="72" width="14" height="76" fill="#3b2417" stroke={INK} strokeWidth="5" />
    </g>
    {/* music notes */}
    <text x="64" y="88" fontFamily="Shrikhand" fontSize="54" fill={LAMP} stroke={INK} strokeWidth="2">♪</text>
    <text x="322" y="138" fontFamily="Shrikhand" fontSize="48" fill="#e2583f" stroke={INK} strokeWidth="2">♫</text>
    {/* stage floor & singers */}
    <path d="M0 246h400v54H0z" fill="#3b2417" stroke={INK} strokeWidth="5" />
    <People seeds={[3]} x={16} y={178} size={74} />
    <People seeds={[9]} x={306} y={178} size={74} />
  </svg>
)

const Henyo = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#2b2350" />
    {/* banderitas */}
    <path d="M-10 14q210 50 420 0" fill="none" stroke={INK} strokeWidth="4" />
    {[20, 65, 110, 155, 200, 245, 290, 335, 380].map((x, i) => (
      <path key={x} d={`M${x - 14} ${14 + 25 * (1 - ((x - 200) / 210) ** 2)}h28l-14 28z`} fill={['#c8331f', LAMP, '#2f7a5b', '#fbf5e6'][i % 4]} stroke={INK} strokeWidth="3" />
    ))}
    {/* what the teller may say */}
    <g fontFamily="Shrikhand" textAnchor="middle" fill={INK} stroke={INK}>
      <path d="M150 74h226v116H232l-26 30 2-30h-58z" fill="#fbf5e6" strokeWidth="6" strokeLinejoin="round" />
      <g stroke="none">
        <text x="263" y="110" fontSize="32" fill="#2f7a5b">Oo!</text>
        <text x="263" y="144" fontSize="32" fill="#c8331f">Hindi!</text>
        <text x="263" y="178" fontSize="32">Pwede!</text>
      </g>
    </g>
    <path d="M0 262h400v38H0z" fill="#4a3324" stroke={INK} strokeWidth="5" />
    {/* the guesser, with a question mark on the forehead */}
    <People seeds={[5]} x={18} y={146} size={124} />
    <People seeds={[2]} x={280} y={200} size={72} />
    <rect x="44" y="92" width="74" height="50" fill={LAMP} stroke={INK} strokeWidth="5" transform="rotate(-5 81 117)" />
    <text x="81" y="132" textAnchor="middle" fontFamily="Shrikhand" fontSize="42" fill={INK}>?</text>
  </svg>
)

const BALLS = [['B', 7, '#2b5c8a', 74, 84], ['N', 38, '#fbf5e6', 200, 66], ['O', 71, '#e6a91f', 326, 84]]
const Bingo = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#bcdccd" />
    <path d="M0 168h400v132H0z" fill="#7fb8a3" stroke={INK} strokeWidth="5" />
    {/* a card, partly marked */}
    <g transform="rotate(-5 200 210)">
      <path d="M112 126h176v176H112z" fill={INK} />
      {Array.from({ length: 25 }, (_, i) => <rect key={i} x={116 + (i % 5) * 34} y={130 + Math.floor(i / 5) * 34} width="32" height="32" fill="#fbf5e6" />)}
      {[0, 6, 12, 18, 9, 16].map((i) => <circle key={i} cx={132 + (i % 5) * 34} cy={146 + Math.floor(i / 5) * 34} r="13" fill="#c8331f" />)}
    </g>
    {BALLS.map(([letter, number, fill, x, y]) => (
      <g key={letter} textAnchor="middle" fill={INK} fontWeight="800">
        <circle cx={x} cy={y} r="54" fill={fill} stroke={INK} strokeWidth="5" />
        <circle cx={x} cy={y} r="35" fill="#fbf5e6" stroke={INK} strokeWidth="4" />
        <text x={x} y={y - 9} fontSize="19">{letter}</text>
        <text x={x} y={y + 20} fontSize="33">{number}</text>
      </g>
    ))}
  </svg>
)

const ART = { classic: Kin, quick: Five, millionaire: Climb, deal: Deal, jeopardy: Trivia, tune: Videoke, henyo: Henyo, bingo: Bingo }
export function PosterArt({ game }) {
  const Art = ART[game]
  return Art ? <Art /> : null
}
