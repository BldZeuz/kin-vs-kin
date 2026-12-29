import { Person } from '../art/Person.jsx'
import { Clock } from '../components/Clock.jsx'
import { Enter } from '../components/Enter.jsx'
import { useCountUp } from '../components/hooks.js'
import { paint } from '../components/palette.js'
import { formatScore } from '../game/jeopardy.js'
import { isCrowd, RankGrid, rankByScore, ScoreWall, winTitle } from './Crowd.jsx'
import { ScorePop } from './StageFx.jsx'

const fit = (text, steps) => steps.find(([max]) => (text?.length ?? 0) <= max)[1]

function Podium({ player, active, picker, tried, currency, count }) {
  const { hex, ink } = paint(player.color)
  const score = useCountUp(player.score, 420)
  const width = count === 2 ? 'w-[340px]' : count === 3 ? 'w-[320px]' : 'w-[290px]'
  const badge = active ? 'Answering!' : picker ? 'Picking' : tried ? 'Tried' : null
  return (
    <div className={`relative flex ${width} flex-col border-[6px] border-[#17100b] bg-[#162d47] shadow-[6px_6px_0_#0a1522] transition-all duration-200 ${active ? 'animate-pulse-glow -translate-y-2' : ''} ${tried ? 'opacity-55 saturate-50' : ''}`}>
      <ScorePop value={player.score} format={(n) => formatScore(n, currency)} />
      <div className="flex items-center gap-2 border-b-[5px] border-[#17100b] px-3 py-1.5" style={{ background: hex, color: ink }}>
        <div className="-my-3 shrink-0">
          <Person seed={player.seed} size={50} hop={active} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-sign text-[28px] leading-tight">{player.name}</div>
        </div>
        {badge && (
          <span className={`shrink-0 border-[3px] border-[#17100b] px-2 py-0.5 text-[18px] leading-none font-extrabold ${active ? 'animate-pop bg-mustard text-[#17100b]' : 'bg-[#17100b] text-chalk'}`}>
            {badge}
          </span>
        )}
      </div>
      <div className={`flex flex-1 items-center justify-center bg-[#0d1d2f] px-3 font-sign text-[52px] leading-none tabular-nums ${player.score < 0 ? 'text-tomato' : 'text-[#ffd36b]'}`}>
        {formatScore(score, currency)}
      </div>
    </div>
  )
}

function GridBoard({ view: v }) {
  const cols = v.board.categories.length
  const rows = v.board.categories[0]?.clues.length ?? 5
  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <div className="inline-flex items-center gap-3 border-[4px] border-[#17100b] bg-mustard px-5 py-1 font-sign text-[28px] leading-none text-[#17100b] shadow-[4px_4px_0_#09131f]">
          {v.round === 1 ? '★ Double Block (2×) ★' : `Round ${v.round + 1}`}
        </div>
        <div className="border-[4px] border-[#17100b] bg-[#162d47] px-5 py-1 text-[26px] leading-none font-extrabold text-chalk">
          {v.players[v.picker]?.name} picks next
        </div>
      </div>
      <Enter move={v.board.categories.some((c) => c.clues.some((t) => t.used)) ? 'still' : 'deal'}
        className="grid flex-1 gap-2.5 border-[6px] border-[#17100b] bg-[#0a1522] p-2.5 shadow-[10px_12px_0_#09131f]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `1.05fr repeat(${rows}, 1fr)` }}
      >
        {v.board.categories.map((cat, ci) => (
          <div key={ci} className="flex items-center justify-center border-[4px] border-[#17100b] bg-[#163a5f] px-2 text-center font-extrabold leading-[1.08] tracking-wide text-chalk uppercase text-balance"
            style={{ fontSize: fit(cat.title, [[14, 28], [20, 24], [999, 20]]) }}>
            {cat.title}
          </div>
        ))}
        {Array.from({ length: rows }, (_, ri) => v.board.categories.map((cat, ci) => {
          const tile = cat.clues[ri]
          if (tile.used) {
            return <div key={`${ci}-${ri}`} className="border-[4px] border-[#17100b] bg-[#0d1f33]" aria-label="Used" />
          }
          return (
            <div key={`${ci}-${ri}`} className="flex items-center justify-center border-[4px] border-[#17100b] bg-[#245380] font-sign text-[#ffd36b] [text-shadow:3px_3px_0_#17100b]"
              style={{ fontSize: rows >= 5 ? (cols >= 5 ? 50 : 54) : 60 }}>
              {formatScore(tile.value, v.currency)}
            </div>
          )
        }))}
      </Enter>
    </div>
  )
}

