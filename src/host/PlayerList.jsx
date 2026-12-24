import { useEffect, useRef } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { MAX_PLAYERS } from '../game/limits.js'
import { Btn, NumberField } from './ui.jsx'

const COLORS = Object.keys(FAMILY_COLORS)
const LOOKS = 10
const ROOMY = 6 // longer lists use one short line per player

// `shift` lets a game start from a color that suits its screen.
export const newPlayer = (i, shift = 0) => ({ name: '', color: COLORS[(i + shift) % COLORS.length], seed: (i % LOOKS) + 1 })

export function PlayerList({ title, list, min = 1, shift = 0, onChange, children }) {
  const names = useRef(null)
  const focusNew = useRef(false)
  useEffect(() => {
    if (!focusNew.current) return
    focusNew.current = false
    names.current.querySelector('li:last-child input')?.focus()
  }, [list.length])
  const edit = (i, patch) => onChange(list.map((p, n) => (n === i ? { ...p, ...patch } : p)))
  const add = () => { focusNew.current = true; onChange([...list, newPlayer(list.length, shift)]) }
  const resize = (n) => onChange(Array.from({ length: n }, (_, i) => list[i] ?? newPlayer(i, shift)))
  // Enter moves to the next name, and adds a player after the last one.
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return
    e.preventDefault()
    const inputs = [...names.current.querySelectorAll('input')]
    const next = inputs[inputs.indexOf(e.target) + 1]
    if (next) next.focus()
    else if (e.target.value.trim() && list.length < MAX_PLAYERS) add()
  }
  const roomy = list.length <= ROOMY
  return (
    <section className="min-w-0 border-4 border-bark bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sign text-3xl">{title}</h2>
        <label className="flex items-center gap-2 font-bold">Players <NumberField aria-label="Number of players" className="w-14" min={min} max={MAX_PLAYERS} value={list.length} onCommit={resize} /></label>
      </div>
      <p className="mt-1 text-sm">Up to {MAX_PLAYERS}. Type a name, then press Enter for the next one.</p>
      <ol ref={names} className={`mt-3 ${roomy ? 'space-y-3' : 'space-y-1.5'}`} onKeyDown={onKeyDown}>
        {list.map((p, i) => {
          const remove = list.length > min && (
            <button type="button" className="ml-auto shrink-0 px-1 font-bold underline" aria-label={`Remove player ${i + 1}`} onClick={() => onChange(list.filter((_, n) => n !== i))}>Remove</button>
          )
          return (
            <li key={i} className={`flex border-2 border-bark ${roomy ? 'items-stretch' : 'items-center gap-1 pr-1'}`}>
              <button type="button" onClick={() => edit(i, { seed: (p.seed % LOOKS) + 1 })} title="Change the look" aria-label={`Change the look of player ${i + 1}`}
                className={`flex shrink-0 items-end justify-center overflow-hidden border-r-2 border-bark ${roomy ? 'w-16' : 'h-10 w-11'}`} style={{ background: FAMILY_COLORS[p.color].hex }}>
                <span className={roomy ? '-mb-6' : '-mb-7'}><Person seed={p.seed} size={roomy ? 50 : 38} /></span>
              </button>
              <div className={roomy ? 'min-w-0 flex-1 p-2' : 'flex min-w-0 flex-1 items-center gap-1'}>
                <input autoFocus={i === 0} maxLength={14} value={p.name} placeholder={`Player ${i + 1}`} aria-label={`Name of player ${i + 1}`} onChange={(e) => edit(i, { name: e.target.value })}
                  className={`w-full min-w-0 bg-white px-2 py-1 font-bold placeholder:font-medium placeholder:text-bark/60 ${roomy ? 'border-2 border-bark text-lg' : 'text-base'}`} />
                {roomy ? (
                  <div className="mt-2 flex items-center gap-2" role="group" aria-label={`Color of player ${i + 1}`}>
                    {COLORS.map((c) => (
                      <button key={c} type="button" aria-pressed={p.color === c} aria-label={FAMILY_COLORS[c].label} title={FAMILY_COLORS[c].label} onClick={() => edit(i, { color: c })}
                        className={`h-7 w-9 border-2 border-bark ${p.color === c ? 'outline-3 outline-offset-1 outline-bark' : ''}`} style={{ background: FAMILY_COLORS[c].hex }} />
                    ))}
                    {remove}
                  </div>
                ) : (
                  <>
                    <button type="button" title="Change the color" aria-label={`Change the color of player ${i + 1}, now ${FAMILY_COLORS[p.color].label}`} onClick={() => edit(i, { color: COLORS[(COLORS.indexOf(p.color) + 1) % COLORS.length] })}
                      className="h-7 w-7 shrink-0 border-2 border-bark" style={{ background: FAMILY_COLORS[p.color].hex }} />
                    {remove}
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {list.length < MAX_PLAYERS && <Btn className="mt-3" onClick={add}>Add a player</Btn>}
      <p className="mt-3">{children}</p>
    </section>
  )
}
