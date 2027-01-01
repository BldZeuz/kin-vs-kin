import { useEffect, useState } from 'react'
import { useStayAwake } from '../buzz/useBuzzer.js'
import { Ball, BingoCard, PatternGrid } from '../components/BingoBits.jsx'
import { callName, cardLabel, NAME_LENGTH, patternNames, patternOf, TOP } from '../game/bingo.js'
import { useBingoPhone, useMarks } from './useBingoPhone.js'

const page = 'mx-auto flex min-h-dvh max-w-lg flex-col px-4 py-5'
const field = 'mt-1 w-full border-4 border-bark bg-white px-4 py-3 text-3xl font-bold'
const main = 'w-full border-4 border-bark bg-tomato py-4 text-2xl font-extrabold text-chalk disabled:opacity-50'

function CodeForm({ onCode, wrong }) {
  const [value, setValue] = useState('')
  return (
    <form className={`${page} justify-center`} onSubmit={(e) => { e.preventDefault(); if (value.trim()) onCode(value.trim().toUpperCase()) }}>
      <h1 className="font-sign text-5xl text-tomato">Bingo</h1>
      <label className="mt-6 block text-xl font-bold">Code shown on the TV
        <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={5} autoComplete="off" autoCapitalize="characters" className={`${field} tracking-widest uppercase`} />
      </label>
      {wrong && <p className="mt-3 text-lg font-bold text-tomato" role="alert">That code did not work. Check the TV and try again.</p>}
      <button className={`mt-6 ${main}`}>Join</button>
    </form>
  )
}

function Message({ title, children }) {
  return (
    <main className={`${page} justify-center text-center`}>
      <h1 className="font-sign text-5xl text-tomato">Bingo</h1>
      <p className="mt-6 text-3xl leading-tight font-extrabold text-balance" role="status">{title}</p>
      {children && <p className="mt-3 text-xl">{children}</p>}
    </main>
  )
}

function NameForm({ view, onName, current = '', onCancel }) {
  const [value, setValue] = useState(current)
  const [sent, setSent] = useState(false)
  useEffect(() => {
    if (!sent) return
    const id = setTimeout(() => setSent(false), 3000)
    return () => clearTimeout(id)
  }, [sent])
  const many = view.players.length
  return (
    <form className={`${page} justify-center`} onSubmit={(e) => { e.preventDefault(); if (value.trim() && !sent) { setSent(true); onName(value.trim()) } }}>
      <h1 className="font-sign text-5xl text-tomato">Bingo</h1>
      <label className="mt-6 block text-xl font-bold">Your name
        <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} maxLength={NAME_LENGTH} autoComplete="given-name" className={field} />
      </label>
      <button disabled={!value.trim() || sent} className={`mt-5 ${main}`}>{sent ? 'One moment...' : onCancel ? 'Save my name' : 'Get my card'}</button>
      {onCancel ? <button type="button" onClick={onCancel} className="mt-4 py-2 text-lg font-bold underline">Cancel</button>
        : <p className="mt-4 text-center text-lg">{many ? `${many} of ${view.maxPlayers} already in` : 'You are the first one here!'}</p>}
    </form>
  )
}

