import { useCallback, useEffect, useRef, useState } from 'react'
import { QUICK_TARGET, quickPoints, quickSurvey, quickTotal } from '../game/engine.js'
import { LANGS } from '../data/lang.js'
import { matchAnswer } from '../game/match.js'
import { askJudge, toItem, WHY } from './judge.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock } from './ui.jsx'

function Running({ q, dispatch, fx }) {
  const [draft, setDraft] = useState('')
  const input = useRef(null)
  const survey = quickSurvey(q, q.at)
  const answer = useCallback((text) => dispatch({ type: 'Q_ANSWER', text, index: matchAnswer(text, survey.answers).index }), [dispatch, survey])
  const expire = useCallback(() => {
    // Whatever is half typed was already spoken, so it counts.
    const text = input.current?.value ?? ''
    if (text.trim()) answer(text)
    dispatch({ type: 'Q_TIMEUP' })
  }, [answer, dispatch])
  const submit = (e) => {
    e.preventDefault()
    if (draft.trim()) answer(draft)
    else dispatch({ type: 'Q_PASS' })
    setDraft('')
  }
  return (
    <>
      <HostClock clock={q.clock} dispatch={dispatch} onExpire={expire} />
      <p className="mt-5 font-bold">Question {q.at + 1} of 5. Read aloud:</p>
      <p className="mt-1 text-4xl leading-tight font-extrabold">{survey.question}</p>
      <form onSubmit={submit} className="mt-5">
        <label className="font-bold">Type their answer (hidden from the TV)
          <input ref={input} autoFocus autoComplete="off" maxLength={80} value={draft} onChange={(e) => setDraft(e.target.value)}
            className="mt-1 w-full border-4 border-bark bg-white px-4 py-3 text-3xl font-bold" />
        </label>
        <div className="mt-3 flex items-center gap-3">
          <Btn big look="yes" type="submit">{draft.trim() ? 'Next question' : 'Pass'}</Btn>
          <span className="text-lg" role="status">{fx === 'dup' ? <b className="text-tomato">Already said by {q.players[0]}. Ask for another answer.</b> : 'Enter on an empty box passes.'}</span>
        </div>
      </form>
      <ol className="mt-6 border-t-2 border-bark">
        {q.questions.map((s, i) => (
          <li key={s.id} className="border-b-2 border-bark/25">
            <button className={`flex w-full gap-3 px-2 py-2 text-left hover:bg-mustard ${i === q.at ? 'bg-mustard/50 font-bold' : ''}`}
              onClick={() => { dispatch({ type: 'Q_GOTO', q: i }); input.current?.focus() }}>
              <span className="w-5">{i + 1}</span><span className="flex-1">{quickSurvey(q, i).question}</span><b>{q.answers[q.player][i]?.text ?? ''}</b>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}

function RevealButton({ q, dispatch, busy }) {
  if (q.phase === 'done') return <Btn key="end" autoFocus look="main" big onClick={() => dispatch({ type: 'QUIT' })}>Back to menu</Btn>
  if (q.phase === 'reveal' && q.shown >= 10) return <Btn key="hand" autoFocus look="main" big onClick={() => dispatch({ type: 'Q_HANDOFF' })}>Cover the board for {q.players[1]}</Btn>
  const shown = q.phase === 'review' ? 0 : q.shown
  return <Btn key="reveal" look="main" big disabled={busy} onClick={() => dispatch({ type: 'Q_REVEAL' })}>{shown % 2 ? 'Show points' : `Show answer ${shown / 2 + 1}`}</Btn>
}

function Rulings({ q, dispatch, code, ai }) {
  const { player } = q
  const mine = q.answers[player]
  const [check, setCheck] = useState(() => {
    const misses = mine.map((a, i) => (a && a.index === null ? i : -1)).filter((i) => i >= 0)
    return { busy: q.phase === 'review' && ai && misses.length > 0, misses, note: '' }
  })
  const first = useRef({ q, check })

  // One combined AI request when a player's turn ends.
  useEffect(() => {
    const { q: start, check: begin } = first.current
    if (!begin.busy) return
    let live = true
    const items = begin.misses.map((i) => toItem(quickSurvey(start, i), start.answers[player][i].text))
    askJudge(items, code).then((r) => {
      if (!live) return
      if (r.ok) r.results.forEach((index, n) => { if (index !== null) dispatch({ type: 'Q_SET', player, q: begin.misses[n], index }) })
      setCheck((c) => ({ ...c, busy: false, note: r.ok ? 'The AI judge checked the misses.' : WHY[r.reason] }))
    })
    return () => { live = false }
  }, [player, code, dispatch])

  return (
    <>
      <p className="mb-3 text-lg" role="status">{check.busy ? 'Asking the AI judge about the misses...' : q.phase === 'done' ? check.note : `${check.note} Correct any ruling before you reveal it.`}</p>
      <ol className="border-t-2 border-bark">
        {q.questions.map((s, i) => {
          const loc = quickSurvey(q, i)
          const a = mine[i]
          const repeat = player === 1 && a && a.index !== null && q.answers[0][i]?.index === a.index
          const shown = q.phase !== 'review' && q.shown >= i * 2 + 2
          return (
            <li key={s.id} className="grid items-center gap-x-4 gap-y-1 border-b-2 border-bark/25 py-2 md:grid-cols-[1fr_150px_210px_40px]">
              <span className="leading-tight">{loc.question}</span>
              <b className="text-lg wrap-anywhere">{a?.text || 'No answer'}</b>
              <select aria-label={`Ruling for question ${i + 1}`} disabled={shown || check.busy} value={a?.index ?? ''}
                className="min-w-0 border-2 border-bark bg-white px-2 py-1.5 disabled:opacity-50"
                onChange={(e) => dispatch({ type: 'Q_SET', player, q: i, index: e.target.value === '' ? null : Number(e.target.value) })}>
                <option value="">Not on the survey, 0</option>
                {loc.answers.map((x, n) => <option key={n} value={n}>{x.text}, {x.points}</option>)}
              </select>
              <b className="text-right text-xl tabular-nums">{quickPoints(q, player, i)}</b>
              {repeat && <span className="text-tomato md:col-span-4">Same answer as {q.players[0]}, so it scores 0.</span>}
            </li>
          )
        })}
      </ol>
      <div className="mt-5"><RevealButton q={q} dispatch={dispatch} busy={check.busy} /></div>
    </>
  )
}

export function HostQuick({ state, dispatch, code, ai }) {
  const q = state.quick
  const lang = q.lang ?? 'en'
  const canTranslate = Boolean(q.questions[0]?.byLang)
  const title = q.phase === 'done' ? (q.won ? `${q.players.join(' and ')} win!` : 'Not quite 200 this time') : `${q.players[q.player]}'s turn`
  return (
    <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 py-5 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-4 border-bark bg-mustard px-4 py-2">
        <div>
          <h1 className="text-3xl font-extrabold">{title}</h1>
          {canTranslate && (
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Display language">
              {LANGS.map((l) => (
                <Btn key={l.id} look={lang === l.id ? 'yes' : 'plain'} aria-pressed={lang === l.id}
                  onClick={() => dispatch({ type: 'SET_LANG', lang: l.id })}>
                  {l.label}
                </Btn>
              ))}
            </div>
          )}
        </div>
        <div className="text-right"><div className="font-bold">Total on your sheet</div><div className="text-4xl font-extrabold tabular-nums">{quickTotal(q, true)}<span className="text-xl"> / {QUICK_TARGET}</span></div></div>
      </div>
      {q.phase === 'intro' && (
        <>
          <p className="text-xl">{q.player ? `Bring ${q.players[1]} back. The TV no longer shows ${q.players[0]}'s answers.` : `Send ${q.players[1]} out of earshot.`} The {q.player ? 25 : 20}-second clock starts with the button, so be ready to read.</p>
          <p className="my-5 text-2xl">First question: <b>{quickSurvey(q, 0).question}</b></p>
          <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'Q_START' })}>Start the clock</Btn>
        </>
      )}
      {q.phase === 'run' && <Running q={q} dispatch={dispatch} fx={state.fx.type} />}
      {['review', 'reveal', 'done'].includes(q.phase) && <Rulings key={q.player} q={q} dispatch={dispatch} code={code} ai={ai} />}
      </div>
      <TvPreview state={state} />
    </div>
  )
}
