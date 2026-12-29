import { BingoBackdrop } from '../art/BingoHall.jsx'
import { FiestaBackdrop, Parol } from '../art/Fiesta.jsx'
import { Person } from '../art/Person.jsx'
import { QuizBackdrop } from '../art/QuizStage.jsx'
import { Rooftop, Tower } from '../art/Rooftop.jsx'
import { Scenery } from '../art/Scenery.jsx'
import { RotaryPhone, VaultBackdrop } from '../art/Vault.jsx'
import { VideokeBackdrop } from '../art/VideokeStage.jsx'
import { Confetti } from '../board/StageFx.jsx'
import { Ball, LETTER_COLORS } from '../components/BingoBits.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { cardFor, LETTERS } from '../game/bingo.js'
import { PORTALS } from './portals.js'

const INK = '#17100b'
const LAMP = '#ffd36b'
const CREAM = '#fbf5e6'

const Stage = ({ children }) => <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">{children}</svg>
const Guy = ({ seed, x, y, size, hop }) => <g transform={`translate(${x} ${y})`}><Person seed={seed} size={size} hop={hop} /></g>
const Sign = ({ x, y, size, fill = INK, children }) => <text x={x} y={y} textAnchor="middle" fontFamily="Shrikhand" fontSize={size} fill={fill}>{children}</text>

// The rim around a portal.
const Frame = ({ of, width = 14, fill = INK }) => {
  const { x, y, w, h } = PORTALS[of]
  return <rect x={x - width / 2} y={y - width / 2} width={w + width} height={h + width} fill={INK} stroke={fill} strokeWidth={width} />
}

const Bubble = ({ x, y, w, text, fill, flip }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={flip ? `M0 0h${w}v84h-${w - 70}l-40 40 6-40H0z` : `M0 0h${w}v84h-36l6 40-40-40H0z`} fill={CREAM} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
    <Sign x={w / 2} y={60} size={50} fill={fill}>{text}</Sign>
  </g>
)

