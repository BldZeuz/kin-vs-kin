import { useCallback, useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'
import { champions, contestantsOf, countsToPercents, currentPayout, currentQuestion, isLastTurn, MILLIONAIRE_LANGS, pickFiftyEliminations, questionInLang, safePayout, simulateAudience, totalBackups, turnOf, usable } from '../game/millionaire.js'
import { drawFor, markUsed } from './climbDeck.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock, NumberField, QuestionFields } from './ui.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const onControl = () => Boolean(document.activeElement?.closest('button, a, summary'))

// Counts raised hands, or lets a small group fake a crowd.
function AskTheBlock({ m, q, dispatch, close }) {
  const [counts, setCounts] = useState([0, 0, 0, 0])
  const send = (percents) => { dispatch({ type: 'M_AUDIENCE_SET', percents }); close() }
  const bump = (i, by) => setCounts((c) => c.map((n, k) => (k === i ? Math.max(0, n + by) : n)))
  return (
    <div className="mt-3 border-4 border-bark bg-chalk p-4">
      <p className="text-lg font-bold">Read out each answer and count the hands.</p>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LETTERS.map((letter, i) => {
          const out = m.eliminated.includes(i)
          return (
            <div key={letter} className={`flex items-center justify-between border-2 border-bark bg-white p-1.5 ${out ? 'opacity-40' : ''}`}>
              <Btn disabled={out || !counts[i]} aria-label={`One fewer for ${letter}`} onClick={() => bump(i, -1)}>−</Btn>
              <span className="text-xl font-extrabold tabular-nums">{letter}: {counts[i]}</span>
              <Btn disabled={out} aria-label={`One more for ${letter}`} onClick={() => bump(i, 1)}>+</Btn>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Btn look="yes" disabled={counts.every((n) => !n)} onClick={() => send(countsToPercents(counts, m.eliminated))}>Show the vote on TV</Btn>
        <Btn onClick={close}>Cancel</Btn>
        <span className="ml-auto">Too few people?</span>
        <Btn onClick={() => send(simulateAudience(q.correct, m.eliminated, q.level, 'helpful'))}>Pretend crowd</Btn>
        <Btn onClick={() => send(simulateAudience(q.correct, m.eliminated, q.level, 'chaotic'))}>Unreliable crowd</Btn>
      </div>
    </div>
  )
}

function Lifelines({ m, q, dispatch }) {
  const [asking, setAsking] = useState(false)
  const open = (m.phase === 'question' || m.phase === 'locked') && m.shownOptions === 4
  const tools = [
    ['fifty', '50:50', open, () => dispatch({ type: 'M_FIFTY', indices: pickFiftyEliminations(q.correct) })],
    ['phone', 'Call a Neighbor', open, () => dispatch({ type: 'M_PHONE_START' })],
    ['audience', 'Ask the Block', open, () => setAsking((x) => !x)],
    ['switchQ', 'Switch', open && totalBackups(m) > 0, () => dispatch({ type: 'M_SWITCH_QUESTION', consumeLifeline: true })],
  ].filter(([key]) => m.lifelines[key].enabled)
  if (!tools.length) return null
  return (
    <section className="mt-5" aria-label="Lifelines">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tools.map(([key, label, ok, use]) => (
          <div key={key}>
            <Btn className="w-full py-3 text-lg" disabled={!ok || !usable(m, key)} onClick={use}>{label}</Btn>
            {m.lifelines[key].used && <button type="button" className="mt-1 w-full text-sm underline" onClick={() => dispatch({ type: 'M_TOGGLE_LIFELINE', key })}>Used. Give it back</button>}
          </div>
        ))}
      </div>
      {asking && open && usable(m, 'audience') && <AskTheBlock m={m} q={q} dispatch={dispatch} close={() => setAsking(false)} />}
    </section>
  )
}

function EditQuestion({ q, dispatch }) {
  const [draft, setDraft] = useState({ question: q.question, options: q.options, correct: q.correct, note: q.note ?? '' })
  return (
    <div>
      <h3 className="mb-2 text-lg font-bold">This question</h3>
      <QuestionFields draft={draft} onChange={setDraft} name="live-right" />
      <Btn className="mt-2" look="yes" onClick={() => dispatch({ type: 'M_EDIT_QUESTION', patch: draft })}>Save changes</Btn>
    </div>
  )
}

function Corrections({ m, q, editKey, dispatch }) {
  return (
    <details className="mt-5 border-4 border-bark bg-white px-4 py-3">
      <summary className="text-xl font-bold">Fix something</summary>
      <div className="mt-4 space-y-6">
        <div className="flex flex-wrap gap-2">
          {['intro', 'question', 'locked'].includes(m.phase) && <Btn disabled={!totalBackups(m)} onClick={() => dispatch({ type: 'M_SWITCH_QUESTION' })}>Swap a bad question for free</Btn>}
          {['question', 'locked'].includes(m.phase) && <Btn onClick={() => dispatch({ type: 'M_FORCE_WRONG' })}>Rule it wrong</Btn>}
        </div>
        {m.phase !== 'over' && <EditQuestion key={editKey} q={q} dispatch={dispatch} />}
        <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">Time to answer</h3>
          {[0, 30, 45, 60].map((s) => <Btn key={s} look={m.turnSec === s ? 'yes' : 'plain'} aria-pressed={m.turnSec === s} onClick={() => dispatch({ type: 'M_SET_TIMER', seconds: s })}>{s ? `${s}s` : 'No limit'}</Btn>)}
        </div>
        <div>
          <h3 className="mb-2 text-lg font-bold">Questions and prizes</h3>
          <ol className="space-y-1.5">
            {m.ladder.map((r, i) => (
              <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto_auto] items-center gap-2 sm:grid-cols-[1.75rem_7rem_minmax(0,1fr)_auto_auto]">
                <span className="text-right font-extrabold tabular-nums">{i + 1}</span>
                <NumberField aria-label={`Amount for question ${i + 1}`} className="w-full text-right" value={r.amount} onCommit={(amount) => dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { amount } })} />
                <input aria-label={`Prize name for question ${i + 1}`} placeholder="Prize name" maxLength={22} className="min-w-0 border-2 border-bark px-2 py-1 font-bold max-sm:order-last max-sm:col-span-full placeholder:font-medium placeholder:text-bark/60" defaultValue={r.label} onBlur={(e) => { if (e.target.value.trim() !== r.label) dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { label: e.target.value } }) }} />
                <label className="flex items-center gap-1 font-bold"><input type="checkbox" className="h-5 w-5 accent-bottle" checked={r.safe} onChange={(e) => dispatch({ type: 'M_EDIT_RUNG', index: i, patch: { safe: e.target.checked } })} />Safe</label>
                <Btn disabled={i === m.rung && m.phase !== 'over'} aria-label={`Move to question ${i + 1}`} onClick={() => dispatch({ type: 'M_JUMP_RUNG', rung: i })}>Go</Btn>
              </li>
            )).reverse()}
          </ol>
        </div>
      </div>
    </details>
  )
}

