import { cardFor, cardLabel, FREE, LETTERS, letterOf, patternOf } from '../game/bingo.js'

const INK = '#17100b'
export const LETTER_COLORS = [['#2b5c8a', '#fbf5e6'], ['#c8331f', '#fbf5e6'], ['#fbf5e6', INK], ['#2f7a5b', '#fbf5e6'], ['#e6a91f', INK]]
const colorOf = (n) => LETTER_COLORS[LETTERS.indexOf(letterOf(n))]

// Without a number it shows a question mark. `plain` hides the letter's colour,
// so fast rolling numbers do not flash.
export function Ball({ number, size, plain = !number, className = '' }) {
  const hex = plain ? '#70355a' : colorOf(number)[0]
  const line = Math.max(2, size * 0.022)
  return (
    <div className={`relative grid shrink-0 place-items-center rounded-full ${className}`} style={{ width: size, height: size, background: `radial-gradient(circle at 34% 26%, #ffffffc0, #ffffff00 42%), ${hex}`, border: `${line}px solid ${INK}`, boxShadow: `inset ${-size * 0.05}px ${-size * 0.07}px ${size * 0.12}px #0006` }}>
      <div className="flex flex-col items-center justify-center rounded-full bg-[#fbf5e6] text-[#17100b]" style={{ width: size * 0.66, height: size * 0.66, border: `${line}px solid ${INK}` }}>
        {number && <span className="leading-none font-extrabold" style={{ fontSize: size * 0.17 }}>{letterOf(number)}</span>}
        <span className="leading-[0.95] font-extrabold tabular-nums" style={{ fontSize: size * 0.36 }}>{number ?? '?'}</span>
      </div>
    </div>
  )
}

// A tiny card that shows which squares win.
export function PatternGrid({ pattern, size = 80 }) {
  const { ways, count } = patternOf(pattern)
  if (count) return <div className="grid shrink-0 place-items-center border-2 border-[#17100b] bg-[#c8331f] leading-none font-extrabold text-[#fbf5e6] tabular-nums" style={{ width: size, height: size, fontSize: size * 0.6 }} aria-hidden="true">{count}</div>
  const on = pattern === 'line' ? [10, 11, 12, 13, 14] : ways[0]
  return (
    <div className="grid shrink-0 grid-cols-5 gap-px border-2 border-[#17100b] bg-[#17100b]" style={{ width: size, height: size }} aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => <span key={i} style={{ background: on.includes(i) ? '#c8331f' : '#fbf5e6' }} />)}
    </div>
  )
}

// `marked` and `winning` list numbers and squares; `onTap` makes it playable.
// `goal` is how many numbers win, and shows how many are marked.
export function BingoCard({ seed, no, goal = 0, marked = [], winning = [], onTap, title = true, className = '' }) {
  const card = cardFor(seed, no)
  return (
    <div className={`@container border-4 border-[#17100b] bg-[#17100b] ${className}`}>
      {title && <div className="bg-[#fbf5e6] py-[1cqw] text-center text-[7cqw] leading-tight font-extrabold text-[#17100b]">Card {cardLabel(no)}{goal > 0 && `: ${card.filter((n, i) => winning.includes(i) || marked.includes(n)).length} of ${goal}`}</div>}
      <div className="mt-[3px] grid grid-cols-5 gap-[3px]">
        {[...LETTERS].map((l, i) => (
          <div key={l} className="grid place-items-center py-[1.5cqw] font-sign text-[11cqw] leading-none" style={{ background: LETTER_COLORS[i][0], color: LETTER_COLORS[i][1] }}>{l}</div>
        ))}
        {card.map((n, i) => {
          const free = i === FREE
          const wins = winning.includes(i)
          const on = free || wins || marked.includes(n)
          const inside = (
            <>
              {on && <span className={`absolute inset-[7%] rounded-full ${wins ? 'bg-[#c8331f]' : 'bg-[#e07a94]'}`} />}
              <span className={`relative leading-none font-extrabold tabular-nums ${free ? 'text-[6.4cqw]' : 'text-[10cqw]'} ${wins ? 'text-[#fbf5e6]' : ''}`}>{free ? 'FREE' : n}</span>
            </>
          )
          const box = `relative grid aspect-square place-items-center text-[#17100b] ${wins ? 'bg-[#ffd36b]' : 'bg-[#fbf5e6]'}`
          return onTap && !free
            ? <button key={i} type="button" aria-pressed={on} aria-label={`${letterOf(n)} ${n}`} onClick={() => onTap(n)} className={`${box} touch-manipulation`}>{inside}</button>
            : <div key={i} className={box}>{inside}</div>
        })}
      </div>
    </div>
  )
}