function Street() {
  return (
    <>
      <Scenery board={false} />
      <Stage>
        <path d="M560 236h480v560H560z" fill="#a8442e" stroke={INK} strokeWidth="7" />
        <g stroke={INK} strokeWidth="5" opacity=".28"><path d="M584 300h40M976 330h40M590 470h30M982 520h36M588 590h36M980 640h32M586 700h30M984 740h30" /></g>
        <path d="M536 206h528v36H536z" fill="#e6a91f" stroke={INK} strokeWidth="7" />
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${552 + i * 46} 242h24v14l-12 14-12-14z`} fill="#e6a91f" stroke={INK} strokeWidth="5" />)}
        <Frame of="street" width={18} fill="#e6a91f" />
        <path d="M612 528h376v22H612z" fill="#e6a91f" stroke={INK} strokeWidth="6" />
        <path d="M730 606h140v190H730z" fill="#3b2417" stroke={INK} strokeWidth="7" />
        <path d="M748 624h104v72H748z" fill={LAMP} stroke={INK} strokeWidth="6" /><circle cx="846" cy="722" r="8" fill={LAMP} />
        {[600, 930].map((x) => <path key={x} d={`M${x} 616h74v96h-74z`} fill={LAMP} stroke={INK} strokeWidth="7" />)}
        <path d="M700 792h200v26H700zM676 818h248v26H676z" fill="#b5ab94" stroke={INK} strokeWidth="6" />
      </Stage>
    </>
  )
}

const StreetFront = () => (
  <Stage>
    <Guy seed={1} x={470} y={650} size={120} hop /><Guy seed={7} x={1010} y={660} size={120} />
    <Guy seed={4} x={1120} y={690} size={150} hop /><Guy seed={3} x={330} y={700} size={150} />
  </Stage>
)

function Kin() {
  const house = { players: ['A', 'B', 'C'], score: 0 }
  return (
    <>
      <Scenery board={false} />
      <div className="absolute top-0 left-[230px] h-[900px] w-[1140px]">
        <FamilyHouse side={0} score={false} family={{ ...house, name: 'Santos', color: 'tomato' }} />
        <FamilyHouse side={1} score={false} family={{ ...house, name: 'Reyes', color: 'blue' }} />
      </div>
      <Stage>
        <path d="M610 700h30v110h-30zM960 700h30v110h-30z" fill="#6f4826" stroke={INK} strokeWidth="6" />
        <path d="M580 226h440v486H580z" fill="#d8ac72" stroke="#6f4826" strokeWidth="18" /><path d="M568 214h464v510H568z" fill="none" stroke={INK} strokeWidth="6" />
        {[250, 330].map((y, i) => (
          <g key={y}>
            <path d={`M604 ${y}h392v64H604z`} fill={CREAM} stroke={INK} strokeWidth="6" />
            <path d={`M930 ${y}h66v64h-66z`} fill="#c8331f" stroke={INK} strokeWidth="6" />
            <text x="628" y={y + 45} fontWeight="800" fontSize="40" fill={INK}>{['Karaoke', 'Free food'][i]}</text>
            <Sign x={963} y={y + 45} size={36} fill={CREAM}>{[42, 27][i]}</Sign>
          </g>
        ))}
        <Frame of="classic" width={12} fill="#8a5c30" />
        <path d="M604 640h392v52H604z" fill="#8a5c30" stroke={INK} strokeWidth="6" />
      </Stage>
    </>
  )
}

const Five = () => (
  <Stage>
    <rect x="-3000" y="-3000" width="7600" height="6900" fill="#c8331f" />
    {Array.from({ length: 14 }, (_, i) => <path key={i} d="M800 430L440 -2600h720z" fill="#d9492f" transform={`rotate(${(i * 360) / 14} 800 430)`} />)}
    <path d="M750 52h100v80H750z" fill={INK} /><path d="M1026 178l54 54" stroke={INK} strokeWidth="44" />
    <circle cx="800" cy="430" r="330" fill={INK} /><circle cx="800" cy="430" r="294" fill={CREAM} />
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M800 156v34" stroke={INK} strokeWidth={i % 3 ? 7 : 14} transform={`rotate(${i * 30} 800 430)`} />)}
    <path d="M800 430V206A224 224 0 0 1 1015 368z" fill="#e6a91f" />
    <Sign x={780} y={440} size={250}>5</Sign>
    <Frame of="quick" width={16} fill="#e6a91f" />
  </Stage>
)

const FiveFront = () => <Stage><Guy seed={9} x={380} y={560} size={230} hop /><Guy seed={4} x={1020} y={560} size={230} /></Stage>

const Climb = () => (
  <>
    <Rooftop />
    <div className="absolute top-0 left-[-582px] h-[900px] w-[1600px]"><Tower /></div>
    <Stage>
      <Frame of="millionaire" width={16} fill="#e6a91f" />
      <path d="M654 478h292v24H654z" fill="#e6a91f" stroke={INK} strokeWidth="6" />
      {[672, 712, 752, 792, 832, 872, 912].map((x) => <path key={x} d={`M${x} 440v38`} stroke="#e6a91f" strokeWidth="7" />)}
      {[[2, 716], [7, 786], [10, 856]].map(([seed, x]) => <Guy key={seed} seed={seed} x={x} y={36} size={68} hop={seed === 7} />)}
    </Stage>
  </>
)

const ClimbFront = () => (
  <Stage>
    <path d="M452 540V-900M596 540V-900" stroke={INK} strokeWidth="6" />
    <Guy seed={4} x={466} y={360} size={116} hop />
    <path d="M440 500h170v84H440z" fill="#e6a91f" stroke={INK} strokeWidth="8" /><path d="M462 528h126M462 556h126" stroke={INK} strokeWidth="6" />
  </Stage>
)

const Deal = () => (
  <>
    <VaultBackdrop />
    <Stage>
      <path d="M560 306L640 90H960L1040 306z" fill={LAMP} opacity=".16" />
      <path d="M680 320v-44q0-22 22-22h196q22 0 22 22v44" fill="none" stroke={INK} strokeWidth="28" />
      <rect x="520" y="316" width="560" height="350" rx="24" fill="#e6a91f" stroke={INK} strokeWidth="10" />
      <rect x="556" y="350" width="488" height="280" rx="12" fill="none" stroke={INK} strokeWidth="5" opacity=".35" />
      {[590, 950].map((x) => <rect key={x} x={x} y="300" width="60" height="42" rx="8" fill={CREAM} stroke={INK} strokeWidth="7" />)}
      <Frame of="deal" width={14} fill="#70355a" />
      <path d="M470 666h660v94H470z" fill="#8a5c30" stroke={INK} strokeWidth="8" />
    </Stage>
  </>
)

const DealFront = () => (
  <Stage>
    <Guy seed={6} x={370} y={560} size={210} />
    <g transform="translate(1040 560)"><RotaryPhone size={230} ringing /></g>
  </Stage>
)

const Trivia = () => (
  <>
    <QuizBackdrop />
    <Stage>
      <rect x="368" y="118" width="864" height="490" fill={INK} stroke="#e6a91f" strokeWidth="10" />
      {[0, 1, 2].map((c) => (
        <g key={c}>
          <rect x={385 + c * 280} y="136" width="270" height="58" fill="#1d456b" />
          <text x={520 + c * 280} y="177" textAnchor="middle" fontWeight="800" fontSize="34" fill={CREAM}>{['Islands', 'Movies', 'Kitchen'][c]}</text>
          {[0, 1, 2].map((r) => (
            <g key={r}>
              <rect x={385 + c * 280} y={205 + r * 130} width="270" height="120" fill="#2b5c8a" />
              <Sign x={520 + c * 280} y={290 + r * 130} size={70} fill={LAMP}>{(r + 1) * 200}</Sign>
            </g>
          ))}
        </g>
      ))}
      <Frame of="jeopardy" width={10} fill="#e6a91f" />
    </Stage>
  </>
)

const TriviaFront = () => (
  <Stage>
    {[[2, 440, '#c8331f'], [8, 710, '#2f7a5b'], [5, 980, '#e6a91f']].map(([seed, x, fill]) => (
      <g key={seed}>
        <Guy seed={seed} x={x + 25} y={590} size={130} hop={seed === 8} />
        <path d={`M${x} 730h180v300H${x}z`} fill={fill} stroke={INK} strokeWidth="8" /><circle cx={x + 90} cy="790" r="30" fill={CREAM} stroke={INK} strokeWidth="7" />
      </g>
    ))}
  </Stage>
)

const Videoke = () => (
  <>
    <VideokeBackdrop />
    <Stage>
      <path d="M720 170L640 40M880 170L960 40" stroke={INK} strokeWidth="12" /><circle cx="640" cy="40" r="14" fill="#e2583f" /><circle cx="960" cy="40" r="14" fill="#e2583f" />
      <rect x="496" y="164" width="608" height="480" rx="34" fill="#8a5c30" stroke={INK} strokeWidth="10" />
      <Frame of="tune" width={20} fill="#6f4826" />
      <path d="M540 566h340v48H540z" fill="#3b2417" stroke={INK} strokeWidth="6" />{[570, 600, 630, 660, 690, 720, 750, 780, 810, 840].map((x) => <path key={x} d={`M${x} 576v28`} stroke="#8a5c30" strokeWidth="6" />)}
      {[942, 1022].map((x) => <circle key={x} cx={x} cy="590" r="28" fill={LAMP} stroke={INK} strokeWidth="7" />)}
      <path d="M560 644h70l-20 56h-70zM970 644h70l20 56h-70z" fill="#6f4826" stroke={INK} strokeWidth="7" />
    </Stage>
  </>
)

const VideokeFront = () => (
  <Stage>
    <Guy seed={11} x={396} y={600} size={190} hop /><Guy seed={3} x={1010} y={600} size={190} hop />
    {[[430, 540, 70], [1190, 520, 84], [360, 420, 54]].map(([x, y, s]) => <text key={x} x={x} y={y} fontSize={s} fill={LAMP} stroke={INK} strokeWidth="3" className="animate-twinkle">♪</text>)}
    <path d="M800 900V730" stroke={INK} strokeWidth="14" /><rect x="772" y="650" width="56" height="88" rx="28" fill="#d9e2e2" stroke={INK} strokeWidth="8" /><path d="M780 680h40M778 700h44" stroke={INK} strokeWidth="5" />
  </Stage>
)

const Henyo = () => (
  <>
    <FiestaBackdrop />
    <Stage>
      {[[470, 150], [1010, 130]].map(([x, y]) => <g key={x}><path d={`M${x + 60} ${y + 10}V-900`} stroke={INK} strokeWidth="5" /><g transform={`translate(${x} ${y})`}><Parol size={120} /></g></g>)}
      <Guy seed={6} x={620} y={330} size={360} />
      <path d="M690 420Q800 392 910 420" fill="none" stroke="#c8331f" strokeWidth="16" />
      <Frame of="henyo" width={14} fill="#e6a91f" />
    </Stage>
  </>
)

const HenyoFront = () => (
  <Stage>
    <Guy seed={8} x={360} y={640} size={170} hop /><Guy seed={9} x={1070} y={640} size={170} hop />
    <Bubble x={380} y={490} w={190} text="Oo!" fill="#2f7a5b" /><Bubble x={1010} y={450} w={250} text="Hindi!" fill="#c8331f" flip />
  </Stage>
)

function Bingo() {
  const card = cardFor(8, 1)
  const marked = [0, 6, 18, 24, 3, 9, 15]
  return (
    <>
      <BingoBackdrop />
      <Stage>
        <path d="M488 132h624v732H488z" fill={INK} />
        {[...LETTERS].map((l, i) => (
          <g key={l}><path d={`M${496 + i * 122} 140h120v100h-120z`} fill={LETTER_COLORS[i][0]} /><Sign x={556 + i * 122} y={218} size={80} fill={LETTER_COLORS[i][1]}>{l}</Sign></g>
        ))}
        {card.map((n, i) => {
          const x = 496 + (i % 5) * 122
          const y = 246 + Math.floor(i / 5) * 122
          return (
            <g key={i}>
              <path d={`M${x} ${y}h120v120h-120z`} fill={CREAM} />
              {marked.includes(i) && <circle cx={x + 60} cy={y + 60} r="50" fill="#e07a94" />}
              <text x={x + 60} y={y + 80} textAnchor="middle" fontWeight="800" fontSize="58" fill={INK}>{n}</text>
            </g>
          )
        })}
      </Stage>
    </>
  )
}

const BingoFront = () => (
  <>
    {[[7, 370, 640, 190], [38, 1090, 690, 170], [71, 1130, 150, 120]].map(([n, x, y, size]) => <div key={n} className="absolute" style={{ left: x, top: y }}><Ball number={n} size={size} /></div>)}
  </>
)

const Party = () => (
  <>
    <Scenery board={false} />
    <Stage>
      {[[5, 420], [10, 530], [2, 640], [12, 750], [7, 860], [1, 970], [8, 1080]].map(([seed, x], i) => <Guy key={seed} seed={seed} x={x} y={560 + (i % 2) * 18} size={130} hop={i % 2 === 0} />)}
    </Stage>
  </>
)

const PartyFront = () => (
  <>
    <Stage>{[[3, 380], [4, 560], [9, 740], [6, 920], [13, 1080]].map(([seed, x], i) => <Guy key={seed} seed={seed} x={x} y={650 + (i % 2) * 20} size={180} hop={i % 2 === 1} />)}</Stage>
    <Confetti />
  </>
)

// What hides a portal until the camera sets off.
const Cover = ({ of, fill, children }) => {
  const { x, y, w, h } = PORTALS[of]
  return <Stage><rect x={x} y={y} width={w} height={h} fill={fill} />{children}</Stage>
}

export const SCENES = [
  { id: 'street', Back: Street, Front: StreetFront },
  { id: 'classic', Back: Kin },
  { id: 'quick', Back: Five, Front: FiveFront },
  { id: 'millionaire', Back: Climb, Front: ClimbFront },
  { id: 'deal', Back: Deal, Front: DealFront, Cover: () => <Cover of="deal" fill={CREAM}><Sign x={800} y={536} size={150}>7</Sign></Cover> },
  { id: 'jeopardy', Back: Trivia, Front: TriviaFront, Cover: () => <Cover of="jeopardy" fill="#e6a91f"><Sign x={800} y={428} size={96}>★</Sign></Cover> },
  { id: 'tune', Back: Videoke, Front: VideokeFront },
  { id: 'henyo', Back: Henyo, Front: HenyoFront, Cover: () => <Cover of="henyo" fill={CREAM}><Sign x={800} y={376} size={150}>?</Sign></Cover> },
  { id: 'bingo', Back: Bingo, Front: BingoFront, Cover: () => <Cover of="bingo" fill={CREAM}><circle cx="800" cy="550" r="52" fill="#c8331f" /><text x="800" y="564" textAnchor="middle" fontWeight="800" fontSize="38" fill={CREAM}>FREE</text></Cover> },
  { id: 'party', Back: Party, Front: PartyFront },
]
