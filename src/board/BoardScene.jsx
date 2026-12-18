import { Banner, Plywood, Scenery, Table } from '../art/Scenery.jsx'
import { Person } from '../art/Person.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { paint } from '../components/palette.js'
import { ClassicBoard } from './ClassicBoard.jsx'
import { QuickBoard } from './QuickBoard.jsx'
import { MillionaireBoard } from './MillionaireBoard.jsx'

const PAPER = ['#c8331f', '#e6a91f', '#fbf5e6', '#2f7a5b', '#4b86bd']
const Confetti = () => (
  <div className="motion-only pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {Array.from({ length: 70 }, (_, i) => (
      <span key={i} className="absolute top-0 animate-fall" style={{
        left: (i * 137) % 1600, width: 12 + (i % 3) * 7, height: 16 + (i % 4) * 5, background: PAPER[i % 5],
        animationDuration: `${3 + (i % 7) * 0.45}s`, animationDelay: `${-(i % 11) * 0.5}s`,
      }} />
    ))}
  </div>
)

const NEIGHBORS = [{ name: 'Your kin', color: 'tomato' }, { name: 'Their kin', color: 'blue' }]
const Lobby = () => (
  <>
    {NEIGHBORS.map((f, i) => <FamilyHouse key={i} side={i} score={false} family={{ ...f, players: ['', '', ''] }} active={null} />)}
    <Plywood className="absolute! top-[190px] left-[278px] h-[460px] w-[1044px]">
      <div className="flex h-full animate-drop flex-col items-center justify-center">
        <h1 className="font-sign text-[178px] leading-[1.1] text-tomato [text-shadow:7px_7px_0_#17100b]">Kin vs. Kin</h1>
        <p className="mt-4 bg-[#17100b] px-8 py-2 text-[44px] font-extrabold text-[#ffd36b]">The block&rsquo;s own survey showdown</p>
      </div>
    </Plywood>
    <Table status="Find your stoop. We start soon!" />
  </>
)

function Champions({ view }) {
  const f = view.families[view.champion]
  const { hex } = paint(f.color)
  const ink = f.color === 'mustard' ? 'text-[#17100b]!' : ''
  return (
    <>
      <Banner fill={hex} className={`top-[90px] left-[190px] h-[370px] w-[1220px] animate-unroll ${ink}`}>
        <div className="font-sign leading-tight" style={{ fontSize: Math.min(160, 1500 / Math.max(6, f.name.length)) }}>{f.name}</div>
        <div className="text-[58px] leading-none font-extrabold">win the block!</div>
      </Banner>
      <div className="absolute top-[486px] left-0 flex w-full justify-center gap-5">
        {view.families.map((x, i) => (
          <div key={i} className="flex items-center gap-4 border-[5px] border-[#17100b] bg-chalk pl-5 text-[34px] font-extrabold">{x.name}
            <span className="px-4 font-sign text-[40px] leading-[56px]" style={{ background: paint(x.color).hex, color: paint(x.color).ink }}>{x.score}</span></div>
        ))}
      </div>
      <div className="absolute bottom-[36px] left-0 flex w-full justify-center gap-6">
        {f.players.map((p, i) => (
          <div key={i} className="flex flex-col items-center">
            <Person seed={view.champion * 5 + i + 1} size={142} hop style={{ animationDelay: `${i * 0.13}s` }} />
            <div className="relative min-w-[168px] border-[5px] border-[#17100b] bg-[#8a5c30] px-3 text-center text-[32px] leading-[52px] font-extrabold text-chalk">{p}</div>
          </div>
        ))}
      </div>
      <Confetti />
    </>
  )
}

// The whole TV picture, drawn at 1600x900. The host's preview uses it too.
export function BoardScene({ view, at, muted, sceneRef }) {
  const { classic, quick, millionaire } = view ?? {}
  const millionaireConfetti = millionaire?.phase === 'over' && (millionaire.won || millionaire.payout?.amount > 0 || Boolean(millionaire.payout?.label))
  return (
    <>
      <Scenery board={classic?.phase !== 'over' && millionaire?.phase !== 'over'} />
      <div ref={sceneRef} className="absolute inset-0">
        {classic?.phase === 'over' ? <Champions view={classic} />
          : classic ? <ClassicBoard view={classic} fx={view.fx} at={at} muted={muted} />
            : quick ? <QuickBoard view={quick} at={at} muted={muted} />
              : millionaire ? <MillionaireBoard view={millionaire} at={at} muted={muted} />
                : <Lobby />}
      </div>
      {(quick?.won || millionaireConfetti) && <Confetti />}
    </>
  )
}
