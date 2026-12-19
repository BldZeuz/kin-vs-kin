import { gameById, SITE } from '../games.js'
import { useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import { useBuzzer, useStayAwake } from './useBuzzer.js'

const FAMILIES = [{ name: 'Family 1', color: 'tomato' }, { name: 'Family 2', color: 'blue' }]
const page = 'flex min-h-dvh flex-col px-5 py-6'

function CodeForm({ onCode, wrong }) {
  const [value, setValue] = useState('')
  return (
    <form className={`${page} justify-center`} onSubmit={(e) => { e.preventDefault(); if (value.trim()) onCode(value.trim().toUpperCase()) }}>
      <h1 className="font-sign text-5xl text-tomato">Buzzer</h1>
      <label className="mt-6 block text-xl font-bold">Buzzer code from the host
        <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={5} autoComplete="off" autoCapitalize="characters" className="mt-1 w-full border-4 border-bark bg-white px-4 py-3 text-4xl font-bold tracking-widest uppercase" />
      </label>
      {wrong && <p className="mt-3 text-lg font-bold text-tomato" role="alert">That code did not work. Ask the host to show it again.</p>}
      <button className="mt-6 border-4 border-bark bg-tomato py-4 text-2xl font-extrabold text-chalk">Join</button>
    </form>
  )
}

function ChooseFamily({ families = FAMILIES, onChoose }) {
  return (
    <main className={page}>
      <h1 className="font-sign text-4xl">Who is this buzzer for?</h1>
      <div className="mt-5 flex flex-1 flex-col gap-5">
        {['Left side of the TV', 'Right side of the TV'].map((side, i) => {
          const { hex, ink } = paint(families[i].color)
          return (
            <button key={side} onClick={() => onChoose(i)} style={{ background: hex, color: ink }} className="flex-1 border-4 border-bark text-center shadow-[6px_6px_0_#2e1d14] active:translate-1 active:shadow-none">
              <span className="block truncate px-3 font-sign text-5xl leading-tight">{families[i].name}</span>
              <span className="mt-2 block text-xl font-bold">{side}</span>
            </button>
          )
        })}
      </div>
    </main>
  )
}

// What the phone says, and whether its button is live.
function tell({ joined, hostOnline, view }, family) {
  if (!joined) return { text: 'Connecting...' }
  if (!hostOnline) return { text: 'Waiting for the host' }
  const c = view?.classic
  const game = gameById(view?.lobby ?? view?.screen)
  if (game && game.id !== 'classic') return { text: `No buzzers in ${game.name}` }
  if (!c) return { text: 'Ready. Waiting for the game to start' }
  const player = (f) => c.families[f].players[c.pair % c.families[f].players.length]
  const other = 1 - family
  if (c.phase === 'intro') return { text: `${player(family)}, hand on the buzzer!` }
  if (c.phase === 'buzz') return { text: `${player(family)}, hit it!`, live: true }
  if (c.phase === 'answer') {
    if (c.answering === family) return { text: c.first === family ? 'You were first! Say your answer' : 'Your turn. Say your answer', mine: true }
    return { text: c.first === other ? `${player(other)} was first` : `${player(other)} gets a try` }
  }
  return { text: c.phase === 'over' ? 'Game over' : 'Rest until the next face-off' }
}

function Buzzer({ sync, family, buzz, onSwitch }) {
  const { name, color } = sync.view?.classic?.families[family] ?? FAMILIES[family]
  const { hex, ink } = paint(color)
  const { text, live, mine } = tell(sync, family)
  const [down, setDown] = useState(false)
  const press = () => {
    setDown(true)
    if (!live) return
    buzz()
    navigator.vibrate?.(60)
  }
  useEffect(() => { if (mine) navigator.vibrate?.([80, 60, 160]) }, [mine])
  return (
    <main className={`${page} touch-none items-center text-center select-none ${mine ? 'bg-mustard' : 'bg-night text-chalk'}`} onContextMenu={(e) => e.preventDefault()}>
      <h1 className="max-w-full truncate font-sign text-4xl leading-tight">{name}</h1>
      <p className="mt-3 min-h-18 text-3xl leading-tight font-extrabold text-balance" role="status">{text}</p>
      <div className="flex w-full flex-1 items-center justify-center">
        {/* pointerdown, not click: a click waits for the finger to lift */}
        <button aria-label="Buzz" aria-disabled={!live} onPointerDown={press} onPointerUp={() => setDown(false)} onPointerCancel={() => setDown(false)} onPointerLeave={() => setDown(false)}
          onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) press() }} onKeyUp={() => setDown(false)}
          className="relative aspect-square w-[min(84vw,56dvh)] rounded-full border-[6px] border-[#17100b] bg-[#8a5c30]">
          <span style={{ background: live || mine ? hex : '#6d7478', color: live || mine ? ink : '#fbf5e6', boxShadow: down ? '0 0 0 #17100b' : '0 18px 0 #17100b', translate: down ? '0 10px' : '0 -8px' }}
            className="absolute inset-[9%] flex items-center justify-center rounded-full border-[6px] border-[#17100b] font-sign text-[min(17vw,11dvh)] transition-[translate,box-shadow] duration-75">
            {live || mine ? 'Buzz' : 'Wait'}
          </span>
        </button>
      </div>
      <button onClick={onSwitch} className="mt-4 touch-manipulation px-4 py-2 text-lg font-bold underline">Wrong family? Switch</button>
      {!navigator.wakeLock && <p className="text-base">Set this phone to keep its screen on.</p>}
    </main>
  )
}

export default function BuzzApp() {
  const { code, family, wrong, enter, choose, buzz, ...sync } = useBuzzer()
  useStayAwake(family !== null)
  useEffect(() => { document.title = `${SITE}: buzzer` }, [])
  if (!code) return <CodeForm onCode={enter} wrong={wrong} />
  if (family === null) return <ChooseFamily families={sync.view?.classic?.families} onChoose={choose} />
  return <Buzzer sync={sync} family={family} buzz={buzz} onSwitch={() => choose(null)} />
}
