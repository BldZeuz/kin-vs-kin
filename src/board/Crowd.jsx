import { paint } from '../components/palette.js'

// TV layouts for groups too big for the large podiums.
export const isCrowd = (count) => count > 4

const WALL = [
  { upTo: 7, rows: 1, name: 30, score: 48 },
  { upTo: 16, rows: 2, name: 24, score: 34 },
  { upTo: Infinity, rows: 3, name: 20, score: 23 },
]
const TONES = { on: ['#e6a91f', '#17100b'], good: ['#1f4d3a', '#fbf5e6'], bad: ['#c8331f', '#fbf5e6'] }

// Every score at once, in one to three rows. `text` is the score or a short status.
export function ScoreWall({ players, bg = '#0d1d2f' }) {
  const { rows, name: nameSize, score } = WALL.find((w) => players.length <= w.upTo)
  const cols = Math.ceil(players.length / rows)
  return (
    <div className="absolute right-[40px] bottom-[20px] left-[40px] grid h-[196px] justify-center gap-2"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 260px))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
      {players.map(({ name, color, text, tone, negative, dim }, i) => {
        const { hex, ink } = paint(color)
        const [back, front] = TONES[tone] ?? [bg, negative ? '#ff8a73' : '#fff']
        return (
          <div key={i} className={`flex min-w-0 flex-col overflow-hidden rounded-[10px] border-[3px] border-white/45 text-center ${tone === 'on' ? 'ring-4 ring-mustard' : ''} ${dim ? 'opacity-45 saturate-50' : ''}`}>
            <div className="truncate px-1 leading-[1.15] font-extrabold" style={{ background: hex, color: ink, fontSize: nameSize }}>{name}</div>
            <div className="flex min-h-0 flex-1 items-center justify-center truncate px-1 leading-none font-extrabold tabular-nums" style={{ background: back, color: front, fontSize: score }}>{text}</div>
          </div>
        )
      })}
    </div>
  )
}

// A ranked list in as many columns as it needs. Items come sorted, best first.
export function RankGrid({ items, perColumn = 8, className = '' }) {
  const cols = Math.ceil(items.length / perColumn)
  const rows = Math.ceil(items.length / cols)
  return (
    <ol className={`grid min-h-0 w-full flex-1 grid-flow-col content-center gap-x-3 gap-y-1.5 ${className}`}
      style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 54px))`, gridAutoColumns: 'minmax(0, 1fr)', fontSize: cols > 2 ? 23 : 28 }}>
      {items.map(({ key, rank, name, color, value, best, dim }) => {
        const { hex, ink } = paint(color)
        return (
          <li key={key} className={`flex min-w-0 items-stretch overflow-hidden rounded-[9px] leading-none font-extrabold text-[#17100b] ${best ? 'bg-mustard' : 'bg-chalk'} ${dim ? 'opacity-60' : ''}`}>
            {rank && <span className="flex w-[1.9em] shrink-0 items-center justify-center font-sign">{rank}</span>}
            <span className="flex min-w-0 flex-1 items-center px-2" style={{ background: hex, color: ink }}><span className="truncate leading-[1.2]">{name}</span></span>
            <span className="flex max-w-[58%] shrink-0 items-center px-2 tabular-nums"><span className="truncate leading-[1.2]">{value}</span></span>
          </li>
        )
      })}
    </ol>
  )
}

// Equal scores share a place.
export const rankByScore = (players, champions, text) => {
  const sorted = players.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score || a.i - b.i)
  return sorted.map(({ p, i }) => ({
    key: i, rank: sorted.findIndex((x) => x.p.score === p.score) + 1, name: p.name, color: p.color, value: text(p.score), best: champions.includes(i),
  }))
}

export const winTitle = (winners) => (winners.length > 2 ? `${winners.length}-way tie!`
  : winners.length === 2 ? `${winners[0].name} & ${winners[1].name} tie!` : `${winners[0]?.name ?? 'Winner'} wins!`)
