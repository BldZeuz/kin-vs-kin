// Pieces that several game stages share.
import { Person } from '../art/Person.jsx'
import { isCrowd, RankGrid, winTitle } from '../board/Crowd.jsx'
import { ScorePop } from '../board/StageFx.jsx'
import { Enter } from './Enter.jsx'
import { useCountUp } from './hooks.js'
import { paint } from './palette.js'

// Shrinks long text to fit its place.
export const fit = (text, steps) => steps.find(([max]) => (String(text ?? '').length) <= max)[1]

export const THEMES = {
  trivia: { line: '#8fa8ff', panel: '#0a1189', deep: '#050943', gold: '#ffcf5a', glow: '#3d5bff' },
  tune: { line: '#ff62c8', panel: '#3a0f66', deep: '#160632', gold: '#6ff3ff', glow: '#ff2fb0' },
}

// The line that says what happens next, in the same place in every game.
export const Pill = ({ children, className = '', style }) => (
  <div key={String(children)} role="status" className={`max-w-full animate-pop truncate rounded-full px-9 text-[34px] leading-[52px] font-extrabold ${className}`} style={style}>{children}</div>
)

export function ScoreDesk({ player, theme, active, on, tried, badge, count, format = String }) {
  const { hex, ink } = paint(player.color)
  const t = THEMES[theme]
  const score = useCountUp(player.score, 420)
  const text = format(score)
  return (
    <div className={`relative flex flex-col transition-all duration-300 ${active ? '-translate-y-3' : ''} ${tried ? 'brightness-50 saturate-50' : ''}`} style={{ width: count === 2 ? 350 : count === 3 ? 330 : 300 }}>
      <ScorePop value={player.score} format={format} />
      <div className="relative z-10 flex h-[104px] items-center gap-2 overflow-hidden rounded-t-[14px] border-[5px] pr-3" style={{ borderColor: active || on ? '#fff' : t.line, background: t.panel, boxShadow: active ? `0 0 46px 8px ${t.glow}, inset 0 0 30px ${t.glow}` : `inset 0 0 26px ${t.deep}` }}>
        <div className="shrink-0 self-end pl-2"><Person seed={player.seed} size={56} hop={active} /></div>
        <div className="min-w-0 flex-1 text-right leading-none font-extrabold whitespace-nowrap tabular-nums" style={{ fontSize: fit(text, [[5, 64], [7, 54], [9, 42], [999, 32]]), color: player.score < 0 ? '#ff7a6b' : '#fff' }}>{text}</div>
      </div>
      <div className="mx-[7px] flex h-[64px] items-center justify-center border-x-[5px] border-b-[5px] px-3" style={{ borderColor: t.line, background: hex, color: ink }}>
        <span className="truncate font-sign text-[34px] leading-tight">{player.name}</span>
      </div>
      <div className="mx-[20px] h-[26px]" style={{ background: `linear-gradient(${t.deep}, transparent)` }} />
      {badge && <span className="absolute -top-[20px] left-1/2 z-20 -translate-x-1/2 animate-pop rounded-full px-4 text-[22px] leading-[32px] font-extrabold whitespace-nowrap" style={{ background: active || on ? t.gold : '#1b1b2a', color: active || on ? '#0b0b1a' : '#fff' }}>{badge}</span>}
    </div>
  )
}
export const Desks = ({ children }) => <div className="absolute right-[40px] bottom-0 left-[40px] flex h-[204px] items-end justify-center gap-6">{children}</div>

// The last screen of the games that end with a score table.
export function Finale({ theme, label, winners, ranked, count }) {
  const t = THEMES[theme]
  const title = winTitle(winners)
  const crowd = isCrowd(count)
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-[22px] border-[6px] px-10 py-5 text-center" style={{ borderColor: t.line, background: `radial-gradient(circle at 50% 30%, ${t.panel}, ${t.deep})`, boxShadow: `0 0 70px ${t.glow}` }}>
      <p className="text-[34px] leading-none font-extrabold" style={{ color: t.gold }}>{label}{winners.length > 1 ? 's' : ''}</p>
      <h1 className="mt-3 animate-stamp font-sign leading-[1.1] text-white" style={{ fontSize: fit(title, [[14, 122], [22, 88], [999, 64]]), textShadow: `0 6px 0 ${t.deep}, 0 0 34px ${t.glow}` }}>{title}</h1>
      <div className="mt-3 flex justify-center gap-6">
        {winners.slice(0, 8).map((w, i) => <Person key={w.name + i} seed={w.seed} size={crowd ? 84 : 112} hop style={{ animationDelay: `${i * 0.18}s` }} />)}
      </div>
      {crowd ? <div className="mt-4 flex min-h-0 w-full flex-1 flex-col"><RankGrid items={ranked} /></div> : (
        <Enter move="deal" className="mt-4 flex w-full max-w-[920px] flex-col gap-2">
          {ranked.map((r) => (
            <div key={r.key} className="flex items-center rounded-[10px] px-6 py-1.5 text-[34px] font-extrabold" style={r.best ? { background: t.gold, color: '#0b0b1a' } : { background: 'rgba(255,255,255,.14)', color: '#fff' }}>
              <span className="w-12 text-left">{r.rank}.</span><span className="truncate">{r.name}</span><span className="ml-auto tabular-nums">{r.value}</span>
            </div>
          ))}
        </Enter>
      )}
    </div>
  )
}
