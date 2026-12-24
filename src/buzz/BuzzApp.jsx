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

function ChooseFamily({ roster = FAMILIES, isTrivia = false, onChoose }) {
  const many = roster.length > 6
  return (
    <main className={page}>
      <h1 className="font-sign text-4xl">Who is this buzzer for?</h1>
      <div className={`mt-5 grid ${many ? 'gap-3' : 'flex-1 gap-4'} ${roster.length > 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {roster.map((f, i) => {
          const { hex, ink } = paint(f.color)
          const sub = isTrivia ? `Player ${i + 1}` : (i === 0 ? 'Left side of the TV' : 'Right side of the TV')
          return (
            <button key={i} onClick={() => onChoose(i)} style={{ background: hex, color: ink }} className={`flex min-w-0 flex-col items-center justify-center border-4 border-bark text-center ${many ? 'py-3' : ''} shadow-[6px_6px_0_#2e1d14] active:translate-1 active:shadow-none`}>
              <span className={`block max-w-full truncate leading-tight ${many ? 'px-1 text-xl font-extrabold' : `px-3 font-sign ${roster.length > 2 ? 'text-4xl' : 'text-5xl'}`}`}>{f.name}</span>
              <span className={`block font-bold ${many ? 'text-base' : 'mt-2 text-xl'}`}>{sub}</span>
            </button>
          )
        })}
      </div>
    </main>
  )
}

// What the phone says, and whether its button is live.
function tell({ joined, hostOnline, view }, slot) {
  if (!joined) return { text: 'Connecting...' }
  if (!hostOnline) return { text: 'Waiting for the host' }
  const j = view?.jeopardy
  if (j) {
    if (j.phase === 'clue_buzz') {
      if (j.tried.includes(slot)) return { text: 'Already tried this clue' }
      return { text: 'Buzz in now!', live: true }
    }
    if (j.phase === 'clue_answer') {
      return j.answering === slot
        ? { text: 'You were first! Say your answer', mine: true }
        : { text: `${j.players[j.answering]?.name ?? 'Someone'} buzzed in` }
    }
    if (j.phase === 'dd_wager' || j.phase === 'dd_clue') {
      return j.picker === slot
        ? { text: 'Your Daily Double!', mine: true }
        : { text: `${j.players[j.picker]?.name ?? 'Player'} has a Daily Double` }
    }
    if (j.phase === 'clue_read') return { text: 'Wait for the buzzers to open...' }
    if (j.phase === 'over') return { text: 'Game over' }
    if (j.phase.startsWith('final')) return { text: 'Final Block — write your answer' }
    return { text: j.picker === slot ? 'Your turn to pick a clue!' : 'Watch the board' }
  }
  const t = view?.tune
  if (t) {
    if (t.phase === 'play') {
      if (t.tried.includes(slot)) return { text: 'Already tried this song' }
      return { text: t.mode === 'continue' ? 'Buzz to finish the lyrics!' : 'Buzz in! Name that tune!', live: true }
    }
    if (t.phase === 'answer') {
      return t.answering === slot
        ? { text: 'You buzzed first! Answer now', mine: true }
        : { text: `${t.players[t.answering]?.name ?? 'Someone'} buzzed in` }
    }
    if (t.phase === 'bidding') {
      return t.bid?.bidder === slot
        ? { text: `You hold the bid: ${t.bid.sec}s!`, mine: true }
        : { text: `Call out your bid! Leading: ${t.bid?.sec}s` }
    }
    if (t.phase === 'bid_play') {
      return t.answering === slot
        ? { text: 'Listen closely — name that tune!', mine: true }
        : { text: `${t.players[t.answering]?.name ?? 'Player'} is guessing!` }
    }
    if (t.phase === 'over') return { text: 'Game over' }
    if (t.phase === 'reveal') return { text: 'Next song coming up!' }
    return { text: 'Get ready for the next song!' }
  }
  const c = view?.classic
  const game = gameById(view?.lobby ?? view?.screen)
  if (game && !['classic', 'jeopardy', 'tune'].includes(game.id)) return { text: `No buzzers in ${game.name}` }
  if (!c) return { text: 'Ready. Waiting for the game to start' }
  const player = (f) => c.families[f].players[c.pair % c.families[f].players.length]
  const other = 1 - slot
  if (c.phase === 'intro') return { text: `${player(slot)}, hand on the buzzer!` }
  if (c.phase === 'buzz') return { text: `${player(slot)}, hit it!`, live: true }
  if (c.phase === 'answer') {
    if (c.answering === slot) return { text: c.first === slot ? 'You were first! Say your answer' : 'Your turn. Say your answer', mine: true }
    return { text: c.first === other ? `${player(other)} was first` : `${player(other)} gets a try` }
  }
  return { text: c.phase === 'over' ? 'Game over' : 'Rest until the next face-off' }
}

function Buzzer({ sync, family, roster, buzz, onSwitch }) {
  const { name, color } = roster[family] ?? FAMILIES[family % 2]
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
      <button onClick={onSwitch} className="mt-4 touch-manipulation px-4 py-2 text-lg font-bold underline">Wrong player? Switch</button>
      {!navigator.wakeLock && <p className="text-base">Set this phone to keep its screen on.</p>}
    </main>
  )
}

export default function BuzzApp() {
  const { code, family, wrong, enter, choose, buzz, ...sync } = useBuzzer()
  useStayAwake(family !== null)
  useEffect(() => { document.title = `${SITE}: buzzer` }, [])
  const isTrivia = Boolean(sync.view?.jeopardy || sync.view?.tune)
  const roster = sync.view?.jeopardy?.players ?? sync.view?.tune?.players ?? sync.view?.classic?.families ?? FAMILIES
  if (!code) return <CodeForm onCode={enter} wrong={wrong} />
  if (family === null || family >= roster.length) return <ChooseFamily roster={roster} isTrivia={isTrivia} onChoose={choose} />
  return <Buzzer sync={sync} family={family} roster={roster} buzz={buzz} onSwitch={() => choose(null)} />
}
