import { Banner, Scenery } from '../art/Scenery.jsx'
import { SurveyStage } from '../art/SurveyStage.jsx'
import { VaultBackdrop } from '../art/Vault.jsx'
import { QuizBackdrop } from '../art/QuizStage.jsx'
import { VideokeBackdrop } from '../art/VideokeStage.jsx'
import { FiestaBackdrop } from '../art/Fiesta.jsx'
import { BingoBackdrop } from '../art/BingoHall.jsx'
import { Person } from '../art/Person.jsx'
import { paint } from '../components/palette.js'
import { Lobby } from './Lobby.jsx'
import { ClassicBoard } from './ClassicBoard.jsx'
import { QuickBoard } from './QuickBoard.jsx'
import { MillionaireBoard, MillionaireStage } from './MillionaireBoard.jsx'
import { DealBoard } from './DealBoard.jsx'
import { JeopardyBoard } from './JeopardyBoard.jsx'
import { TuneBoard } from './TuneBoard.jsx'
import { HenyoBoard } from './HenyoBoard.jsx'
import { BingoBoard } from './BingoBoard.jsx'
import { Confetti, StageFx, tensionLevel, Wipe } from './StageFx.jsx'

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
  const { classic, quick, millionaire, deal, jeopardy, tune, henyo, bingo, lobby } = view ?? {}
  const hotSeat = millionaire || lobby === 'millionaire'
  const vault = deal || lobby === 'deal'
  const quiz = jeopardy || lobby === 'jeopardy'
  const videoke = tune || lobby === 'tune'
  const fiesta = henyo || lobby === 'henyo'
  const hall = bingo || lobby === 'bingo'
  const survey = classic || quick || lobby === 'classic' || lobby === 'quick'
  const place = view?.screen === 'menu' ? `menu-${lobby}` : view?.screen
  return (
    <>
      {hotSeat ? <MillionaireStage view={millionaire} /> : vault ? <VaultBackdrop banker={['banker_ring', 'offer'].includes(deal?.phase)} /> : quiz ? <QuizBackdrop /> : videoke ? <VideokeBackdrop /> : fiesta ? <FiestaBackdrop /> : hall ? <BingoBackdrop /> : survey ? <SurveyStage /> : <Scenery board={false} moon={false} />}
      <div ref={sceneRef} className="absolute inset-0">
        {classic?.phase === 'over' ? <Champions view={classic} />
          : classic ? <ClassicBoard view={classic} fx={view.fx} at={at} muted={muted} />
            : quick ? <QuickBoard view={quick} at={at} muted={muted} />
              : millionaire ? <MillionaireBoard view={millionaire} at={at} muted={muted} />
                : deal ? <DealBoard view={deal} />
                  : jeopardy ? <JeopardyBoard view={jeopardy} at={at} muted={muted} />
                    : tune ? <TuneBoard view={tune} at={at} muted={muted} />
                      : henyo ? <HenyoBoard view={henyo} at={at} muted={muted} />
                        : bingo ? <BingoBoard view={bingo} muted={muted} />
                        : <Lobby game={lobby} />}
      </div>
      <StageFx view={view} tension={quick ? tensionLevel(view) : 'off'} />
      {(quick?.won || millionaire?.celebrate || deal?.celebrate || jeopardy?.celebrate || tune?.celebrate || henyo?.celebrate || bingo?.celebrate) && <Confetti />}
      <Wipe place={place} />
    </>
  )
}
