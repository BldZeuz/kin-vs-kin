import { useEffect, useRef, useState } from 'react'
import { paint } from '../components/palette.js'
import { allGroups, cleanWords, henyoDeck, loadWordEdits, saveWordEdits } from '../data/henyoWords.js'
import { COLORS, HENYO_MODES, MAX_PAIRS, MIN_PAIRS } from '../game/henyo.js'
import { AiWords } from './AiWords.jsx'
import { getUsed, resetGameHistory } from './history.js'
import { Btn, NumberField } from './ui.jsx'

const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const box = 'min-w-0 border-2 border-bark bg-white px-2 py-1 text-base font-bold placeholder:font-medium placeholder:text-bark/60'
const emptyPair = () => ({ guesser: '', teller: '' })
const defaults = () => ({
  mode: 'one',
  seconds: { one: 120, many: 60 },
  rounds: 1,
  showCategory: true,
  pairs: [emptyPair(), emptyPair()],
  groups: ['animals', 'things', 'person', 'body', 'food', 'place'],
})

function Pairs({ pairs, onChange }) {
  const list = useRef(null)
  const focusNew = useRef(false)
  useEffect(() => {
    if (!focusNew.current) return
    focusNew.current = false
    list.current.querySelector('li:last-child input')?.focus()
  }, [pairs.length])
  const edit = (i, patch) => onChange(pairs.map((p, n) => (n === i ? { ...p, ...patch } : p)))
  const add = () => { focusNew.current = true; onChange([...pairs, emptyPair()]) }
  const resize = (n) => onChange(Array.from({ length: n }, (_, i) => pairs[i] ?? emptyPair()))
  // Enter moves to the next name, and adds a pair after the last one.
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return
    e.preventDefault()
    const inputs = [...list.current.querySelectorAll('input')]
    const next = inputs[inputs.indexOf(e.target) + 1]
    if (next) next.focus()
    else if (pairs.length < MAX_PAIRS) add()
  }
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sign text-3xl">Who&rsquo;s playing?</h2>
        <label className="flex items-center gap-2 font-bold">Pairs <NumberField aria-label="Number of pairs" className="w-16" min={MIN_PAIRS} max={MAX_PAIRS} value={pairs.length} onCommit={resize} /></label>
      </div>
      <p className="mt-1">The guesser faces away from the TV. The teller only says oo, hindi or pwede.</p>
      <ol ref={list} className="mt-3 space-y-2" onKeyDown={onKeyDown}>
        {pairs.map((p, i) => {
          const { hex, ink } = paint(COLORS[i % COLORS.length])
          return (
            <li key={i} className="flex items-center gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center border-2 border-bark font-extrabold" style={{ background: hex, color: ink }}>{i + 1}</span>
              <input className={`${box} flex-1`} maxLength={16} placeholder="Guesser" aria-label={`Guesser of pair ${i + 1}`} value={p.guesser} onChange={(e) => edit(i, { guesser: e.target.value })} />
              <input className={`${box} flex-1`} maxLength={16} placeholder="Teller" aria-label={`Teller of pair ${i + 1}`} value={p.teller} onChange={(e) => edit(i, { teller: e.target.value })} />
              {pairs.length > MIN_PAIRS && <button type="button" className="px-1 font-bold underline" aria-label={`Remove pair ${i + 1}`} onClick={() => onChange(pairs.filter((_, n) => n !== i))}>Remove</button>}
            </li>
          )
        })}
      </ol>
      {pairs.length < MAX_PAIRS && <Btn className="mt-3" onClick={add}>Add a pair</Btn>}
    </section>
  )
}

// Words are edited as plain lines, so they can be pasted, fixed and deleted freely.
function GroupEditor({ group, code, ai, onSave, onReset, onDelete, onClose }) {
  const [name, setName] = useState(group.name)
  const [text, setText] = useState(group.words.join('\n'))
  const words = cleanWords(text.split('\n'))
  return (
    <div className="mt-4 border-4 border-bark bg-chalk p-4">
      {group.own ? (
        <label className="block font-bold">Category name
          <input autoFocus className={`${box} mt-1 block w-full`} maxLength={40} placeholder="For example, 90s cartoons" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      ) : <h3 className="text-xl font-extrabold">{group.name}</h3>}
      <div className="mt-3"><AiWords category={name} avoid={words} code={code} enabled={ai} onWords={(more) => setText((t) => [t.trim(), ...more].filter(Boolean).join('\n'))} /></div>
      <label className="mt-2 block font-bold">Words, one per line ({words.length})
        <textarea className={`${box} mt-1 block w-full font-medium!`} rows={10} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn look="yes" disabled={!words.length || !name.trim()} onClick={() => onSave({ ...group, name: name.trim(), words })}>Save words</Btn>
        <Btn onClick={onClose}>Cancel</Btn>
        {group.edited && <Btn onClick={onReset}>Back to the original words</Btn>}
        {group.own && onDelete && <Btn onClick={onDelete}>Delete category</Btn>}
      </div>
    </div>
  )
}

