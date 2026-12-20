import { useCallback, useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import {
  activeClueObj,
  boardRemaining,
  categoryTitleInLang,
  clueInLang,
  currentBoard,
  ddMaxWager,
  finalInLang,
  finalMaxWager,
  formatScore,
  JEOPARDY_LANGS,
  jeopardyChampions,
} from '../game/jeopardy.js'
import { markUsedIds } from './history.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock, NumberField } from './ui.jsx'

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const onControl = () => Boolean(document.activeElement?.closest('button, a, summary'))
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'

function ScoreStrip({ j, dispatch }) {
  return (
    <div className="grid grid-cols-2 gap-0 border-4 border-bark bg-white sm:flex">
      {j.players.map((p, i) => {
        const { hex, ink } = paint(p.color)
        const isPicker = j.picker === i && ['board', 'dd_wager'].includes(j.phase)
        const isAns = j.answering === i && ['clue_answer', 'dd_clue'].includes(j.phase)
        const isTried = j.phase === 'clue_buzz' && j.tried.includes(i)
        return (
          <div key={i} className={`flex min-w-0 flex-1 items-center justify-between gap-2 border-bark px-4 py-2 ${i > 0 ? 'sm:border-l-4' : ''} ${isTried ? 'opacity-50' : ''}`}
            style={{ background: hex, color: ink }}>
            <div className="min-w-0">
              <div className="truncate text-lg font-extrabold">{p.name}</div>
              <div className="text-xs font-bold">
                {isAns ? 'Answering!' : isPicker ? 'Picking' : isTried ? 'Tried' : `Key ${i + 1}`}
              </div>
            </div>
            <div className="text-right">
              <div className="font-sign text-3xl leading-none tabular-nums">{formatScore(p.score, j.currency)}</div>
              {j.phase === 'board' && j.picker !== i && (
                <button type="button" className="text-xs font-bold underline" onClick={() => dispatch({ type: 'J_SET_PICKER', player: i })}>
                  Give board
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function HostGrid({ j, lang, dispatch }) {
  const b = currentBoard(j)
  const rows = b.categories[0]?.clues.length ?? 5
  return (
    <div className="mt-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">
          {j.players[j.picker]?.name} picks next. Click a value to reveal the clue.
          <span className="ml-2 text-sm font-medium text-bark/75">(★ = Daily Double, hidden from TV)</span>
        </p>
        <span className="text-sm font-bold text-bark/75">{boardRemaining(j)} clues left</span>
      </div>
      <div className="grid gap-2 border-4 border-bark bg-bark p-2"
        style={{ gridTemplateColumns: `repeat(${b.categories.length}, minmax(0, 1fr))` }}>
        {b.categories.map((cat, ci) => (
          <div key={ci} className="flex min-h-14 items-center justify-center bg-[#163a5f] px-2 py-1 text-center text-sm leading-tight font-extrabold text-chalk uppercase">
            {categoryTitleInLang(cat, lang)}
          </div>
        ))}
        {Array.from({ length: rows }, (_, ri) => b.categories.map((cat, ci) => {
          const cl = cat.clues[ri]
          if (cl.used) {
            return <div key={`${ci}-${ri}`} className="flex h-14 items-center justify-center bg-bark/40 text-xs font-bold text-chalk/40">Done</div>
          }
          return (
            <button key={`${ci}-${ri}`} type="button" onClick={() => dispatch({ type: 'J_PICK_CLUE', cat: ci, row: ri })}
              className={`flex h-14 flex-col items-center justify-center border-2 border-[#17100b] font-extrabold transition-colors hover:brightness-110 ${cl.dailyDouble ? 'bg-mustard text-[#17100b]' : 'bg-blue text-[#ffd36b]'}`}>
              <span className="text-xl leading-none">{formatScore(cl.value, j.currency)}</span>
              {cl.dailyDouble && <span className="text-[11px] leading-tight uppercase">★ DD</span>}
            </button>
          )
        }))}
      </div>
    </div>
  )
}

function DailyDoubleWager({ j, lang, dispatch }) {
  const player = j.players[j.picker]
  const max = ddMaxWager(j)
  const cell = activeClueObj(j)
  const [wager, setWager] = useState(() => Math.min(cell?.value ?? 0, max))
  const commit = (val) => setWager(Math.max(0, Math.min(max, Math.round(Number(val) || 0))))
  return (
    <div className="space-y-4">
      <div className="border-4 border-bark bg-mustard px-5 py-3">
        <p className="text-sm font-bold uppercase tracking-wide">★ Daily Double!</p>
        <h2 className="font-sign text-3xl">{player?.name} found the Daily Double!</h2>
        <p className="mt-1 font-bold">
          Category: {categoryTitleInLang(currentBoard(j).categories[j.active.cat], lang)} · Current score: {formatScore(player?.score ?? 0, j.currency)} · Max wager: {formatScore(max, j.currency)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-lg font-bold">Wager
          <NumberField className="ml-2 w-36 text-xl" min={0} max={max} value={wager} onCommit={commit} />
        </label>
        <Btn onClick={() => commit(0)}>Min (0)</Btn>
        <Btn onClick={() => commit(Math.floor(max / 2))}>Half ({formatScore(Math.floor(max / 2), j.currency)})</Btn>
        <Btn look="yes" onClick={() => commit(max)}>True DD! ({formatScore(max, j.currency)})</Btn>
      </div>
      <div className="flex flex-wrap gap-3">
        <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'J_DD_WAGER', amount: wager })}>
          Lock wager ({formatScore(wager, j.currency)}) &amp; show clue
        </Btn>
      </div>
    </div>
  )
}

function ActiveCluePanel({ j, lang, buzzers, dispatch, expire }) {
  const rawCell = activeClueObj(j)
  const loc = clueInLang(rawCell, lang)
  const cat = currentBoard(j).categories[j.active.cat]
  const isDd = j.phase === 'dd_clue'
  const amount = isDd ? j.wager : rawCell.value
  const money = formatScore(amount, j.currency)
  const canBuzz = j.phase === 'clue_read' || j.phase === 'clue_buzz'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-bark pb-4">
        <div className="min-w-0 flex-1 basis-72">
          <p className="font-bold text-blue uppercase">
            {categoryTitleInLang(cat, lang)} · {isDd ? `★ Daily Double wager: ${money}` : money}
          </p>
          <h1 className="mt-1 text-3xl leading-tight font-extrabold text-balance">{loc.clue}</h1>
          {lang === 'tl' && rawCell.tl && (
            <p className="mt-1 text-base font-bold text-bark/75">EN: {rawCell.clue}</p>
          )}
          <div className="mt-3 border-4 border-bark bg-bottle px-4 py-2 text-chalk">
            <span className="text-xs font-bold tracking-wide text-[#ffd36b] uppercase">Official answer (host eyes only)</span>
            <div className="text-2xl font-extrabold">{loc.answer}</div>
            {lang === 'tl' && rawCell.tl && rawCell.tl.answer !== rawCell.answer && (
              <div className="text-sm text-chalk/80">EN: {rawCell.answer}</div>
            )}
          </div>
        </div>
        {j.clock && (
          <div className="space-y-2">
            <HostClock clock={j.clock} dispatch={dispatch} onExpire={expire} />
            <Btn onClick={() => dispatch({ type: 'J_ADD_TIME', seconds: 15 })}>+15 seconds</Btn>
          </div>
        )}
      </div>

      {canBuzz && (
        <div className="space-y-3">
          {buzzers.some(Boolean) && (
            <p className="text-sm font-bold text-bark/80" role="status">
              Phone buzzers live ({buzzers.filter(Boolean).length} of {j.players.length} connected). You can also tap a player or press keys 1–{j.players.length}.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {j.phase === 'clue_read' && (
              <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'J_OPEN_BUZZ' })}>Open buzzers</Btn>
            )}
            <Btn big onClick={() => dispatch({ type: 'J_SKIP_CLUE' })}>No one knows — show answer</Btn>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {j.players.map((p, i) => {
              const tried = j.tried.includes(i)
              const { hex, ink } = paint(p.color)
              return (
                <button key={i} type="button" disabled={tried} onClick={() => dispatch({ type: 'J_BUZZ', player: i })}
                  style={{ background: tried ? '#ccc' : hex, color: tried ? '#555' : ink }}
                  className="border-4 border-bark px-3 py-3 text-center font-extrabold shadow-[4px_4px_0_#2e1d14] active:translate-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none">
                  <div className="truncate text-xl">{p.name}</div>
                  <div className="text-xs">{tried ? 'Already tried' : `Buzz (Key ${i + 1})`}</div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {(j.phase === 'clue_answer' || j.phase === 'dd_clue') && (
        <div className="space-y-3">
          <h2 className="text-2xl font-extrabold">
            {j.players[j.answering]?.name} is answering for {money}:
          </h2>
          <div className="flex flex-wrap gap-3">
            <Btn autoFocus look="yes" big onClick={() => dispatch({ type: 'J_JUDGE', correct: true })}>
              ✓ Right (+{money}) · Key R
            </Btn>
            <Btn look="main" big onClick={() => dispatch({ type: 'J_JUDGE', correct: false })}>
              ✕ Wrong (−{money}) · Key W
            </Btn>
            {!isDd && <Btn big onClick={() => dispatch({ type: 'J_SKIP_CLUE' })}>Skip / show answer</Btn>}
          </div>
        </div>
      )}

      {j.phase === 'clue_reveal' && (
        <div className="space-y-3">
          {j.lastResult && (
            <p className={`border-4 border-bark px-4 py-2 text-xl font-extrabold text-chalk ${j.lastResult.correct ? 'bg-bottle' : 'bg-tomato'}`}>
              {j.players[j.lastResult.player]?.name} {j.lastResult.delta >= 0 ? `+${formatScore(j.lastResult.delta, j.currency)}` : formatScore(j.lastResult.delta, j.currency)}
            </p>
          )}
          <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'J_NEXT' })}>
            {boardRemaining(j) > 1 ? 'Back to board' : (j.round + 1 < j.boards.length ? 'Go to Double Block' : 'Go to Final Block')}
          </Btn>
        </div>
      )}
    </div>
  )
}

function FinalPanel({ j, lang, dispatch, expire }) {
  const fin = finalInLang(j.finalClue, lang)
  const allJudged = j.finalState.judged.every((x) => x !== null)
  return (
    <div className="space-y-4">
      <div className="border-4 border-bark bg-mustard px-5 py-3">
        <p className="text-sm font-bold uppercase">★ Final Block</p>
        <h2 className="font-sign text-4xl">{fin.category}</h2>
      </div>

      {j.phase === 'final_category' && (
        <>
          <p className="text-lg font-bold">Enter each player’s secret wager (hidden from the TV):</p>
          <div className="space-y-2">
            {j.players.map((p, i) => {
              const max = finalMaxWager(j, i)
              const locked = j.finalState.locked[i]
              return (
                <div key={i} className="flex flex-wrap items-center gap-3 border-2 border-bark bg-chalk px-3 py-2">
                  <b className="w-36 truncate text-lg">{p.name}</b>
                  <span className="text-sm font-bold text-bark/75">Score: {formatScore(p.score, j.currency)} (max {formatScore(max, j.currency)})</span>
                  <NumberField className="ml-auto w-32 text-right" min={0} max={max} value={j.finalState.wagers[i]}
                    onCommit={(amount) => dispatch({ type: 'J_FINAL_SET_WAGER', player: i, amount, lock: true })} />
                  <Btn look={locked ? 'yes' : 'plain'} onClick={() => dispatch({ type: 'J_FINAL_SET_WAGER', player: i, amount: j.finalState.wagers[i], lock: !locked })}>
                    {locked ? '✓ Locked' : 'Lock'}
                  </Btn>
                </div>
              )
            })}
          </div>
          <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'J_FINAL_SHOW_CLUE' })}>Reveal Final Clue on TV</Btn>
        </>
      )}

      {(j.phase === 'final_clue' || j.phase === 'final_reveal') && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-72">
              <h1 className="text-3xl leading-tight font-extrabold text-balance">{fin.clue}</h1>
              {lang === 'tl' && j.finalClue.tl && <p className="mt-1 text-base font-bold text-bark/75">EN: {j.finalClue.clue}</p>}
              <div className="mt-3 border-4 border-bark bg-bottle px-4 py-2 text-chalk">
                <span className="text-xs font-bold text-[#ffd36b] uppercase">Official answer (host eyes only)</span>
                <div className="text-2xl font-extrabold">{fin.answer}</div>
              </div>
            </div>
            {j.clock && (
              <div className="space-y-2">
                <HostClock clock={j.clock} dispatch={dispatch} onExpire={expire} />
                <Btn onClick={() => dispatch({ type: 'J_ADD_TIME', seconds: 15 })}>+15 seconds</Btn>
              </div>
            )}
          </div>
          {j.phase === 'final_clue' && (
            <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'J_FINAL_START_REVEAL' })}>Time&rsquo;s up — start reveal</Btn>
          )}
          {j.phase === 'final_reveal' && (
            <>
              {!j.finalState.answerShown && (
                <Btn look="yes" big onClick={() => dispatch({ type: 'J_FINAL_SHOW_ANSWER' })}>Show official answer on TV</Btn>
              )}
              <div className="space-y-2">
                {j.players.map((p, i) => {
                  const judged = j.finalState.judged[i]
                  const wager = j.finalState.wagers[i]
                  return (
                    <div key={i} className="flex flex-wrap items-center gap-3 border-2 border-bark bg-chalk px-3 py-2">
                      <b className="w-36 truncate text-lg">{p.name}</b>
                      <span className="font-bold">Wager: {formatScore(wager, j.currency)}</span>
                      {judged ? (
                        <span className={`ml-auto px-3 py-1 font-extrabold text-chalk ${judged.correct ? 'bg-bottle' : 'bg-tomato'}`}>
                          {judged.correct ? '✓ Right' : '✕ Wrong'} ({judged.delta >= 0 ? '+' : ''}{formatScore(judged.delta, j.currency)})
                        </span>
                      ) : (
                        <div className="ml-auto flex gap-2">
                          <Btn look="yes" onClick={() => dispatch({ type: 'J_FINAL_JUDGE', player: i, correct: true })}>Right</Btn>
                          <Btn look="main" onClick={() => dispatch({ type: 'J_FINAL_JUDGE', player: i, correct: false })}>Wrong</Btn>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <Btn autoFocus={allJudged} look={allJudged ? 'main' : 'plain'} big onClick={() => dispatch({ type: 'J_FINISH' })}>
                Crown Champion
              </Btn>
            </>
          )}
        </>
      )}
    </div>
  )
}

function Corrections({ j, lang, dispatch }) {
  const b = currentBoard(j)
  const isFinal = ['final_category', 'final_clue', 'final_reveal'].includes(j.phase)
  const active = isFinal ? finalInLang(j.finalClue, lang) : (j.active ? clueInLang(activeClueObj(j), lang) : null)
  const [clueDraft, setClueDraft] = useState('')
  const [ansDraft, setAnsDraft] = useState('')

  return (
    <details className="mt-5 border-4 border-bark bg-white px-4 py-3">
      <summary className="text-xl font-bold">Fix something &amp; host controls</summary>
      <div className="mt-4 space-y-5">
        {/* Manual score overrides */}
        <div>
          <h3 className="mb-2 text-lg font-bold">Adjust scores</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {j.players.map((p, i) => (
              <div key={i} className="flex items-center gap-2 border-2 border-bark/40 px-2 py-1.5">
                <b className="min-w-0 flex-1 truncate">{p.name}</b>
                <Btn onClick={() => dispatch({ type: 'J_ADJUST_SCORE', player: i, delta: -100 })}>−100</Btn>
                <NumberField aria-label={`Score for ${p.name}`} className="w-24 text-right" value={p.score}
                  onCommit={(score) => dispatch({ type: 'J_ADJUST_SCORE', player: i, score })} />
                <Btn onClick={() => dispatch({ type: 'J_ADJUST_SCORE', player: i, delta: 100 })}>+100</Btn>
              </div>
            ))}
          </div>
        </div>

        {/* Jump stages */}
        <div className="flex flex-wrap gap-2">
          <h3 className="w-full text-lg font-bold">Jump to stage</h3>
          {j.round + 1 < j.boards.length && j.phase !== 'over' && (
            <Btn onClick={() => dispatch({ type: 'J_ADVANCE_STAGE', target: 'next_round' })}>Jump to Double Block</Btn>
          )}
          {!isFinal && j.phase !== 'over' && (
            <Btn onClick={() => dispatch({ type: 'J_ADVANCE_STAGE', target: 'final' })}>Jump to Final Block</Btn>
          )}
          {j.phase !== 'over' && (
            <Btn onClick={() => dispatch({ type: 'J_ADVANCE_STAGE', target: 'over' })}>End &amp; show champion</Btn>
          )}
        </div>

        {/* Answer timer */}
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold">Answer timer</h3>
          {[0, 10, 15, 20, 30].map((s) => (
            <Btn key={s} look={j.turnSec === s ? 'yes' : 'plain'} onClick={() => dispatch({ type: 'J_SET_TIMER', seconds: s })}>
              {s ? `${s}s` : 'No limit'}
            </Btn>
          ))}
        </div>

        {/* Live edit current clue */}
        {active && (
          <div className="space-y-2 border-t-2 border-bark/20 pt-3">
            <h3 className="text-lg font-bold">Edit current clue ({lang === 'tl' ? 'Tagalog' : 'English'})</h3>
            <input className={`${small} w-full`} placeholder={active.clue} value={clueDraft} onChange={(e) => setClueDraft(e.target.value)} />
            <input className={`${small} w-full`} placeholder={active.answer} value={ansDraft} onChange={(e) => setAnsDraft(e.target.value)} />
            <Btn look="yes" onClick={() => {
              dispatch({ type: 'J_EDIT_CLUE', patch: { clue: clueDraft, answer: ansDraft } })
              setClueDraft('')
              setAnsDraft('')
            }}>Save clue edit</Btn>
          </div>
        )}

        {/* Daily Double & Used tile toggles */}
        {j.phase === 'board' && b && (
          <div className="border-t-2 border-bark/20 pt-3">
            <h3 className="mb-2 text-lg font-bold">Toggle Daily Doubles / Used tiles</h3>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {b.categories.map((cat, ci) => (
                <div key={ci} className="border-2 border-bark/25 p-2">
                  <div className="text-xs font-extrabold uppercase">{categoryTitleInLang(cat, lang)}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {cat.clues.map((cl, ri) => (
                      <div key={ri} className="flex items-center gap-0.5 text-xs">
                        <button type="button" onClick={() => dispatch({ type: 'J_TOGGLE_DD', cat: ci, row: ri })} disabled={cl.used}
                          className={`border border-bark px-1.5 py-0.5 font-bold ${cl.dailyDouble ? 'bg-mustard' : 'bg-white'} disabled:opacity-40`}>
                          {cl.value}{cl.dailyDouble ? '★' : ''}
                        </button>
                        <button type="button" onClick={() => dispatch({ type: 'J_TOGGLE_USED', cat: ci, row: ri })}
                          className={`border border-bark px-1 py-0.5 font-bold ${cl.used ? 'bg-bark text-chalk' : 'bg-white'}`}>
                          {cl.used ? '↺' : '✕'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </details>
  )
}

export function HostJeopardy({ state, buzzers, dispatch, onReplay }) {
  const j = state.jeopardy
  const lang = j.lang ?? 'en'
  const expire = useCallback(() => dispatch({ type: 'J_TIMEUP' }), [dispatch])
  const finalShown = j.phase === 'final_clue' && j.finalClue?.id && !j.finalClue.id.startsWith('custom-')
  useEffect(() => { if (finalShown) markUsedIds('jeopardyFinal', [j.finalClue.id]) }, [finalShown, j.finalClue?.id])
  const roundLabel = j.phase.startsWith('final') ? 'Final Block'
    : j.phase === 'over' ? 'Final Results'
      : j.round === 1 ? 'Double Block (2×)' : `Round ${j.round + 1}`

  // Host keyboard shortcuts: 1-4 buzz, Space open buzzers, R right, W wrong
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing() || document.querySelector('dialog[open]')) return
      const k = e.key.toLowerCase()
      if ((j.phase === 'clue_read' || j.phase === 'clue_buzz') && ['1', '2', '3', '4'].includes(k)) {
        const idx = Number(k) - 1
        if (idx < j.players.length) dispatch({ type: 'J_BUZZ', player: idx })
      } else if (j.phase === 'clue_read' && k === ' ') {
        e.preventDefault()
        dispatch({ type: 'J_OPEN_BUZZ' })
      } else if ((j.phase === 'clue_answer' || j.phase === 'dd_clue') && !onControl()) {
        if (k === 'r') dispatch({ type: 'J_JUDGE', correct: true })
        else if (k === 'w') dispatch({ type: 'J_JUDGE', correct: false })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const champs = jeopardyChampions(j)

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <ScoreStrip j={j} dispatch={dispatch} />
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <section className="border-4 border-bark bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-2 border-bark/20 pb-3">
              <span className="font-sign text-2xl text-blue">{roundLabel}</span>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Show in">
                <span className="text-sm font-bold">Show in</span>
                {JEOPARDY_LANGS.map((l) => (
                  <Btn key={l.id} look={lang === l.id ? 'yes' : 'plain'} aria-pressed={lang === l.id}
                    onClick={() => dispatch({ type: 'J_SET_LANG', lang: l.id })}>
                    {l.label}
                  </Btn>
                ))}
              </div>
            </div>

            {j.phase === 'board' && <HostGrid j={j} lang={lang} dispatch={dispatch} />}
            {j.phase === 'round_intro' && (
              <div className="py-6 text-center">
                <h2 className="font-sign text-4xl text-blue">Double Block!</h2>
                <p className="mt-2 text-xl font-bold">{j.players[j.picker]?.name} picks first. All values are doubled.</p>
                <Btn autoFocus look="main" big className="mt-5" onClick={() => dispatch({ type: 'J_START_ROUND' })}>Show Double Block board</Btn>
              </div>
            )}
            {j.phase === 'dd_wager' && <DailyDoubleWager j={j} lang={lang} dispatch={dispatch} />}
            {['clue_read', 'clue_buzz', 'clue_answer', 'dd_clue', 'clue_reveal'].includes(j.phase) && (
              <ActiveCluePanel j={j} lang={lang} buzzers={buzzers} dispatch={dispatch} expire={expire} />
            )}
            {['final_category', 'final_clue', 'final_reveal'].includes(j.phase) && (
              <FinalPanel j={j} lang={lang} dispatch={dispatch} expire={expire} />
            )}
            {j.phase === 'over' && (
              <div className="py-4">
                <h1 className="font-sign text-4xl text-blue">
                  {champs.length > 1 ? `${champs.map((i) => j.players[i].name).join(' & ')} tie!` : `${j.players[champs[0]]?.name} wins!`}
                </h1>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Btn autoFocus look="main" big onClick={() => onReplay(j.config)}>Play again</Btn>
                  <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn>
                </div>
              </div>
            )}
          </section>
          <Corrections j={j} lang={lang} dispatch={dispatch} />
        </div>
        <aside>
          <TvPreview state={state} />
        </aside>
      </div>
    </div>
  )
}
