import { PatternGrid } from '../components/BingoBits.jsx'
import { MAX_CARDS, MAX_GUESTS, PATTERNS } from '../game/bingo.js'
import { NumberField } from './ui.jsx'

// The same controls before the game and during it. `locked` stops changes that
// would be unfair once numbers are being called.
export function BingoLimits({ value, onChange, locked = false, patternLocked = false }) {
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
      <div role="group" aria-label="Winning pattern">
        <p className="mb-2 font-bold">Winning pattern</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {PATTERNS.map((p) => (
            <button key={p.id} type="button" disabled={patternLocked} aria-pressed={value.pattern === p.id} onClick={() => onChange({ pattern: p.id })}
              className={`flex items-center gap-2 border-2 border-bark p-2 text-left font-extrabold disabled:cursor-not-allowed ${value.pattern === p.id ? 'bg-mustard' : 'bg-white enabled:hover:bg-chalk disabled:opacity-50'}`}>
              <PatternGrid pattern={p.id} size={40} />{p.name}
            </button>
          ))}
        </div>
      </div>
      <label className="flex gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-bottle" checked={value.autoMark} onChange={(e) => onChange({ autoMark: e.target.checked })} />
        <span><b>Mark cards automatically</b><br />Off: players tap their own numbers.</span>
      </label>
    </div>
  )
}
