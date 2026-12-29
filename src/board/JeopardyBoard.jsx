import { Clock } from '../components/Clock.jsx'
import { Enter } from '../components/Enter.jsx'
import { paint } from '../components/palette.js'
import { Desks, Finale, fit, Pill, ScoreDesk } from '../components/Show.jsx'
import { formatScore } from '../game/jeopardy.js'
import { isCrowd, rankByScore, ScoreWall } from './Crowd.jsx'

const SCREEN = 'radial-gradient(circle at 50% 40%, #2438e0, #0b13a8 60%, #070c78)'
const GOLD = '#ffcf5a'
const deep = '[text-shadow:4px_5px_0_#02041f]'

// A wall of screens. Used ones go blank.
function GridBoard({ view: v }) {
  const cols = v.board.categories.length
  const rows = v.board.categories[0]?.clues.length ?? 5
  const fresh = !v.board.categories.some((c) => c.clues.some((t) => t.used))
  return (
    <Enter move={fresh ? 'deal' : 'still'} className="grid h-full gap-[9px] rounded-[14px] border-[9px] border-[#02030f] bg-[#02030f]"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `1.1fr repeat(${rows}, 1fr)` }}>
      {v.board.categories.map((cat, ci) => (
        <div key={ci} className={`mb-[7px] flex items-center justify-center px-2 text-center leading-[1.02] font-extrabold text-balance text-white uppercase [text-shadow:3px_3px_0_#02041f]`}
          style={{ background: SCREEN, fontSize: fit(cat.title, [[10, 40], [16, 34], [24, 28], [999, 23]]) }}>{cat.title}</div>
      ))}
      {Array.from({ length: rows }, (_, ri) => v.board.categories.map((cat, ci) => {
        const tile = cat.clues[ri]
        const text = formatScore(tile.value, v.currency)
        return (
          <div key={`${ci}-${ri}`} aria-label={tile.used ? 'Used' : undefined} className={`flex items-center justify-center leading-none font-extrabold tabular-nums ${deep}`} style={{ background: SCREEN, color: GOLD, fontSize: fit(text, [[4, 76], [6, 64], [999, 52]]) }}>
            {!tile.used && text}
          </div>
        )
      }))}
    </Enter>
  )
}

