import { useCallback, useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'
import {
  countsToPercents,
  currentPayout,
  currentQuestion,
  pickFiftyEliminations,
  safePayout,
  simulateAudience,
  totalBackups,
} from '../game/millionaire.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock } from './ui.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const TIER_LABEL = { 1: 'Easy', 2: 'Medium', 3: 'Hard' }
const field = 'border-2 border-bark bg-white px-2.5 py-1.5 text-base font-bold'

function isTyping() {
  const tag = document.activeElement?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function LiveQuestionEditor({ q, dispatch }) {
  const [draft, setDraft] = useState({
    question: q.question,
    options: [...q.options],
    correct: q.correct,
    note: q.note ?? '',
  })
  return (
    <div className="space-y-2 border-2 border-bark bg-chalk p-3">
      <p className="text-sm font-bold">Edit current question live</p>
      <input
        className={`${field} w-full`}
        maxLength={180}
        value={draft.question}
        onChange={(e) => setDraft((d) => ({ ...d, question: e.target.value }))}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {LETTERS.map((letter, i) => (
          <div key={letter} className="flex items-center gap-1.5">
            <input
              type="radio"
              name="live-correct"
              aria-label={`Mark ${letter} correct`}
              checked={draft.correct === i}
              onChange={() => setDraft((d) => ({ ...d, correct: i }))}
            />
            <b className="w-5">{letter}</b>
            <input
              className={`${field} flex-1`}
              maxLength={80}
              value={draft.options[i]}
              onChange={(e) => setDraft((d) => ({ ...d, options: d.options.map((x, k) => (k === i ? e.target.value : x)) }))}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          className={`${field} flex-1 font-medium`}
          maxLength={160}
          placeholder="Host note"
          value={draft.note}
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
        />
        <Btn look="yes" onClick={() => dispatch({ type: 'M_EDIT_QUESTION', patch: draft })}>Apply edits</Btn>
      </div>
    </div>
  )
}

function LifelineControls({ m, q, dispatch }) {
  const [manualFifty, setManualFifty] = useState(false)
  const [fiftyPicks, setFiftyPicks] = useState([])
  const [showHands, setShowHands] = useState(false)
  const [counts, setCounts] = useState([0, 0, 0, 0])
  const active = m.phase === 'question' || m.phase === 'locked'
  const backupsLeft = totalBackups(m)

  const toggleFiftyPick = (idx) => {
    setFiftyPicks((prev) => {
      if (prev.includes(idx)) return prev.filter((x) => x !== idx)
      if (prev.length >= 2) return [prev[1], idx]
      return [...prev, idx]
    })
  }

  const runHandPoll = () => {
    const percents = countsToPercents(counts, m.eliminated)
    dispatch({ type: 'M_AUDIENCE_SET', percents, shown: true, mode: 'manual' })
  }

  const handPercents = countsToPercents(counts, m.eliminated)

  return (
    <section className="mt-5 border-4 border-bark bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sign text-2xl">Lifelines</h2>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            ['fifty', '50:50'],
            ['phone', 'Phone'],
            ['audience', 'Crowd'],
            ['switchQ', 'Switch'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => dispatch({ type: 'M_TOGGLE_LIFELINE', key, field: 'used' })}
              className={`border border-bark px-2 py-0.5 font-bold ${m.lifelines[key].used ? 'bg-chalk line-through' : 'bg-mustard/50'}`}
              title="Click to restore or mark used"
            >
              {label}: {m.lifelines[key].used ? 'used (restore)' : 'ready'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {/* 50:50 */}
        <div className="border-2 border-bark bg-chalk p-3">
          <div className="flex items-center justify-between font-bold">
            <span>50:50</span>
            <button type="button" className="text-sm underline" onClick={() => { setManualFifty((v) => !v); setFiftyPicks([]) }}>
              {manualFifty ? 'Hide picker' : 'Pick manually'}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn
              disabled={!active}
              look="main"
              onClick={() => dispatch({ type: 'M_FIFTY', indices: pickFiftyEliminations(q.correct) })}
            >
              Auto 50:50
            </Btn>
          </div>
          {manualFifty && (
            <div className="mt-2 space-y-2 border-t border-bark/20 pt-2">
              <p className="text-xs font-bold">Choose 2 wrong answers to hide:</p>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <Btn
                    key={i}
                    disabled={i === q.correct || !active}
                    look={fiftyPicks.includes(i) ? 'main' : 'plain'}
                    onClick={() => toggleFiftyPick(i)}
                  >
                    {LETTERS[i]}
                  </Btn>
                ))}
              </div>
              <Btn
                look="yes"
                disabled={!active || fiftyPicks.length !== 2}
                onClick={() => { dispatch({ type: 'M_FIFTY', indices: fiftyPicks }); setManualFifty(false); setFiftyPicks([]) }}
              >
                Hide selected 2
              </Btn>
            </div>
          )}
        </div>

        {/* Phone a Friend */}
        <div className="border-2 border-bark bg-chalk p-3">
          <div className="font-bold">Phone a Friend ({m.phoneSec}s)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {!m.phoneClock ? (
              <Btn disabled={!active} look="main" onClick={() => dispatch({ type: 'M_PHONE_START' })}>
                Start {m.phoneSec}s timer
              </Btn>
            ) : (
              <>
                <Btn onClick={() => dispatch({ type: 'M_ADD_TIME', seconds: 15 })}>+15s</Btn>
                <Btn look="yes" onClick={() => dispatch({ type: 'M_PHONE_END' })}>End call</Btn>
              </>
            )}
          </div>
        </div>

        {/* Ask the Audience */}
        <div className="border-2 border-bark bg-chalk p-3">
          <div className="flex items-center justify-between font-bold">
            <span>Ask the Crowd</span>
            <button type="button" className="text-sm underline" onClick={() => setShowHands((v) => !v)}>
              {showHands ? 'Hide hands' : 'Count hands'}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Btn
              disabled={!active}
              look="main"
              onClick={() => dispatch({
                type: 'M_AUDIENCE_SET',
                percents: simulateAudience(q.correct, m.eliminated, q.tier, 'helpful'),
                mode: 'helpful',
              })}
            >
              Sim (Helpful)
            </Btn>
            <Btn
              disabled={!active}
              onClick={() => dispatch({
                type: 'M_AUDIENCE_SET',
                percents: simulateAudience(q.correct, m.eliminated, q.tier, 'chaotic'),
                mode: 'chaotic',
              })}
            >
              Sim (Tripping!)
            </Btn>
            {m.audience?.shown && (
              <Btn onClick={() => dispatch({ type: 'M_AUDIENCE_HIDE' })}>Hide chart</Btn>
            )}
          </div>
          {showHands && (
            <div className="mt-2 space-y-2 border-t border-bark/20 pt-2">
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {LETTERS.map((letter, i) => {
                  const out = m.eliminated.includes(i)
                  return (
                    <div key={letter} className={`border border-bark bg-white p-1 ${out ? 'opacity-35' : ''}`}>
                      <div className="text-xs font-extrabold">{letter} ({handPercents[i]}%)</div>
                      <div className="my-1 text-lg font-extrabold tabular-nums">{counts[i]}</div>
                      <div className="flex justify-center gap-1">
                        <button type="button" disabled={out || counts[i] <= 0} className="w-6 border border-bark font-bold" onClick={() => setCounts((c) => c.map((x, k) => (k === i ? Math.max(0, x - 1) : x)))}>-</button>
                        <button type="button" disabled={out} className="w-6 border border-bark bg-mustard/60 font-bold" onClick={() => setCounts((c) => c.map((x, k) => (k === i ? x + 1 : x)))}>+</button>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="flex gap-2">
                <Btn look="yes" disabled={!active || counts.every((n) => n === 0)} onClick={runHandPoll}>Show on TV</Btn>
                <Btn onClick={() => setCounts([0, 0, 0, 0])}>Reset</Btn>
              </div>
            </div>
          )}
        </div>

        {/* Switch Question */}
        <div className="border-2 border-bark bg-chalk p-3">
          <div className="font-bold">Switch Question ({backupsLeft} spare)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn
              disabled={!['intro', 'question', 'locked'].includes(m.phase) || backupsLeft === 0}
              look="main"
              onClick={() => dispatch({ type: 'M_SWITCH_QUESTION', consumeLifeline: true })}
            >
              Use Switch lifeline
            </Btn>
            <Btn
              disabled={!['intro', 'question', 'locked'].includes(m.phase) || backupsLeft === 0}
              onClick={() => dispatch({ type: 'M_SWITCH_QUESTION', consumeLifeline: false })}
            >
              Free swap
            </Btn>
          </div>
        </div>
      </div>
    </section>
  )
}

export function HostMillionaire({ state, dispatch, onReplay }) {
  const m = state.millionaire
  const q = currentQuestion(m)
  const target = formatRung(m.ladder[m.rung], m.currency)
  const banked = formatRung(currentPayout(m), m.currency)
  const safe = formatRung(safePayout(m), m.currency)
  const activeClock = m.phoneClock ?? m.clock
  const isPhoneClock = Boolean(m.phoneClock)
  const { hex, ink } = paint(m.player.color)
  const backupsLeft = totalBackups(m)

  const onExpire = useCallback(() => {
    dispatch({ type: isPhoneClock ? 'M_PHONE_TIMEUP' : 'M_TIMEUP' })
  }, [dispatch, isPhoneClock])

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      const idx = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 }[k]
      if (idx !== undefined && (m.phase === 'question' || m.phase === 'locked') && idx < m.shownOptions && !m.eliminated.includes(idx)) {
        e.preventDefault()
        dispatch({ type: 'M_SELECT', index: idx })
        return
      }
      if (k === 'enter') {
        if (m.phase === 'intro') { e.preventDefault(); dispatch({ type: 'M_SHOW_QUESTION', showAll: true }) }
        else if (m.phase === 'question' && m.shownOptions < 4) { e.preventDefault(); dispatch({ type: 'M_REVEAL_OPTION', all: false }) }
        else if (m.phase === 'locked') { e.preventDefault(); dispatch({ type: 'M_REVEAL_RESULT' }) }
        else if (m.phase === 'result' || m.phase === 'walked') { e.preventDefault(); dispatch({ type: 'M_NEXT' }) }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [m.phase, m.shownOptions, m.eliminated, dispatch])

  const canWalk = ['intro', 'question', 'locked'].includes(m.phase)

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      {/* Top Strip */}
      <div className="grid grid-cols-2 border-4 border-bark sm:grid-cols-[1fr_auto_auto_auto]">
        <div className="flex min-w-0 items-center justify-between gap-2 px-4 py-2" style={{ background: hex, color: ink }}>
          <div className="min-w-0">
            <div className="truncate text-2xl font-extrabold">{m.player.name}</div>
            <div className="text-sm font-bold">
              {m.phase === 'over' ? 'Finished' : `Question ${m.rung + 1} of ${m.ladder.length} · For ${target}`}
              {m.ladder[m.rung]?.safe && m.phase !== 'over' ? ' · ★ Safe Haven' : ''}
            </div>
          </div>
        </div>
        <div className="border-l-4 border-bark bg-white px-4 py-1.5 text-center">
          <div className="text-xs font-bold">Banked</div>
          <div className="text-2xl font-extrabold tabular-nums">{banked}</div>
        </div>
        <div className="border-t-4 border-bark bg-mustard/40 px-4 py-1.5 text-center sm:border-t-0 sm:border-l-4">
          <div className="text-xs font-bold">Safe floor</div>
          <div className="text-2xl font-extrabold tabular-nums">{safe}</div>
        </div>
        <div className="flex items-center justify-center border-t-4 border-l-4 border-bark bg-white px-3 py-1.5 sm:border-t-0">
          <Btn disabled={!canWalk} onClick={() => dispatch({ type: 'M_WALK' })}>Walk away</Btn>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          {/* Active Question + Primary Controls */}
          <section className="border-4 border-bark bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-bark/20 pb-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-tomato">
                  Q{m.rung + 1} · {TIER_LABEL[q.tier] ?? 'Custom'} · Playing for {target}
                </p>
                <h1 className="mt-1 text-3xl leading-tight font-extrabold text-balance">{q.question}</h1>
                {q.note && <p className="mt-1.5 text-sm text-bark/80"><b>Host note:</b> {q.note}</p>}
              </div>
              {activeClock && (
                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-xs font-bold uppercase">{isPhoneClock ? 'Phone a Friend timer' : 'Question timer'}</span>
                  <HostClock clock={activeClock} dispatch={dispatch} onExpire={onExpire} />
                  <div className="flex gap-1.5">
                    <Btn onClick={() => dispatch({ type: 'M_ADD_TIME', seconds: 15 })}>+15s</Btn>
                    {!isPhoneClock && activeClock.left === 0 && (
                      <Btn look="main" onClick={() => dispatch({ type: 'M_FORCE_WRONG' })}>Rule time-up wrong</Btn>
                    )}
                  </div>
                </div>
              )}
            </div>

            {m.phase === 'intro' && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'M_SHOW_QUESTION', showAll: true })}>Show question + all 4 options</Btn>
                <Btn big onClick={() => dispatch({ type: 'M_SHOW_QUESTION', showAll: false })}>Reveal options A→D one by one</Btn>
                <Btn disabled={backupsLeft === 0} onClick={() => dispatch({ type: 'M_SWITCH_QUESTION', consumeLifeline: false })}>Swap question ({backupsLeft})</Btn>
              </div>
            )}

            {(m.phase === 'question' || m.phase === 'locked') && (
              <div className="mt-4">
                {m.shownOptions < 4 && (
                  <div className="mb-4 flex flex-wrap gap-2">
                    <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'M_REVEAL_OPTION', all: false })}>
                      Reveal option {LETTERS[m.shownOptions]}
                    </Btn>
                    <Btn big onClick={() => dispatch({ type: 'M_REVEAL_OPTION', all: true })}>Reveal all remaining</Btn>
                  </div>
                )}

                <p className="mb-2 text-sm font-bold">
                  Host eyes only: <span className="text-bottle">Correct answer is {LETTERS[q.correct]} ({q.options[q.correct]})</span>. Click or press A–D / 1–4 to lock in.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {q.options.map((text, i) => {
                    const shown = i < m.shownOptions
                    const eliminated = m.eliminated.includes(i)
                    const selected = m.selected === i
                    const isCorrect = i === q.correct
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={!shown || eliminated}
                        onClick={() => dispatch({ type: 'M_SELECT', index: i })}
                        className={`flex items-center gap-3 border-4 border-bark p-3 text-left text-lg font-extrabold transition-[background-color,translate,box-shadow] disabled:cursor-not-allowed disabled:opacity-35 ${
                          selected
                            ? 'bg-mustard shadow-[4px_4px_0_#2e1d14]'
                            : isCorrect
                              ? 'bg-bottle/15 hover:bg-mustard/50'
                              : 'bg-white hover:bg-mustard/50'
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 border-bark font-sign text-xl ${isCorrect ? 'bg-bottle text-chalk' : 'bg-bark text-[#ffd36b]'}`}>
                          {LETTERS[i]}
                        </span>
                        <span className={`min-w-0 flex-1 leading-tight ${eliminated ? 'line-through' : ''}`}>
                          {text}
                          {!shown && <span className="block text-xs font-bold text-bark/60">(Hidden on TV)</span>}
                          {isCorrect && <span className="block text-xs font-bold text-bottle">Correct answer</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {m.phase === 'locked' && (
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-4 border-bark bg-mustard/35 p-3">
                    <span className="mr-auto text-xl font-extrabold">
                      Locked: {LETTERS[m.selected]} — {q.options[m.selected]}
                    </span>
                    <Btn look="yes" big onClick={() => dispatch({ type: 'M_REVEAL_RESULT' })}>Reveal Result</Btn>
                    <Btn onClick={() => dispatch({ type: 'M_UNSELECT' })}>Clear pick</Btn>
                  </div>
                )}

                {m.phase === 'question' && (
                  <div className="mt-3 flex justify-end">
                    <Btn onClick={() => dispatch({ type: 'M_FORCE_WRONG' })}>Rule wrong / forfeit</Btn>
                  </div>
                )}
              </div>
            )}

            {m.phase === 'result' && (
              <div className="mt-5">
                <div className={`border-4 border-bark p-4 text-2xl font-extrabold ${m.lastOutcome === 'correct' ? 'bg-bottle text-chalk' : 'bg-tomato text-chalk'}`}>
                  {m.lastOutcome === 'correct'
                    ? (m.ladder[m.rung]?.safe ? `★ Safe Haven! Banked ${target}` : `Correct! Banked ${target}`)
                    : `Wrong! Correct answer was ${LETTERS[q.correct]} (${q.options[q.correct]}). Drops to ${formatRung(m.payout, m.currency)}.`}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'M_NEXT' })}>
                    {m.lastOutcome === 'correct' ? `Go to Question ${m.rung + 2}` : 'Show Final Screen'}
                  </Btn>
                </div>
              </div>
            )}

            {m.phase === 'walked' && (
              <div className="mt-5">
                <div className="border-4 border-bark bg-mustard p-4 text-2xl font-extrabold">
                  {m.player.name} walked away with {formatRung(m.payout, m.currency)}.
                </div>
                <p className="mt-2 text-base font-bold">
                  Correct answer was {LETTERS[q.correct]}: {q.options[q.correct]}.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {!m.revealWalkAnswer && (
                    <Btn big onClick={() => dispatch({ type: 'M_REVEAL_WALK_ANSWER' })}>Show real answer on TV</Btn>
                  )}
                  <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'M_NEXT' })}>Show Final Screen</Btn>
                </div>
              </div>
            )}

            {m.phase === 'over' && (
              <div className="mt-5">
                <div className={`border-4 border-bark p-4 text-3xl font-extrabold ${m.won ? 'bg-bottle text-chalk' : 'bg-mustard'}`}>
                  {m.won
                    ? `${m.player.name} won the top prize: ${formatRung(m.payout, m.currency)}!`
                    : `Final prize: ${formatRung(m.payout, m.currency)}`}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Btn autoFocus look="main" big onClick={() => onReplay(m.config)}>Play again (same ladder)</Btn>
                  <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to menu</Btn>
                </div>
              </div>
            )}
          </section>

          {m.phase !== 'over' && <LifelineControls m={m} q={q} dispatch={dispatch} />}

          {/* Complete Host Override Drawer */}
          <details className="mt-5 border-4 border-bark bg-white px-4 py-3">
            <summary className="text-xl font-bold">Host controls: edit question, ladder &amp; cues</summary>
            <div className="mt-4 space-y-5">
              <LiveQuestionEditor key={`${m.rung}-${q.id}-${q.question}`} q={q} dispatch={dispatch} />

              <div className="border-2 border-bark bg-chalk p-3">
                <p className="mb-2 text-sm font-bold">Question timer override (0 = untimed)</p>
                <div className="flex flex-wrap gap-1.5">
                  {[0, 30, 45, 60].map((s) => (
                    <Btn key={s} look={m.turnSec === s ? 'yes' : 'plain'} onClick={() => dispatch({ type: 'M_SET_TIMER', seconds: s })}>
                      {s === 0 ? 'Off' : `${s}s`}
                    </Btn>
                  ))}
                </div>
              </div>

              <div className="border-2 border-bark bg-chalk p-3">
                <p className="mb-2 text-sm font-bold">Fun sound cues (TV speakers)</p>
                <div className="flex flex-wrap gap-2">
                  <Btn onClick={() => dispatch({ type: 'M_CUE', sound: 'lock' })}>Suspense</Btn>
                  <Btn onClick={() => dispatch({ type: 'M_CUE', sound: 'lifeline' })}>Lifeline</Btn>
                  <Btn onClick={() => dispatch({ type: 'M_CUE', sound: 'safe' })}>Cheer</Btn>
                  <Btn onClick={() => dispatch({ type: 'M_CUE', sound: 'wrong' })}>Buzz</Btn>
                </div>
              </div>

              <div className="border-2 border-bark bg-chalk p-3">
                <p className="mb-2 text-sm font-bold">Live Prize Ladder (edit any amount, label, safe haven, or jump)</p>
                <ol className="divide-y divide-bark/15 border-2 border-bark bg-white">
                  {m.ladder.map((r, i) => (
                    <li key={i} className={`grid grid-cols-[40px_96px_1fr_auto_auto] items-center gap-1.5 px-2 py-1 ${i === m.rung ? 'bg-mustard/40' : ''}`}>
                      <span className="text-right text-sm font-extrabold tabular-nums">Q{i + 1}</span>
                      <input
                        type="number"
                        min={0}
                        aria-label={`Live rung ${i + 1} amount`}
                        className="border border-bark px-1.5 py-0.5 text-right text-sm font-bold tabular-nums"
                        value={r.amount}
                        onChange={(e) => dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { amount: Math.max(0, Math.round(Number(e.target.value) || 0)) } })}
                      />
                      <input
                        type="text"
                        maxLength={22}
                        aria-label={`Live rung ${i + 1} label`}
                        placeholder="Optional label"
                        className="min-w-0 border border-bark px-1.5 py-0.5 text-sm font-medium"
                        value={r.label}
                        onChange={(e) => dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { label: e.target.value } })}
                      />
                      <button
                        type="button"
                        aria-pressed={r.safe}
                        onClick={() => dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { safe: !r.safe } })}
                        className={`border border-bark px-2 py-0.5 text-xs font-bold ${r.safe ? 'bg-mustard' : 'bg-white'}`}
                      >
                        {r.safe ? '★' : '☆'}
                      </button>
                      <button
                        type="button"
                        disabled={i === m.rung && m.phase !== 'over'}
                        onClick={() => dispatch({ type: 'M_JUMP_RUNG', rung: i })}
                        className="border border-bark bg-white px-2 py-0.5 text-xs font-bold hover:bg-mustard disabled:opacity-40"
                      >
                        Jump
                      </button>
                    </li>
                  )).reverse()}
                </ol>
              </div>
            </div>
          </details>
        </div>

        {/* Right Column: Live TV Preview + Compact Ladder Cheat Sheet */}
        <aside className="space-y-4">
          <TvPreview state={state} />
          <section className="border-4 border-bark bg-white">
            <h2 className="bg-bark px-4 py-2 text-lg font-bold text-chalk">Ladder progress</h2>
            <ol className="divide-y divide-bark/10">
              {m.ladder.map((r, i) => {
                const active = i === m.rung
                const done = i < m.cleared
                return (
                  <li
                    key={i}
                    className={`flex items-center justify-between gap-2 px-3 py-1 text-sm font-bold ${
                      active ? 'bg-mustard' : done ? 'bg-bottle/15' : r.safe ? 'bg-mustard/20' : ''
                    }`}
                  >
                    <span className="tabular-nums">
                      {active ? '▸ ' : done ? '✓ ' : ''}Q{i + 1} {r.safe ? '★' : ''}
                    </span>
                    <span className="truncate tabular-nums">{formatRung(r, m.currency)}</span>
                  </li>
                )
              }).reverse()}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}
