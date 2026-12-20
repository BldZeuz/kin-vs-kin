import { useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { drawJeopardyBoard } from '../data/jeopardyQuestions.js'
import { JEOPARDY_LANGS, JEOPARDY_PRESETS, categoryTitleInLang } from '../game/jeopardy.js'
import { getUsed, markUsedIds } from './history.js'
import { Btn, NumberField } from './ui.jsx'

const COLORS = Object.keys(FAMILY_COLORS)
const J_LANG_KEY = 'kvk-j-lang'
const savedJLang = () => {
  try { return localStorage.getItem(J_LANG_KEY) === 'tl' ? 'tl' : 'en' } catch { return 'en' }
}
const saveJLang = (id) => {
  try { localStorage.setItem(J_LANG_KEY, id === 'tl' ? 'tl' : 'en') } catch { /* ignore */ }
}

const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const newPlayer = (i) => ({ name: '', color: COLORS[i % COLORS.length], seed: i + 1 })

const CURRENCIES = [
  { label: 'Philippine Peso (₱)', symbol: '₱' },
  { label: 'US Dollar ($)', symbol: '$' },
  { label: 'Points (no symbol)', symbol: '' },
]

const defaults = () => {
  const p = JEOPARDY_PRESETS.classic
  return {
    preset: p.id,
    players: [newPlayer(0), newPlayer(1), newPlayer(2)],
    currency: '₱',
    rounds: p.rounds,
    cols: p.cols,
    rows: p.rows,
    baseValue: p.baseValue,
    ddCounts: [...p.ddCounts],
    turnSec: 15,
    finalSec: 30,
    allowNegative: true,
    lang: savedJLang(),
    customFinal: { category: '', clue: '', answer: '' },
  }
}

export function JeopardySetup({ dispatch, initialConfig, back }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.players) ? initialConfig : defaults()))
  const [preview, setPreview] = useState(() => drawJeopardyBoard({
    rounds: cfg.rounds,
    cols: cfg.cols,
    rows: cfg.rows,
    baseValue: cfg.baseValue,
    ddCounts: cfg.ddCounts,
    usedCategories: getUsed('jeopardyCats'),
    usedFinal: getUsed('jeopardyFinal'),
  }))
  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  const pickPreset = (p) => {
    const next = { ...cfg, preset: p.id, rounds: p.rounds, cols: p.cols, rows: p.rows, baseValue: p.baseValue, ddCounts: [...p.ddCounts] }
    setCfg(next)
    setPreview(drawJeopardyBoard({
      rounds: next.rounds,
      cols: next.cols,
      rows: next.rows,
      baseValue: next.baseValue,
      ddCounts: next.ddCounts,
      usedCategories: getUsed('jeopardyCats'),
      usedFinal: getUsed('jeopardyFinal'),
    }))
  }

  const editPlayer = (i, p) => patch({ players: cfg.players.map((x, n) => (n === i ? { ...x, ...p } : x)) })
  const addPlayer = () => { if (cfg.players.length < 4) patch({ players: [...cfg.players, newPlayer(cfg.players.length)] }) }
  const removePlayer = (i) => { if (cfg.players.length > 2) patch({ players: cfg.players.filter((_, n) => n !== i) }) }

  const reshuffle = () => setPreview(drawJeopardyBoard({
    rounds: cfg.rounds,
    cols: cfg.cols,
    rows: cfg.rows,
    baseValue: cfg.baseValue,
    ddCounts: cfg.ddCounts,
    customFinal: cfg.customFinal,
    usedCategories: getUsed('jeopardyCats'),
    usedFinal: getUsed('jeopardyFinal'),
  }))

  const start = (e) => {
    e.preventDefault()
    saveJLang(cfg.lang)
    const drawn = drawJeopardyBoard({
      rounds: cfg.rounds,
      cols: cfg.cols,
      rows: cfg.rows,
      baseValue: cfg.baseValue,
      ddCounts: cfg.ddCounts,
      customFinal: cfg.customFinal,
      usedCategories: getUsed('jeopardyCats'),
      usedFinal: getUsed('jeopardyFinal'),
    })
    // Keep the previewed categories so the host gets the exact board they saw.
    const boards = preview.boards.map((b, ri) => ({
      ...b,
      categories: b.categories.map((cat) => ({
        ...cat,
        clues: cat.clues.map((cl, rowIdx) => ({
          ...cl,
          value: Math.max(1, Math.round(Number(cfg.baseValue) || 200)) * (rowIdx + 1) * (ri + 1),
          used: false,
        })),
      })),
    }))
    const playedCatIds = boards.flatMap((b) => b.categories.map((c) => c.id)).filter((id) => !id.startsWith('custom-'))
    if (playedCatIds.length) markUsedIds('jeopardyCats', playedCatIds)
    const hasCustomFinal = cfg.customFinal.category.trim() && cfg.customFinal.clue.trim() && cfg.customFinal.answer.trim()
    dispatch({
      type: 'START_JEOPARDY',
      players: cfg.players,
      boards,
      finalClue: hasCustomFinal ? drawn.finalClue : preview.finalClue,
      currency: cfg.currency,
      turnSec: cfg.turnSec,
      finalSec: cfg.finalSec,
      allowNegative: cfg.allowNegative,
      lang: cfg.lang,
      config: cfg,
    })
  }

  return (
    <form onSubmit={start}>
      <h1 className="mb-6 font-sign text-5xl text-blue">Block Trivia</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        {/* Players */}
        <section className={panel}>
          <h2 className="font-sign text-3xl">Who&rsquo;s playing?</h2>
          <ol className="mt-3 space-y-3">
            {cfg.players.map((p, i) => (
              <li key={i} className="flex items-stretch border-2 border-bark">
                <button type="button" onClick={() => editPlayer(i, { seed: (p.seed % 10) + 1 })}
                  aria-label={`Change look of player ${i + 1}`}
                  className="flex w-16 shrink-0 items-end justify-center overflow-hidden border-r-2 border-bark"
                  style={{ background: FAMILY_COLORS[p.color].hex }}>
                  <span className="-mb-6"><Person seed={p.seed} size={50} /></span>
                </button>
                <div className="min-w-0 flex-1 p-2">
                  <input autoFocus={i === 0} className={`${small} w-full text-lg placeholder:font-medium placeholder:text-bark/60`}
                    maxLength={14} value={p.name} placeholder={`Player ${i + 1}`} aria-label={`Name of player ${i + 1}`}
                    onChange={(e) => editPlayer(i, { name: e.target.value })} />
                  <div className="mt-2 flex items-center gap-2" role="group" aria-label={`Color of player ${i + 1}`}>
                    {COLORS.map((c) => (
                      <button key={c} type="button" aria-pressed={p.color === c} aria-label={FAMILY_COLORS[c].label}
                        onClick={() => editPlayer(i, { color: c })}
                        className={`h-7 w-9 border-2 border-bark ${p.color === c ? 'outline-3 outline-offset-1 outline-bark' : ''}`}
                        style={{ background: FAMILY_COLORS[c].hex }} />
                    ))}
                    {cfg.players.length > 2 && (
                      <button type="button" className="ml-auto px-1 font-bold underline" onClick={() => removePlayer(i)}>Remove</button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          {cfg.players.length < 4 && <Btn className="mt-3" onClick={addPlayer}>Add a player</Btn>}
          <p className="mt-3 text-sm text-bark/80">2 to 4 players or teams. Works with phone buzzers (/buzz) or keys 1–4.</p>
        </section>

        {/* Board & Rules */}
        <div className="space-y-6">
          <section className={panel}>
            <h2 className="font-sign text-3xl">Board &amp; rules</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.values(JEOPARDY_PRESETS).map((p) => (
                <Btn key={p.id} look={cfg.preset === p.id ? 'yes' : 'plain'} aria-pressed={cfg.preset === p.id} onClick={() => pickPreset(p)}>
                  {p.name}
                </Btn>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="text-sm font-bold">Values in
                <select className={`${small} mt-1 w-full`} value={cfg.currency} onChange={(e) => patch({ currency: e.target.value })}>
                  {CURRENCIES.map((c) => <option key={c.label} value={c.symbol}>{c.label}</option>)}
                </select>
              </label>
              <label className="text-sm font-bold">First row value
                <NumberField className="mt-1 w-full" min={10} max={10000} value={cfg.baseValue} onCommit={(baseValue) => patch({ baseValue })} />
              </label>
              <label className="text-sm font-bold">Final timer (sec)
                <NumberField className="mt-1 w-full" min={0} max={180} value={cfg.finalSec} onCommit={(finalSec) => patch({ finalSec })} />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t-2 border-bark/20 pt-4">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Answer timer">
                <b>Answer timer</b>
                {[0, 10, 15, 20, 30].map((s) => (
                  <Btn key={s} look={cfg.turnSec === s ? 'yes' : 'plain'} aria-pressed={cfg.turnSec === s} onClick={() => patch({ turnSec: s })}>
                    {s ? `${s}s` : 'No limit'}
                  </Btn>
                ))}
              </div>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" className="h-5 w-5 accent-blue" checked={cfg.allowNegative} onChange={(e) => patch({ allowNegative: e.target.checked })} />
                Allow negative scores
              </label>
            </div>
          </section>

          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sign text-3xl">Categories preview</h2>
              <Btn onClick={reshuffle}>Shuffle categories</Btn>
            </div>
            <div className="mt-3 space-y-3">
              {preview.boards.map((b, ri) => (
                <div key={ri}>
                  <p className="text-sm font-bold text-bark/80">{ri === 1 ? 'Double Block (2×)' : `Round ${ri + 1}`}</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {b.categories.map((cat) => (
                      <span key={cat.id} className="border-2 border-bark bg-blue/10 px-3 py-1 text-base font-bold">
                        {categoryTitleInLang(cat, cfg.lang)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <details className="mt-4 border-2 border-bark bg-chalk px-4 py-2">
              <summary className="text-lg font-bold">Custom Final Block clue (optional)</summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input className={small} maxLength={40} placeholder="Final category" value={cfg.customFinal.category}
                  onChange={(e) => patch({ customFinal: { ...cfg.customFinal, category: e.target.value } })} />
                <input className={small} maxLength={60} placeholder="Official answer" value={cfg.customFinal.answer}
                  onChange={(e) => patch({ customFinal: { ...cfg.customFinal, answer: e.target.value } })} />
                <textarea className={`${small} sm:col-span-2`} rows={2} maxLength={150} placeholder="Final clue text" value={cfg.customFinal.clue}
                  onChange={(e) => patch({ customFinal: { ...cfg.customFinal, clue: e.target.value } })} />
              </div>
            </details>
          </section>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Questions in">
        <span className="mr-1 text-lg font-bold">Questions in</span>
        {JEOPARDY_LANGS.map((l) => (
          <Btn key={l.id} look={cfg.lang === l.id ? 'yes' : 'plain'} aria-pressed={cfg.lang === l.id} onClick={() => patch({ lang: l.id })}>
            {l.label}
          </Btn>
        ))}
      </div>
      <div className="mt-4 flex gap-3">
        <Btn look="main" big type="submit">Start Block Trivia</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </form>
  )
}
