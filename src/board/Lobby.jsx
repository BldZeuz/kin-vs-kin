import { BoardFrame, StatusBar } from '../art/SurveyStage.jsx'
import { Person } from '../art/Person.jsx'
import { PosterArt } from '../art/Posters.jsx'
import { Lozenge, Seat } from '../art/HotSeat.jsx'
import { BingoTitle } from '../art/BingoHall.jsx'
import { Equalizer, Record } from '../art/VideokeStage.jsx'
import { BriefcaseIcon, RotaryPhone } from '../art/Vault.jsx'
import { Enter } from '../components/Enter.jsx'
import { TeamDesk } from '../components/TeamDesk.jsx'
import { GAMES, SITE, gameById } from '../games.js'

const NEIGHBORS = [{ name: 'Your kin', color: 'tomato' }, { name: 'Their kin', color: 'blue' }]

const KinTitle = () => (
  <>
    {NEIGHBORS.map((f, i) => <TeamDesk key={i} side={i} score={false} family={{ ...f, players: ['', '', ''] }} />)}
    <BoardFrame x={270} y={170} w={1060} h={500}>
      <div className="flex h-full animate-drop flex-col items-center justify-center">
        <h1 className="font-sign text-[176px] leading-[1.1] text-[#ffc93c] [text-shadow:7px_8px_0_#d3222a]">Kin vs. Kin</h1>
        <p className="mt-5 rounded-full bg-white px-10 py-1.5 text-[44px] font-extrabold text-[#0b1330]">What did the block say?</p>
      </div>
    </BoardFrame>
    <StatusBar>Families, take your places!</StatusBar>
  </>
)

const QuickTitle = () => (
  <>
    <BoardFrame x={270} y={150} w={1060} h={500}>
      <div className="flex h-full animate-drop flex-col items-center justify-center">
        <h1 className="font-sign text-[176px] leading-[1.1] text-[#ffc93c] [text-shadow:7px_8px_0_#d3222a]">Quick Five</h1>
        <div className="mt-6 flex gap-5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => <span key={n} className="flex h-[108px] w-[108px] items-center justify-center rounded-[14px] border-[5px] border-[#dbe9ff] bg-[#2a62c4] text-[76px] font-extrabold text-white">{n}</span>)}
        </div>
      </div>
    </BoardFrame>
    {[9, 4].map((seed, i) => <div key={seed} className="absolute bottom-[20px]" style={{ [i ? 'right' : 'left']: 50 }}><Person seed={seed} size={200} hop style={{ animationDelay: `${i * 0.3}s` }} /></div>)}
    <StatusBar>Two players. Beat the clock!</StatusBar>
  </>
)

const ClimbTitle = () => (
  <>
    <Seat x={530} seed={2} /><Seat x={820} seed={9} />
    <Enter move="zoom" className="absolute inset-0">
      <Lozenge x={170} y={500} w={1260} h={196}><h1 className="w-full text-center font-sign text-[124px] leading-none text-[#ffc05a]">Top of the Block</h1></Lozenge>
      <Lozenge x={400} y={728} w={800} h={88}><p className="w-full text-center text-[42px] font-extrabold">Is that your final answer?</p></Lozenge>
    </Enter>
  </>
)

const DealTitle = () => (
  <>
    <div className="absolute top-[330px] left-0 flex w-full justify-center gap-6" aria-hidden="true">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => <BriefcaseIcon key={n} num={n} size={190} look={n === 4 ? 'selected' : 'steel'} />)}
    </div>
    <Enter move="zoom" className="absolute top-[90px] left-0 w-full text-center">
      <h1 className="font-sign text-[116px] leading-[1.1] text-[#ffcf5a] [text-shadow:0_8px_0_#32101f]">Briefcase Negotiation</h1>
      <p className="mt-2 text-[48px] font-extrabold text-white">Take the money, or play on?</p>
    </Enter>
    <div className="absolute bottom-[60px] left-0 flex w-full items-end justify-center gap-24">
      <Person seed={6} size={230} hop /><RotaryPhone size={230} ringing /><Person seed={3} size={230} hop style={{ animationDelay: '0.25s' }} />
    </div>
  </>
)

const TriviaTitle = () => (
  <>
    <div className="absolute top-[70px] right-[110px] left-[110px] grid h-[560px] grid-cols-6 grid-rows-4 gap-[9px] rounded-[14px] border-[9px] border-[#02030f] bg-[#02030f]" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => <div key={i} className="grid place-items-center bg-[radial-gradient(circle,#2438e0,#070c78)] text-[70px] font-extrabold text-[#ffcf5a]/45">{(i < 6 || i > 17) && (Math.floor(i / 6) + 1) * 200}</div>)}
    </div>
    <Enter move="zoom" className="absolute top-[230px] left-0 w-full text-center">
      <h1 className="font-sign text-[210px] leading-[1.1] text-white [text-shadow:0_0_50px_#02041f,0_9px_0_#02041f]">Block Trivia</h1>
    </Enter>
    <div className="absolute bottom-[34px] left-0 flex w-full items-end justify-center gap-16">
      {[2, 8, 5].map((seed, i) => <Person key={seed} seed={seed} size={200} hop style={{ animationDelay: `${i * 0.2}s` }} />)}
    </div>
  </>
)

