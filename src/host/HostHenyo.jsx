import { useCallback, useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import { toWord } from '../data/henyoWords.js'
import { allPlayed, henyoRanking, MAX_PAIRS, nextPair, wordsLeft } from '../game/henyo.js'
import { AiWords } from './AiWords.jsx'
import { markUsedIds } from './history.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock, NumberField } from './ui.jsx'

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const box = 'min-w-0 border-2 border-bark bg-white px-2 py-1 text-base font-bold placeholder:font-medium placeholder:text-bark/60'
const secs = (ms) => `${(ms / 1000).toFixed(2)}s`

function Word({ h }) {
  return (
    <div className="border-4 border-bark bg-bottle px-5 py-4 text-chalk">
      <p className="text-sm font-extrabold text-[#ffd36b]">{h.phase === 'ready' ? 'Next word (not on the TV yet)' : h.hidden ? 'Hidden on the TV' : 'On the TV now'}</p>
      <p className="text-4xl leading-tight font-extrabold break-words">{h.word?.text}</p>
      <p className="font-bold">{h.word?.category}</p>
    </div>
  )
}

function Ready({ h, dispatch }) {
  const p = h.pairs[h.turn]
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-extrabold">{p.guesser} guesses, {p.teller} answers</h2>
      <p>Check that <b>{p.guesser}</b> is facing away from the TV. The word appears when you press Start.</p>
      <Word h={h} />
      <Btn key={h.turn} autoFocus look="main" big onClick={() => dispatch({ type: 'W_START' })}>▶ Start {h.seconds} seconds</Btn>
      <div className="flex flex-wrap items-center gap-2 border-t-2 border-bark/20 pt-3">
        <Btn onClick={() => dispatch({ type: 'W_SWAP' })}>Different word</Btn>
        <Btn onClick={() => dispatch({ type: 'W_EDIT_PAIR', pair: h.turn, guesser: p.teller, teller: p.guesser })}>Swap roles</Btn>
        <label className="flex items-center gap-2 font-bold">Seconds <NumberField className="w-20" min={5} max={600} value={h.seconds} onCommit={(seconds) => dispatch({ type: 'W_SET_SECONDS', seconds })} /></label>
      </div>
    </div>
  )
}

function Playing({ h, dispatch, onExpire }) {
  const got = h.log.filter((w) => w.got).length
  const act = (type) => dispatch({ type })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-extrabold">{h.pairs[h.turn].guesser} is guessing{h.mode === 'many' && `: ${got} so far`}</h2>
        <HostClock clock={h.clock} dispatch={dispatch} onExpire={onExpire} />
      </div>
      <Word h={h} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Btn look="yes" big className="py-6! text-3xl!" onClick={() => act('W_RIGHT')}>✓ Guessed<span className="block text-base">Key G</span></Btn>
        <Btn look="main" big className="py-6! text-3xl!" onClick={() => act('W_SKIP')}>✕ Skipped<span className="block text-base">Key S</span></Btn>
      </div>
      <p>{h.mode === 'many' ? 'Both move to the next word. Only guessed words count.' : 'Both end the turn. The time is saved only when it is guessed.'}</p>
      <div className="flex flex-wrap gap-2 border-t-2 border-bark/20 pt-3">
        <Btn onClick={() => act('W_SWAP')}>Different word (doesn&rsquo;t count)</Btn>
        <Btn onClick={() => dispatch({ type: 'W_ADD_TIME', seconds: 10 })}>+10 seconds</Btn>
        <Btn onClick={() => dispatch({ type: 'W_ADD_TIME', seconds: -10 })}>−10 seconds</Btn>
        <Btn aria-pressed={h.hidden} onClick={() => act('W_HIDE')}>{h.hidden ? 'Show word on TV' : 'Hide word on TV'}</Btn>
        <Btn onClick={() => act('W_STOP')}>End turn now</Btn>
      </div>
    </div>
  )
}

