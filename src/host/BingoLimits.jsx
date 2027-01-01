import { PatternGrid } from '../components/BingoBits.jsx'
import { useState } from 'react'
import { isCustom, LUCKY, LUCKY_MAX, LUCKY_MIN, MAX_CARDS, MAX_GUESTS, MAX_PATTERNS, PATTERNS, patternOf, ROLLS } from '../game/bingo.js'
import { myPatterns, saveMyPatterns } from './myPatterns.js'
import { PatternMaker } from './PatternMaker.jsx'
import { NumberField } from './ui.jsx'

const modes = (count) => [
  { lucky: 0, name: 'Classic bingo', text: 'You choose the winning patterns.' },
  { lucky: count, name: `Lucky ${count}`, text: `Normal cards. The first to mark any ${count} numbers wins.` },
]

// The same controls before the game and during it. `locked` stops changes that
// would be unfair once numbers are being called.
export function BingoLimits({ value, onChange, locked = false, patternLocked = false }) {
  const { patterns } = value
  const [saved, setSaved] = useState(myPatterns)
  const [making, setMaking] = useState(null) // 'new', or the id being changed
  // Includes drawn patterns this game uses but this browser has not saved.
  const mine = [...new Set([...saved, ...patterns.filter(isCustom)])]
  const full = patterns.length >= MAX_PATTERNS
  // `id` is the finished pattern, or null to delete the one being changed.
  const finish = (id) => {
    const old = making === 'new' ? null : making
    const list = old ? mine.map((x) => (x === old ? id : x)) : [...mine, id]
    const next = [...new Set(list.filter(Boolean))]
    saveMyPatterns(next)
    setSaved(next)
    setMaking(null)
    const picked = old ? patterns.map((x) => (x === old ? id : x)).filter(Boolean) : full ? patterns : [...patterns, id]
    if (!patternLocked && picked.join() !== patterns.join()) onChange({ patterns: picked.length ? [...new Set(picked)] : ['line'] })
  }
  // One pattern always stays picked, or nobody could win.
  const flip = (id) => {
    const next = patterns.includes(id) ? patterns.filter((p) => p !== id) : [...patterns, id]
    if (next.length && next.length <= MAX_PATTERNS) onChange({ patterns: next })
  }
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Game mode">
        <p className="mb-2"><b>Game mode</b>{locked && <><br />You can change this before the next round starts.</>}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {modes(value.lucky || LUCKY).map((m) => {
            const on = Boolean(value.lucky) === Boolean(m.lucky)
            return (
              <button key={m.lucky ? 'lucky' : 'classic'} type="button" disabled={locked} aria-pressed={on} onClick={() => onChange({ lucky: m.lucky })}
                className={`border-2 border-bark p-3 text-left disabled:cursor-not-allowed ${on ? 'bg-mustard' : 'bg-white enabled:hover:bg-chalk disabled:opacity-50'}`}>
                <b className="text-xl font-extrabold">{m.name}{on && <span aria-hidden="true"> ✓</span>}</b><br />{m.text}
              </button>
            )
          })}
        </div>
        {Boolean(value.lucky) && !locked && (
          <div role="group" aria-label="Numbers needed to win" className="mt-3 flex flex-wrap items-center gap-2">
            <b className="mr-1">Numbers needed to win</b>
            {[10, 15].map((n) => <button key={n} type="button" aria-pressed={value.lucky === n} onClick={() => onChange({ lucky: n })} className={`border-2 border-bark px-4 py-1.5 font-extrabold ${value.lucky === n ? 'bg-mustard' : 'bg-white hover:bg-chalk'}`}>{n}</button>)}
            <label className="ml-2 flex items-center gap-2 font-bold">or your own, {LUCKY_MIN} to {LUCKY_MAX}
              <NumberField className="w-16" min={LUCKY_MIN} max={LUCKY_MAX} value={value.lucky} onCommit={(lucky) => onChange({ lucky })} />
            </label>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <label className="font-bold">Cards for each player, 1 to {MAX_CARDS}
          {locked ? <span className="block text-xl font-extrabold">{value.cardsEach}</span>
            : <NumberField className="mt-1 block w-24" min={1} max={MAX_CARDS} value={value.cardsEach} onCommit={(cardsEach) => onChange({ cardsEach })} />}
        </label>
        <label className="font-bold">Most players, up to {MAX_GUESTS}
          <NumberField className="mt-1 block w-24" min={1} max={MAX_GUESTS} value={value.maxPlayers} onCommit={(maxPlayers) => onChange({ maxPlayers })} />
        </label>
      </div>
      {!value.lucky && <div role="group" aria-label="Winning patterns">
        <p className="mb-2"><b>Winning patterns</b><br />Pick one or more, and tap again to remove. Completing any one of them wins.{full && ` ${MAX_PATTERNS} is the most you can pick.`}</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {[...PATTERNS, ...mine.map(patternOf)].map((p) => (
            <div key={p.id} className="flex">
            <button type="button" disabled={patternLocked || (full && !patterns.includes(p.id))} aria-pressed={patterns.includes(p.id)} onClick={() => flip(p.id)}
              className={`flex min-w-0 flex-1 items-center gap-2 border-2 border-bark p-2 text-left font-extrabold disabled:cursor-not-allowed ${patterns.includes(p.id) ? 'bg-mustard' : 'bg-white enabled:hover:bg-chalk disabled:opacity-50'}`}>
              <PatternGrid pattern={p.id} size={40} /><span className="flex-1">{p.name}</span>{patterns.includes(p.id) && <span aria-hidden="true">✓</span>}
            </button>
            {isCustom(p.id) && !patternLocked && <button type="button" aria-label={`Change ${p.name}`} onClick={() => setMaking(p.id)} className="border-2 border-l-0 border-bark bg-white px-2 font-bold hover:bg-chalk">Edit</button>}
            </div>
          ))}
          {!patternLocked && <button type="button" onClick={() => setMaking('new')} className="min-h-[60px] border-2 border-dashed border-bark bg-white p-2 font-extrabold hover:bg-chalk">+ Make your own</button>}
        </div>
        {making && !patternLocked && <PatternMaker key={making} id={making === 'new' ? null : making} onDone={finish} onCancel={() => setMaking(null)} />}
      </div>}
      <div role="group" aria-label="Suspense roll">
        <p className="mb-2"><b>Suspense roll</b><br />The TV rolls through numbers and slows down before each one lands.</p>
        <div className="flex flex-wrap gap-2">
          {ROLLS.map((s) => {
            const on = (value.roll ?? 0) === s
            return <button key={s} type="button" aria-pressed={on} onClick={() => onChange({ roll: s })} className={`border-2 border-bark px-4 py-1.5 font-extrabold ${on ? 'bg-mustard' : 'bg-white hover:bg-chalk'}`}>{s ? `${s} seconds` : 'Off'}</button>
          })}
        </div>
      </div>
      <label className="flex gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={Boolean(value.playersRoll)} onChange={(e) => onChange({ playersRoll: e.target.checked })} />
        <span><b>Let everyone roll, in turns</b><br />Off: you roll. To let only certain people roll, tap their name in the Players list.</span>
      </label>
      <label className="flex gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={Boolean(value.changeCards)} onChange={(e) => onChange({ changeCards: e.target.checked })} />
        <span><b>Let players change their card</b><br />They can swap for another card on their phone. Cards lock when the first number rolls.</span>
      </label>
      <label className="flex gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={value.autoMark} onChange={(e) => onChange({ autoMark: e.target.checked })} />
        <span><b>Mark cards automatically for everyone</b><br />Off: players tap their own numbers. To help one person only, tap their name in the Players list.</span>
      </label>
    </div>
  )
}
