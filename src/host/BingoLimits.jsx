import { PatternGrid } from '../components/BingoBits.jsx'
import { MAX_CARDS, MAX_GUESTS, PATTERNS, ROLLS } from '../game/bingo.js'
import { NumberField } from './ui.jsx'

// The same controls before the game and during it. `locked` stops changes that
// would be unfair once numbers are being called.
export function BingoLimits({ value, onChange, locked = false, patternLocked = false }) {
  const { patterns } = value
  // One pattern always stays picked, or nobody could win.
  const flip = (id) => {
    const next = patterns.includes(id) ? patterns.filter((p) => p !== id) : [...patterns, id]
    if (next.length) onChange({ patterns: next })
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <label className="font-bold">Cards for each player, 1 to {MAX_CARDS}
          {locked ? <span className="block text-xl font-extrabold">{value.cardsEach}</span>
            : <NumberField className="mt-1 block w-24" min={1} max={MAX_CARDS} value={value.cardsEach} onCommit={(cardsEach) => onChange({ cardsEach })} />}
        </label>
        <label className="font-bold">Most players, up to {MAX_GUESTS}
          <NumberField className="mt-1 block w-24" min={1} max={MAX_GUESTS} value={value.maxPlayers} onCommit={(maxPlayers) => onChange({ maxPlayers })} />
        </label>
      </div>
      <div role="group" aria-label="Winning patterns">
        <p className="mb-2"><b>Winning patterns</b><br />Pick one or more, and tap again to remove. Completing any one of them wins.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {PATTERNS.map((p) => (
            <button key={p.id} type="button" disabled={patternLocked} aria-pressed={patterns.includes(p.id)} onClick={() => flip(p.id)}
              className={`flex items-center gap-2 border-2 border-bark p-2 text-left font-extrabold disabled:cursor-not-allowed ${patterns.includes(p.id) ? 'bg-mustard' : 'bg-white enabled:hover:bg-chalk disabled:opacity-50'}`}>
              <PatternGrid pattern={p.id} size={40} /><span className="flex-1">{p.name}</span>{patterns.includes(p.id) && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      </div>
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
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={value.autoMark} onChange={(e) => onChange({ autoMark: e.target.checked })} />
        <span><b>Mark cards automatically</b><br />Off: players tap their own numbers.</span>
      </label>
    </div>
  )
}
