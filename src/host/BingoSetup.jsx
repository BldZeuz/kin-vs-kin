import { useState } from 'react'
import { BingoLimits } from './BingoLimits.jsx'
import { Btn } from './ui.jsx'

export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

export function BingoSetup({ dispatch, back }) {
  const [cfg, setCfg] = useState({ lucky: false, cardsEach: 1, maxPlayers: 50, patterns: ['line'], roll: 0, autoMark: false, playersRoll: false, changeCards: false })
  return (
    <div className="max-w-3xl">
      <h1 className="font-sign text-5xl">Bingo</h1>
      <p className="mt-3 text-lg">Guests scan a code on the TV, type their name, and get their own numbered card on their phone. No two cards are the same.</p>
      <section className="mt-6 border-4 border-bark bg-white p-5"><BingoLimits value={cfg} onChange={(p) => setCfg((c) => ({ ...c, ...p }))} /></section>
      <div className="mt-6 flex gap-3">
        <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'START_BINGO', ...cfg, seed: newSeed() })}>Show the code on the TV</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </div>
  )
}