const Screen = ({ children, lights }) => (
  <div className="relative flex h-full flex-col items-center rounded-[14px] border-[9px] border-[#02030f] px-10 py-6 text-center" style={{ background: SCREEN }}>
    {/* lights beside the clue mean the buzzers are open */}
    {['left-[-3px]', 'right-[-3px]'].map((side) => (
      <div key={side} className={`absolute inset-y-0 ${side} flex w-[24px] flex-col justify-evenly transition-opacity duration-200 ${lights ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => <span key={i} className="mx-auto h-[20px] w-[20px] rounded-full bg-white shadow-[0_0_18px_7px_#cfe0ff]" />)}
      </div>
    ))}
    {children}
  </div>
)

const RoundIntro = ({ view: v }) => (
  <Screen>
    <Enter move="zoom" className="m-auto">
      <h1 className={`text-[150px] leading-none font-extrabold text-white uppercase ${deep}`}>{v.round === 1 ? 'Double Block!' : `Round ${v.round + 1}!`}</h1>
      <p className="mt-8 text-[56px] font-extrabold" style={{ color: GOLD }}>Every clue is worth {v.board?.multiplier ?? 2} times as much</p>
      <p className="mt-6 text-[40px] font-extrabold text-white">{v.players[v.picker]?.name} picks first</p>
    </Enter>
  </Screen>
)

const ClueText = ({ children, tight }) => (
  <h1 className={`max-w-[1330px] leading-[1.14] font-extrabold text-balance text-white uppercase ${deep}`} style={{ fontSize: fit(children, [[55, 70], [90, 60], [125, 50], [170, 42], [999, 35]]) * (tight ? 0.86 : 1) }}>{children}</h1>
)
const Answer = ({ children }) => <Enter move="zoom" className={`mt-6 leading-[1.1] font-extrabold text-balance ${deep}`} role="status" style={{ color: GOLD, fontSize: fit(children, [[22, 84], [36, 64], [999, 46]]) }}>{children}</Enter>

function ClueCard({ view: v, at, muted }) {
  const c = v.activeClue
  const buzz = v.phase === 'clue_buzz'
  const answering = v.answering !== null ? v.players[v.answering] : null
  const picker = v.players[v.picker]
  const show = v.phase === 'clue_reveal' && c.answer
  if (v.phase === 'dd_wager') return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-[14px] border-[9px] border-[#02030f] text-center" style={{ background: 'radial-gradient(#ff9f1c, #c4204d 55%, #4a0b6b)' }}>
      <svg viewBox="-100 -100 200 200" className="absolute h-[2200px] w-[2200px] animate-spin-slow opacity-25" style={{ animationDuration: '18s' }} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-13 -100h26z" fill="#fff" transform={`rotate(${i * 30})`} />)}</svg>
      <Enter move="zoom" className="relative">
        <h1 className={`text-[176px] leading-[0.95] font-extrabold text-white uppercase ${deep}`}>Daily<br />Double</h1>
        <p className="mt-6 text-[46px] font-extrabold text-white">{picker.name} can bet up to {formatScore(c.maxWager, v.currency)}</p>
      </Enter>
    </div>
  )
  return (
    <Screen lights={buzz}>
      <div className="flex w-full items-center justify-between px-3 text-[34px] leading-none font-extrabold text-white uppercase">
        <span>{c.category}</span><span className="text-[48px]" style={{ color: GOLD }}>{c.dailyDouble ? `Bet ${formatScore(c.wager, v.currency)}` : formatScore(c.value, v.currency)}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center"><ClueText tight={show}>{c.clue}</ClueText>{show && <Answer>{c.answer}</Answer>}</div>
      <div className="flex h-[104px] shrink-0 items-center justify-center gap-6">
        {buzz && <Pill className="bg-white text-[#070c78]">Buzz in now!</Pill>}
        {v.phase === 'clue_answer' && answering && <Pill style={{ background: paint(answering.color).hex, color: paint(answering.color).ink }}>{answering.name}, your answer?</Pill>}
        {v.lastResult && !buzz && <Pill className={v.lastResult.correct ? 'bg-[#1f9d55] text-white' : 'bg-[#d42a22] text-white'}>{v.players[v.lastResult.player]?.name} {v.lastResult.delta >= 0 && '+'}{formatScore(v.lastResult.delta, v.currency)}</Pill>}
        {v.clock && <Clock clock={v.clock} at={at} size={104} muted={muted} />}
      </div>
    </Screen>
  )
}

function FinalBoard({ view: v, at, muted }) {
  const f = v.final
  const crowd = isCrowd(v.players.length)
  const chips = !crowd && (v.phase === 'final_category' || (v.phase === 'final_reveal' && f.judged))
  return (
    <Screen>
      <div className="flex w-full items-center justify-between px-3 text-[36px] leading-none font-extrabold uppercase"><span style={{ color: GOLD }}>Final Block</span>{v.phase !== 'final_category' && <span className="text-white">{f.category}</span>}</div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        {v.phase === 'final_category' ? (
          <Enter move="zoom">
            <h1 className={`leading-[1.02] font-extrabold text-balance text-white uppercase ${deep}`} style={{ fontSize: fit(f.category, [[12, 150], [20, 116], [999, 84]]) }}>{f.category}</h1>
            <p className="mt-7 text-[46px] font-extrabold" style={{ color: GOLD }}>{crowd ? `Secret bets: ${f.wagersLocked.filter(Boolean).length} of ${v.players.length} ready` : 'Make your secret bets'}</p>
          </Enter>
        ) : <><ClueText tight={Boolean(f.answer)}>{f.clue}</ClueText>{f.answer && <Answer>{f.answer}</Answer>}</>}
      </div>
      <div className="flex min-h-[104px] shrink-0 items-center justify-center gap-4">
        {chips && v.players.map((p, i) => {
          const j = f.judged?.[i]
          const good = v.phase === 'final_category' ? f.wagersLocked[i] : j?.correct
          const text = v.phase === 'final_category' ? (good ? 'Ready' : 'Betting…') : j ? `${j.delta >= 0 ? '+' : ''}${formatScore(j.delta, v.currency)}` : 'Waiting…'
          return <Pill key={`${i}${text}`} className={`text-[28px]! ${good ? 'bg-[#1f9d55] text-white' : j ? 'bg-[#d42a22] text-white' : 'bg-[#050943] text-white'}`}>{`${p.name}: ${text}`}</Pill>
        })}
        {v.clock && <Clock clock={v.clock} at={at} size={104} muted={muted} />}
      </div>
    </Screen>
  )
}

// In a big group the final results show on the score wall, one tile per player.
function CrowdScores({ v }) {
  const change = (n) => `${n >= 0 ? '+' : ''}${formatScore(n, v.currency)}`
  const players = v.players.map((p, i) => {
    const tile = { name: p.name, color: p.color, text: formatScore(p.score, v.currency), negative: p.score < 0 }
    if (v.phase === 'final_category' && v.final.wagersLocked[i]) return { ...tile, tone: 'good' }
    const judged = v.phase === 'final_reveal' ? v.final.judged?.[i] : null
    if (judged) return { ...tile, text: `${judged.correct ? '✓' : '✕'} ${change(judged.delta)}`, tone: judged.correct ? 'good' : 'bad' }
    const active = v.answering === i && ['clue_answer', 'dd_clue'].includes(v.phase)
    const picker = v.picker === i && ['board', 'round_intro', 'dd_wager'].includes(v.phase)
    return { ...tile, tone: active || picker ? 'on' : null, dim: v.phase === 'clue_buzz' && v.tried.includes(i) }
  })
  return <ScoreWall bg="#0a1189" players={players} />
}

export function JeopardyBoard({ view: v, at, muted }) {
  const crowd = isCrowd(v.players.length)
  const over = v.phase === 'over'
  const money = (n) => formatScore(n, v.currency)
  return (
    <>
      <div className={`absolute top-[24px] right-[60px] left-[60px] ${over ? 'h-[850px]' : 'h-[636px]'}`}>
        {v.phase === 'board' && <GridBoard view={v} />}
        {v.phase === 'round_intro' && <RoundIntro view={v} />}
        {['dd_wager', 'clue_read', 'clue_buzz', 'clue_answer', 'dd_clue', 'clue_reveal'].includes(v.phase) && <Enter key={v.phase === 'dd_wager' ? 'dd' : v.activeClue.clue} move="zoom" className="h-full"><ClueCard view={v} at={at} muted={muted} /></Enter>}
        {['final_category', 'final_clue', 'final_reveal'].includes(v.phase) && <FinalBoard view={v} at={at} muted={muted} />}
        {over && <Finale theme="trivia" label="Block Trivia Champion" count={v.players.length} winners={v.champions.map((i) => v.players[i])} ranked={rankByScore(v.players, v.champions, money)} />}
      </div>
      {!over && crowd && <CrowdScores v={v} />}
      {!over && !crowd && (
        <Desks>
          {v.players.map((p, i) => {
            const active = v.answering === i && ['clue_answer', 'dd_clue'].includes(v.phase)
            const picks = v.picker === i && ['board', 'dd_wager'].includes(v.phase)
            const tried = v.phase === 'clue_buzz' && v.tried.includes(i)
            return <ScoreDesk key={i} theme="trivia" player={p} count={v.players.length} format={money} active={active} on={picks} tried={tried} badge={active ? 'Answering' : picks ? 'Your pick' : tried ? 'Tried' : null} />
          })}
        </Desks>
      )}
    </>
  )
}