function Play({ view, me, hostOnline, say }) {
  const [marks, toggle] = useMarks(`${view.seed}-${view.round}`)
  const [tip, setTip] = useState(null)
  const [wait, setWait] = useState(false)
  const [naming, setNaming] = useState(false)
  const [seenMiss, setSeenMiss] = useState(view.miss?.count ?? 0)
  const { called, winners, phase } = view
  const mine = winners.filter((w) => w.id === me.id)
  const miss = view.miss?.id === me.id && view.miss.count !== seenMiss
  const last = called.at(-1)
  const myTurn = view.turn?.id === me.id
  const [sent, setSent] = useState(null) // the last Roll or Change press, until the game answers

  useEffect(() => { if (last) setTip(null) }, [last])
  useEffect(() => {
    if (!sent) return
    const id = setTimeout(() => setSent(null), 1200)
    return () => clearTimeout(id)
  }, [sent])
  const canRoll = myTurn && phase === 'play' && !view.rolling && called.length < TOP
  useEffect(() => { if (canRoll) navigator.vibrate?.(120) }, [canRoll])
  useEffect(() => { if (mine.length) navigator.vibrate?.([100, 60, 100, 60, 300]) }, [mine.length])
  useEffect(() => {
    if (!wait) return
    const id = setTimeout(() => setWait(false), 2500)
    return () => clearTimeout(id)
  }, [wait])

  if (naming && phase === 'join') return <NameForm view={view} current={me.name} onName={(name) => { say({ type: 'name', name }); setNaming(false) }} onCancel={() => setNaming(false)} />

  const tap = (n) => {
    if (marks.includes(n) || called.includes(n)) { setTip(null); toggle(n) }
    else setTip(phase === 'join' ? 'The game has not started yet.' : `${callName(n)} has not been called.`)
  }
  const press = (type) => { setTip(null); setSent(type); say({ type }) }
  const claim = () => { setSeenMiss(view.miss?.count ?? 0); setTip(null); setWait(true); say({ type: 'claim' }) }
  const marked = me.auto ? called : marks.filter((n) => called.includes(n))
  const playing = phase !== 'join'
  const status = !hostOnline ? 'Waiting for the host...'
    : mine.length ? `You won with ${patternNames(mine.flatMap((w) => w.patterns).filter((id, i, all) => all.indexOf(id) === i))}! Show everyone your card.`
      : phase === 'win' ? `${winners.map((w) => w.name).join(', ')} got a bingo!`
        : tip ?? (miss ? 'Not a bingo yet. Keep going!'
          : phase === 'join' ? `You’re in! ${me.cards.length > 1 ? 'These are your cards' : 'This is your card'}. Wait for the host to start.`
            : view.rolling ? myTurn ? 'You are rolling...' : view.turn ? `${view.turn.name} is rolling...` : 'Rolling the next number...' : !last ? 'Get ready for the first number.' : me.auto ? 'Your numbers are marked for you.' : 'Tap the numbers you have.')
  return (
    <main className={`${page} ${view.turn ? 'pb-32' : 'pb-28'} ${playing ? 'pt-3!' : ''} ${mine.length ? 'bg-mustard' : ''}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="min-w-0 truncate font-sign text-3xl">{me.name}</h1>
        {playing ? me.cards.length === 1 && <b className="shrink-0 text-xl">Card {cardLabel(me.cards[0])}</b>
          : <button onClick={() => setNaming(true)} className="shrink-0 py-1 text-lg font-bold underline">Change name</button>}
      </div>
      {playing ? (
        <div className="mt-1 flex items-center gap-1.5">
          {view.rolling ? <Ball size={76} className="animate-heartbeat" /> : last && <Ball key={last} number={last} size={76} className="animate-pop" />}
          <div className="flex flex-1 gap-1">{(view.rolling ? called.slice(-3) : called.slice(-4, -1)).reverse().map((n) => <Ball key={n} number={n} size={42} />)}</div>
          {view.patterns.length === 1
            ? <div className="flex flex-col items-center text-sm leading-tight font-bold"><PatternGrid pattern={view.patterns[0]} size={46} />{patternOf(view.patterns[0]).name}</div>
            : <div role="img" aria-label={`Ways to win: ${patternNames(view.patterns)}`} className="flex max-w-[112px] flex-wrap justify-end gap-1">{view.patterns.map((id) => <PatternGrid key={id} pattern={id} size={34} />)}</div>}
        </div>
      ) : (
        <div className="mt-3 border-2 border-bark bg-white px-3 py-2">
          {view.patterns.length > 1 && <p className="mb-1.5 font-bold">Any one of these wins:</p>}
          <ul className="space-y-1.5">
            {view.patterns.map((id) => (
              <li key={id} className="flex items-center gap-3">
                <PatternGrid pattern={id} size={view.patterns.length > 1 ? 34 : 44} />
                <p className="leading-tight"><b className="text-lg">{patternOf(id).name}</b><br />{patternOf(id).hint}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="my-2 min-h-7 text-xl leading-tight font-extrabold text-balance" role="status">{status}</p>
      {view.canChange && (
        <button disabled={!hostOnline || sent !== null} onClick={() => press('change')} className="mb-3 w-full border-4 border-bark bg-white py-2 text-xl font-extrabold disabled:opacity-50">
          {me.cards.length > 1 ? 'Change my cards' : 'Change my card'}<span className="block text-sm font-bold">Locks when the first number rolls</span>
        </button>
      )}
      <div className={me.cards.length > 1 ? 'space-y-5' : ''}>
        {me.cards.map((no) => <BingoCard key={no} title={!playing || me.cards.length > 1 || view.lucky > 0} seed={view.seed} no={no} goal={playing ? view.lucky : 0} marked={marked} winning={mine.find((w) => w.card === no)?.cells} onTap={me.auto ? undefined : tap} />)}
      </div>
      {playing && (
        <div className="fixed inset-x-0 bottom-0 border-t-4 border-bark bg-chalk p-2">
          {view.turn && !myTurn && called.length < TOP && <p className="mb-1 truncate text-center text-lg leading-tight font-bold">{view.turn.name} {view.rolling ? 'is rolling' : 'rolls next'}</p>}
          <div className="mx-auto flex max-w-lg gap-2">
            {myTurn && called.length < TOP && <button disabled={!hostOnline || sent !== null || !canRoll} onClick={() => press('roll')} className="flex-1 border-4 border-bark bg-mustard py-2 font-sign text-3xl disabled:opacity-45">{view.rolling ? 'Rolling' : 'Roll!'}</button>}
            <button disabled={!hostOnline || wait || mine.length > 0 || !called.length} onClick={claim} className={`flex-1 border-4 border-bark bg-tomato py-2 font-sign text-chalk disabled:opacity-45 ${myTurn ? 'text-3xl' : 'text-4xl'}`}>Bingo!</button>
          </div>
        </div>
      )}
    </main>
  )
}

export default function BingoApp() {
  const { id, view, hostOnline, code, wrong, enter, say } = useBingoPhone()
  const b = view?.bingo
  const me = b?.players.find((p) => p.id === id)
  useStayAwake(Boolean(me))
  useEffect(() => { document.title = me ? `Bingo card ${me.cards.map(cardLabel).join(', ')}` : 'Bingo' }, [me])
  if (!code) return <CodeForm onCode={enter} wrong={wrong} />
  if (!id) return <Message title="Connecting..." />
  if (!b) return <Message title={hostOnline ? 'Bingo has not started yet' : 'Waiting for the host'}>Keep this page open. It will continue by itself.</Message>
  if (me) return <Play key={b.seed} view={b} me={me} hostOnline={hostOnline} say={say} />
  if (!hostOnline) return <Message title="Waiting for the host" />
  if (b.full) return <Message title="The game is full">All {b.maxPlayers} places are taken. Ask the host to add more.</Message>
  if (!b.open) return <Message title="Joining is closed">Ask the host to let you in. Keep this page open.</Message>
  return <NameForm view={b} onName={(name) => say({ type: 'name', name })} />
}
