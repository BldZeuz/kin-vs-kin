import { Person } from '../art/Person.jsx'
import { Clock } from '../components/Clock.jsx'
import { Enter } from '../components/Enter.jsx'
import { paint } from '../components/palette.js'
import { Pill } from '../components/Show.jsx'

const card = 'rounded-[24px] border-[7px] border-white shadow-[0_12px_0_#17100b40]'
const VIOLET = 'linear-gradient(#7a2bd6, #45108c)'
const secs = (ms) => `${(ms / 1000).toFixed(2)}s`
const pairName = (p) => `${p.guesser} & ${p.teller}`
const partner = (seed) => (seed + 1 > 10 ? 1 : seed + 1)

// Shrikhand is wide: about 0.62 of its size per letter.
const fitLine = (text, width, max) => Math.min(max, Math.floor(width / (Math.max(3, text.length) * 0.62)))

// One contestant behind a desk. The guesser wears the word card.
function Contestant({ name, role, seed, color, size = 190, hop, children }) {
  const { hex, ink } = paint(color)
  return (
    <div className="flex w-[330px] flex-col items-center">
      <div className="relative -mb-[8px]">{children}<Person seed={seed} size={size} hop={hop} /></div>
      <div className="relative w-full rounded-[14px] border-[5px] border-white px-3 py-1.5 text-center" style={{ background: hex, color: ink }}>
        <div className="truncate font-sign text-[42px] leading-[1.15]">{name}</div>
        <div className="text-[26px] leading-none font-extrabold">{role}</div>
      </div>
    </div>
  )
}
const Headband = ({ children = '?' }) => (
  <div className="absolute -top-[14px] left-1/2 z-10 grid h-[66px] min-w-[104px] -translate-x-1/2 -rotate-3 place-items-center rounded-[8px] border-[5px] border-[#17100b] bg-white px-3 font-sign text-[44px] leading-none text-[#e0402a]">{children}</div>
)

function result(v, r) {
  if (!r.played) return '–'
  if (v.mode === 'many') return r.score
  return r.score ? `${v.rounds > 1 ? `${r.score} · ` : ''}${secs(r.ms)}` : '✕'
}

