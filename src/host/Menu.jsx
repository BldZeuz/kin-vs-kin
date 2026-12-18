import { useState } from 'react'
import { Scenery } from '../art/Scenery.jsx'
import { Person } from '../art/Person.jsx'
import { ClassicSetup, QuickSetup } from './Setup.jsx'

function HowToPlay() {
  return (
    <details className="mt-10 border-2 border-bark bg-white px-5 py-4">
      <summary className="text-xl font-bold">How to play and set up the TV</summary>
      <div className="mt-4 grid max-w-4xl gap-x-10 gap-y-5 text-lg md:grid-cols-2">
        <div><h2 className="font-bold">Set up the TV</h2><p>Open the board address in the TV&rsquo;s browser, or connect by HDMI and set Windows display mode to <b>Extend</b>, not Duplicate. Press &ldquo;Open TV board&rdquo;, drag that window to the TV, then press &ldquo;Start board&rdquo; on it. What you type stays on this screen.</p></div>
        <div><h2 className="font-bold">Face-off</h2><p>Read the question aloud. Two phones can be the buzzers: press &ldquo;Phone buzzers&rdquo; at the top and scan the code. Without phones, press <kbd>A</kbd> or <kbd>L</kbd> for whoever calls first. The higher answer wins and chooses to play or pass.</p></div>
        <div><h2 className="font-bold">Rounds</h2><p>Type each answer and press Enter to check it, then Enter again to confirm. Three strikes gives the other family one chance to steal the bank.</p></div>
        <div><h2 className="font-bold">Quick Five</h2><p>20 seconds for the first player, 25 for the second. Send the second player out of the room first. Repeated answers must be changed.</p></div>
        <p className="md:col-span-2">The questions and points were written for this game. The points are invented for fun, not results from a real poll.</p>
      </div>
    </details>
  )
}

function ModeSelect({ choose }) {
  const mode = 'group relative flex flex-col overflow-hidden border-4 border-bark text-left shadow-[7px_7px_0_#2e1d14] transition-[translate,box-shadow] hover:-translate-y-1 active:translate-1 active:shadow-none'
  return (
    <>
      <div className="relative -mx-4 h-[300px] overflow-hidden bg-night sm:h-[380px]">
        <div aria-hidden="true" className="absolute top-0 left-1/2 h-[900px] w-[1600px] -translate-x-1/2"><Scenery board={false} /></div>
        <div className="absolute inset-x-0 top-[30%] text-center">
          <h1 className="font-sign text-[clamp(3.4rem,11vw,8rem)] leading-none text-[#ffd36b] [text-shadow:5px_5px_0_#17100b]">Kin vs. Kin</h1>
          <p className="mt-4 inline-block bg-bark px-4 py-1 text-xl font-bold text-chalk">You&rsquo;re hosting. What are we playing?</p>
        </div>
      </div>
      <div className="relative z-10 mx-auto -mt-10 grid max-w-5xl gap-6 md:grid-cols-[3fr_2fr]">
        <button className={`${mode} bg-tomato text-chalk`} onClick={() => choose('classic')}>
          <span className="flex-1 p-6">
            <span className="block font-sign text-5xl">Typical Game</span>
            <span className="mt-3 block max-w-md text-xl leading-snug">Two families, three rounds. Face-offs, three strikes, steals, and points that double and triple.</span>
          </span>
          <span className="flex justify-between border-t-4 border-bark bg-[#8a5c30] px-5 pt-4" aria-hidden="true">
            {[[1, 2, 3], [6, 7, 8]].map((side) => <span key={side[0]} className="-mb-6 flex">{side.map((n, i) => <span key={n} className={`${i === 2 ? 'hidden sm:block' : ''} transition-transform group-hover:-translate-y-2`}><Person seed={n} size={68} /></span>)}</span>)}
          </span>
        </button>
        <button className={`${mode} bg-mustard`} onClick={() => choose('quick')}>
          <span className="flex-1 p-6">
            <span className="block font-sign text-5xl">Quick Five</span>
            <span className="mt-3 block text-xl leading-snug">The fast-money round. Five questions each, against the clock. Reach 200 together.</span>
          </span>
          <span className="flex gap-2 border-t-4 border-bark bg-[#8a5c30] p-4" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => <span key={n} className="flex aspect-[4/5] flex-1 items-center justify-center border-4 border-bark bg-chalk font-sign text-4xl transition-transform group-hover:-translate-y-1" style={{ rotate: `${[-3, 2, -1, 3, -2][n - 1]}deg` }}>{n}</span>)}
          </span>
        </button>
      </div>
      <div className="mx-auto max-w-5xl"><HowToPlay /></div>
    </>
  )
}

export function Menu({ dispatch, quickNames, cancelQuick }) {
  const [mode, setMode] = useState(null)
  const page = quickNames ? 'quick' : mode
  return (
    <div className={page ? 'mx-auto max-w-5xl px-4 py-10' : 'overflow-x-clip px-4 pb-12'}>
      {page === 'classic' ? <ClassicSetup dispatch={dispatch} back={() => setMode(null)} />
        : page === 'quick' ? <QuickSetup dispatch={dispatch} names={quickNames} back={quickNames ? cancelQuick : () => setMode(null)} />
          : <ModeSelect choose={setMode} />}
    </div>
  )
}