function Done({ h, dispatch }) {
  const p = h.pairs[h.turn]
  const got = h.log.filter((w) => w.got).length
  const last = allPlayed(h)
  const next = h.pairs[nextPair(h)]
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-extrabold">
        {p.guesser} &amp; {p.teller}: {h.mode === 'many' ? `${got} ${got === 1 ? 'word' : 'words'}` : got ? `guessed in ${secs(h.log[0].ms)}` : 'not guessed'}
      </h2>
      <p>Tap a result to correct it.</p>
      <ul className="max-h-80 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk">
        {h.log.map((w, index) => (
          <li key={index} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <b className="min-w-0 flex-1 truncate text-lg">{w.text}</b>
            {h.mode === 'one' && w.got && (
              <label className="flex items-center gap-1 text-sm font-bold">Seconds <NumberField className="w-16" max={600} value={Math.round(w.ms / 1000)} onCommit={(s) => dispatch({ type: 'W_SET_TIME', index, ms: s * 1000 })} /></label>
            )}
            <Btn look={w.got ? 'yes' : 'plain'} aria-pressed={w.got} onClick={() => dispatch({ type: 'W_FLIP', index })}>{w.got ? '✓ Guessed' : w.how === 'time' ? '✕ Time ran out' : '✕ Not guessed'}</Btn>
          </li>
        ))}
      </ul>
      {last ? <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'W_FINISH' })}>Show the winner</Btn>
        : <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'W_NEXT' })}>Next: {next.guesser} &amp; {next.teller}</Btn>}
      <div className="flex flex-wrap gap-2 border-t-2 border-bark/20 pt-3">
        <Btn onClick={() => dispatch({ type: 'W_REDO' })}>Play this turn again</Btn>
        {last ? <Btn onClick={() => dispatch({ type: 'W_NEXT' })}>One more turn</Btn>
          : <Btn onClick={() => dispatch({ type: 'W_FINISH' })}>End the game now</Btn>}
      </div>
    </div>
  )
}

function AddWords({ h, dispatch, code, ai }) {
  const [text, setText] = useState('')
  const [topic, setTopic] = useState('')
  const word = toWord(text, 'Host’s pick')
  const use = () => { dispatch({ type: 'W_SET_WORD', word }); setText('') }
  return (
    <details className="border-4 border-bark bg-white p-4">
      <summary className="font-extrabold">Words: {wordsLeft(h)} left</summary>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (word.id && h.phase !== 'done' && h.phase !== 'over') use() }}>
        <input className={`${box} flex-1`} maxLength={40} placeholder="Type your own word" aria-label="Your own word" value={text} onChange={(e) => setText(e.target.value)} />
        <Btn type="submit" disabled={!word.id || h.phase === 'done' || h.phase === 'over'}>Use it now</Btn>
        <Btn disabled={!word.id} onClick={() => { dispatch({ type: 'W_ADD_WORDS', words: [word] }); setText('') }}>Use it next</Btn>
      </form>
      <div className="mt-4 border-t-2 border-bark/20 pt-3">
        <AiWords category={topic} onCategory={setTopic} avoid={h.words.map((w) => w.text)} code={code} enabled={ai}
          onWords={(words) => dispatch({ type: 'W_ADD_WORDS', words: words.map((w) => toWord(w, topic.trim())) })} />
      </div>
    </details>
  )
}

