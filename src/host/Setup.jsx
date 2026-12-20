import { useState } from 'react'
import { surveys } from '../data/surveys.js'
import { quickQuestions } from '../data/quickQuestions.js'
import { pick } from '../data/pick.js'
import { LANGS, localize, savedLang, saveLang } from '../data/lang.js'
import { FAMILY_COLORS } from '../components/palette.js'
import { Person } from '../art/Person.jsx'
import { Btn } from './ui.jsx'

function draw(key, pool, count) {
  let used = []
  try { used = JSON.parse(localStorage.getItem(key)) ?? [] } catch { /* start fresh */ }
  const result = pick(pool, count, used)
  localStorage.setItem(key, JSON.stringify(result.used))
  return result.chosen
}

const field = 'w-full border-2 border-bark bg-white px-3 py-2 text-lg font-bold placeholder:font-medium placeholder:text-bark/60'
const blank = (color) => ({ name: '', color, players: ['', '', '', '', ''] })

function LanguagePicker({ value, onChange }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Questions in">
      <span className="mr-1 text-lg font-bold">Questions in</span>
      {LANGS.map((l) => (
        <Btn key={l.id} look={value === l.id ? 'yes' : 'plain'} aria-pressed={value === l.id} onClick={() => onChange(l.id)}>
          {l.label}
        </Btn>
      ))}
    </div>
  )
}

export function ClassicSetup({ dispatch, back }) {
  const [families, setFamilies] = useState([blank('tomato'), blank('blue')])
  const [lang, setLang] = useState(savedLang)
  const edit = (i, patch) => setFamilies((fs) => fs.map((f, n) => (n === i ? { ...f, ...patch } : f)))
  const start = (e) => {
    e.preventDefault()
    saveLang(lang)
    const ready = families.map((f, i) => {
      const players = f.players.map((p) => p.trim()).filter(Boolean)
      return { name: f.name.trim() || `Family ${i + 1}`, color: f.color, players: players.length ? players : ['Player 1', 'Player 2', 'Player 3'] }
    })
    dispatch({ type: 'START_CLASSIC', families: ready, lang, surveys: draw('kvk-used-main', surveys, 4).map((s) => localize(s, lang)) })
  }
  return (
    <form onSubmit={start}>
      <h1 className="mb-6 font-sign text-5xl">Who&rsquo;s playing?</h1>
      <div className="grid gap-8 md:grid-cols-2">
        {families.map((f, i) => (
          <fieldset key={i} className="min-w-0 border-4 border-bark bg-white px-5 pt-0 pb-5">
            <div className="-mx-5 mb-4 flex h-24 items-end justify-between overflow-hidden border-b-4 border-bark px-5" style={{ background: FAMILY_COLORS[f.color].hex, color: FAMILY_COLORS[f.color].ink }} aria-hidden="true">
              <span className="mb-4 truncate font-sign text-3xl">{f.name || `Family ${i + 1}`}</span>
              <span className="-mb-10 flex">{[1, 2, 3].map((n) => <Person key={n} seed={i * 5 + n} size={64} />)}</span>
            </div>
            <legend className="sr-only">Family {i + 1}</legend>
            <label className="block text-lg font-bold">Family name
              <input autoFocus={i === 0} className={field} maxLength={14} value={f.name} placeholder={`Family ${i + 1}`} onChange={(e) => edit(i, { name: e.target.value })} />
            </label>
            <div className="my-4 flex gap-3" role="group" aria-label="Family color">
              {Object.entries(FAMILY_COLORS).map(([key, c]) => (
                <button key={key} type="button" aria-pressed={f.color === key} aria-label={c.label} title={c.label}
                  disabled={families[1 - i].color === key} onClick={() => edit(i, { color: key })}
                  className={`h-10 w-12 border-2 border-bark disabled:opacity-20 ${f.color === key ? 'outline-4 outline-offset-2 outline-bark' : ''}`} style={{ background: c.hex }} />
              ))}
            </div>
            <p className="font-bold">Players, in answering order</p>
            <div className="mt-1 space-y-1.5">
              {f.players.map((p, n) => (
                <input key={n} className={field} maxLength={12} value={p} placeholder={`Player ${n + 1}${n ? ' (optional)' : ''}`} aria-label={`Family ${i + 1}, player ${n + 1}`}
                  onChange={(e) => edit(i, { players: f.players.map((x, k) => (k === n ? e.target.value : x)) })} />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <LanguagePicker value={lang} onChange={setLang} />
      <div className="mt-4 flex gap-3"><Btn look="main" big type="submit">Start round 1</Btn><Btn big onClick={back}>Back</Btn></div>
    </form>
  )
}

export function QuickSetup({ dispatch, back, names }) {
  const [players, setPlayers] = useState(names ?? ['', ''])
  const [lang, setLang] = useState(savedLang)
  const start = (e) => {
    e.preventDefault()
    saveLang(lang)
    dispatch({
      type: 'START_QUICK', players: players.map((p, i) => p.trim() || `Player ${i + 1}`),
      lang,
      questions: draw('kvk-used-quick', quickQuestions, 5).map((s) => localize(s, lang)),
    })
  }
  return (
    <form onSubmit={start} className="mx-auto max-w-xl border-4 border-bark bg-white p-7">
      <h1 className="mb-6 font-sign text-5xl">Quick Five</h1>
      {players.map((p, i) => (
        <label key={i} className="mb-4 block text-lg font-bold">{i ? 'Goes second, 25 seconds' : 'Goes first, 20 seconds'}
          <input autoFocus={i === 0} className={field} maxLength={12} value={p} placeholder={`Player ${i + 1}`} onChange={(e) => setPlayers(players.map((x, n) => (n === i ? e.target.value : x)))} />
        </label>
      ))}
      <LanguagePicker value={lang} onChange={setLang} />
      <div className="mt-4 flex gap-3"><Btn look="main" big type="submit">Set up the board</Btn><Btn big onClick={back}>Back</Btn></div>
    </form>
  )
}
