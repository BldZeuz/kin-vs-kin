import { useState } from 'react'
import { LETTER_COLORS } from '../components/BingoBits.jsx'
import { customId, FREE, isCustom, LETTERS, PATTERN_NAME, patternOf } from '../game/bingo.js'
import { Btn } from './ui.jsx'

// Draw a winning pattern by tapping squares. `id` is the pattern being changed.
export function PatternMaker({ id, onDone, onCancel }) {
  const old = id && patternOf(id)
  const [squares, setSquares] = useState(old ? old.ways[0] : [])
  const [name, setName] = useState(old ? old.name : '')
  const made = customId(squares, name)
  const ok = isCustom(made)
  const flip = (i) => setSquares((all) => (all.includes(i) ? all.filter((x) => x !== i) : [...all, i]))
  const save = () => { if (ok) onDone(made) }
  return (
    <div role="group" aria-label="Pattern maker" className="mt-3 flex flex-wrap gap-5 border-4 border-bark bg-chalk p-4">
      <div className="grid w-[270px] grid-cols-5 gap-1">
        {[...LETTERS].map((l, i) => <span key={l} className="text-center font-sign text-2xl leading-9" style={{ background: LETTER_COLORS[i][0], color: LETTER_COLORS[i][1] }}>{l}</span>)}
        {Array.from({ length: 25 }, (_, i) => {
          const on = squares.includes(i)
          return (
            <button key={i} type="button" aria-pressed={on} aria-label={`${LETTERS[i % 5]}, row ${Math.floor(i / 5) + 1}${i === FREE ? ', free square' : ''}`} onClick={() => flip(i)}
              className={`aspect-square touch-manipulation border-2 border-bark text-xs font-extrabold ${on ? 'bg-tomato text-chalk' : 'bg-white hover:bg-mustard'}`}>{i === FREE ? 'FREE' : on ? '✓' : ''}</button>
          )
        })}
      </div>
      <div className="flex min-w-[220px] flex-1 flex-col gap-4">
        <p><b>{old ? 'Change your pattern' : 'Make your own pattern'}</b><br />Tap the squares players must fill. The middle square is always free.</p>
        <label className="font-bold">Name
          <input value={name} maxLength={PATTERN_NAME} placeholder="My pattern" onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } }} className="mt-1 block w-full max-w-xs border-2 border-bark bg-white px-3 py-2" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Btn look="main" disabled={!ok} onClick={save}>Save and use</Btn>
          <Btn disabled={!squares.length} onClick={() => setSquares([])}>Clear squares</Btn>
          {old && <Btn onClick={() => onDone(null)}>Delete pattern</Btn>}
          <Btn onClick={onCancel}>Cancel</Btn>
        </div>
      </div>
    </div>
  )
}