function Standings({ h, dispatch }) {
  const [editing, setEditing] = useState(false)
  const canPick = h.phase === 'ready' && !editing
  const rows = editing ? h.pairs.map((_, i) => ({ i })) : henyoRanking(h)
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">Pairs</h2>
        <div className="flex gap-2">
          {editing && h.pairs.length < MAX_PAIRS && <Btn onClick={() => dispatch({ type: 'W_ADD_PAIR', pair: {} })}>Add a pair</Btn>}
          <Btn aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit pairs'}</Btn>
        </div>
      </div>
      {canPick && <p className="mb-2 text-sm">Tap a pair to let them play next.</p>}
      <ol className="divide-y-2 divide-bark/20 border-4 border-bark bg-white">
        {rows.map((r) => {
          const p = h.pairs[r.i]
          const { hex, ink } = paint(p.color)
          if (editing) {
            const save = (patch) => dispatch({ type: 'W_EDIT_PAIR', pair: r.i, guesser: p.guesser, teller: p.teller, ...patch })
            return (
              <li key={r.i} className="flex items-center gap-2 p-2">
                <span className="h-7 w-3 shrink-0" style={{ background: hex }} />
                <input key={`g${p.guesser}`} className={`${box} flex-1`} maxLength={16} aria-label={`Guesser of pair ${r.i + 1}`} defaultValue={p.guesser} onBlur={(e) => save({ guesser: e.target.value })} />
                <input key={`t${p.teller}`} className={`${box} flex-1`} maxLength={16} aria-label={`Teller of pair ${r.i + 1}`} defaultValue={p.teller} onBlur={(e) => save({ teller: e.target.value })} />
                {h.phase === 'ready' && h.pairs.length > 1 && <button type="button" className="text-sm font-bold underline" aria-label={`Remove ${p.guesser} and ${p.teller}`} onClick={() => dispatch({ type: 'W_REMOVE_PAIR', pair: r.i })}>Remove</button>}
              </li>
            )
          }
          const result = h.phase === 'play' && r.i === h.turn ? 'Playing now' : !r.played ? 'Waiting' : h.mode === 'many' ? `${r.score}` : r.score ? `${h.rounds > 1 ? `${r.score} in ` : ''}${secs(r.ms)}` : 'Not guessed'
          return (
            <li key={r.i}>
              <button type="button" disabled={!canPick} aria-pressed={r.i === h.turn} onClick={() => dispatch({ type: 'W_PICK_PAIR', pair: r.i })}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left ${r.i === h.turn && h.phase !== 'over' ? 'bg-mustard' : canPick ? 'hover:bg-chalk' : ''}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center font-extrabold" style={{ background: hex, color: ink }}>{r.played ? r.place : '–'}</span>
                <span className="min-w-0 flex-1 truncate font-bold">{p.guesser} &amp; {p.teller}</span>
                <span className="font-extrabold tabular-nums">{result}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function HostHenyo({ state, dispatch, code, ai, onReplay }) {
  const h = state.henyo
  const { phase, log, word } = h

  // Words count as played once the players have seen them.
  const id = phase === 'play' ? word?.id : null
  useEffect(() => { if (id) markUsedIds('henyo', [id]) }, [id])

  useEffect(() => {
    if (phase !== 'play') return
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing()) return
      const k = e.key.toLowerCase()
      if (k === 'g') dispatch({ type: 'W_RIGHT' })
      else if (k === 's') dispatch({ type: 'W_SKIP' })
      else if (k === 'p') dispatch({ type: h.clock.since === null ? 'RESUME' : 'PAUSE' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, h.clock, dispatch])
  const expire = useCallback(() => dispatch({ type: 'W_EXPIRE' }), [dispatch])

  const best = henyoRanking(h).filter((r) => r.place === 1 && r.score > 0).map((r) => `${h.pairs[r.i].guesser} & ${h.pairs[r.i].teller}`)
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <section className="border-4 border-bark bg-white p-5">
          {phase === 'ready' && <Ready h={h} dispatch={dispatch} />}
          {phase === 'play' && <Playing h={h} dispatch={dispatch} onExpire={expire} />}
          {phase === 'done' && <Done key={`${h.turn}-${log.length}`} h={h} dispatch={dispatch} />}
          {phase === 'over' && (
            <div className="space-y-4">
              <h2 className="text-3xl font-extrabold">{best.length ? `${best.join(', ')} ${best.length > 1 ? 'tie' : 'win'}!` : 'Nobody guessed a word'}</h2>
              <div className="flex flex-wrap gap-3">
                <Btn look="main" big onClick={() => onReplay(h.config && { ...h.config, pairs: h.pairs.map(({ guesser, teller }) => ({ guesser, teller })) })}>Play again</Btn>
                <Btn big onClick={() => dispatch({ type: 'W_NEXT' })}>One more turn</Btn>
                <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to games</Btn>
              </div>
            </div>
          )}
        </section>
        {phase !== 'over' && <AddWords h={h} dispatch={dispatch} code={code} ai={ai} />}
      </div>
      <div className="min-w-0 space-y-5">
        <TvPreview state={state} />
        <Standings h={h} dispatch={dispatch} />
      </div>
    </div>
  )
}
