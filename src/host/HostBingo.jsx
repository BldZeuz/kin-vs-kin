import { useEffect, useRef, useState } from 'react'
import { Ball, LETTER_COLORS } from '../components/BingoBits.jsx'
import { QrCode } from '../components/QrCode.jsx'
import { callName, cardLabel, isFull, LETTERS, marksItself, MAX_CARDS, mayRoll, NAME_LENGTH, patternNames, readyCard, roller, rollers, TOP, winnersNow } from '../game/bingo.js'
import { BingoLimits } from './BingoLimits.jsx'
import { newSeed } from './BingoSetup.jsx'
import { TvPreview } from './TvPreview.jsx'
import { Btn } from './ui.jsx'

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const onControl = () => Boolean(document.activeElement?.closest('button, a, summary'))

function NumberGrid({ b, dispatch }) {
  const live = b.phase === 'play' && !b.rolling
  return (
    <div className="space-y-1" role="group" aria-label="All numbers">
      {[...LETTERS].map((l, r) => (
        <div key={l} className="flex gap-1">
          <span className="grid w-9 shrink-0 place-items-center border-2 border-bark font-extrabold" style={{ background: LETTER_COLORS[r][0], color: LETTER_COLORS[r][1] }}>{l}</span>
          <div className="grid flex-1 grid-cols-8 sm:grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
            {Array.from({ length: 15 }, (_, i) => r * 15 + i + 1).map((number) => {
              const on = b.called.includes(number)
              return (
                <button key={number} type="button" aria-pressed={on} aria-label={`${callName(number)}${on ? ', called' : ''}`} disabled={!live && !on}
                  onClick={(e) => {
                    // After a tap, Space must call the next number, not press this one again.
                    if (e.detail) e.currentTarget.blur()
                    dispatch({ type: on ? 'B_UNCALL' : 'B_CALL', number })
                  }}
                  className={`border-2 border-bark py-1 font-bold tabular-nums disabled:opacity-40 ${on ? 'bg-mustard' : 'bg-white enabled:hover:bg-chalk'}`}>{number}</button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function Join({ b, links, pick, onPick, dispatch }) {
  const link = links[pick]
  return (
    <div>
      <h1 className="text-3xl font-extrabold">Guests scan the TV to join</h1>
      <div className="mt-4 flex flex-wrap items-center gap-5">
        {link && b.open && <QrCode text={`${link.url}#${link.code}`} label="Code for joining bingo" className="w-40 border-4 border-bark bg-white" />}
        <div className="min-w-0 flex-1 basis-64 text-lg">
          {!link ? <p className="font-bold">This computer is not on a network, so phones cannot reach it. Connect to Wi-Fi and reload this page.</p>
            : b.open ? <p>Or open <b className="break-all select-all">{link.url}</b> and type <b className="tracking-widest select-all">{link.code}</b>.</p>
              : <p className="font-bold">Joining is closed. The code is hidden on the TV.</p>}
          {links.length > 1 && <Btn className="mt-3" onClick={() => onPick((pick + 1) % links.length)}>Page does not open? Try another address</Btn>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Btn look="main" big disabled={!b.players.length} onClick={() => dispatch({ type: 'B_START' })}>Start with {b.players.length} {b.players.length === 1 ? 'player' : 'players'}</Btn>
        <OpenButton b={b} dispatch={dispatch} />
      </div>
      <p className="mt-3">Joining closes when you start. You can open it again for latecomers.</p>
    </div>
  )
}

const OpenButton = ({ b, dispatch }) => <Btn onClick={() => dispatch({ type: 'B_OPEN', open: !b.open })}>{b.open ? 'Close joining' : isFull(b) ? 'Open joining (full now)' : 'Open joining'}</Btn>

function NewRound({ dispatch }) {
  return (
    <>
      <Btn onClick={() => dispatch({ type: 'B_NEW_ROUND', seed: newSeed() })}>New round, new cards</Btn>
      <Btn onClick={() => dispatch({ type: 'B_NEW_ROUND', sameCards: true })}>New round, same cards</Btn>
    </>
  )
}

function Calling({ b, callNext, dispatch }) {
  const [asking, setAsking] = useState(false)
  const last = b.called.at(-1)
  const turn = roller(b)
  const ready = b.players.filter((p) => readyCard(b, p))
  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        {b.rolling ? <Ball size={120} className="animate-heartbeat" /> : last ? <Ball key={last} number={last} size={120} className="animate-pop" /> : null}
        <div>
          <Btn autoFocus look="main" big disabled={b.called.length >= TOP} onClick={callNext}>{b.rolling ? 'Rolling... show it now' : turn ? `Roll for ${turn.name}` : last ? 'Call the next number' : 'Call the first number'} · Space</Btn>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {b.rolling ? <Btn onClick={() => dispatch({ type: 'B_ROLL_CANCEL' })}>Cancel this roll</Btn> : last && <Btn onClick={() => dispatch({ type: 'B_UNCALL', number: last })}>Take back {callName(last)}</Btn>}
            <span className="font-bold">{b.called.length} of {TOP} called</span>
          </div>
          {turn && !b.rolling && <div className="mt-3 flex flex-wrap items-center gap-3" role="status"><span className="text-lg font-bold">Waiting for <b>{turn.name}</b> to roll.</span>{rollers(b).length > 1 && <Btn onClick={() => dispatch({ type: 'B_SKIP_TURN' })}>Skip {turn.name}</Btn>}</div>}
        </div>
      </div>
      {b.miss && <p className="mt-4 border-2 border-bark bg-chalk px-3 py-2 font-bold" role="status">{b.miss.name} called bingo, but the card is not complete.</p>}
      {ready.length > 0 && (
        <div className="mt-4 border-2 border-bark bg-mustard px-3 py-2">
          <p className="font-bold">Has a bingo but has not called it yet. Only you can see this.</p>
          <div className="mt-2 flex flex-wrap gap-2">{ready.map((p) => <Btn key={p.id} onClick={() => dispatch({ type: 'B_CLAIM', id: p.id })}>Call it for {p.name}</Btn>)}</div>
        </div>
      )}
      <h2 className="mt-6 mb-2 text-lg font-extrabold">Drawing from your own tambiolo? Tap the number. Tap it again to take it back.</h2>
      <NumberGrid b={b} dispatch={dispatch} />
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t-2 border-bark/20 pt-4">
        <OpenButton b={b} dispatch={dispatch} />
        {asking ? <><NewRound dispatch={dispatch} /><Btn onClick={() => setAsking(false)}>Keep this round</Btn></> : <Btn onClick={() => setAsking(true)}>End this round</Btn>}
      </div>
    </div>
  )
}

function Won({ b, dispatch }) {
  const now = winnersNow(b)
  const last = b.called.at(-1)
  const ready = b.players.filter((p) => readyCard(b, p) && !now.some((w) => w.id === p.id))
  return (
    <div>
      <h1 className="font-sign text-5xl text-tomato">Bingo!</h1>
      <ul className="mt-3 text-2xl font-extrabold">{now.map((w) => <li key={w.card}>{w.name}, card {cardLabel(w.card)}: {patternNames(w.patterns)}</li>)}</ul>
      <p className="mt-2 text-lg">The card is checked and correct, on number {b.called.length} ({callName(last)}).</p>
      {ready.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2"><b>Also has a bingo:</b>{ready.map((p) => <Btn key={p.id} onClick={() => dispatch({ type: 'B_CLAIM', id: p.id })}>Add {p.name}</Btn>)}</div>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Btn look="main" big disabled={b.called.length >= TOP} onClick={() => dispatch({ type: 'B_CONTINUE' })}>Keep playing for the next winner</Btn>
        <NewRound dispatch={dispatch} />
      </div>
      <div className="mt-3"><Btn onClick={() => dispatch({ type: 'B_UNCALL', number: last })}>{callName(last)} was a mistake: take it back</Btn></div>
    </div>
  )
}

function Players({ b, dispatch }) {
  const [editing, setEditing] = useState(null)
  return (
    <section>
      <h2 className="mb-2 text-xl font-extrabold">Players ({b.players.length} of {b.maxPlayers})</h2>
      {!b.players.length && <p className="border-4 border-bark bg-white p-3">Nobody has joined yet.</p>}
      {b.players.length > 0 && (
        <ul className="max-h-[32rem] divide-y-2 divide-bark/20 overflow-y-auto border-4 border-bark bg-white">
          {b.players.map((p) => {
            const open = editing === p.id
            const wins = b.winners.filter((w) => w.id === p.id)
            return (
              <li key={p.id} className="px-3 py-2">
                <button type="button" aria-expanded={open} onClick={() => setEditing(open ? null : p.id)} className="flex w-full items-baseline gap-2 text-left">
                  <b className="min-w-0 flex-1 truncate text-lg">{wins.length > 0 && '★ '}{p.name}</b>
                  {mayRoll(b, p) && <span className="shrink-0 bg-bottle px-1.5 text-sm font-bold text-chalk">Rolls</span>}
                  {marksItself(b, p) && <span className="shrink-0 bg-mustard px-1.5 text-sm font-bold">Auto-mark</span>}
                  <span className="shrink-0 font-bold tabular-nums">{p.cards.length > 1 ? 'Cards' : 'Card'} {p.cards.length > 3 ? `${cardLabel(p.cards[0])} +${p.cards.length - 1}` : p.cards.map(cardLabel).join(', ')}</span>
                </button>
                {open && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pb-1">
                    <input key={p.name} aria-label={`Name of ${p.name}`} maxLength={NAME_LENGTH} defaultValue={p.name} className="w-36 border-2 border-bark px-2 py-1 font-bold"
                      onBlur={(e) => e.target.value !== p.name && dispatch({ type: 'B_RENAME', id: p.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }} />
                    <span className="flex items-center gap-1">
                      <Btn aria-label="One card less" disabled={p.cards.length <= 1} onClick={() => dispatch({ type: 'B_CARDS', id: p.id, count: p.cards.length - 1 })}>−</Btn>
                      <span className="px-1 font-bold">{p.cards.length} {p.cards.length === 1 ? 'card' : 'cards'}</span>
                      <Btn aria-label="One more card" disabled={p.cards.length >= MAX_CARDS} onClick={() => dispatch({ type: 'B_CARDS', id: p.id, count: p.cards.length + 1 })}>+</Btn>
                    </span>
                    <label className="flex w-full items-center gap-2 font-bold">
                      <input type="checkbox" className="h-5 w-5 accent-bottle" checked={mayRoll(b, p)} onChange={(e) => dispatch({ type: 'B_MAY_ROLL', id: p.id, on: e.target.checked })} />
                      Let this player roll
                    </label>
                    <label className="flex w-full items-center gap-2 font-bold">
                      <input type="checkbox" className="h-5 w-5 accent-bottle" checked={marksItself(b, p)} onChange={(e) => dispatch({ type: 'B_AUTO_MARK', id: p.id, on: e.target.checked })} />
                      Mark this player&rsquo;s numbers automatically
                    </label>
                    <Btn onClick={() => dispatch({ type: 'B_NEW_CARDS', id: p.id })}>Different cards</Btn>
                    <Btn onClick={() => dispatch({ type: 'B_REMOVE', id: p.id })}>Remove player</Btn>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function HostBingo({ state, dispatch, info }) {
  const b = state.bingo
  const [pick, setPick] = useState(0)
  const lastCall = useRef(0)
  const links = (info?.buzzers ?? []).map((url) => ({ url: url.replace(/\/buzz$/, '/bingo'), code: info.buzzCode }))
  const { url, code } = links[pick] ?? {}
  useEffect(() => { if (url) dispatch({ type: 'B_LINK', link: { url, code } }) }, [url, code, dispatch])

  // After a reload the roll starts over, so a number never gets stuck.
  const { rolling } = b
  useEffect(() => {
    if (!rolling) return
    const id = setTimeout(() => dispatch({ type: 'B_LAND' }), rolling.ms)
    return () => clearTimeout(id)
  }, [rolling, dispatch])

  // A held key or a double click must not call two numbers.
  const callNext = () => {
    if (Date.now() - lastCall.current < 700) return
    lastCall.current = Date.now()
    if (b.rolling) return dispatch({ type: 'B_LAND' })
    const left = Array.from({ length: TOP }, (_, i) => i + 1).filter((n) => !b.called.includes(n))
    if (left.length) dispatch({ type: 'B_CALL', number: left[newSeed() % left.length] })
  }
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== ' ' || e.repeat || b.phase !== 'play' || typing() || onControl()) return
      e.preventDefault()
      callNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-5">
          <section className="border-4 border-bark bg-white p-5">
            {b.phase === 'join' ? <Join b={b} links={links} pick={pick} onPick={setPick} dispatch={dispatch} />
              : b.phase === 'win' ? <Won b={b} dispatch={dispatch} /> : <Calling b={b} callNext={callNext} dispatch={dispatch} />}
          </section>
          <details open={b.phase === 'join'} key={b.phase === 'join' ? 'join' : 'play'} className="border-4 border-bark bg-white px-5 py-3">
            <summary className="text-xl font-bold">Limits, patterns and suspense</summary>
            <div className="mt-4 mb-2"><BingoLimits value={b} onChange={(p) => dispatch({ type: 'B_LIMITS', ...p })} locked={b.phase !== 'join'} patternLocked={b.phase === 'win'} /></div>
          </details>
        </div>
        <aside className="space-y-5">
          <TvPreview state={state} />
          <Players b={b} dispatch={dispatch} />
        </aside>
      </div>
    </div>
  )
}