const VideokeTitle = () => (
  <>
    <Enter move="zoom" className="absolute top-[80px] left-0 flex w-full flex-col items-center text-center">
      <h1 className="font-sign text-[180px] leading-[1.02] text-white [text-shadow:0_0_44px_#ff2fb0,0_8px_0_#160632]">Videoke<br />Showdown</h1>
      <p className="mt-6 text-[50px] font-extrabold text-[#6ff3ff]">Name that song!</p>
    </Enter>
    <div className="absolute bottom-[52px] left-0 flex w-full items-end justify-center gap-12">
      <Person seed={3} size={230} hop /><Record size={250} playing /><Equalizer playing height={190} width={24} /><Person seed={9} size={230} hop style={{ animationDelay: '0.25s' }} />
    </div>
  </>
)

const HenyoTitle = () => (
  <>
    <Enter move="zoom" className="absolute top-[100px] left-0 w-full text-center font-sign text-[190px] leading-[1.08] text-white [text-shadow:0_9px_0_#17100b]">
      <h1><span className="text-[#1f9d55]">Oo,</span> <span className="text-[#d42a22]">Hindi,</span><br /><span className="text-[#45108c]">Pwede!</span></h1>
    </Enter>
    {[['left', 5], ['right', 2]].map(([side, seed], i) => (
      <div key={side} className="absolute bottom-[50px]" style={{ [side]: 170 }}>
        {i === 0 && <div className="absolute -top-[6px] left-1/2 z-10 grid h-[90px] w-[140px] -translate-x-1/2 -rotate-3 place-items-center rounded-[10px] border-[6px] border-[#17100b] bg-white font-sign text-[62px] text-[#e0402a]">?</div>}
        <Person seed={seed} size={290} hop style={{ animationDelay: `${i * 0.25}s` }} />
      </div>
    ))}
    <p className="absolute bottom-[90px] left-1/2 -translate-x-1/2 rounded-full bg-[#ffe45c] px-10 text-[42px] leading-[72px] font-extrabold whitespace-nowrap text-[#17100b]">Guess the secret word!</p>
  </>
)

const Wall = () => {
  const more = GAMES.length > 6
  const six = GAMES.length >= 6
  const five = GAMES.length === 5
  const many = GAMES.length >= 4
  if (six) {
    return (
      <>
        <h1 className="absolute top-[42px] left-0 w-full text-center font-sign text-[128px] leading-none text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">{SITE}</h1>
        <ul className="absolute top-[200px] left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-[22px]" style={{ width: more ? 1500 : 1340 }}>
          {GAMES.map((g) => (
            <li key={g.id} className={`overflow-hidden border-[7px] ${more ? 'w-[356px]' : 'w-[432px]'} border-[#17100b] shadow-[10px_12px_0_#0d1f28]`} style={{ background: g.bg, color: g.ink }}>
              <div className="h-[200px] border-b-[7px] border-[#17100b]"><PosterArt game={g.id} /></div>
              <div className="flex h-[68px] items-center justify-center px-3 text-center font-sign leading-[1.05]" style={{ fontSize: g.name.length > 18 ? (more ? 27 : 30) : (more ? 33 : 36) }}>
                {g.name}
              </div>
            </li>
          ))}
        </ul>
        <p className="absolute bottom-[24px] left-0 w-full text-center"><span className="border-[5px] border-[#17100b] bg-chalk px-8 py-1 text-[36px] font-extrabold">The host is picking a game</span></p>
      </>
    )
  }
  return (
    <>
      <h1 className="absolute top-[92px] left-0 w-full text-center font-sign text-[168px] leading-none text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">{SITE}</h1>
      <ul className={`absolute top-[300px] left-0 flex w-full justify-center ${five ? 'gap-[18px]' : many ? 'gap-[22px]' : 'gap-[34px]'}`}>
        {GAMES.map((g) => (
          <li key={g.id} className={`${five ? 'w-[292px]' : many ? 'w-[356px]' : 'w-[460px]'} border-[8px] border-[#17100b] shadow-[12px_14px_0_#0d1f28]`} style={{ background: g.bg, color: g.ink }}>
            <div className={`${five ? 'h-[224px]' : many ? 'h-[260px]' : 'h-[330px]'} border-b-[8px] border-[#17100b]`}><PosterArt game={g.id} /></div>
            <div className={`flex ${five ? 'h-[108px] px-2 text-center leading-[1.06]' : many ? 'h-[116px] px-3 text-center leading-[1.06]' : 'h-[112px] whitespace-nowrap'} items-center justify-center font-sign`}
              style={{ fontSize: five ? (g.name.length > 16 ? 30 : 38) : many ? (g.name.length > 16 ? 34 : 44) : 50 }}>
              {g.name}
            </div>
          </li>
        ))}
      </ul>
      <p className="absolute bottom-[36px] left-0 w-full text-center"><span className="border-[5px] border-[#17100b] bg-chalk px-8 py-1 text-[40px] font-extrabold">The host is picking a game</span></p>
    </>
  )
}

const TITLES = { classic: KinTitle, quick: QuickTitle, millionaire: ClimbTitle, deal: DealTitle, jeopardy: TriviaTitle, tune: VideokeTitle, henyo: HenyoTitle, bingo: BingoTitle }

// What the TV shows before a game starts.
export function Lobby({ game }) {
  const Title = gameById(game) ? TITLES[game] : Wall
  return <Title />
}
