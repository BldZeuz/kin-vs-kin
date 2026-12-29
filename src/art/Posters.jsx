import { Person } from './Person.jsx'
import { RotaryPhone } from './Vault.jsx'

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

const steel = (x, y, w, n, fill = '#c3ccd8') => (
  <g key={n} transform={`translate(${x} ${y}) scale(${w / 100})`}>
    <path d="M34 14V4h32v10" fill="none" stroke={INK} strokeWidth="7" /><rect x="2" y="12" width="96" height="58" rx="7" fill={fill} stroke={INK} strokeWidth="5" />
    <circle cx="50" cy="42" r="20" fill="#1a1119" /><text x="50" y="52" textAnchor="middle" fontWeight="800" fontSize="28" fill="#fff">{n}</text>
  </g>
)
const Deal = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#5b1430" /><ellipse cx="200" cy="120" rx="230" ry="170" fill="#c4511b" /><ellipse cx="200" cy="120" rx="130" ry="110" fill="#ffb03a" />
    {[0, 1, 2, 3].map((i) => steel(22 + i * 92, 28, 80, i + 1))}
    <path d="M0 252h400v48H0z" fill="#1d0a18" stroke="#ffcf5a" strokeWidth="4" />
    {steel(114, 98, 172, 7, '#ffcf5a')}
    <People seeds={[6]} x={14} y={148} size={104} />
    <g transform="translate(296 150)"><RotaryPhone size={96} ringing /></g>
  </svg>
)

const Trivia = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#3a1fa8" />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${14 + i * 46} 0v240`} stroke="#a78fff" strokeWidth="8" opacity=".5" />)}
    <path d="M36 22h328v196H36z" fill="#02030f" />
    {Array.from({ length: 16 }, (_, i) => {
      const x = 42 + (i % 4) * 80; const y = 28 + Math.floor(i / 4) * 47
      return <g key={i}><path d={`M${x} ${y}h76v43h-76z`} fill="#1220b8" />{i > 3 ? <text x={x + 38} y={y + 32} textAnchor="middle" fontWeight="800" fontSize="30" fill="#ffcf5a">{Math.floor(i / 4) * 200}</text> : <path d={`M${x + 14} ${y + 21}h48`} stroke="#fff" strokeWidth="8" />}</g>
    })}
    <path d="M0 252h400v48H0z" fill="#1a0f52" stroke="#c9bcff" strokeWidth="4" />
    {[[2, 44, '#c8331f'], [8, 158, '#2f7a5b'], [5, 272, '#e6a91f']].map(([seed, x, fill]) => <g key={seed}><People seeds={[seed]} x={x + 12} y={172} size={64} /><path d={`M${x} 238h88v70H${x}z`} fill={fill} stroke={INK} strokeWidth="5" /></g>)}
  </svg>
)

const Videoke = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#3b0d6b" /><ellipse cx="200" cy="140" rx="210" ry="150" fill="#a0208f" />
    <path d="M60 0L20 260h110zM340 0l40 260H270z" fill="#6ff3ff" opacity=".25" />
    {[150, 172, 194].map((r, i) => <circle key={r} cx="200" cy="160" r={r} fill="none" stroke={i % 2 ? '#6ff3ff' : '#ff62c8'} strokeWidth="5" />)}
    <path d="M0 252h400v48H0z" fill="#1c0640" stroke="#6ff3ff" strokeWidth="4" />
    <circle cx="200" cy="138" r="100" fill="#0b0614" stroke="#ff62c8" strokeWidth="5" />{[82, 66, 50].map((r) => <circle key={r} cx="200" cy="138" r={r} fill="none" stroke="#43305e" strokeWidth="3" />)}
    <circle cx="200" cy="138" r="36" fill="#ffd24a" /><path d="M188 154v-32l30-7v32" fill="none" stroke="#160632" strokeWidth="6" /><circle cx="182" cy="154" r="8" fill="#160632" /><circle cx="212" cy="147" r="8" fill="#160632" />
    {[40, 74, 54, 90, 62, 84, 46, 70].map((h, i) => <path key={i} d={`M${132 + i * 20} 292v-${h * 0.7}`} stroke={i % 2 ? '#6ff3ff' : '#ff62c8'} strokeWidth="12" />)}
    <People seeds={[3]} x={6} y={156} size={104} /><People seeds={[9]} x={290} y={156} size={104} />
  </svg>
)

