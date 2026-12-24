import { paint } from '../components/palette.js'
import { keyLabel } from './playerKeys.js'

const MANY = 4

// Everyone's score across the top. `tag` is a short status, `action` an optional extra button.
export function PlayerStrip({ players }) {
  const many = players.length > MANY
  return (
    <div className={`border-4 border-bark ${many ? 'grid max-h-64 grid-cols-[repeat(auto-fill,minmax(135px,1fr))] gap-0.5 overflow-y-auto bg-bark max-sm:max-h-36' : 'grid grid-cols-2 bg-white sm:flex'}`}>
      {players.map(({ name, color, score, tag, on, dim, action }, i) => {
        const { hex, ink } = paint(color)
        if (many) {
          return (
            <div key={i} style={{ background: hex, color: ink }} className={`min-w-0 px-2 py-1 ${on ? 'outline-4 -outline-offset-4 outline-mustard' : ''} ${dim ? 'opacity-50' : ''}`}>
              <div className="truncate leading-tight font-extrabold">{name}</div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="truncate text-xs font-bold">{tag || action || keyLabel(i)}</span>
                <span className="shrink-0 font-sign leading-tight tabular-nums">{score}</span>
              </div>
            </div>
          )
        }
        return (
          <div key={i} style={{ background: hex, color: ink }}
            className={`flex min-w-0 flex-1 items-center justify-between gap-2 border-bark px-4 py-2 ${i > 0 ? 'sm:border-l-4' : ''} ${dim ? 'opacity-50' : ''}`}>
            <div className="min-w-0">
              <div className="truncate text-lg font-extrabold">{name}</div>
              <div className="truncate text-xs font-bold">{tag || keyLabel(i)}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-sign text-3xl leading-none tabular-nums">{score}</div>
              {action}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function BuzzButtons({ players, tried, onBuzz }) {
  const many = players.length > MANY
  return (
    <div className={`grid ${many ? 'grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2' : 'grid-cols-2 gap-3 sm:grid-cols-4'}`}>
      {players.map((p, i) => {
        const out = tried.includes(i)
        const { hex, ink } = paint(p.color)
        return (
          <button key={i} type="button" disabled={out} onClick={() => onBuzz(i)} style={{ background: out ? '#ccc' : hex, color: out ? '#555' : ink }}
            className={`min-w-0 border-4 border-bark px-2 text-center font-extrabold shadow-[4px_4px_0_#2e1d14] active:translate-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${many ? 'py-1.5' : 'py-3'}`}>
            <div className={`truncate ${many ? 'text-base' : 'text-xl'}`}>{p.name}</div>
            <div className="text-xs">{out ? 'Already tried' : i < 9 ? `Buzz (${keyLabel(i)})` : 'Buzz'}</div>
          </button>
        )
      })}
    </div>
  )
}
