import { LINE, ORANGE } from '../art/HotSeat.jsx'
import { formatRung } from '../game/ladder.js'

// The prizes, lowest at the bottom. The orange bar slides up as the player climbs.
export function MoneyLadder({ ladder, rung = null, cleared = 0, currency }) {
  const n = ladder.length
  const row = Math.min(52, 492 / n)
  const type = Math.min(34, row * 0.86)
  return (
    <div className="absolute top-[18px] left-[1196px] w-[386px] rounded-[16px] border-[4px] bg-[#040822]/90 p-2" style={{ borderColor: LINE }}>
      <ol className="relative" style={{ height: row * n }} aria-label="Prizes">
        {rung !== null && <li aria-hidden="true" className="absolute inset-x-0 top-0 rounded-[8px] transition-transform duration-700 ease-out" style={{ height: row, background: ORANGE, transform: `translateY(${(n - 1 - rung) * row}px)` }} />}
        {ladder.map((r, i) => {
          const on = i === rung
          const text = formatRung(r, currency)
          return (
            <li key={i} className="absolute inset-x-0 flex items-center gap-2 px-3 font-extrabold whitespace-nowrap transition-colors duration-500" aria-current={on || undefined}
              style={{ top: (n - 1 - i) * row, height: row, color: on ? '#1a0e00' : r.safe || i === n - 1 ? '#fff' : ORANGE, fontSize: type }}>
              <span className="w-[1.4em] text-right tabular-nums">{i + 1}</span>
              <svg viewBox="0 0 20 20" className="w-[.6em] shrink-0" aria-hidden="true"><path d="M10 1l9 9-9 9-9-9z" fill={i < cleared || on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" opacity={i < cleared || on ? 1 : 0.4} /></svg>
              <span className="ml-auto" style={{ fontSize: text.length > 14 ? type * Math.max(0.55, 14 / text.length) : type }}>{text}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