const Henyo = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#f47a1c" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M200 160L165 -260h70z" fill="#ffe45c" opacity=".7" transform={`rotate(${i * 30} 200 160)`} />)}
    <path d="M0 252h400v48H0z" fill="#6a1fc0" stroke="#ffe45c" strokeWidth="5" />
    <People seeds={[5]} x={18} y={94} size={164} /><People seeds={[2]} x={284} y={166} size={96} />
    <g transform="rotate(-4 100 84)"><path d="M28 56h144v68H28z" fill="#fff" stroke={INK} strokeWidth="6" /><text x="100" y="104" textAnchor="middle" fontFamily="Shrikhand" fontSize="56" fill="#d42a22">?</text></g>
    {[['Oo!', '#1f9d55', 64], ['Hindi!', '#d42a22', 112], ['Pwede!', '#2269c9', 160]].map(([t, fill, y]) => <g key={t}><rect x="228" y={y - 22} width="150" height="44" rx="10" fill={fill} stroke="#fff" strokeWidth="4" /><text x="303" y={y + 11} textAnchor="middle" fontFamily="Shrikhand" fontSize="30" fill="#fff">{t}</text></g>)}
  </svg>
)

const BALLS = [['B', 7, '#2b5c8a', 74, 78], ['N', 38, '#fbf5e6', 200, 64], ['O', 71, '#e6a91f', 326, 78]]
const Bingo = () => (
  <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={art} aria-hidden="true">
    <path d="M0 0h400v300H0z" fill="#b3195f" />
    {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 44} 0h20v300h-20z`} fill="#7d0f45" opacity=".6" />)}
    {Array.from({ length: 11 }, (_, i) => <circle key={i} cx={i * 40} cy="10" r="6" fill="#fff3c0" />)}
    <g transform="rotate(-5 200 210)">
      <path d="M112 126h176v176H112z" fill="#2b0522" />
      {Array.from({ length: 25 }, (_, i) => <rect key={i} x={116 + (i % 5) * 34} y={130 + Math.floor(i / 5) * 34} width="32" height="32" fill={i % 6 ? '#fff' : '#ffd24a'} />)}
      {[0, 6, 12, 18, 24].map((i) => <circle key={i} cx={132 + (i % 5) * 34} cy={146 + Math.floor(i / 5) * 34} r="13" fill="#c8331f" />)}
    </g>
    {BALLS.map(([letter, number, fill, x, y]) => (
      <g key={letter} textAnchor="middle" fill={INK} fontWeight="800">
        <circle cx={x} cy={y} r="54" fill={fill} stroke={INK} strokeWidth="5" /><circle cx={x} cy={y} r="35" fill="#fbf5e6" stroke={INK} strokeWidth="4" />
        <ellipse cx={x - 22} cy={y - 34} rx="14" ry="8" fill="#fff" opacity=".7" transform={`rotate(-35 ${x - 22} ${y - 34})`} />
        <text x={x} y={y - 9} fontSize="19">{letter}</text><text x={x} y={y + 20} fontSize="33">{number}</text>
      </g>
    ))}
  </svg>
)

const ART = { classic: Kin, quick: Five, millionaire: Climb, deal: Deal, jeopardy: Trivia, tune: Videoke, henyo: Henyo, bingo: Bingo }
export function PosterArt({ game }) {
  const Art = ART[game]
  return Art ? <Art /> : null
}
