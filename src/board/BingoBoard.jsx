import { Enter } from '../components/Enter.jsx'
import { useEffect, useRef, useState } from 'react'
import { Person } from '../art/Person.jsx'
import { play } from '../audio/sfx.js'
import { Ball, BingoCard, LETTER_COLORS, PatternGrid } from '../components/BingoBits.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { cardLabel, LETTERS, patternNames, patternOf, rollTimes, TOP } from '../game/bingo.js'

const panel = 'border-[7px] border-[#17100b] shadow-[9px_11px_0_#17100b]'
const site = (url) => url.replace(/^https?:\/\//, '')

function Pattern({ v, size = 110 }) {
  if (v.patterns.length > 1) {
    return (
      <div className="flex shrink-0 items-center gap-6">
        <p className="text-[28px] leading-[1.05] font-extrabold">Any one<br />of these<br />wins</p>
        {v.patterns.map((id) => (
          <div key={id} className="flex flex-col items-center gap-1 text-[22px] leading-none font-extrabold whitespace-nowrap"><PatternGrid pattern={id} size={size - 22} />{patternOf(id).name}</div>
        ))}
      </div>
    )
  }
  const p = patternOf(v.patterns[0])
  return (
    <div className="flex items-center gap-5">
      <PatternGrid pattern={p.id} size={size} />
      <div className="leading-[1.1]"><div className="text-[40px] font-extrabold">{p.name}</div><div className="mt-1 text-[26px] font-bold">{p.hint}</div></div>
    </div>
  )
}

function Names({ v }) {
  const n = v.players.length
  const [cols, size] = n <= 12 ? [2, 38] : n <= 30 ? [3, 30] : n <= 60 ? [4, 22] : [5, 17]
  return (
    <ul className="grid min-h-0 flex-1 content-start gap-x-3 gap-y-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, fontSize: size, rowGap: n > 60 ? 3 : 8 }}>
      {v.players.map((p) => (
        <li key={p.id} className={`flex animate-pop items-center justify-between gap-1.5 border-[#17100b] bg-white px-1.5 font-extrabold ${n > 60 ? 'border-2 leading-[1.15]' : 'border-[3px] leading-[1.25]'}`}>
          <span className="truncate">{p.name}</span>
          <span className="shrink-0 text-[0.8em] text-[#a3243f] tabular-nums">{cardLabel(p.cards[0])}{n <= 30 && p.cards.length > 1 && ` +${p.cards.length - 1}`}</span>
        </li>
      ))}
    </ul>
  )
}

function Joining({ v }) {
  return (
    <>
      <div className={`absolute top-[44px] bottom-[52px] left-[50px] flex w-[590px] flex-col items-center justify-center bg-[#e07a94] px-8 text-center ${panel}`}>
        {v.link ? (
          <>
            <h1 className="font-sign text-[76px] leading-none text-chalk [text-shadow:5px_5px_0_#17100b]">Scan to play</h1>
            <QrCode text={`${v.link.url}#${v.link.code}`} label="Code for joining bingo" className="mt-6 w-[430px] border-[6px] border-[#17100b] bg-white" />
            <p className="mt-5 max-w-full text-[27px] leading-tight font-bold break-all">or open <b className="font-extrabold">{site(v.link.url)}</b></p>
            <p className="mt-1 text-[30px] font-bold">and type <b className="bg-[#17100b] px-3 font-extrabold tracking-[0.15em] text-[#ffd36b]">{v.link.code}</b></p>
          </>
        ) : <h1 className="font-sign text-[84px] leading-[1.05] text-chalk [text-shadow:5px_5px_0_#17100b]">{v.open ? 'Bingo' : 'Joining is closed'}</h1>}
      </div>
      <div className={`absolute top-[44px] right-[50px] bottom-[52px] left-[690px] flex flex-col bg-chalk px-7 py-5 ${panel}`}>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-sign text-[50px] leading-none">{v.round > 1 ? `Round ${v.round}` : 'Players'}</h2>
          <span className="text-[34px] font-extrabold tabular-nums">{v.players.length} of {v.maxPlayers}</span>
        </div>
        {v.players.length ? <Names v={v} /> : <p className="flex flex-1 items-center justify-center text-center text-[46px] leading-tight font-extrabold text-balance">Scan, type your name, and get your card!</p>}
        <div className="mt-4 border-t-[5px] border-[#17100b] pt-4"><Pattern v={v} size={92} /></div>
      </div>
    </>
  )
}

// Runs through numbers that are not called yet, slowing down. The real number is
// unknown here until the host's screen lands it.
function useRoll(ms, called, muted) {
  const [number, setNumber] = useState(null)
  const quiet = useRef(muted)
  useEffect(() => { quiet.current = muted }, [muted])
  const used = called.join()
  useEffect(() => {
    if (!ms) return
    const gone = new Set(used.split(',').map(Number))
    const pool = Array.from({ length: TOP }, (_, i) => i + 1).filter((n) => !gone.has(n))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let shown = null
    const timers = rollTimes(ms).map((t) => setTimeout(() => {
      const others = pool.filter((n) => n !== shown)
      shown = others[Math.floor(Math.random() * others.length)] ?? shown
      if (!still) setNumber(shown)
      if (!quiet.current) play('tick')
    }, t))
    return () => { timers.forEach(clearTimeout); setNumber(null) }
  }, [ms, used])
  return ms ? number : null
}

function Calling({ v, muted }) {
  const rolling = Boolean(v.rolling)
  const roll = useRoll(v.rolling?.ms, v.called, muted)
  const last = rolling ? null : v.called.at(-1)
  const before = (rolling ? v.called.slice(-4) : v.called.slice(-5, -1)).reverse()
  return (
    <>
      <div className={`absolute top-[44px] left-[50px] flex h-[600px] w-[430px] flex-col items-center justify-center bg-[#e07a94] ${panel}`}>
        {last || rolling ? (
          <>
            {rolling ? <Ball number={roll} plain size={370} className="animate-heartbeat" /> : <Enter key={last} move="roll"><Ball number={last} size={370} /></Enter>}
            <div className="mt-7 flex h-[86px] gap-3">{before.map((n) => <Ball key={n} number={n} size={86} />)}</div>
          </>
        ) : <p className="px-6 text-center font-sign text-[64px] leading-[1.1] text-chalk [text-shadow:4px_4px_0_#17100b]">Get ready!</p>}
      </div>
      <div className={`absolute top-[44px] right-[50px] left-[530px] grid h-[600px] grid-rows-5 gap-[4px] bg-[#17100b] ${panel}`}>
        {[...LETTERS].map((l, r) => (
          <div key={l} className="grid grid-cols-[96px_repeat(15,minmax(0,1fr))] gap-[4px]">
            <div className="grid place-items-center font-sign text-[74px] leading-none" style={{ background: LETTER_COLORS[r][0], color: LETTER_COLORS[r][1] }}>{l}</div>
            {Array.from({ length: 15 }, (_, i) => r * 15 + i + 1).map((n) => {
              const on = v.called.includes(n)
              return (
                <div key={n} className={`grid place-items-center text-[40px] leading-none font-extrabold tabular-nums ${on ? 'bg-[#ffd36b] text-[#17100b]' : n === roll ? 'bg-[#e07a94] text-[#17100b]' : 'bg-[#33463f] text-[#9fb8ad]'} ${n === last ? 'animate-pop outline-[6px] -outline-offset-[6px] outline-tomato' : ''}`}>{n}</div>
              )
            })}
          </div>
        ))}
      </div>
      <div className={`absolute right-[50px] bottom-[46px] left-[50px] flex h-[158px] items-center justify-between gap-6 bg-chalk px-8 ${panel}`}>
        <Pattern v={v} />
        {v.past.length > 0 && <p className="max-w-[420px] min-w-0 truncate text-[28px] font-extrabold">★ {v.past.map((w) => w.name).join(', ')}</p>}
        <div className="flex shrink-0 items-center gap-9 text-center">
          {v.link && !v.full && <div className="flex items-center gap-4"><span className="text-right text-[26px] leading-tight font-extrabold">Scan<br />to join</span><QrCode text={`${v.link.url}#${v.link.code}`} label="Code for joining bingo" className="w-[130px] bg-white" /></div>}
          <div><div className="font-sign text-[56px] leading-none tabular-nums">{v.called.length}</div><div className="text-[24px] font-bold">of 75 called</div></div>
          <div><div className="font-sign text-[56px] leading-none tabular-nums">{v.players.length}</div><div className="text-[24px] font-bold">{v.players.length === 1 ? 'player' : 'players'}</div></div>
        </div>
      </div>
    </>
  )
}

function Winners({ v }) {
  const shown = v.winners.slice(0, 3)
  const more = v.winners.length - shown.length
  const width = shown.length === 1 ? 560 : shown.length === 2 ? 480 : 420
  const place = v.winners[0].place
  return (
    <div className={`absolute inset-x-[50px] top-[40px] bottom-[48px] flex items-center justify-center gap-10 bg-[#e07a94] px-8 ${panel} ${shown.length > 1 ? 'flex-col gap-5!' : ''}`}>
      <div className={`text-center ${shown.length > 1 ? 'flex items-center gap-8' : 'w-[760px]'}`}>
        <h1 className={`animate-stamp font-sign leading-none text-chalk [text-shadow:8px_8px_0_#17100b] ${shown.length > 1 ? 'text-[100px]' : 'text-[190px]'}`}>Bingo!</h1>
        {shown.length === 1 && <div className="mt-6 flex justify-center"><Person seed={(v.winners[0].card % 10) + 1} size={130} hop /></div>}
        {shown.length === 1 && <p className="mx-auto max-w-full border-[6px] border-[#17100b] bg-chalk px-6 py-2 text-[66px] leading-tight font-extrabold">{v.winners[0].name}</p>}
        {shown.length === 1 && v.patterns.length > 1 && <p className="mt-4 text-[38px] leading-tight font-extrabold">{patternNames(v.winners[0].patterns)}</p>}
        {place > 1 && <p className="mt-4 text-[38px] font-extrabold">Winner number {place}</p>}
        {more > 0 && <p className="text-[38px] font-extrabold">and {more} more: {v.winners.slice(3, 7).map((w) => w.name).join(', ')}</p>}
      </div>
      <div className="flex gap-8">
        {shown.map((w) => (
          <div key={w.card} style={{ width }}>
            {shown.length > 1 && <p className="mb-2 truncate text-center text-[40px] leading-tight font-extrabold">{w.name}{v.patterns.length > 1 && <span className="block truncate text-[26px]">{patternNames(w.patterns)}</span>}</p>}
            <BingoCard seed={v.seed} no={w.card} marked={v.called} winning={w.cells} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function BingoBoard({ view: v, muted }) {
  return v.phase === 'join' ? <Joining v={v} /> : v.phase === 'win' && v.winners.length ? <Winners v={v} /> : <Calling v={v} muted={muted} />
}