export function HenyoSetup({ dispatch, initialConfig, code, ai, back }) {
  const [cfg, setCfg] = useState(() => ({ ...defaults(), ...initialConfig }))
  const [edits, setEdits] = useState(loadWordEdits)
  const [editing, setEditing] = useState(null) // a group id, or 'new'
  const [used, setUsed] = useState(() => getUsed('henyo'))
  const [saveFailed, setSaveFailed] = useState(false)
  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  const groups = allGroups(edits)
  const chosen = groups.filter((g) => cfg.groups.includes(g.id))
  const { deck, fresh } = henyoDeck(chosen, used)
  const mode = HENYO_MODES.find((m) => m.id === cfg.mode)
  const seconds = cfg.seconds[cfg.mode]
  const editGroup = editing === 'new' ? { id: null, name: '', words: [], own: true } : groups.find((g) => g.id === editing)

  const keep = (next) => { setEdits(next); setSaveFailed(!saveWordEdits(next)); setEditing(null) }
  const saveGroup = (g) => {
    if (!g.own) return keep({ ...edits, edited: { ...edits.edited, [g.id]: g.words } })
    const id = g.id ?? `mine-${Date.now().toString(36)}`
    const mine = { id, name: g.name, words: g.words }
    keep({ ...edits, mine: g.id ? edits.mine.map((m) => (m.id === id ? mine : m)) : [...edits.mine, mine] })
    if (!g.id) patch({ groups: [...cfg.groups, id] })
  }
  const resetGroup = () => {
    const edited = { ...edits.edited }
    delete edited[editing]
    keep({ ...edits, edited })
  }
  const deleteGroup = () => {
    keep({ ...edits, mine: edits.mine.filter((m) => m.id !== editing) })
    patch({ groups: cfg.groups.filter((id) => id !== editing) })
  }
  const start = () => {
    dispatch({ type: 'START_HENYO', mode: cfg.mode, seconds, rounds: cfg.rounds, showCategory: cfg.showCategory, pairs: cfg.pairs, words: deck, config: cfg })
  }

  return (
    <div>
      <button type="button" className="font-bold underline" onClick={back}>Back</button>
      <h1 className="mt-2 font-sign text-5xl">Oo, Hindi, Pwede!</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <section className={panel}>
            <h2 className="font-sign text-3xl">How do you want to play?</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2" role="group" aria-label="Mode">
              {HENYO_MODES.map((m) => (
                <button key={m.id} type="button" aria-pressed={cfg.mode === m.id} onClick={() => patch({ mode: m.id })}
                  className={`border-4 border-bark p-3 text-left ${cfg.mode === m.id ? 'bg-mustard' : 'bg-white hover:bg-chalk'}`}>
                  <span className="block text-xl font-extrabold">{cfg.mode === m.id && '✓ '}{m.name}</span>
                  <span className="block">{m.about}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Time">
              <span className="font-bold">Time</span>
              {[30, 60, 90, 120, 180].map((s) => <Btn key={s} look={seconds === s ? 'yes' : 'plain'} aria-pressed={seconds === s} onClick={() => patch({ seconds: { ...cfg.seconds, [cfg.mode]: s } })}>{s}</Btn>)}
              <NumberField aria-label="Seconds" className="w-20" min={5} max={600} value={seconds} onCommit={(s) => patch({ seconds: { ...cfg.seconds, [cfg.mode]: s } })} />
              <span>seconds</span>
            </div>
            <label className="mt-3 flex items-center gap-2 font-bold">Turns for each pair <NumberField className="w-16" min={1} max={10} value={cfg.rounds} onCommit={(rounds) => patch({ rounds })} /></label>
            <label className="mt-3 flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5 accent-bottle" checked={cfg.showCategory} onChange={(e) => patch({ showCategory: e.target.checked })} />Show the category on the TV</label>
          </section>
          <Pairs pairs={cfg.pairs} onChange={(pairs) => patch({ pairs })} />
        </div>
        <section className={`${panel} self-start`}>
          <h2 className="font-sign text-3xl">Which words?</h2>
          <p className="mt-1">Choose one or more. Press Edit to see, change or add words.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn onClick={() => patch({ groups: groups.map((g) => g.id) })}>Choose all</Btn>
            <Btn onClick={() => patch({ groups: [] })}>Clear</Btn>
            <Btn look="yes" onClick={() => setEditing('new')}>+ New category</Btn>
          </div>
          {editGroup && <GroupEditor key={editing} group={editGroup} code={code} ai={ai} onSave={saveGroup} onReset={resetGroup} onDelete={editGroup.id && deleteGroup} onClose={() => setEditing(null)} />}
          {saveFailed && <p className="mt-2 font-bold text-tomato" role="alert">This browser could not save your words. They will work until you close this page.</p>}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {groups.map((g) => {
              const on = cfg.groups.includes(g.id)
              return (
                <li key={g.id} className={`flex items-stretch border-2 border-bark ${on ? 'bg-mustard' : 'bg-white'}`}>
                  <button type="button" aria-pressed={on} className="min-w-0 flex-1 px-3 py-2 text-left"
                    onClick={() => patch({ groups: on ? cfg.groups.filter((id) => id !== g.id) : [...cfg.groups, g.id] })}>
                    <span className="block truncate font-extrabold">{on && '✓ '}{g.name}</span>
                    <span className="block text-sm">{g.words.length} words{g.edited ? ', edited' : g.own ? ', yours' : ''}</span>
                  </button>
                  <button type="button" className="border-l-2 border-bark bg-white px-3 text-sm font-bold underline" aria-label={`Edit ${g.name}`} onClick={() => setEditing(g.id)}>Edit</button>
                </li>
              )
            })}
          </ul>
          <p className="mt-3" role="status"><b>{fresh} of {deck.length} words not played yet.</b> Played words come last.{' '}
            {fresh < deck.length && <button type="button" className="font-bold underline" onClick={() => { resetGameHistory('henyo'); setUsed([]) }}>Start the list over</button>}
          </p>
        </section>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Btn look="main" big disabled={!deck.length} onClick={start}>Start: {mode.name}, {seconds} seconds</Btn>
        {!deck.length && <span className="font-bold text-tomato">Choose at least one category.</span>}
      </div>
    </div>
  )
}