function RoundIntro({ view: v }) {
  return (
    <div className="flex h-full animate-drop flex-col items-center justify-center border-[8px] border-[#17100b] bg-[#1b4670] text-center shadow-[12px_14px_0_#09131f]">
      <div className="font-sign text-[138px] leading-[1.06] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
        {v.round === 1 ? 'Double Block!' : `Round ${v.round + 1}!`}
      </div>
      <div className="mt-6 border-[5px] border-[#17100b] bg-mustard px-10 py-2 text-[44px] font-extrabold text-[#17100b] shadow-[6px_6px_0_#17100b]">
        All clue values multiplied by {v.board?.multiplier ?? 2}×
      </div>
      <div className="mt-6 text-[36px] font-extrabold text-chalk">
        {v.players[v.picker]?.name} picks first
      </div>
    </div>
  )
}

function ClueCard({ view: v, at, muted }) {
  const c = v.activeClue
  const isDdWager = v.phase === 'dd_wager'
  const isBuzz = v.phase === 'clue_buzz'
  const isReveal = v.phase === 'clue_reveal'
  const activePlayer = v.answering !== null ? v.players[v.answering] : null
  const amountText = c.dailyDouble
    ? (isDdWager ? 'Daily Double' : `Wager: ${formatScore(c.wager, v.currency)}`)
    : formatScore(c.value, v.currency)

  return (
    <div className={`relative flex h-full flex-col border-[8px] border-[#17100b] p-8 text-center shadow-[12px_14px_0_#09131f] ${c.dailyDouble ? 'bg-[#1a3e63] ring-8 ring-mustard/60' : 'bg-[#1e4d7b]'}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="border-[5px] border-[#17100b] bg-[#0d1f33] px-6 py-1.5 text-[30px] leading-none font-extrabold tracking-wide text-chalk uppercase">
          {c.category}
        </div>
        <div className={`border-[5px] border-[#17100b] px-6 py-1.5 font-sign text-[34px] leading-none ${c.dailyDouble ? 'bg-mustard text-[#17100b]' : 'bg-[#0d1f33] text-[#ffd36b]'}`}>
          {c.dailyDouble ? `★ ${amountText}` : amountText}
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col items-center justify-center px-6">
        {isDdWager ? (
          <div className="animate-stamp flex flex-col items-center">
            <div className="font-sign text-[118px] leading-none text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
              Daily Double!
            </div>
            <div className="mt-6 border-[5px] border-[#17100b] px-8 py-2 text-[42px] font-extrabold"
              style={{ background: paint(v.players[v.picker].color).hex, color: paint(v.players[v.picker].color).ink }}>
              {v.players[v.picker].name}
            </div>
            <p className="mt-5 text-[36px] font-bold text-chalk">
              Wager up to <b className="text-[#ffd36b]">{formatScore(c.maxWager, v.currency)}</b>
            </p>
          </div>
        ) : (
          <>
            <h1 key={c.clue} className="max-w-[1260px] animate-pop leading-[1.12] font-extrabold text-balance text-chalk [text-shadow:4px_4px_0_#0a1522]"
              style={{ fontSize: fit(c.clue, [[55, 68], [90, 56], [125, 48], [999, 40]]) }}>
              {c.clue}
            </h1>
            {isReveal && c.answer && (
              <div className="mt-8 animate-stamp border-[6px] border-[#17100b] bg-bottle px-10 py-3 shadow-[8px_8px_0_#17100b]">
                <div className="text-[22px] font-bold tracking-wider text-[#ffd36b] uppercase">Answer</div>
                <div className="font-sign text-[54px] leading-tight text-chalk">{c.answer}</div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer status / clock */}
      <div className="flex min-h-[112px] items-center justify-center gap-6">
        {isBuzz && (
          <div className="animate-pulse-glow border-[5px] border-[#17100b] bg-mustard px-8 py-2 font-sign text-[40px] leading-none text-[#17100b]">
            ★ Buzzers Open!
          </div>
        )}
        {v.phase === 'clue_answer' && activePlayer && (
          <div className="animate-pop border-[5px] border-[#17100b] px-8 py-2 font-sign text-[40px] leading-none"
            style={{ background: paint(activePlayer.color).hex, color: paint(activePlayer.color).ink }}>
            {activePlayer.name}’s answer?
          </div>
        )}
        {v.lastResult && !isBuzz && (
          <div className={`animate-pop border-[5px] border-[#17100b] px-6 py-2 text-[34px] leading-none font-extrabold ${v.lastResult.correct ? 'bg-bottle text-chalk' : 'bg-tomato text-chalk'}`}>
            {v.players[v.lastResult.player]?.name} {v.lastResult.delta >= 0 ? `+${formatScore(v.lastResult.delta, v.currency)}` : formatScore(v.lastResult.delta, v.currency)}
          </div>
        )}
        {v.clock && <Clock clock={v.clock} at={at} size={112} muted={muted} />}
      </div>
    </div>
  )
}

function FinalBoard({ view: v, at, muted }) {
  const f = v.final
  return (
    <div className="flex h-full flex-col border-[8px] border-[#17100b] bg-[#163a5f] p-8 text-center shadow-[12px_14px_0_#09131f]">
      <div className="flex items-center justify-between">
        <div className="border-[5px] border-[#17100b] bg-mustard px-6 py-1 font-sign text-[34px] leading-none text-[#17100b]">
          ★ Final Block
        </div>
        <div className="border-[5px] border-[#17100b] bg-[#0d1f33] px-6 py-1 text-[30px] leading-none font-extrabold tracking-wide text-chalk uppercase">
          {f.category}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6">
        {v.phase === 'final_category' && (
          <div className="animate-drop">
            <div className="font-sign text-[104px] leading-tight text-[#ffd36b] [text-shadow:6px_6px_0_#17100b]">{f.category}</div>
            <p className="mt-5 text-[40px] font-bold text-chalk">Lock in your secret wagers!</p>
            {isCrowd(v.players.length) ? (
              <div className="mt-6 inline-block border-[4px] border-[#17100b] bg-[#0d1f33] px-6 py-2 text-[34px] font-extrabold text-chalk">
                {f.wagersLocked.filter(Boolean).length} of {v.players.length} ready
              </div>
            ) : <div className="mt-6 flex justify-center gap-4">
              {v.players.map((p, i) => (
                <div key={i} className={`border-[4px] border-[#17100b] px-5 py-2 text-[26px] font-extrabold ${f.wagersLocked[i] ? 'bg-bottle text-chalk' : 'bg-[#0d1f33] text-chalk/70'}`}>
                  {p.name}: {f.wagersLocked[i] ? '✓ Ready' : 'Wagering…'}
                </div>
              ))}
            </div>}
          </div>
        )}

        {(v.phase === 'final_clue' || v.phase === 'final_reveal') && (
          <>
            <h1 key={f.clue} className="max-w-[1260px] animate-pop leading-[1.12] font-extrabold text-balance text-chalk [text-shadow:4px_4px_0_#0a1522]"
              style={{ fontSize: fit(f.clue, [[55, 62], [90, 52], [125, 44], [999, 36]]) }}>
              {f.clue}
            </h1>
            {f.answer && (
              <div className="mt-5 animate-stamp border-[6px] border-[#17100b] bg-bottle px-10 py-2 shadow-[6px_6px_0_#17100b]">
                <div className="text-[20px] font-bold tracking-wider text-[#ffd36b] uppercase">Answer</div>
                <div className="font-sign text-[48px] leading-tight text-chalk">{f.answer}</div>
              </div>
            )}
            {v.phase === 'final_reveal' && f.judged && !isCrowd(v.players.length) && (
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                {v.players.map((p, i) => {
                  const j = f.judged[i]
                  return (
                    <div key={i} className={`min-w-[260px] border-[5px] border-[#17100b] px-5 py-2 ${j ? (j.correct ? 'bg-bottle text-chalk' : 'bg-tomato text-chalk') : 'bg-[#0d1f33] text-chalk/75'}`}>
                      <div className="font-sign text-[26px] leading-tight">{p.name}</div>
                      <div className="text-[24px] font-extrabold">
                        {j ? `${j.correct ? '✓' : '✕'} ${j.delta >= 0 ? '+' : ''}${formatScore(j.delta, v.currency)}` : 'Waiting…'}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex min-h-[112px] items-center justify-center">
        {v.clock && <Clock clock={v.clock} at={at} size={112} muted={muted} />}
      </div>
    </div>
  )
}

function Champions({ view: v }) {
  const winners = v.champions.map((i) => v.players[i])
  const title = winTitle(winners)
  const crowd = isCrowd(v.players.length)
  const ranked = rankByScore(v.players, v.champions, (n) => formatScore(n, v.currency))
  return (
    <div className="flex h-full flex-col items-center justify-center border-[8px] pt-4 border-[#17100b] bg-[#163a5f] px-10 text-center shadow-[12px_14px_0_#09131f]">
      <div className="mb-2 border-[4px] border-[#17100b] bg-mustard px-6 py-1 text-[28px] font-extrabold tracking-wide text-[#17100b] uppercase">
        ★ Block Trivia Champion{winners.length > 1 ? 's' : ''} ★
      </div>
      <h1 className="animate-stamp font-sign leading-[1.08] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]"
        style={{ fontSize: fit(title, [[14, 118], [22, 86], [999, 64]]) }}>
        {title}
      </h1>
      <div className="mt-5 flex justify-center gap-6">
        {winners.slice(0, 8).map((w, i) => (
          <Person key={w.name + i} seed={w.seed} size={108} hop style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </div>
      {crowd ? <div className="mt-4 flex min-h-0 w-full flex-1 flex-col pb-4"><RankGrid items={ranked} /></div> : <ol className="mt-4 flex w-full max-w-[920px] flex-col gap-2">
        {ranked.map((r) => (
          <li key={r.key} className={`flex items-center border-[5px] border-[#17100b] px-5 py-1.5 text-[32px] font-extrabold ${r.best ? 'bg-mustard text-[#17100b]' : 'bg-chalk text-[#17100b]'}`}>
            <span className="w-12 text-left font-sign">{r.rank}.</span>
            <span className="truncate">{r.name}</span>
            <span className="ml-auto font-sign tabular-nums">{r.value}</span>
          </li>
        ))}
      </ol>}
    </div>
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
  return <ScoreWall players={players} />
}

export function JeopardyBoard({ view: v, at, muted }) {
  const crowd = isCrowd(v.players.length)
  return (
    <>
      <div className={`absolute top-[28px] right-[40px] left-[40px] ${v.phase === 'over' && crowd ? 'h-[836px]' : 'h-[632px]'}`}>
        {v.phase === 'board' && <GridBoard view={v} />}
        {v.phase === 'round_intro' && <RoundIntro view={v} />}
        {['dd_wager', 'clue_read', 'clue_buzz', 'clue_answer', 'dd_clue', 'clue_reveal'].includes(v.phase) && <Enter key={v.activeClue.dailyDouble ? 'dd' : v.activeClue.clue} move="zoom" className="h-full"><ClueCard view={v} at={at} muted={muted} /></Enter>}
        {['final_category', 'final_clue', 'final_reveal'].includes(v.phase) && <FinalBoard view={v} at={at} muted={muted} />}
        {v.phase === 'over' && <Champions view={v} />}
      </div>
      {v.phase !== 'over' && crowd && <CrowdScores v={v} />}
      {v.phase !== 'over' && !crowd && (
        <div className="absolute right-[40px] bottom-[20px] left-[40px] flex h-[196px] justify-center gap-6">
          {v.players.map((p, i) => (
            <Podium
              key={i}
              player={p}
              active={v.answering === i && ['clue_answer', 'dd_clue'].includes(v.phase)}
              picker={v.picker === i && (v.phase === 'board' || v.phase === 'dd_wager')}
              tried={v.phase === 'clue_buzz' && v.tried.includes(i)}
              currency={v.currency}
              count={v.players.length}
            />
          ))}
        </div>
      )}
    </>
  )
}
