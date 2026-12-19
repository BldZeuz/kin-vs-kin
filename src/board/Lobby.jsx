import { Plywood, Table } from '../art/Scenery.jsx'
import { Person } from '../art/Person.jsx'
import { PosterArt } from '../art/Posters.jsx'
import { Billboard, Lift, Tower } from '../art/Rooftop.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { GAMES, SITE, gameById } from '../games.js'

const NEIGHBORS = [{ name: 'Your kin', color: 'tomato' }, { name: 'Their kin', color: 'blue' }]

const KinTitle = () => (
  <>
    {NEIGHBORS.map((f, i) => <FamilyHouse key={i} side={i} score={false} family={{ ...f, players: ['', '', ''] }} active={null} />)}
    <Plywood className="absolute! top-[190px] left-[278px] h-[460px] w-[1044px]">
      <div className="flex h-full animate-drop flex-col items-center justify-center">
        <h1 className="font-sign text-[178px] leading-[1.1] text-tomato [text-shadow:7px_7px_0_#17100b]">Kin vs. Kin</h1>
        <p className="mt-4 bg-[#17100b] px-8 py-2 text-[44px] font-extrabold text-[#ffd36b]">What did the block say?</p>
      </div>
    </Plywood>
    <Table status="Find your stoop. We start soon!" />
  </>
)

const QuickTitle = () => (
  <>
    <Plywood className="absolute! top-[190px] left-[278px] h-[460px] w-[1044px] bg-mustard!">
      <div className="flex h-full animate-drop flex-col items-center justify-center">
        <h1 className="font-sign text-[178px] leading-[1.1] text-chalk [text-shadow:7px_7px_0_#17100b]">Quick Five</h1>
        <div className="mt-6 flex gap-5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => <span key={n} className="flex h-[112px] w-[96px] items-center justify-center border-[6px] border-[#17100b] bg-chalk font-sign text-[68px]">{n}</span>)}
        </div>
      </div>
    </Plywood>
    {[9, 4].map((seed, i) => <div key={seed} className="absolute bottom-[20px]" style={{ [i ? 'right' : 'left']: 70 }}><Person seed={seed} size={200} hop style={{ animationDelay: `${i * 0.3}s` }} /></div>)}
    <Table status="Two players. Beat the clock!" />
  </>
)

const ClimbTitle = () => (
  <>
    <Tower />
    <Lift player={{ seed: 4 }} rung={5} n={11} />
    <Billboard>
      <div className="flex h-full flex-col items-center justify-center text-center">
        <h1 className="font-sign text-[158px] leading-[1.02] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">Top of<br />the Block</h1>
        <p className="mt-8 bg-[#17100b] px-8 py-2 text-[44px] font-extrabold text-chalk">How high can you climb?</p>
      </div>
    </Billboard>
  </>
)

const Wall = () => (
  <>
    <h1 className="absolute top-[92px] left-0 w-full text-center font-sign text-[168px] leading-none text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">{SITE}</h1>
    <ul className="absolute top-[300px] left-0 flex w-full justify-center gap-[34px]">
      {GAMES.map((g) => (
        <li key={g.id} className="w-[460px] border-[8px] border-[#17100b] shadow-[12px_14px_0_#0d1f28]" style={{ background: g.bg, color: g.ink }}>
          <div className="h-[330px] border-b-[8px] border-[#17100b]"><PosterArt game={g.id} /></div>
          <div className="flex h-[112px] items-center justify-center font-sign text-[50px] whitespace-nowrap">{g.name}</div>
        </li>
      ))}
    </ul>
    <p className="absolute bottom-[36px] left-0 w-full text-center"><span className="border-[5px] border-[#17100b] bg-chalk px-8 py-1 text-[40px] font-extrabold">The host is picking a game</span></p>
  </>
)

const TITLES = { classic: KinTitle, quick: QuickTitle, millionaire: ClimbTitle }

// What the TV shows before a game starts.
export function Lobby({ game }) {
  const Title = gameById(game) ? TITLES[game] : Wall
  return <Title />
}