function Answers({ m, q, dispatch }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {q.options.map((text, i) => {
        const gone = m.eliminated.includes(i)
        const right = i === q.correct
        return (
          <button key={i} type="button" aria-pressed={m.selected === i} disabled={i >= m.shownOptions || gone || m.phase === 'intro'} onClick={() => dispatch({ type: 'M_SELECT', index: i })}
            className={`flex items-stretch border-4 border-bark text-left text-xl font-extrabold disabled:cursor-not-allowed ${gone ? 'opacity-40' : ''} ${m.selected === i ? 'bg-mustard' : 'bg-white enabled:hover:bg-mustard/50'}`}>
            <span className={`flex w-12 shrink-0 items-center justify-center font-sign text-2xl ${right ? 'bg-bottle text-chalk' : 'bg-bark text-chalk'}`}>{LETTERS[i]}</span>
            <span className={`min-w-0 flex-1 px-3 py-2.5 leading-tight wrap-anywhere ${gone ? 'line-through' : ''}`}>{text}{right && <span className="block text-base font-bold text-bottle">Right answer</span>}{i >= m.shownOptions && m.phase !== 'intro' && <span className="block text-base font-medium">Not on the TV yet</span>}</span>
          </button>
        )
      })}
    </div>
  )
}

function Scores({ m }) {
  const best = isLastTurn(m) ? champions(m) : []
  return (
    <ol className="max-h-[28rem] divide-y-2 divide-bark/20 overflow-y-auto border-4 border-bark bg-white">
      {contestantsOf(m).map((p, i) => {
        const x = m.results?.[i]
        const { hex, ink } = paint(p.color)
        return (
          <li key={i} className={`flex items-center gap-3 pr-3 ${m.phase === 'standings' && best.includes(i) ? 'bg-mustard' : ''}`}>
            <span className="w-32 truncate px-3 py-1.5 font-extrabold" style={{ background: hex, color: ink }}>{p.name}</span>
            <span className="ml-auto font-extrabold">{x ? formatRung(x.payout, m.currency) : i === turnOf(m) ? 'Playing now' : 'Waiting'}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function HostMillionaire({ state, dispatch, onReplay }) {
  const m = state.millionaire
  const rawQ = currentQuestion(m)
  const lang = m.lang ?? 'en'
  const q = questionInLang(rawQ, lang)
  const people = contestantsOf(m)
  const money = (r) => formatRung(r, m.currency)
  const prize = money(m.ladder[m.rung])
  const playing = !['over', 'standings'].includes(m.phase)
  const calling = Boolean(m.phoneClock)
  const clock = m.phoneClock ?? m.clock
  const { hex, ink } = paint(m.player.color)
  const expire = useCallback(() => dispatch({ type: calling ? 'M_PHONE_TIMEUP' : 'M_TIMEUP' }), [dispatch, calling])
  const ended = m.phase === 'result' && m.lastOutcome === 'wrong'

  const shown = m.phase === 'question' && !q.id.startsWith('custom')
  useEffect(() => { if (shown) markUsed(q.id) }, [shown, q.id])

  const main = {
    intro: ['Show question', { type: 'M_SHOW_QUESTION' }],
    question: m.shownOptions < 4 && [`Show answer ${LETTERS[m.shownOptions]}`, { type: 'M_REVEAL_OPTION' }],
    locked: ['Reveal the answer', { type: 'M_REVEAL_RESULT' }],
    result: [ended ? `Finish ${m.player.name}’s turn` : m.rung + 2 === m.ladder.length ? 'On to the last question' : `On to question ${m.rung + 2}`, { type: 'M_NEXT' }],
    walked: [`Finish ${m.player.name}’s turn`, { type: 'M_NEXT' }],
    over: people.length > 1 && [isLastTurn(m) ? 'Show final standings' : 'Show standings', { type: 'M_STANDINGS' }],
  }[m.phase]
  const nextPlayer = () => {
    const seen = [...new Set([...(m.seen ?? []), ...m.questions.slice(0, m.rung + 1).map((x) => x.id)])]
    dispatch({ type: 'M_NEXT_PLAYER', seen, ...drawFor(m.turn + 1, m.ladder.length, m.config?.custom, seen) })
  }

  useEffect(() => {
    const onKey = (e) => {
      // A held Enter must not run through the next steps on its own.
      if (e.repeat && e.key === 'Enter' && !typing()) { e.preventDefault(); return }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing() || document.querySelector('dialog[open]')) return
      const i = 'abcd'.indexOf(e.key.toLowerCase())
      if (e.key.length === 1 && i >= 0) dispatch({ type: 'M_SELECT', index: i })
      else if (e.key === 'Enter' && main && !onControl()) { e.preventDefault(); dispatch(main[1]) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <div className="flex flex-wrap items-stretch border-4 border-bark bg-white">
        <div className="min-w-48 flex-1 px-4 py-2" style={{ background: hex, color: ink }}>
          <div className="truncate text-2xl font-extrabold">{m.player.name}</div>
          <div className="font-bold">{people.length > 1 && `Player ${turnOf(m) + 1} of ${people.length}. `}{playing ? `Question ${m.rung + 1} of ${m.ladder.length}` : 'Turn finished'}</div>
        </div>
        {[['If they walk away', money(playing && m.phase !== 'result' && m.phase !== 'walked' ? currentPayout(m) : m.payout)], ['If they get it wrong', money(safePayout(m))]].slice(0, playing ? 2 : 0).map(([label, value]) => (
          <div key={label} className="border-l-4 border-bark px-4 py-2"><div className="text-sm font-bold">{label}</div><div className="text-2xl font-extrabold tabular-nums">{value}</div></div>
        ))}
        {['intro', 'question', 'locked'].includes(m.phase) && <div className="flex items-center border-l-4 border-bark px-3"><Btn onClick={() => dispatch({ type: 'M_WALK' })}>Walk away</Btn></div>}
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <section className="border-4 border-bark bg-white p-5">
            {m.phase === 'over' && (
              <>
                <h1 className="text-3xl font-extrabold">{m.won ? `${m.player.name} wins the top prize: ${money(m.payout)}!` : `${m.player.name} takes home ${money(m.payout)}.`}</h1>
                <div className="mt-5 flex flex-wrap gap-3">
                  {main ? <Btn autoFocus look="main" big onClick={() => dispatch(main[1])}>{main[0]}</Btn> : <><Btn autoFocus look="main" big onClick={() => onReplay(m.config)}>Play again</Btn><Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn></>}
                </div>
              </>
            )}
            {m.phase === 'standings' && (
              <>
                <h1 className="mb-4 text-3xl font-extrabold">{isLastTurn(m) ? 'Final standings' : 'Standings so far'}</h1>
                <Scores m={m} />
                <div className="mt-5 flex flex-wrap gap-3">
                  {isLastTurn(m)
                    ? <><Btn autoFocus look="main" big onClick={() => onReplay(m.config)}>Play again</Btn><Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn></>
                    : <Btn autoFocus look="main" big onClick={nextPlayer}>{people[m.turn + 1].name}&rsquo;s turn</Btn>}
                </div>
              </>
            )}
            {playing && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 basis-80">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-lg font-bold">For {prize}{m.ladder[m.rung].safe && ', a safe amount'}{m.phase === 'intro' && '. The TV does not show the question yet.'}</p>
                      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Show in">
                        <span className="text-sm font-bold">Show in</span>
                        {MILLIONAIRE_LANGS.map((l) => (
                          <Btn key={l.id} look={lang === l.id ? 'yes' : 'plain'} aria-pressed={lang === l.id}
                            onClick={() => dispatch({ type: 'M_SET_LANG', lang: l.id })}>
                            {l.label}
                          </Btn>
                        ))}
                      </div>
                    </div>
                    <h1 className="mt-1 text-3xl leading-tight font-extrabold text-balance">{q.question}</h1>
                    {lang === 'tl' && !rawQ.tl && <p className="mt-1 text-sm font-bold text-bark/75">Custom question — shown as written.</p>}
                    {lang === 'tl' && rawQ.tl && <p className="mt-1 text-base font-bold text-bark/75">EN: {rawQ.question}</p>}
                    {q.note && <p className="mt-2">Only for you: {q.note}</p>}
                  </div>
                  {clock && (
                    <div className="space-y-2">
                      <p className="font-bold">{calling ? 'Call a Neighbor' : 'Time to answer'}</p>
                      <HostClock key={calling} clock={clock} dispatch={dispatch} onExpire={expire} />
                      <div className="flex gap-2"><Btn onClick={() => dispatch({ type: 'M_ADD_TIME', seconds: 15 })}>15 more seconds</Btn>{calling && <Btn look="yes" onClick={() => dispatch({ type: 'M_PHONE_END' })}>End the call</Btn>}</div>
                    </div>
                  )}
                </div>
                <Answers m={m} q={q} dispatch={dispatch} />
                {m.phase === 'question' && m.shownOptions === 4 && <p className="mt-4 text-lg" role="status">{clock?.left !== 0 ? 'Click the final answer, or press A, B, C or D.' : calling ? 'The call is over. End the call to go on.' : 'Time is up. Take a final answer, add time, or let them walk away.'}</p>}
                {m.phase === 'result' && <p className={`mt-4 border-4 border-bark px-4 py-2 text-xl font-extrabold text-chalk ${ended ? 'bg-tomato' : 'bg-bottle'}`} role="status">{ended ? `Wrong. ${m.player.name} leaves with ${money(m.payout)}.` : `Right! ${m.player.name} is up to ${prize}.`}</p>}
                {m.phase === 'walked' && <p className="mt-4 border-4 border-bark bg-mustard px-4 py-2 text-xl font-extrabold" role="status">{m.player.name} walks away with {money(m.payout)}.</p>}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {main && <Btn key={m.phase} autoFocus look="main" big onClick={() => dispatch(main[1])}>{main[0]}</Btn>}
                  {m.phase === 'intro' && <Btn big onClick={() => dispatch({ type: 'M_SHOW_QUESTION', showAll: false })}>Show answers one by one</Btn>}
                  {m.phase === 'question' && main && <Btn big onClick={() => dispatch({ type: 'M_REVEAL_OPTION', all: true })}>Show all answers</Btn>}
                  {m.phase === 'locked' && <Btn big onClick={() => dispatch({ type: 'M_UNSELECT' })}>Change the answer</Btn>}
                  {m.phase === 'walked' && !m.revealWalkAnswer && <Btn big onClick={() => dispatch({ type: 'M_REVEAL_WALK_ANSWER' })}>Show the right answer on TV</Btn>}
                </div>
                {['intro', 'question', 'locked'].includes(m.phase) && <Lifelines key={q.id} m={m} q={q} dispatch={dispatch} />}
              </>
            )}
          </section>
          {m.phase !== 'standings' && <Corrections m={m} q={q} editKey={`${rawQ.id}-${lang}-${q.question}-${q.correct}`} dispatch={dispatch} />}
        </div>
        <aside className="space-y-5">
          <TvPreview state={state} />
          {people.length > 1 && m.phase !== 'standings' && <Scores m={m} />}
        </aside>
      </div>
    </div>
  )
}
