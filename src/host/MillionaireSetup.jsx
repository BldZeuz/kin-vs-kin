import { useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { drawMillionaireDeck, millionaireQuestions } from '../data/millionaireQuestions.js'
import {
  buildLadder,
  CURRENCIES,
  defaultSafeHavens,
  formatRung,
  ladderFromPreset,
  MAX_RUNGS,
  MIN_RUNGS,
  PRESETS,
} from '../game/ladder.js'
import { Btn } from './ui.jsx'

const USED_KEY = 'kvk-used-millionaire'
const LETTERS = ['A', 'B', 'C', 'D']
const field = 'w-full border-2 border-bark bg-white px-3 py-2 text-lg font-bold placeholder:font-medium placeholder:text-bark/60'
const smallField = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'

function drawDeck(count, customByRung) {
  let used = []
  try { used = JSON.parse(localStorage.getItem(USED_KEY)) ?? [] } catch { /* start fresh */ }
  const result = drawMillionaireDeck(millionaireQuestions, count, used, customByRung)
  localStorage.setItem(USED_KEY, JSON.stringify(result.used))
  return result
}

function defaultState(initialConfig) {
  if (initialConfig && Array.isArray(initialConfig.ladder)) return initialConfig
  const p = PRESETS.family
  return {
    player: { name: '', color: 'bottle', seed: 1 },
    currency: p.currency,
    low: p.low,
    high: p.high,
    count: p.count,
    ladder: ladderFromPreset(p),
    lifelines: { fifty: true, phone: true, audience: true, switchQ: true },
    turnSec: 0,
    phoneSec: 30,
    customByRung: {},
  }
}

export function MillionaireSetup({ dispatch, back, initialConfig }) {
  const [cfg, setCfg] = useState(() => defaultState(initialConfig))
  const [customDraft, setCustomDraft] = useState({
    rung: 0, question: '', options: ['', '', '', ''], correct: 0, note: '',
  })

  const patch = (p) => setCfg((c) => ({ ...c, ...p }))
  const editPlayer = (p) => setCfg((c) => ({ ...c, player: { ...c.player, ...p } }))

  const applyPreset = (preset) => {
    setCfg((c) => ({
      ...c,
      currency: preset.currency,
      low: preset.low,
      high: preset.high,
      count: preset.count,
      ladder: ladderFromPreset(preset),
    }))
  }

  const regenLadder = (nextLow, nextHigh, nextCount, keepLabels = false) => {
    const count = Math.min(MAX_RUNGS, Math.max(MIN_RUNGS, Number(nextCount) || cfg.count))
    const low = Math.max(1, Number(nextLow) || 1)
    const high = Math.max(low, Number(nextHigh) || low)
    const safeHavens = count === cfg.ladder.length
      ? cfg.ladder.map((r, i) => (r.safe ? i : -1)).filter((i) => i >= 0)
      : defaultSafeHavens(count)
    const built = buildLadder({ low, high, count, safeHavens }).map((r, i) => ({
      ...r,
      label: keepLabels && cfg.ladder[i]?.label ? cfg.ladder[i].label : '',
    }))
    setCfg((c) => ({ ...c, low, high, count, ladder: built }))
  }

  const editRung = (index, rungPatch) => {
    setCfg((c) => {
      const ladder = c.ladder.map((r, i) => (i === index ? { ...r, ...rungPatch } : r))
      return {
        ...c,
        ladder,
        low: index === 0 && rungPatch.amount !== undefined ? rungPatch.amount : c.low,
        high: index === ladder.length - 1 && rungPatch.amount !== undefined ? rungPatch.amount : c.high,
      }
    })
  }

  const saveCustomQuestion = () => {
    if (!customDraft.question.trim() || customDraft.options.some((o) => !o.trim())) return
    const idx = Math.min(cfg.ladder.length - 1, Math.max(0, customDraft.rung))
    setCfg((c) => ({
      ...c,
      customByRung: {
        ...c.customByRung,
        [idx]: {
          question: customDraft.question.trim(),
          options: customDraft.options.map((o) => o.trim()),
          correct: customDraft.correct,
          note: customDraft.note.trim(),
        },
      },
    }))
    setCustomDraft({ rung: Math.min(cfg.ladder.length - 1, idx + 1), question: '', options: ['', '', '', ''], correct: 0, note: '' })
  }

  const removeCustom = (idx) => {
    setCfg((c) => {
      const next = { ...c.customByRung }
      delete next[idx]
      return { ...c, customByRung: next }
    })
  }

  const start = (e) => {
    e.preventDefault()
    const cleanConfig = {
      ...cfg,
      player: { ...cfg.player, name: cfg.player.name.trim() || 'Player 1' },
      customByRung: Object.fromEntries(
        Object.entries(cfg.customByRung).filter(([k]) => Number(k) < cfg.ladder.length),
      ),
    }
    const deck = drawDeck(cfg.ladder.length, cleanConfig.customByRung)
    dispatch({
      type: 'START_MILLIONAIRE',
      player: cleanConfig.player,
      currency: cleanConfig.currency,
      ladder: cleanConfig.ladder,
      questions: deck.questions,
      backups: deck.backups,
      lifelines: cleanConfig.lifelines,
      turnSec: cleanConfig.turnSec,
      phoneSec: cleanConfig.phoneSec,
      config: cleanConfig,
    })
  }

  const colorInfo = FAMILY_COLORS[cfg.player.color] ?? FAMILY_COLORS.bottle
  const customCount = Object.keys(cfg.customByRung).filter((k) => Number(k) < cfg.ladder.length).length

  return (
    <form onSubmit={start}>
      <h1 className="mb-2 font-sign text-5xl text-bottle">Who Wants to Be a Millionaire</h1>
      <p className="mb-6 text-xl">Solo hot seat. Set your own lowest &amp; highest prizes, safe havens, and rules.</p>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Contestant + Rules */}
        <div className="space-y-6">
          <fieldset className="border-4 border-bark bg-white px-5 pt-0 pb-5">
            <div
              className="-mx-5 mb-4 flex h-24 items-end justify-between overflow-hidden border-b-4 border-bark px-5"
              style={{ background: colorInfo.hex, color: colorInfo.ink }}
              aria-hidden="true"
            >
              <span className="mb-4 truncate font-sign text-3xl">{cfg.player.name || 'Player 1'}</span>
              <span className="-mb-8"><Person seed={cfg.player.seed} size={68} /></span>
            </div>
            <legend className="sr-only">Contestant</legend>
            <label className="block text-lg font-bold">Contestant name
              <input
                autoFocus
                className={field}
                maxLength={14}
                value={cfg.player.name}
                placeholder="Player 1"
                onChange={(e) => editPlayer({ name: e.target.value })}
              />
            </label>
            <div className="my-4 flex gap-2.5" role="group" aria-label="House color">
              {Object.entries(FAMILY_COLORS).map(([key, c]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={cfg.player.color === key}
                  aria-label={c.label}
                  title={c.label}
                  onClick={() => editPlayer({ color: key })}
                  className={`h-9 w-11 border-2 border-bark ${cfg.player.color === key ? 'outline-4 outline-offset-2 outline-bark' : ''}`}
                  style={{ background: c.hex }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold">Avatar look #{cfg.player.seed}</span>
              <div className="flex gap-1.5">
                <Btn onClick={() => editPlayer({ seed: ((cfg.player.seed + 8) % 10) + 1 })}>Prev</Btn>
                <Btn onClick={() => editPlayer({ seed: (cfg.player.seed % 10) + 1 })}>Next</Btn>
              </div>
            </div>
          </fieldset>

          <fieldset className="border-4 border-bark bg-white p-5">
            <legend className="px-2 font-sign text-2xl">Lifelines &amp; Clock</legend>
            <div className="space-y-2.5 text-lg font-bold">
              {[
                ['fifty', '50:50'],
                ['phone', 'Phone a Friend'],
                ['audience', 'Ask the Crowd'],
                ['switchQ', 'Switch Question'],
              ].map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-bottle"
                    checked={cfg.lifelines[key]}
                    onChange={(e) => patch({ lifelines: { ...cfg.lifelines, [key]: e.target.checked } })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {cfg.lifelines.phone && (
              <label className="mt-4 block text-sm font-bold">Phone a Friend seconds
                <input
                  type="number"
                  min={5}
                  max={180}
                  className={`${smallField} ml-2 w-20`}
                  value={cfg.phoneSec}
                  onChange={(e) => patch({ phoneSec: Math.max(5, Math.min(180, Number(e.target.value) || 30)) })}
                />
              </label>
            )}

            <div className="mt-5 border-t-2 border-bark/20 pt-4">
              <p className="text-sm font-bold">Question timer (0 = untimed)</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[0, 30, 45, 60].map((s) => (
                  <Btn key={s} look={cfg.turnSec === s ? 'yes' : 'plain'} onClick={() => patch({ turnSec: s })}>
                    {s === 0 ? 'Off' : `${s}s`}
                  </Btn>
                ))}
                <input
                  type="number"
                  min={0}
                  max={300}
                  aria-label="Custom timer seconds"
                  className={`${smallField} w-20`}
                  value={cfg.turnSec}
                  onChange={(e) => patch({ turnSec: Math.max(0, Math.min(300, Number(e.target.value) || 0)) })}
                />
              </div>
            </div>
          </fieldset>
        </div>

        {/* Prize Ladder Builder */}
        <section className="border-4 border-bark bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-sign text-3xl">Prize Ladder</h2>
            <span className="text-lg font-bold text-bottle">
              {formatRung(cfg.ladder[0], cfg.currency)} → {formatRung(cfg.ladder.at(-1), cfg.currency)}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {Object.values(PRESETS).map((preset) => (
              <Btn key={preset.id} onClick={() => applyPreset(preset)}>{preset.name}</Btn>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <label className="text-sm font-bold">Currency / unit
              <select
                className={`${smallField} mt-1 w-full`}
                value={CURRENCIES.some((c) => c.symbol === cfg.currency) ? cfg.currency : '__custom__'}
                onChange={(e) => patch({ currency: e.target.value === '__custom__' ? '' : e.target.value })}
              >
                {CURRENCIES.map((c) => <option key={c.label} value={c.symbol}>{c.label}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold">Lowest amount
              <input
                type="number"
                min={1}
                className={`${smallField} mt-1 w-full`}
                value={cfg.low}
                onChange={(e) => regenLadder(e.target.value, cfg.high, cfg.count)}
              />
            </label>
            <label className="text-sm font-bold">Highest amount
              <input
                type="number"
                min={1}
                className={`${smallField} mt-1 w-full`}
                value={cfg.high}
                onChange={(e) => regenLadder(cfg.low, e.target.value, cfg.count)}
              />
            </label>
            <label className="text-sm font-bold">Questions ({MIN_RUNGS}–{MAX_RUNGS})
              <input
                type="number"
                min={MIN_RUNGS}
                max={MAX_RUNGS}
                className={`${smallField} mt-1 w-full`}
                value={cfg.count}
                onChange={(e) => regenLadder(cfg.low, cfg.high, e.target.value)}
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>Click any star to toggle a <b>Safe Haven</b>, or type a fun prize label (like &ldquo;Free Dinner&rdquo;).</span>
            <Btn onClick={() => regenLadder(cfg.low, cfg.high, cfg.count, false)}>Auto-fill curve</Btn>
          </div>

          <ol className="mt-3 divide-y divide-bark/15 border-2 border-bark">
            {cfg.ladder.map((r, i) => (
              <li key={i} className={`grid grid-cols-[44px_110px_1fr_auto] items-center gap-2 px-2.5 py-1.5 ${r.safe ? 'bg-mustard/25' : ''}`}>
                <span className="text-right font-extrabold tabular-nums">Q{i + 1}</span>
                <input
                  type="number"
                  min={0}
                  aria-label={`Rung ${i + 1} amount`}
                  className={`${smallField} w-full text-right tabular-nums`}
                  value={r.amount}
                  onChange={(e) => editRung(i, { amount: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                />
                <input
                  type="text"
                  maxLength={22}
                  aria-label={`Rung ${i + 1} optional label`}
                  placeholder="Optional label (e.g. Free Milk Tea)"
                  className={`${smallField} min-w-0 font-medium placeholder:text-bark/45`}
                  value={r.label}
                  onChange={(e) => editRung(i, { label: e.target.value })}
                />
                <button
                  type="button"
                  aria-pressed={r.safe}
                  title={r.safe ? 'Remove safe haven' : 'Make safe haven'}
                  onClick={() => editRung(i, { safe: !r.safe })}
                  className={`border-2 border-bark px-2.5 py-1 text-sm font-bold ${r.safe ? 'bg-mustard text-bark' : 'bg-white text-bark/60 hover:bg-mustard/30'}`}
                >
                  {r.safe ? '★ Safe' : '☆ Safe'}
                </button>
              </li>
            )).reverse()}
          </ol>

          <details className="mt-5 border-2 border-bark bg-chalk px-4 py-3">
            <summary className="text-lg font-bold">
              Custom inside-joke questions ({customCount} added)
            </summary>
            <p className="mt-2 text-sm">Leave empty to use the built-in 60-question trivia bank. Custom questions replace the chosen rung.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr]">
              <label className="text-sm font-bold">Rung
                <select
                  className={`${smallField} mt-1 w-full`}
                  value={Math.min(cfg.ladder.length - 1, customDraft.rung)}
                  onChange={(e) => setCustomDraft((d) => ({ ...d, rung: Number(e.target.value) }))}
                >
                  {cfg.ladder.map((r, i) => <option key={i} value={i}>Q{i + 1} ({formatRung(r, cfg.currency)})</option>)}
                </select>
              </label>
              <label className="text-sm font-bold">Question
                <input
                  className={`${smallField} mt-1 w-full`}
                  maxLength={180}
                  value={customDraft.question}
                  placeholder="Who always finishes the rice first?"
                  onChange={(e) => setCustomDraft((d) => ({ ...d, question: e.target.value }))}
                />
              </label>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {LETTERS.map((letter, i) => (
                <div key={letter} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="custom-correct"
                    aria-label={`Mark ${letter} as correct`}
                    checked={customDraft.correct === i}
                    onChange={() => setCustomDraft((d) => ({ ...d, correct: i }))}
                  />
                  <b className="w-5">{letter}</b>
                  <input
                    className={`${smallField} flex-1`}
                    maxLength={80}
                    value={customDraft.options[i]}
                    placeholder={`Option ${letter}`}
                    onChange={(e) => setCustomDraft((d) => ({ ...d, options: d.options.map((x, k) => (k === i ? e.target.value : x)) }))}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                className={`${smallField} flex-1 font-medium`}
                maxLength={160}
                value={customDraft.note}
                placeholder="Optional host note"
                onChange={(e) => setCustomDraft((d) => ({ ...d, note: e.target.value }))}
              />
              <Btn look="yes" onClick={saveCustomQuestion} disabled={!customDraft.question.trim() || customDraft.options.some((o) => !o.trim())}>
                Save custom Q
              </Btn>
            </div>
            {customCount > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {Object.entries(cfg.customByRung).filter(([k]) => Number(k) < cfg.ladder.length).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, item]) => (
                  <li key={k} className="flex items-center justify-between gap-2 border border-bark/25 bg-white px-2.5 py-1">
                    <span className="truncate"><b>Q{Number(k) + 1}:</b> {item.question}</span>
                    <button type="button" className="font-bold text-tomato underline" onClick={() => removeCustom(Number(k))}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Btn look="main" big type="submit">Start game</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </form>
  )
}
