import { Enter } from '../components/Enter.jsx'
import { useEffect, useRef, useState } from 'react'
import { Person } from '../art/Person.jsx'
import { play } from '../audio/sfx.js'
import { Drum } from '../art/BingoHall.jsx'
import { Ball, BingoCard, LETTER_COLORS, PatternGrid } from '../components/BingoBits.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { cardLabel, LETTERS, patternNames, patternOf, rollTimes, TOP } from '../game/bingo.js'

const panel = 'rounded-[22px] border-[6px] border-[#ffd24a]'
const dark = 'linear-gradient(#5c0f3c, #2b0522)'
const site = (url) => url.replace(/^https?:\/\//, '')

function Pattern({ v, size = 110 }) {
  if (v.patterns.length > 1) {
    const many = v.patterns.length > 5
    return (
      <div className={`flex shrink-0 items-center ${many ? 'gap-3' : 'gap-6'}`}>
        <p className="text-[28px] leading-[1.05] font-extrabold">Any one<br />of these<br />wins</p>
        {v.patterns.map((id) => (
          <div key={id} className="flex flex-col items-center gap-1 leading-none font-extrabold whitespace-nowrap" style={{ fontSize: many ? 15 : 22 }}><PatternGrid pattern={id} size={many ? 66 : size - 22} />{patternOf(id).name}</div>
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
        <li key={p.id} className={`flex animate-pop items-center justify-between gap-1.5 rounded-[7px] bg-[#fbe3ec] px-2 font-extrabold ${n > 60 ? 'leading-[1.15]' : 'leading-[1.4]'}`}>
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
      <div className={`absolute top-[44px] bottom-[52px] left-[50px] flex w-[590px] flex-col items-center justify-center px-8 text-center text-white ${panel}`} style={{ background: dark }}>
        {v.link ? (
          <>
            <h1 className="font-sign text-[76px] leading-none text-[#ffd24a]">Scan to play</h1>
            <QrCode text={`${v.link.url}#${v.link.code}`} label="Code for joining bingo" className="mt-6 w-[440px] rounded-[16px] bg-white p-2" />
            <p className="mt-5 max-w-full text-[27px] leading-tight font-bold break-all">or open <b className="font-extrabold">{site(v.link.url)}</b></p>
            <p className="mt-1 text-[30px] font-bold">and type <b className="rounded-[8px] bg-[#ffd24a] px-3 font-extrabold tracking-[0.15em] text-[#2b0522]">{v.link.code}</b></p>
          </>
        ) : <h1 className="font-sign text-[84px] leading-[1.05] text-[#ffd24a]">{v.open ? 'Bingo' : 'Joining is closed'}</h1>}
      </div>
      <div className={`absolute top-[44px] right-[50px] bottom-[52px] left-[690px] flex flex-col bg-white px-7 py-5 text-[#2b0522] ${panel}`}>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-sign text-[50px] leading-none">{v.round > 1 ? `Round ${v.round}` : 'Players'}</h2>
          <span className="text-[34px] font-extrabold tabular-nums">{v.players.length} of {v.maxPlayers}</span>
        </div>
        {v.players.length ? <Names v={v} /> : <p className="flex flex-1 items-center justify-center text-center text-[46px] leading-tight font-extrabold text-balance">Scan, type your name, and get your card!</p>}
        <div className="mt-4 border-t-[4px] border-[#5c0f3c]/30 pt-4"><Pattern v={v} size={92} /></div>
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
      {/* the machine: balls tumble in the glass and the called one drops out in front */}
      <div className={`absolute top-[36px] left-[40px] h-[628px] w-[460px] overflow-hidden ${panel}`} style={{ background: dark }}>
        <Drum fast={rolling} />
        {v.turn && v.called.length < TOP && (
          <div key={v.turn.id} className="absolute inset-x-[14px] top-[12px] z-10 animate-pop rounded-[14px] bg-[#ffd24a] px-3 py-1.5 text-center leading-[1.1] text-[#2b0522]">
            <div className="truncate text-[42px] font-extrabold">{v.turn.name}</div>
            <div className="text-[27px] font-bold">{rolling ? 'is rolling!' : 'your turn: press Roll!'}</div>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-[118px] flex justify-center">
          {rolling ? <Ball number={roll} plain size={310} className="animate-heartbeat" />
            : last ? <Enter key={last} move="roll"><Ball number={last} size={310} /></Enter>
              : <p className="mb-[70px] font-sign text-[74px] leading-none text-[#ffd24a]">Get ready!</p>}
        </div>
        <div className="absolute inset-x-0 bottom-[14px] flex h-[88px] justify-center gap-3">{before.map((n) => <Ball key={n} number={n} size={88} />)}</div>
      </div>
      {/* the light board */}
      <div className={`absolute top-[36px] right-[40px] left-[524px] grid h-[628px] grid-rows-5 gap-[6px] bg-[#12020e] p-[8px] ${panel}`}>
        {[...LETTERS].map((l, r) => (
          <div key={l} className="grid grid-cols-[88px_repeat(15,minmax(0,1fr))] gap-[5px]">
            <div className="grid place-items-center rounded-[10px] font-sign text-[74px] leading-none" style={{ background: LETTER_COLORS[r][0], color: LETTER_COLORS[r][1] }}>{l}</div>
            {Array.from({ length: 15 }, (_, i) => r * 15 + i + 1).map((n) => {
              const on = v.called.includes(n)
              const look = n === last ? 'animate-pop bg-white text-[#d42a22] shadow-[0_0_30px_8px_#ffd24a]' : on ? 'bg-[#ffd24a] text-[#2b0522] shadow-[0_0_14px_#ffb300]' : n === roll ? 'bg-[#ff6aa8] text-[#2b0522]' : 'bg-[#34102a] text-[#a8809b]'
              return <div key={n} className={`grid place-items-center rounded-[8px] text-[42px] leading-none font-extrabold tabular-nums ${n === last ? 'z-10' : ''} ${look}`}>{n}</div>
            })}
          </div>
        ))}
      </div>
      <div className={`absolute right-[40px] bottom-[34px] left-[40px] flex h-[172px] items-center justify-between gap-6 bg-white px-8 text-[#2b0522] ${panel}`}>
        <Pattern v={v} />
        {v.past.length > 0 && <p className="max-w-[420px] min-w-0 truncate text-[30px] font-extrabold">Winners: {v.past.map((w) => w.name).join(', ')}</p>}
        <div className="flex shrink-0 items-center gap-9 text-center">
          {v.link && !v.full && <div className="flex items-center gap-4"><span className="text-right text-[28px] leading-tight font-extrabold">Scan<br />to join</span><QrCode text={`${v.link.url}#${v.link.code}`} label="Code for joining bingo" className="w-[144px] bg-white" /></div>}
          {[[v.called.length, 'of 75 called'], [v.players.length, v.players.length === 1 ? 'player' : 'players']].map(([n, label]) => <div key={label}><div className="text-[66px] leading-[0.95] font-extrabold tabular-nums">{n}</div><div className="text-[26px] font-bold">{label}</div></div>)}
        </div>
      </div>
    </>
  )
}

function Winners({ v }) {
  const shown = v.winners.slice(0, 3)
  const more = v.winners.length - shown.length
  const one = shown.length === 1
  const width = one ? 570 : shown.length === 2 ? 480 : 420
  const { name, card, patterns, place } = v.winners[0]
  return (
    <div className={`absolute inset-x-[40px] top-[36px] bottom-[34px] flex items-center justify-center gap-10 px-8 text-white ${panel} ${one ? '' : 'flex-col gap-5!'}`} style={{ background: dark }}>
      <div className={`text-center ${one ? 'w-[760px]' : 'flex items-center gap-8'}`}>
        <h1 className={`animate-stamp font-sign leading-none text-[#ffd24a] [text-shadow:0_0_50px_#ff2f7c,0_7px_0_#12020e] ${one ? 'text-[220px]' : 'text-[100px]'}`}>Bingo!</h1>
        {one && <>
          <div className="mt-6 flex justify-center"><Person seed={(card % 10) + 1} size={150} hop /></div>
          <p className="mx-auto max-w-full rounded-[16px] bg-white px-6 py-2 text-[70px] leading-tight font-extrabold text-[#2b0522]">{name}</p>
          {v.patterns.length > 1 && <p className="mt-4 text-[40px] leading-tight font-extrabold">{patternNames(patterns)}</p>}
        </>}
        {place > 1 && <p className="mt-4 text-[40px] font-extrabold">Winner number {place}</p>}
        {more > 0 && <p className="text-[38px] font-extrabold">and {more} more: {v.winners.slice(3, 7).map((w) => w.name).join(', ')}</p>}
      </div>
      <Enter move="deal" className="flex gap-8">
        {shown.map((w) => (
          <div key={w.card} style={{ width }}>
            {!one && <p className="mb-2 truncate text-center text-[40px] leading-tight font-extrabold">{w.name}{v.patterns.length > 1 && <span className="block truncate text-[26px]">{patternNames(w.patterns)}</span>}</p>}
            <BingoCard seed={v.seed} no={w.card} lucky={v.lucky} marked={v.called} winning={w.cells} />
          </div>
        ))}
      </Enter>
    </div>
  )
}

export function BingoBoard({ view: v, muted }) {
  return v.phase === 'join' ? <Joining v={v} /> : v.phase === 'win' && v.winners.length ? <Winners v={v} /> : <Calling v={v} muted={muted} />
}
