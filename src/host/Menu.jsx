import { PosterArt } from '../art/Posters.jsx'
import { Scenery } from '../art/Scenery.jsx'
import { GAMES, SITE } from '../games.js'
import { MillionaireSetup } from './MillionaireSetup.jsx'
import { DealSetup } from './DealSetup.jsx'
import { JeopardySetup } from './JeopardySetup.jsx'
import { TuneSetup } from './TuneSetup.jsx'
import { HenyoSetup } from './HenyoSetup.jsx'
import { BingoSetup } from './BingoSetup.jsx'
import { ClassicSetup, QuickSetup } from './Setup.jsx'

function Posters({ choose }) {
  return (
    <div className="grid justify-center gap-7 sm:grid-cols-[repeat(auto-fit,minmax(280px,380px))]">
      {GAMES.map((g) => (
        <button key={g.id} onClick={() => choose(g.id)} style={{ background: g.bg, color: g.ink }}
          className="group flex flex-col border-[6px] border-[#17100b] text-left shadow-[8px_10px_0_#0a1a22] transition-[translate,box-shadow] hover:-translate-y-1 hover:shadow-[8px_14px_0_#0a1a22] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#ffd36b] active:translate-y-1 active:shadow-none">
          <span className="block aspect-[4/3] w-full overflow-hidden border-b-[6px] border-[#17100b]"><PosterArt game={g.id} /></span>
          <span className="flex w-full flex-1 flex-col p-5">
            <span className="font-sign text-4xl leading-tight">{g.name}</span>
            <span className="mt-2 flex-1 text-xl leading-snug">{g.tagline}</span>
            <span className="mt-4 text-lg font-extrabold">{g.players}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function HowToPlay() {
  return (
    <section className="mx-auto mt-14 max-w-6xl border-[6px] border-[#17100b] bg-chalk px-6 py-5 text-lg">
      <h2 className="font-sign text-3xl">How to play</h2>
      <div className="mt-3 divide-y-2 divide-bark/20">
        {GAMES.map((g) => (
          <details key={g.id} name="rules" className="py-3">
            <summary className="text-xl font-extrabold">{g.name}</summary>
            <div className="mt-3 grid gap-x-10 gap-y-4 md:grid-cols-3">
              {g.rules.map(([title, text]) => <div key={title}><h3 className="font-bold">{title}</h3><p>{text}</p></div>)}
            </div>
          </details>
        ))}
        <details name="rules" className="py-3">
          <summary className="text-xl font-extrabold">Setting up the TV</summary>
          <p className="mt-3 max-w-3xl">Open the TV board and move that window to the TV. In Windows, press <kbd>Win</kbd>+<kbd>P</kbd> and choose Extend, not Duplicate. Click &ldquo;Start board&rdquo; on it for sound and full screen. Only the board goes there; this screen stays private.</p>
        </details>
      </div>
      <p className="mt-3 text-base">All questions were written for these games. The points in Kin vs. Kin and Quick Five are invented for fun, not results from a real poll.</p>
    </section>
  )
}

export function Menu({ game, dispatch, quickNames, replayConfig, code, aiWords, cancel }) {
  const back = cancel ?? (() => dispatch({ type: 'PICK_GAME', game: null }))
  if (game) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        {game === 'classic' ? <ClassicSetup dispatch={dispatch} back={back} />
          : game === 'quick' ? <QuickSetup dispatch={dispatch} names={quickNames} back={back} />
            : game === 'deal' ? <DealSetup dispatch={dispatch} initialConfig={replayConfig} back={back} />
              : game === 'jeopardy' ? <JeopardySetup dispatch={dispatch} initialConfig={replayConfig} back={back} />
                : game === 'tune' ? <TuneSetup dispatch={dispatch} initialConfig={replayConfig} code={code} back={back} />
                  : game === 'henyo' ? <HenyoSetup dispatch={dispatch} initialConfig={replayConfig} code={code} ai={aiWords} back={back} />
                  : game === 'bingo' ? <BingoSetup dispatch={dispatch} back={back} />
                  : <MillionaireSetup dispatch={dispatch} initialConfig={replayConfig} back={back} />}
      </div>
    )
  }
  return (
    <div className="overflow-x-clip bg-[#2c353b] pb-14">
      <div className="relative flex h-[230px] flex-col items-center justify-center overflow-hidden bg-night text-center sm:h-[260px]">
        <div className="absolute top-0 left-1/2 aspect-video w-[max(100%,1100px)] -translate-x-1/2"><Scenery board={false} moon={false} /></div>
        <h1 className="relative font-sign text-6xl leading-none text-[#ffd36b] [text-shadow:4px_4px_0_#17100b] sm:text-7xl">{SITE}</h1>
        <p className="relative mt-5 bg-[#17100b] px-5 py-1 text-2xl font-bold text-chalk">You&rsquo;re hosting. Pick a game.</p>
      </div>
      <div className="relative z-10 -mt-8 px-4">
        <Posters choose={(id) => dispatch({ type: 'PICK_GAME', game: id })} />
        <HowToPlay />
      </div>
    </div>
  )
}
