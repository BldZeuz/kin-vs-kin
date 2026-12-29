import { BoardFrame, StatusBar } from '../art/SurveyStage.jsx'
import { Person } from '../art/Person.jsx'
import { PosterArt } from '../art/Posters.jsx'
import { Lozenge, Seat } from '../art/HotSeat.jsx'
import { BingoTitle } from '../art/BingoHall.jsx'
import { Parol } from '../art/Fiesta.jsx'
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
    <div className="absolute top-[118px] left-[190px] right-[190px] bottom-[150px] flex flex-col items-center justify-center border-[8px] border-[#17100b] bg-plum px-12 text-center shadow-[12px_14px_0_#130c18]">
      <h1 className="font-sign text-[122px] leading-[1.02] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
        Briefcase<br />Negotiation
      </h1>
      <p className="mt-7 bg-[#17100b] px-8 py-2 text-[42px] font-extrabold text-chalk">
        Pick a case. Beat the Banker.
      </p>
      <div className="mt-8 flex items-center gap-10" aria-hidden="true">
        <BriefcaseIcon num={1} look="gold" size={120} />
        <RotaryPhone size={120} ringing />
        <BriefcaseIcon num={16} look="selected" size={120} />
      </div>
    </div>
    <div className="absolute bottom-[18px] left-[70px]"><Person seed={6} size={170} hop /></div>
    <div className="absolute right-[70px] bottom-[18px]"><Person seed={3} size={170} hop style={{ animationDelay: '0.25s' }} /></div>
  </>
)

const TriviaTitle = () => (
  <>
    <div className="absolute top-[118px] right-[190px] bottom-[150px] left-[190px] flex flex-col items-center justify-center border-[8px] border-[#17100b] bg-blue px-12 text-center shadow-[12px_14px_0_#09131f]">
      <h1 className="font-sign text-[134px] leading-[1.02] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
        Block Trivia
      </h1>
      <p className="mt-6 bg-[#17100b] px-8 py-2 text-[42px] font-extrabold text-chalk">
        Pick a category. Hit the buzzer.
      </p>
      <div className="mt-8 flex items-center gap-5" aria-hidden="true">
        {['₱200', '₱400', '₱600', '★ DD'].map((label, i) => (
          <div key={label} className={`flex h-[106px] w-[166px] items-center justify-center border-[6px] border-[#17100b] font-sign text-[44px] shadow-[6px_6px_0_#17100b] ${i === 3 ? 'bg-mustard text-[#17100b]' : 'bg-[#1a3e63] text-[#ffd36b]'}`}>
            {label}
          </div>
        ))}
      </div>
    </div>
    <div className="absolute bottom-[18px] left-[70px]"><Person seed={2} size={170} hop /></div>
    <div className="absolute right-[70px] bottom-[18px]"><Person seed={8} size={170} hop style={{ animationDelay: '0.25s' }} /></div>
  </>
)

const VideokeTitle = () => (
  <>
    <div className="absolute top-[118px] right-[190px] bottom-[150px] left-[190px] flex flex-col items-center justify-center border-[8px] border-[#17100b] bg-[#145c63] px-12 text-center shadow-[12px_14px_0_#081216]">
      <h1 className="font-sign text-[112px] leading-[1.02] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
        Videoke<br />Showdown
      </h1>
      <p className="mt-6 bg-[#17100b] px-8 py-2 text-[40px] font-extrabold text-chalk">
        Grab the mic. Name that tune.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3" aria-hidden="true">
        {['Buzz-In', 'Bid-a-Note', 'Reverse Clip', 'Continue Lyrics', 'Guess Lyrics'].map((m, i) => (
          <span key={m} className={`border-[4px] border-[#17100b] px-4 py-1 text-[24px] font-extrabold shadow-[4px_4px_0_#17100b] ${i === 2 ? 'bg-tomato text-chalk' : 'bg-mustard text-[#17100b]'}`}>
            {m}
          </span>
        ))}
      </div>
    </div>
    <div className="absolute bottom-[18px] left-[70px]"><Person seed={3} size={170} hop /></div>
    <div className="absolute right-[70px] bottom-[18px]"><Person seed={9} size={170} hop style={{ animationDelay: '0.25s' }} /></div>
  </>
)

const HenyoTitle = () => (
  <>
    <div className="absolute top-[118px] right-[190px] bottom-[150px] left-[190px] flex flex-col items-center justify-center border-[8px] border-[#17100b] bg-[#f08a24] px-12 text-center shadow-[12px_14px_0_#120e24]">
      <h1 className="font-sign text-[138px] leading-[1.04] text-chalk [text-shadow:7px_7px_0_#17100b]">Oo, Hindi,<br />Pwede!</h1>
      <p className="mt-9 bg-[#17100b] px-8 py-2 text-[42px] font-extrabold text-[#ffd36b]">Don&rsquo;t look at the TV. Guess the word!</p>
      <div className="absolute top-[36px] left-[44px]"><Parol size={130} /></div>
      <div className="absolute top-[36px] right-[44px]"><Parol size={130} /></div>
    </div>
    <div className="absolute bottom-[18px] left-[70px]"><Person seed={5} size={170} hop /></div>
    <div className="absolute right-[70px] bottom-[18px]"><Person seed={2} size={170} hop style={{ animationDelay: '0.25s' }} /></div>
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
