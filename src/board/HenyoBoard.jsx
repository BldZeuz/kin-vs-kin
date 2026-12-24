import { Person } from '../art/Person.jsx'
import { Clock } from '../components/Clock.jsx'
import { paint } from '../components/palette.js'

const card = 'border-[8px] border-[#17100b] shadow-[12px_14px_0_#120e24]'
const secs = (ms) => `${(ms / 1000).toFixed(2)}s`
const pairName = (p) => `${p.guesser} & ${p.teller}`

// Shrikhand is wide: about 0.62 of its size per letter.
const fitLine = (text, width, max) => Math.min(max, Math.floor(width / (Math.max(3, text.length) * 0.62)))

function Pair({ pair, size = 130 }) {
  const { hex, ink } = paint(pair.color)
  return (
    <div className="flex items-end justify-center gap-8">
      {[[pair.guesser, 'Guesser', pair.seed], [pair.teller, 'Teller', pair.seed + 1]].map(([name, role, seed]) => (
        <div key={role} className="flex flex-col items-center">
          <Person seed={seed > 10 ? 1 : seed} size={size} />
          <div className="relative min-w-[240px] border-[6px] border-[#17100b] px-5 py-1 text-center" style={{ background: hex, color: ink }}>
            <div className="font-sign text-[40px] leading-[1.15]">{name}</div>
            <div className="text-[24px] leading-none font-extrabold">{role}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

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
          <li key={r.i} className={`flex min-w-0 items-stretch border-[4px] border-[#17100b] font-extrabold ${top ? 'bg-[#ffd36b]' : 'bg-chalk'}`} style={{ fontSize: Math.min(30, row * 0.5) }}>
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
      <div className={`absolute top-[80px] left-[60px] flex h-[690px] flex-col items-center justify-center bg-[#f08a24] px-8 text-center ${card} ${anyone ? 'w-[860px]' : 'right-[60px]'}`}>
        <p className="mb-6 bg-[#17100b] px-7 py-1 text-[34px] font-extrabold text-[#ffd36b]">Up next{v.rounds > 1 && `: turn ${v.turnNumber} of ${Math.max(v.rounds, v.turnNumber)}`}</p>
        <div key={v.turn} className="animate-pop"><Pair pair={p} size={150} /></div>
        <p className="mt-9 text-[50px] leading-[1.1] font-extrabold text-balance text-[#17100b]">{p.guesser}, turn away from the TV!</p>
        <p className="mt-4 text-[32px] font-bold text-[#17100b]">{v.mode === 'one' ? `One word, ${v.seconds} seconds` : `As many words as you can in ${v.seconds} seconds`}</p>
      </div>
      {anyone && (
        <div className={`absolute top-[80px] right-[60px] flex h-[690px] w-[580px] flex-col bg-[#3f2f66] p-6 ${card}`}>
          <h2 className="mb-4 font-sign text-[44px] leading-none text-[#ffd36b]">Standings</h2>
          <Standings v={v} rows={top} height={570} width="100%" />
          {top.length < v.ranking.length && <p className="mt-3 text-[28px] font-extrabold text-chalk">and {v.ranking.length - top.length} more pairs</p>}
        </div>
      )}
    </>
  )
}

function Play({ v, at, muted }) {
  const p = v.pairs[v.turn]
  const { hex, ink } = paint(p.color)
  return (
    <div className={`absolute top-[70px] right-[50px] left-[50px] flex h-[780px] flex-col items-center bg-chalk ${card}`}>
      <div className="flex w-full items-center justify-between border-b-[8px] border-[#17100b] px-8 py-3" style={{ background: hex, color: ink }}>
        <span className="truncate font-sign text-[44px] leading-[1.2]">{pairName(p)}</span>
        {v.mode === 'many' && <span key={v.got} className="shrink-0 animate-pop border-[5px] border-[#17100b] bg-[#ffd36b] px-6 text-[40px] font-extrabold text-[#17100b]">Guessed: {v.got}</span>}
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center px-8 text-center text-[#17100b]">
        {v.category && <p className="mb-4 bg-[#2b2350] px-7 py-1 text-[38px] font-extrabold text-[#ffd36b]">{v.category}</p>}
        {v.hidden || !v.word
          ? <p className="font-sign text-[110px] leading-tight text-[#2b2350]">Word hidden</p>
          : <p key={v.word} className="animate-pop font-sign leading-[1.15] whitespace-nowrap" style={{ fontSize: fitLine(v.word, 1400, 250) }}>{v.word}</p>}
      </div>
      <div className="flex w-full items-center justify-center gap-10 border-t-[8px] border-[#17100b] bg-[#f08a24] py-4">
        {v.clock && <Clock clock={v.clock} at={at} size={210} muted={muted} />}
        <p className="w-[560px] text-[46px] leading-[1.1] font-extrabold text-[#17100b]">{v.clock && !v.clock.running && v.clock.left > 0 ? 'Paused' : `${p.teller} may only say: Oo, Hindi, Pwede`}</p>
      </div>
    </div>
  )
}

function Done({ v }) {
  const p = v.pairs[v.turn]
  const one = v.log[0]
  const title = v.mode === 'many' ? `${v.got} ${v.got === 1 ? 'word' : 'words'}!` : one?.got ? `Guessed in ${secs(one.ms)}!` : 'Not guessed'
  const shown = v.log.slice(-24)
  return (
    <div className={`absolute top-[80px] right-[60px] left-[60px] flex h-[740px] flex-col items-center justify-center bg-[#f08a24] px-10 text-center text-[#17100b] ${card}`}>
      <p className="bg-[#17100b] px-7 py-1 text-[36px] font-extrabold text-[#ffd36b]">{pairName(p)}</p>
      <h1 className="mt-4 animate-stamp font-sign text-[120px] leading-[1.15] text-chalk [text-shadow:6px_6px_0_#17100b]">{title}</h1>
      {v.mode === 'one' && one ? (
        <div className="mt-6 border-[7px] border-[#17100b] bg-chalk px-12 py-3">
          <p className="text-[32px] font-extrabold">The word was</p>
          <p className="font-sign leading-[1.2] whitespace-nowrap" style={{ fontSize: fitLine(one.text, 1150, 130) }}>{one.text}</p>
        </div>
      ) : (
        <ul className="mt-6 flex max-w-[1380px] flex-wrap justify-center gap-3">
          {shown.map((w, i) => (
            <li key={i} className={`border-[5px] border-[#17100b] px-5 py-1 font-extrabold ${w.got ? 'bg-bottle text-chalk' : 'bg-chalk'}`} style={{ fontSize: shown.length > 14 ? 28 : 38 }}>{w.got ? '✓' : '✕'} {w.text}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Over({ v }) {
  const winners = v.champions.map((i) => v.pairs[i])
  const title = !winners.length ? 'Nobody guessed a word' : winners.length > 2 ? `${winners.length} pairs tie!` : `${winners.map(pairName).join(' and ')} ${winners.length > 1 ? 'tie' : 'win'}!`
  return (
    <div className={`absolute top-[80px] right-[60px] left-[60px] flex h-[740px] flex-col items-center justify-center bg-[#f08a24] px-10 text-center ${card}`}>
      <h1 className="animate-stamp font-sign leading-[1.15] text-chalk [text-shadow:6px_6px_0_#17100b]" style={{ fontSize: fitLine(title, 1360, 120) }}>{title}</h1>
      {winners.length > 0 && winners.length <= 2 && (
        <div className="mt-4 flex gap-6">
          {winners.flatMap((w) => [w.seed, w.seed + 1]).map((seed, i) => <Person key={i} seed={seed > 10 ? 1 : seed} size={130} hop style={{ animationDelay: `${i * 0.15}s` }} />)}
        </div>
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
