import { useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import {
  dealChampions,
  dealContestants,
  dealIsLastTurn,
  dealTurn,
  expectedValue,
  formatMoney,
  formatRung,
  othersUnopened,
  prizeById,
  shuffleCases,
  suggestedOffer,
} from '../game/deal.js'
import { niceRound } from '../game/ladder.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, NumberField } from './ui.jsx'

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const onControl = () => Boolean(document.activeElement?.closest('button, a, summary'))

function Scores({ d }) {
  const best = dealIsLastTurn(d) ? dealChampions(d) : []
  return (
    <ol className="max-h-[28rem] divide-y-2 divide-bark/20 overflow-y-auto border-4 border-bark bg-white">
      {dealContestants(d).map((p, i) => {
        const x = d.results?.[i]
        const { hex, ink } = paint(p.color)
        return (
          <li key={i} className={`flex items-center gap-3 pr-3 ${d.phase === 'standings' && best.includes(i) ? 'bg-mustard' : ''}`}>
            <span className="w-32 truncate px-3 py-1.5 font-extrabold" style={{ background: hex, color: ink }}>{p.name}</span>
            <span className="ml-auto font-extrabold tabular-nums">
              {x ? formatRung(x.payout, d.currency) : i === dealTurn(d) ? 'Playing now' : 'Waiting'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function BankerPanel({ d, dispatch }) {
  const ev = expectedValue(d)
  const fair = suggestedOffer(d)
  const lowball = Math.max(1, niceRound(ev * 0.55))
  const generous = Math.max(1, niceRound(ev * 1.2))
  const [amount, setAmount] = useState(d.offer?.amount ?? fair)
  const [label, setLabel] = useState(d.offer?.label ?? '')
  const [note, setNote] = useState(d.offer?.note ?? '')
  const [swapOffered, setSwapOffered] = useState(Boolean(d.offer?.swapOffered))
  const [swapTarget, setSwapTarget] = useState(() => othersUnopened(d)[0]?.num ?? '')
  const remaining = othersUnopened(d)

  const send = () => dispatch({ type: 'D_SEND_OFFER', amount, label, note, swapOffered })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 border-2 border-bark bg-chalk p-3 sm:grid-cols-3">
        <div>
          <div className="text-xs font-bold uppercase">Cases left</div>
          <div className="text-2xl font-extrabold tabular-nums">{remaining.length + 1}</div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase">Average (EV)</div>
          <div className="text-2xl font-extrabold tabular-nums">{formatMoney(Math.round(ev), d.currency)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="text-xs font-bold uppercase">Suggested fair</div>
          <div className="text-2xl font-extrabold text-bottle tabular-nums">{formatMoney(fair, d.currency)}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => setAmount(lowball)}>Lowball ({formatMoney(lowball, d.currency)})</Btn>
        <Btn onClick={() => setAmount(fair)}>Fair ({formatMoney(fair, d.currency)})</Btn>
        <Btn onClick={() => setAmount(generous)}>Generous ({formatMoney(generous, d.currency)})</Btn>
        <Btn onClick={() => setAmount(Math.round(ev))}>Average ({formatMoney(Math.round(ev), d.currency)})</Btn>
      </div>

      <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
        <label className="text-sm font-bold">Offer amount
          <NumberField className="mt-1 w-full" min={0} value={amount} onCommit={setAmount} />
        </label>
        <label className="text-sm font-bold">Custom text / dare offer (optional)
          <input
            className="mt-1 w-full border-2 border-bark bg-white px-2.5 py-1 text-base font-bold placeholder:font-medium placeholder:text-bark/55"
            maxLength={36}
            placeholder="e.g. ₱200 + Choose Dinner"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
      </div>

      <label className="block text-sm font-bold">Banker message on TV (optional)
        <input
          className="mt-1 w-full border-2 border-bark bg-white px-2.5 py-1 text-base font-medium placeholder:text-bark/55"
          maxLength={90}
          placeholder="e.g. You know that case has ₱1 in it..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      <label className="flex items-center gap-2 font-bold">
        <input type="checkbox" className="h-5 w-5 accent-plum" checked={swapOffered} onChange={(e) => setSwapOffered(e.target.checked)} />
        <span>Also let the player swap their briefcase</span>
      </label>

      <div className="flex flex-wrap gap-3">
        <Btn look="main" big onClick={send}>
          {d.phase === 'offer' ? 'Update offer on TV' : 'Put offer on TV'}
        </Btn>
        {d.phase === 'banker_ring' && (
          <Btn big onClick={() => dispatch({ type: 'D_SKIP_BANKER' })}>Skip Banker</Btn>
        )}
      </div>

      {d.phase === 'offer' && (
        <div className="space-y-3 border-t-4 border-bark pt-4">
          <p className="text-lg font-extrabold">Player&rsquo;s decision:</p>
          <div className="flex flex-wrap gap-3">
            <Btn look="yes" big onClick={() => dispatch({ type: 'D_TAKE_DEAL' })}>DEAL! ({formatRung(d.offer, d.currency)})</Btn>
            <Btn look="main" big onClick={() => dispatch({ type: 'D_NO_DEAL' })}>NO DEAL</Btn>
          </div>
          {d.offer?.swapOffered && remaining.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-2 border-bark bg-chalk p-2.5">
              <span className="font-bold">Take swap for case:</span>
              <select
                className="border-2 border-bark bg-white px-2 py-1 font-bold"
                value={remaining.some((c) => c.num === Number(swapTarget)) ? Number(swapTarget) : remaining[0].num}
                onChange={(e) => setSwapTarget(Number(e.target.value))}
              >
                {remaining.map((c) => <option key={c.num} value={c.num}>#{c.num}</option>)}
              </select>
              <Btn
                onClick={() => dispatch({
                  type: 'D_ACCEPT_SWAP',
                  num: remaining.some((c) => c.num === Number(swapTarget)) ? Number(swapTarget) : remaining[0].num,
                })}
              >
                Confirm swap
              </Btn>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Overrides({ d, dispatch }) {
  const closed = d.cases.filter((c) => !c.opened)
  const [swapA, setSwapA] = useState(closed[0]?.num ?? 1)
  const [swapB, setSwapB] = useState(closed[1]?.num ?? 2)
  const [casePick, setCasePick] = useState(d.cases.find((c) => c.num !== d.playerCase)?.num ?? 1)
  const canSwap = closed.length >= 2 && Number(swapA) !== Number(swapB)
  const pickedCaseObj = d.cases.find((c) => c.num === Number(casePick))

  return (
    <details className="mt-5 border-4 border-bark bg-white px-4 py-3">
      <summary className="text-xl font-bold">Fix something &amp; Banker tricks</summary>
      <div className="mt-4 space-y-5">
        {closed.length >= 2 && (
          <div className="border-2 border-bark bg-chalk p-3">
            <p className="mb-2 text-sm font-bold">Secretly swap two unopened cases (TV never sees this!)</p>
            <div className="flex flex-wrap items-center gap-2">
              <select className="border-2 border-bark bg-white px-2 py-1 font-bold" value={swapA} onChange={(e) => setSwapA(Number(e.target.value))}>
                {closed.map((c) => <option key={c.num} value={c.num}>Case #{c.num}{c.num === d.playerCase ? ' (Yours)' : ''}</option>)}
              </select>
              <span className="font-bold">↔</span>
              <select className="border-2 border-bark bg-white px-2 py-1 font-bold" value={swapB} onChange={(e) => setSwapB(Number(e.target.value))}>
                {closed.map((c) => <option key={c.num} value={c.num}>Case #{c.num}{c.num === d.playerCase ? ' (Yours)' : ''}</option>)}
              </select>
              <Btn disabled={!canSwap} look="main" onClick={() => dispatch({ type: 'D_SECRET_SWAP', a: Number(swapA), b: Number(swapB) })}>
                Swap secretly
              </Btn>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-2 border-bark bg-chalk p-3">
          {d.phase === 'pick_open' && (
            <>
              <span className="text-sm font-bold">Cases left this round: {d.toOpen}</span>
              <Btn onClick={() => dispatch({ type: 'D_ADJUST_TO_OPEN', delta: -1 })}>−1</Btn>
              <Btn onClick={() => dispatch({ type: 'D_ADJUST_TO_OPEN', delta: 1 })}>+1</Btn>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select className="border-2 border-bark bg-white px-2 py-1 text-sm font-bold" value={casePick} onChange={(e) => setCasePick(Number(e.target.value))}>
              {d.cases.filter((c) => c.num !== d.playerCase).map((c) => (
                <option key={c.num} value={c.num}>#{c.num} ({c.opened ? 'open' : 'closed'})</option>
              ))}
            </select>
            {pickedCaseObj && (
              <Btn onClick={() => dispatch({ type: 'D_SET_CASE_STATE', num: pickedCaseObj.num, opened: !pickedCaseObj.opened })}>
                {pickedCaseObj.opened ? 'Re-close case' : 'Force open'}
              </Btn>
            )}
          </div>
        </div>

        <div className="border-2 border-bark bg-chalk p-3">
          <p className="mb-2 text-sm font-bold">Sound cues (TV speakers)</p>
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => dispatch({ type: 'D_CUE', sound: 'ring' })}>Ring phone</Btn>
            <Btn onClick={() => dispatch({ type: 'D_CUE', sound: 'caseLow' })}>Low hit</Btn>
            <Btn onClick={() => dispatch({ type: 'D_CUE', sound: 'caseHigh' })}>Big loss</Btn>
            <Btn onClick={() => dispatch({ type: 'D_CUE', sound: 'deal' })}>Deal</Btn>
            <Btn onClick={() => dispatch({ type: 'D_CUE', sound: 'nodeal' })}>No deal</Btn>
          </div>
        </div>

        <div className="border-2 border-bark bg-chalk p-3">
          <p className="mb-2 text-sm font-bold">Edit any prize amount or label live</p>
          <ol className="grid gap-1.5 sm:grid-cols-2">
            {d.board.map((p) => (
              <li key={p.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-1.5">
                <NumberField
                  aria-label={`Live prize ${p.id + 1} amount`}
                  className="w-full py-0.5 text-right text-sm"
                  value={p.amount}
                  onCommit={(amount) => dispatch({ type: 'D_EDIT_PRIZE', id: p.id, patch: { amount } })}
                />
                <input
                  key={`${p.id}-${p.label}`}
                  aria-label={`Live prize ${p.id + 1} label`}
                  placeholder="Label"
                  maxLength={22}
                  className="min-w-0 border-2 border-bark bg-white px-1.5 py-0.5 text-sm font-medium"
                  defaultValue={p.label}
                  onBlur={(e) => {
                    if (e.target.value.trim() !== p.label) {
                      dispatch({ type: 'D_EDIT_PRIZE', id: p.id, patch: { label: e.target.value } })
                    }
                  }}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </details>
  )
}

export function HostDeal({ state, dispatch, onReplay }) {
  const d = state.deal
  const [peek, setPeek] = useState(false)
  const people = dealContestants(d)
  const remaining = othersUnopened(d)
  const ev = expectedValue(d)
  const { hex, ink } = paint(d.player.color)
  const ownObj = d.playerCase !== null ? d.cases.find((c) => c.num === d.playerCase) : null
  const ownPrize = ownObj ? prizeById(d, ownObj.prizeId) : null

  const main = {
    pick_open: d.toOpen === 0 && ['Ring the Banker!', { type: 'D_RING_BANKER' }],
    reveal_own: [`Open Case #${d.playerCase}!`, { type: 'D_REVEAL_OWN' }],
    over: people.length > 1 && [dealIsLastTurn(d) ? 'Show final standings' : 'Show standings', { type: 'D_STANDINGS' }],
  }[d.phase]

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing() || document.querySelector('dialog[open]')) return
      if (e.key === 'Enter' && main && !onControl()) {
        e.preventDefault()
        dispatch(main[1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const clickCase = (c) => {
    if (d.phase === 'pick_own') {
      dispatch({ type: 'D_PICK_OWN', num: c.num })
      return
    }
    if (c.opened || c.num === d.playerCase) return
    if (d.phase === 'pick_open' && remaining.length <= 1) return
    if (d.twoStepReveal && d.selectedCase !== c.num) dispatch({ type: 'D_SELECT_CASE', num: c.num })
    else dispatch({ type: 'D_OPEN_CASE', num: c.num })
  }

  const nextPlayer = () => {
    dispatch({ type: 'D_NEXT_PLAYER', cases: shuffleCases(d.board, d.config?.rigged) })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-stretch border-4 border-bark bg-white">
        <div className="min-w-48 flex-1 px-4 py-2" style={{ background: hex, color: ink }}>
          <div className="truncate text-2xl font-extrabold">{d.player.name}</div>
          <div className="font-bold">
            {people.length > 1 && `Player ${dealTurn(d) + 1} of ${people.length}. `}
            {d.phase === 'pick_own' ? 'Pick their lucky case'
              : d.phase === 'pick_open' ? `Round ${d.round + 1} · Open ${d.toOpen} more`
                : d.phase === 'banker_ring' ? 'Banker calling'
                  : d.phase === 'offer' ? 'Offer on TV'
                    : d.phase === 'dealt_playout' ? `Deal locked: ${formatRung(d.payout, d.currency)}`
                      : d.phase === 'final_choice' ? 'Final 2 cases'
                        : d.phase === 'reveal_own' ? 'Reveal player case'
                          : 'Finished'}
          </div>
        </div>
        <div className="border-l-4 border-bark px-4 py-2">
          <div className="text-xs font-bold uppercase">Cases left</div>
          <div className="text-2xl font-extrabold tabular-nums">{d.cases.filter((c) => !c.opened).length}</div>
        </div>
        <div className="border-l-4 border-bark px-4 py-2">
          <div className="text-xs font-bold uppercase">Average</div>
          <div className="text-2xl font-extrabold tabular-nums">{formatMoney(Math.round(ev), d.currency)}</div>
        </div>
        <div className="flex items-center border-l-4 border-bark px-3">
          <Btn look={peek ? 'yes' : 'plain'} aria-pressed={peek} onClick={() => setPeek((x) => !x)}>
            {peek ? 'Peek: ON' : 'Peek: OFF'}
          </Btn>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <section className="border-4 border-bark bg-white p-5">
            {(d.phase === 'pick_own' || d.phase === 'pick_open' || d.phase === 'dealt_playout') && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl font-extrabold">
                    {d.phase === 'pick_own'
                      ? `Which briefcase does ${d.player.name} want to keep?`
                      : d.phase === 'dealt_playout'
                        ? `Deal locked at ${formatRung(d.payout, d.currency)}. Open more for fun or reveal #${d.playerCase}.`
                        : d.toOpen === 0
                          ? 'Round complete! Ready to ring the Banker.'
                          : `Open ${d.toOpen} more ${d.toOpen === 1 ? 'case' : 'cases'}.`}
                  </h1>
                  {d.phase === 'dealt_playout' && (
                    <Btn look="main" big onClick={() => dispatch({ type: 'D_REVEAL_OWN' })}>
                      Reveal Case #{d.playerCase}
                    </Btn>
                  )}
                </div>

                {d.selectedCase !== null && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 border-4 border-bark bg-mustard p-3">
                    <span className="mr-auto text-xl font-extrabold">Case #{d.selectedCase} spotlighted on TV</span>
                    <Btn look="main" big onClick={() => dispatch({ type: 'D_OPEN_CASE', num: d.selectedCase })}>
                      Open Case #{d.selectedCase}
                    </Btn>
                    <Btn onClick={() => dispatch({ type: 'D_UNSELECT_CASE' })}>Cancel</Btn>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {d.cases.map((c) => {
                    const isPlayer = c.num === d.playerCase
                    const isSel = c.num === d.selectedCase
                    const prize = prizeById(d, c.prizeId)
                    const lockedLast = d.phase === 'pick_open' && remaining.length <= 1 && !c.opened && !isPlayer
                    const disabled = c.opened || (isPlayer && d.phase !== 'pick_own') || lockedLast
                    return (
                      <button
                        key={c.num}
                        type="button"
                        disabled={disabled}
                        onClick={() => clickCase(c)}
                        className={`flex min-h-16 flex-col items-center justify-center border-2 border-bark px-1 py-1.5 text-center font-extrabold disabled:cursor-not-allowed ${
                          c.opened
                            ? 'bg-chalk text-bark/40'
                            : isPlayer
                              ? 'bg-plum text-[#ffd36b]'
                              : isSel
                                ? 'bg-mustard text-bark outline-3 outline-bark'
                                : 'bg-white hover:bg-mustard/50'
                        }`}
                      >
                        <span className="text-xl leading-none tabular-nums">#{c.num}</span>
                        {c.opened && <span className="mt-0.5 truncate text-xs">{formatRung(prize, d.currency)}</span>}
                        {!c.opened && isPlayer && <span className="mt-0.5 text-[11px] uppercase">Yours</span>}
                        {!c.opened && peek && <span className="mt-0.5 truncate text-[11px] font-bold text-tomato">{formatRung(prize, d.currency)}</span>}
                      </button>
                    )
                  })}
                </div>

                {d.phase === 'pick_open' && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {d.toOpen === 0 ? (
                      <>
                        <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'D_RING_BANKER' })}>Ring the Banker!</Btn>
                        <Btn big onClick={() => dispatch({ type: 'D_SKIP_BANKER' })}>Skip Banker</Btn>
                      </>
                    ) : (
                      <Btn onClick={() => dispatch({ type: 'D_RING_BANKER' })}>Ring Banker early</Btn>
                    )}
                  </div>
                )}
              </>
            )}

            {(d.phase === 'banker_ring' || d.phase === 'offer') && (
              <BankerPanel key={`${d.phase}-${d.round}`} d={d} dispatch={dispatch} />
            )}

            {d.phase === 'final_choice' && (
              <div>
                <h1 className="text-3xl font-extrabold">Final two briefcases!</h1>
                <p className="mt-1 text-lg">
                  Your case #{d.playerCase} vs. Case #{remaining[0]?.num}.
                  {peek && ownPrize && remaining[0] && (
                    <b className="ml-2 text-tomato">
                      (Peek: #{d.playerCase} = {formatRung(ownPrize, d.currency)}, #{remaining[0].num} = {formatRung(prizeById(d, remaining[0].prizeId), d.currency)})
                    </b>
                  )}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Btn look="yes" big onClick={() => dispatch({ type: 'D_KEEP_CASE' })}>Keep Case #{d.playerCase}</Btn>
                  <Btn look="main" big onClick={() => dispatch({ type: 'D_ACCEPT_SWAP', num: remaining[0]?.num })}>Swap for Case #{remaining[0]?.num}</Btn>
                  <Btn big onClick={() => dispatch({ type: 'D_RING_BANKER' })}>One last Banker offer</Btn>
                </div>
              </div>
            )}

            {d.phase === 'reveal_own' && (
              <div>
                <h1 className="text-3xl font-extrabold">Ready to open Case #{d.playerCase}?</h1>
                {peek && ownPrize && (
                  <p className="mt-1 font-bold text-tomato">(Peek: inside is {formatRung(ownPrize, d.currency)})</p>
                )}
                <div className="mt-5">
                  <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'D_REVEAL_OWN' })}>Open Case #{d.playerCase}!</Btn>
                </div>
              </div>
            )}

            {d.phase === 'over' && (
              <div>
                <h1 className="text-3xl font-extrabold">
                  {d.player.name} takes home {formatRung(d.payout, d.currency)}!
                </h1>
                {d.dealt && ownPrize && (
                  <p className="mt-2 text-xl font-bold">
                    Case #{d.playerCase} actually held {formatRung(ownPrize, d.currency)}.
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-3">
                  {main ? (
                    <Btn autoFocus look="main" big onClick={() => dispatch(main[1])}>{main[0]}</Btn>
                  ) : (
                    <>
                      <Btn autoFocus look="main" big onClick={() => onReplay(d.config)}>Play again</Btn>
                      <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn>
                    </>
                  )}
                </div>
              </div>
            )}

            {d.phase === 'standings' && (
              <div>
                <h1 className="mb-4 text-3xl font-extrabold">{dealIsLastTurn(d) ? 'Final standings' : 'Standings so far'}</h1>
                <Scores d={d} />
                <div className="mt-5 flex flex-wrap gap-3">
                  {dealIsLastTurn(d) ? (
                    <>
                      <Btn autoFocus look="main" big onClick={() => onReplay(d.config)}>Play again</Btn>
                      <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn>
                    </>
                  ) : (
                    <Btn autoFocus look="main" big onClick={nextPlayer}>{people[d.turn + 1].name}&rsquo;s turn</Btn>
                  )}
                </div>
              </div>
            )}
          </section>

          {d.phase !== 'standings' && <Overrides d={d} dispatch={dispatch} />}
        </div>

        <aside className="space-y-5">
          <TvPreview state={state} />
          {people.length > 1 && d.phase !== 'standings' && <Scores d={d} />}
          {d.offerHistory.length > 0 && (
            <section className="border-4 border-bark bg-white p-3">
              <h2 className="mb-1.5 text-sm font-extrabold uppercase">Offer history</h2>
              <ul className="space-y-1 text-sm font-bold">
                {d.offerHistory.map((h, i) => (
                  <li key={i} className="flex justify-between">
                    <span>Round {h.round}</span>
                    <span className="tabular-nums">{formatRung(h, d.currency)} — {h.taken === true ? 'DEAL' : h.taken === 'swap' ? 'SWAP' : 'No deal'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