// Fits any number of pairs by adding columns.
function Standings({ v, rows, height, width }) {
  const perColumn = Math.max(4, Math.min(8, rows.length))
  const columns = Math.ceil(rows.length / perColumn)
  const row = Math.min(66, Math.floor(height / perColumn) - 8)
  return (
    <ol className="grid grid-flow-col gap-x-5 gap-y-2" style={{ width, gridTemplateRows: `repeat(${Math.min(perColumn, rows.length)}, ${row}px)`, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {rows.map((r) => {
        const p = v.pairs[r.i]
        const { hex, ink } = paint(p.color)
        const top = v.champions.includes(r.i)
        return (
          <li key={r.i} className={`flex min-w-0 items-stretch overflow-hidden rounded-[10px] font-extrabold text-[#17100b] ${top ? 'bg-[#ffd93b]' : 'bg-white'}`} style={{ fontSize: Math.min(30, row * 0.5) }}>
            <span className="grid w-[52px] shrink-0 place-items-center" style={{ background: hex, color: ink }}>{r.played ? r.place : ''}</span>
            <span className="min-w-0 flex-1 self-center truncate px-3">{pairName(p)}</span>
            <span className="self-center pr-4 tabular-nums">{result(v, r)}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Ready({ v }) {
  const anyone = v.ranking.some((r) => r.played)
  const p = v.pairs[v.turn]
  const top = v.ranking.length > 8 ? v.ranking.slice(0, 7) : v.ranking
  return (
    <>
      <div className={`absolute top-[86px] left-[60px] flex h-[640px] flex-col items-center justify-center px-8 text-center text-white ${card} ${anyone ? 'w-[880px]' : 'right-[60px]'}`} style={{ background: VIOLET }}>
        <p className="mb-9 text-[40px] leading-none font-extrabold text-[#ffd93b]">Up next{v.rounds > 1 && `: turn ${v.turnNumber} of ${Math.max(v.rounds, v.turnNumber)}`}</p>
        <Enter key={v.turn} move="deal" className="flex items-end justify-center gap-12">
          <Contestant name={p.guesser} role="Guesser" seed={p.seed} color={p.color}><Headband /></Contestant>
          <Contestant name={p.teller} role="Teller" seed={partner(p.seed)} color={p.color} />
        </Enter>
        <p className="mt-8 text-[36px] font-extrabold">{v.mode === 'one' ? `One word, ${v.seconds} seconds` : `As many words as you can in ${v.seconds} seconds`}</p>
      </div>
      {anyone && (
        <div className={`absolute top-[86px] right-[60px] flex h-[640px] w-[560px] flex-col p-6 ${card}`} style={{ background: VIOLET }}>
          <h2 className="mb-4 font-sign text-[48px] leading-none text-[#ffd93b]">Standings</h2>
          <Standings v={v} rows={top} height={520} width="100%" />
          {top.length < v.ranking.length && <p className="mt-2 text-[28px] font-extrabold text-white">and {v.ranking.length - top.length} more pairs</p>}
        </div>
      )}
      <div className="absolute bottom-[50px] left-0 flex w-full justify-center"><Pill className="bg-[#ffd93b] text-[#17100b]">{p.guesser}, turn away from the TV!</Pill></div>
    </>
  )
}

const SAY = [['Oo!', '#1f9d55', -5], ['Hindi!', '#d42a22', 3], ['Pwede!', '#2269c9', -3]]

function Play({ v, at, muted }) {
  const p = v.pairs[v.turn]
  const paused = v.clock && !v.clock.running && v.clock.left > 0
  const word = !v.hidden && v.word
  return (
    <>
      {/* the card on the guesser's forehead, big enough for the whole room */}
      <div className={`absolute top-[72px] right-[90px] left-[90px] flex h-[372px] flex-col items-center justify-center bg-white px-8 text-center ${card} border-[#d42a22]!`}>
        {v.category && <p className="mb-3 rounded-full bg-[#45108c] px-8 text-[36px] leading-[54px] font-extrabold text-[#ffd93b]">{v.category}</p>}
        {word ? <Enter key={word} move="zoom" className="font-sign leading-[1.12] whitespace-nowrap text-[#17100b]" style={{ fontSize: fitLine(word, 1340, v.category ? 215 : 250) }}>{word}</Enter>
          : <p className="font-sign text-[130px] leading-tight text-[#45108c]">Word hidden</p>}
      </div>
      <div className="absolute bottom-[26px] left-[90px]"><Contestant name={p.guesser} role="Guesser" seed={p.seed} color={p.color} size={210}><Headband /></Contestant></div>
      <div className="absolute right-[90px] bottom-[26px]"><Contestant name={p.teller} role="Teller" seed={partner(p.seed)} color={p.color} size={210} /></div>
      <div className="absolute bottom-[26px] left-[440px] flex h-[390px] w-[720px] flex-col items-center justify-between">
        <div className="flex items-center gap-10">
          {v.clock && <Clock clock={v.clock} at={at} size={270} muted={muted} />}
          {v.mode === 'many' && <div className="text-center leading-none font-extrabold text-white [text-shadow:0_4px_0_#17100b]"><div key={v.got} className="animate-pop text-[170px] leading-[0.9] tabular-nums">{v.got}</div><div className="mt-2 text-[40px]">guessed</div></div>}
        </div>
        {paused ? <Pill className="bg-white text-[#17100b]">Paused</Pill> : (
          <div className="flex gap-5">{SAY.map(([text, bg, turn]) => <span key={text} className="rounded-[14px] border-[5px] border-white px-6 py-1 font-sign text-[54px] leading-[1.25] text-white" style={{ background: bg, transform: `rotate(${turn}deg)` }}>{text}</span>)}</div>
        )}
      </div>
    </>
  )
}

const Big = ({ children, size }) => <h1 className="animate-stamp font-sign leading-[1.15] text-[#ffd93b] [text-shadow:0_6px_0_#17100b]" style={{ fontSize: size }}>{children}</h1>

function Done({ v }) {
  const p = v.pairs[v.turn]
  const one = v.log[0]
  const title = v.mode === 'many' ? `${v.got} ${v.got === 1 ? 'word' : 'words'}!` : one?.got ? `Guessed in ${secs(one.ms)}!` : 'Not guessed'
  const shown = v.log.slice(-24)
  return (
    <div className={`absolute top-[86px] right-[60px] left-[60px] flex h-[760px] flex-col items-center justify-center px-10 text-center text-white ${card}`} style={{ background: VIOLET }}>
      <p className="text-[44px] leading-tight font-extrabold">{pairName(p)}</p>
      <Big size={130}>{title}</Big>
      {v.mode === 'one' && one ? (
        <div className="mt-6 rounded-[18px] border-[7px] border-[#d42a22] bg-white px-12 py-3 text-[#17100b]">
          <p className="text-[34px] font-extrabold">The word was</p>
          <p className="font-sign leading-[1.2] whitespace-nowrap" style={{ fontSize: fitLine(one.text, 1150, 150) }}>{one.text}</p>
        </div>
      ) : (
        <Enter move="deal" className="mt-6 flex max-w-[1380px] flex-wrap justify-center gap-3">
          {shown.map((w, i) => <span key={i} className={`rounded-full px-6 leading-[1.6] font-extrabold ${w.got ? 'bg-[#1f9d55] text-white' : 'bg-white/20 text-white'}`} style={{ fontSize: shown.length > 14 ? 28 : 40 }}>{w.got ? '✓' : '✕'} {w.text}</span>)}
        </Enter>
      )}
    </div>
  )
}

function Over({ v }) {
  const winners = v.champions.map((i) => v.pairs[i])
  const title = !winners.length ? 'Nobody guessed a word' : winners.length > 2 ? `${winners.length} pairs tie!` : `${winners.map(pairName).join(' and ')} ${winners.length > 1 ? 'tie' : 'win'}!`
  return (
    <div className={`absolute top-[86px] right-[60px] left-[60px] flex h-[760px] flex-col items-center justify-center px-10 text-center ${card}`} style={{ background: VIOLET }}>
      <Big size={fitLine(title, 1340, 130)}>{title}</Big>
      {winners.length > 0 && winners.length <= 2 && (
        <div className="mt-4 flex gap-6">{winners.flatMap((w) => [w.seed, partner(w.seed)]).map((seed, i) => <Person key={i} seed={seed} size={140} hop style={{ animationDelay: `${i * 0.15}s` }} />)}</div>
      )}
      <div className="mt-6 text-left"><Standings v={v} rows={v.ranking} height={v.pairs.length > 4 ? 400 : 300} width={v.pairs.length > 8 ? 1360 : 860} /></div>
    </div>
  )
}

export function HenyoBoard({ view: v, at, muted }) {
  if (v.phase === 'play') return <Play v={v} at={at} muted={muted} />
  if (v.phase === 'done') return <Done v={v} />
  if (v.phase === 'over') return <Over v={v} />
  return <Ready v={v} />
}
