import { useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { buildLadder, CURRENCIES, defaultSafeHavens, formatRung, ladderFromPreset, MAX_RUNGS, MIN_RUNGS, PRESETS } from '../game/ladder.js'
import { MILLIONAIRE_LANGS } from '../game/millionaire.js'
import { drawFor } from './climbDeck.js'
import { Btn, NumberField, QuestionFields } from './ui.jsx'

const M_LANG_KEY = 'kvk-m-lang'
const savedMLang = () => {
  try { return localStorage.getItem(M_LANG_KEY) === 'tl' ? 'tl' : 'en' } catch { return 'en' }
}
const saveMLang = (id) => {
  try { localStorage.setItem(M_LANG_KEY, id === 'tl' ? 'tl' : 'en') } catch { /* ignore */ }
}

const MAX_PLAYERS = 6
const COLORS = Object.keys(FAMILY_COLORS)
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const blank = { question: '', options: ['', '', '', ''], correct: 0, note: '' }
const newPlayer = (i) => ({ name: '', color: COLORS[i % COLORS.length], seed: i + 1 })
const fromPreset = (p) => ({ currency: p.currency, ladder: ladderFromPreset(p) })
const LIFELINES = [
  ['fifty', '50:50', 'Removes two wrong answers.'],
  ['phone', 'Call a Neighbor', 'A timed call or chat with one person.'],
  ['audience', 'Ask the Block', 'A show of hands from the room.'],
  ['switchQ', 'Switch', 'A new question for the same floor.'],
]
const defaults = () => ({
  contestants: [newPlayer(0)], ...fromPreset(PRESETS.family), custom: [], turnSec: 0, phoneSec: 30, lang: savedMLang(),
  lifelines: { fifty: true, phone: true, audience: true, switchQ: true },
})

function Players({ list, onChange }) {
  const edit = (i, patch) => onChange(list.map((p, n) => (n === i ? { ...p, ...patch } : p)))
  return (
    <section className={panel}>
      <h2 className="font-sign text-3xl">Who&rsquo;s climbing?</h2>
      <ol className="mt-3 space-y-3">
        {list.map((p, i) => {
          const { hex } = FAMILY_COLORS[p.color]
          return (
            <li key={i} className="flex items-stretch border-2 border-bark">
              <button type="button" onClick={() => edit(i, { seed: (p.seed % 10) + 1 })} title="Change the look" aria-label={`Change the look of player ${i + 1}`} className="flex w-16 shrink-0 items-end justify-center overflow-hidden border-r-2 border-bark" style={{ background: hex }}>
                <span className="-mb-6"><Person seed={p.seed} size={50} /></span>
              </button>
              <div className="min-w-0 flex-1 p-2">
                <input autoFocus={i === 0} className={`${small} w-full text-lg placeholder:font-medium placeholder:text-bark/60`} maxLength={14} value={p.name} placeholder={`Player ${i + 1}`} aria-label={`Name of player ${i + 1}`} onChange={(e) => edit(i, { name: e.target.value })} />
                <div className="mt-2 flex items-center gap-2" role="group" aria-label={`Color of player ${i + 1}`}>
                  {COLORS.map((c) => (
                    <button key={c} type="button" aria-pressed={p.color === c} aria-label={FAMILY_COLORS[c].label} title={FAMILY_COLORS[c].label} onClick={() => edit(i, { color: c })}
                      className={`h-7 w-9 border-2 border-bark ${p.color === c ? 'outline-3 outline-offset-1 outline-bark' : ''}`} style={{ background: FAMILY_COLORS[c].hex }} />
                  ))}
                  {list.length > 1 && <button type="button" className="ml-auto px-1 font-bold underline" aria-label={`Remove player ${i + 1}`} onClick={() => onChange(list.filter((_, n) => n !== i))}>Remove</button>}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      {list.length < MAX_PLAYERS && <Btn className="mt-3" onClick={() => onChange([...list, newPlayer(list.length)])}>Add a player</Btn>}
      <p className="mt-3">{list.length > 1 ? 'Players climb one after another, in this order. The highest prize wins.' : 'Add more players to compete for the highest prize.'}</p>
    </section>
  )
}

function Floors({ cfg, patch }) {
  const { ladder, currency } = cfg
  const low = ladder[0].amount
  const high = ladder.at(-1).amount
  const rebuild = (next) => {
    const count = next.count ?? ladder.length
    const havens = count === ladder.length ? ladder.flatMap((r, i) => (r.safe ? [i] : [])) : defaultSafeHavens(count)
    const lo = next.low ?? low
    patch({ ladder: buildLadder({ low: lo, high: Math.max(lo, next.high ?? high), count, safeHavens: havens }) })
  }
  const edit = (i, p) => patch({ ladder: ladder.map((r, n) => (n === i ? { ...r, ...p } : r)) })
  const same = (p) => p.currency === currency && JSON.stringify(ladderFromPreset(p)) === JSON.stringify(ladder)
  const safe = ladder.flatMap((r, i) => (r.safe ? [i + 1] : []))
  return (
    <section className={panel}>
      <h2 className="font-sign text-3xl">The building</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.values(PRESETS).map((p) => <Btn key={p.id} look={same(p) ? 'yes' : 'plain'} aria-pressed={same(p)} onClick={() => patch(fromPreset(p))}>{p.name}</Btn>)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="text-sm font-bold">Prizes in
          <select className={`${small} mt-1 w-full`} value={currency} onChange={(e) => patch({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c.label} value={c.symbol}>{c.label}</option>)}</select>
        </label>
        <label className="text-sm font-bold">First prize<NumberField className="mt-1 w-full" min={1} value={low} onCommit={(n) => rebuild({ low: n })} /></label>
        <label className="text-sm font-bold">Top prize<NumberField className="mt-1 w-full" min={1} value={high} onCommit={(n) => rebuild({ high: n })} /></label>
        <label className="text-sm font-bold">Questions, {MIN_RUNGS} to {MAX_RUNGS}<NumberField className="mt-1 w-full" min={MIN_RUNGS} max={MAX_RUNGS} value={ladder.length} onCommit={(n) => rebuild({ count: n })} /></label>
      </div>
      <p className="mt-4 text-lg">{ladder.length} questions, from <b>{formatRung(ladder[0], currency)}</b> to <b>{formatRung(ladder.at(-1), currency)}</b>. {safe.length ? <>Safe floors: <b>{safe.join(', ')}</b>.</> : 'No safe floors.'}</p>
      <details className="mt-3 border-2 border-bark bg-chalk px-4 py-2">
        <summary className="text-lg font-bold">Change each floor</summary>
        <p className="my-2">A prize can be anything. Type a name such as &ldquo;Free dinner&rdquo; and the TV shows that instead of the amount.</p>
        <ol className="space-y-1.5">
          {ladder.map((r, i) => (
            <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[2rem_7rem_minmax(0,1fr)_auto]">
              <span className="text-right font-extrabold tabular-nums">{i + 1}</span>
              <NumberField aria-label={`Amount for floor ${i + 1}`} className="w-full text-right" value={r.amount} onCommit={(amount) => edit(i, { amount })} />
              <input aria-label={`Prize name for floor ${i + 1}`} placeholder="Prize name (optional)" maxLength={22} className={`${small} min-w-0 max-sm:order-last max-sm:col-span-full placeholder:font-medium placeholder:text-bark/60`} value={r.label} onChange={(e) => edit(i, { label: e.target.value })} />
              {i < ladder.length - 1
                ? <label className="flex items-center gap-1.5 font-bold"><input type="checkbox" className="h-5 w-5 accent-bottle" checked={r.safe} onChange={(e) => edit(i, { safe: e.target.checked })} />Safe</label>
                : <span className="text-sm font-bold">Rooftop</span>}
            </li>
          )).reverse()}
        </ol>
      </details>
    </section>
  )
}

function OwnQuestions({ cfg, patch }) {
  const [draft, setDraft] = useState({ ...blank, player: 0, floor: 0 })
  const { custom, contestants, ladder } = cfg
  const several = contestants.length > 1
  const who = (i) => contestants[i]?.name.trim() || `Player ${i + 1}`
  const player = Math.min(draft.player, contestants.length - 1)
  const floor = Math.min(draft.floor, ladder.length - 1)
  const ready = draft.question.trim() && draft.options.every((o) => o.trim()) && new Set(draft.options.map((o) => o.trim().toLowerCase())).size === 4
  const same = (a, b) => a.player === b.player && a.floor === b.floor
  const save = () => {
    const q = { player, floor, question: draft.question.trim(), options: draft.options.map((o) => o.trim()), correct: draft.correct, note: draft.note.trim() }
    patch({ custom: [...custom.filter((x) => !same(x, q)), q].sort((a, b) => a.player - b.player || a.floor - b.floor) })
    setDraft({ ...blank, player, floor: Math.min(ladder.length - 1, floor + 1) })
  }
  return (
    <details className="border-4 border-bark bg-white px-5 py-3">
      <summary className="text-xl font-bold">Add your own questions{custom.length > 0 && ` (${custom.length} added)`}</summary>
      <p className="my-2">Perfect for family jokes. Yours replaces the built-in question on the floor you choose.</p>
      <div className="mb-2 flex flex-wrap gap-3">
        {several && <label className="font-bold">For <select className={small} value={player} onChange={(e) => setDraft({ ...draft, player: Number(e.target.value) })}>{contestants.map((_, i) => <option key={i} value={i}>{who(i)}</option>)}</select></label>}
        <label className="font-bold">On <select className={small} value={floor} onChange={(e) => setDraft({ ...draft, floor: Number(e.target.value) })}>{ladder.map((r, i) => <option key={i} value={i}>Floor {i + 1}, {formatRung(r, cfg.currency)}</option>)}</select></label>
      </div>
      <QuestionFields draft={draft} onChange={setDraft} name="own-right" />
      <div className="mt-2 flex flex-wrap items-center gap-3"><Btn look="yes" disabled={!ready} onClick={save}>Save question</Btn>{!ready && <span className="text-sm">Needs a question and four different answers.</span>}</div>
      <ul className="mt-3 space-y-1">
        {custom.map((q) => {
          const idle = q.floor >= ladder.length || q.player >= contestants.length
          return (
            <li key={`${q.player}-${q.floor}`} className={`flex items-center gap-3 border-2 border-bark/30 px-2 py-1 ${idle ? 'opacity-50' : ''}`}>
              <span className="min-w-0 flex-1 truncate"><b>{several && `${who(q.player)}, `}floor {q.floor + 1}{idle && ' (not used)'}:</b> {q.question}</span>
              <button type="button" className="font-bold underline" onClick={() => patch({ custom: custom.filter((x) => x !== q) })}>Remove</button>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

export function MillionaireSetup({ dispatch, back, initialConfig }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.contestants) ? initialConfig : defaults()))
  const patch = (p) => setCfg((c) => ({ ...c, ...p }))
  const start = (e) => {
    e.preventDefault()
    saveMLang(cfg.lang)
    dispatch({ type: 'START_MILLIONAIRE', ...cfg, ...drawFor(0, cfg.ladder.length, cfg.custom), config: cfg })
  }
  return (
    <form onSubmit={start}>
      <h1 className="mb-6 font-sign text-5xl text-bottle">Top of the Block</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <Players list={cfg.contestants} onChange={(contestants) => patch({ contestants })} />
        <div className="space-y-6">
          <Floors cfg={cfg} patch={patch} />
          <section className={panel}>
            <h2 className="font-sign text-3xl">Help and clocks</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {LIFELINES.map(([key, label, text]) => (
                <label key={key} className="flex gap-3">
                  <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={cfg.lifelines[key]} onChange={(e) => patch({ lifelines: { ...cfg.lifelines, [key]: e.target.checked } })} />
                  <span><b className="text-lg">{label}</b><br />{text}</span>
                </label>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3 border-t-2 border-bark/20 pt-4">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Time to answer"><b>Time to answer</b>
                {[0, 30, 45, 60].map((s) => <Btn key={s} look={cfg.turnSec === s ? 'yes' : 'plain'} aria-pressed={cfg.turnSec === s} onClick={() => patch({ turnSec: s })}>{s ? `${s}s` : 'No limit'}</Btn>)}
              </div>
              {cfg.lifelines.phone && <label className="font-bold">Seconds for a call <NumberField className="ml-1 w-20" min={5} max={180} value={cfg.phoneSec} onCommit={(phoneSec) => patch({ phoneSec })} /></label>}
            </div>
          </section>
          <OwnQuestions cfg={cfg} patch={patch} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Questions in">
        <span className="mr-1 text-lg font-bold">Questions in</span>
        {MILLIONAIRE_LANGS.map((l) => (
          <Btn key={l.id} look={(cfg.lang ?? 'en') === l.id ? 'yes' : 'plain'} aria-pressed={(cfg.lang ?? 'en') === l.id} onClick={() => patch({ lang: l.id })}>
            {l.label}
          </Btn>
        ))}
      </div>
      <div className="mt-4 flex gap-3"><Btn look="main" big type="submit">Start the climb</Btn><Btn big onClick={back}>Back</Btn></div>
    </form>
  )
}
