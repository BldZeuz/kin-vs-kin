import { useEffect, useState } from 'react'
import { clockLeft } from '../game/engine.js'

const LOOK = {
  main: 'bg-tomato text-chalk hover:bg-[#a92717]',
  yes: 'bg-bottle text-chalk hover:bg-[#173b2c]',
  plain: 'bg-white text-bark hover:bg-mustard',
}
export function Btn({ look = 'plain', big, className = '', ...props }) {
  return (
    <button type="button" {...props}
      className={`border-2 border-bark font-bold transition-[background-color,translate,box-shadow] disabled:cursor-not-allowed disabled:opacity-40 ${LOOK[look]} ${big ? 'px-6 py-3 text-xl shadow-[4px_4px_0_#2e1d14] enabled:active:translate-1 enabled:active:shadow-none' : 'px-3 py-1.5 text-base'} ${className}`} />
  )
}

export function HostClock({ clock, dispatch, onExpire }) {
  const [left, setLeft] = useState(clock.left)
  useEffect(() => {
    let id = null
    const tick = () => {
      const now = clockLeft(clock, Date.now())
      setLeft(now)
      if (now === 0 && clock.since !== null) { clearInterval(id); onExpire?.() }
    }
    id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [clock, onExpire])
  const running = clock.since !== null
  return (
    <div className="flex items-center gap-3">
      <span className={`min-w-20 border-2 border-bark px-3 text-center text-4xl leading-12 font-extrabold tabular-nums ${left <= 5000 ? 'bg-tomato text-chalk' : 'bg-mustard'}`} role="timer">{Math.ceil(left / 1000)}</span>
      <Btn onClick={() => dispatch({ type: running ? 'PAUSE' : 'RESUME' })} disabled={left === 0}>{running ? 'Pause clock' : 'Run clock'}</Btn>
    </div>
  )
}

// Keeps what is being typed until the field is left, so limits never fight the typing.
export function NumberField({ value, onCommit, min = 0, max = 1e12, className = '', ...props }) {
  const [draft, setDraft] = useState(null)
  const commit = () => {
    if (draft === null) return
    const n = Math.round(Number(draft))
    setDraft(null)
    if (draft.trim() && Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, n)))
  }
  return (
    <input {...props} type="text" inputMode="numeric" value={draft ?? value} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } }}
      className={`border-2 border-bark bg-white px-2 py-1 text-base font-bold tabular-nums ${className}`} />
  )
}

// One question with four answers, used for custom questions and live edits.
export function QuestionFields({ draft, onChange, name }) {
  const box = 'w-full min-w-0 border-2 border-bark bg-white px-2 py-1 text-base font-bold placeholder:font-medium placeholder:text-bark/60'
  const set = (patch) => onChange({ ...draft, ...patch })
  return (
    <div className="space-y-2">
      <input className={box} aria-label="Question" maxLength={180} placeholder="Question" value={draft.question} onChange={(e) => set({ question: e.target.value })} />
      <p className="text-sm">Mark the right answer.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {draft.options.map((text, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name={name} className="h-5 w-5 accent-bottle" aria-label={`Answer ${'ABCD'[i]} is right`} checked={draft.correct === i} onChange={() => set({ correct: i })} />
            <input className={box} aria-label={`Answer ${'ABCD'[i]}`} placeholder={`Answer ${'ABCD'[i]}`} maxLength={60} value={text} onChange={(e) => set({ options: draft.options.map((x, k) => (k === i ? e.target.value : x)) })} />
          </div>
        ))}
      </div>
      <input className={box} aria-label="Note for the host" maxLength={160} placeholder="Note only you can see (optional)" value={draft.note} onChange={(e) => set({ note: e.target.value })} />
    </div>
  )
}
