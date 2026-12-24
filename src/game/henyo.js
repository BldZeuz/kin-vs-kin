// "Oo, Hindi, Pwede!" rules. One partner guesses with their back to the TV, the
// other only says oo, hindi or pwede. The host decides guessed or skipped.
//   one:  a single word per turn; the fastest guess wins.
//   many: as many words as possible before the time runs out.
import { clockLeft, newClock, stop } from './clock.js'

export const HENYO_MODES = [
  { id: 'one', name: 'One word', seconds: 120, about: 'One word per turn, until the time ends. The fastest guess wins.' },
  { id: 'many', name: 'Most words', seconds: 60, about: 'Guess as many words as possible before the time ends. The most words wins.' },
]
export const MIN_PAIRS = 2
export const MAX_PAIRS = 30
export const MAX_WORDS = 800
export const COLORS = ['tomato', 'blue', 'mustard', 'bottle', 'plum']

const clean = (text, max) => String(text ?? '').trim().slice(0, max)
const between = (n, min, max) => Math.min(max, Math.max(min, Math.round(Number(n)) || min))

const newPair = (p, i) => ({
  guesser: clean(p?.guesser, 16) || `Guesser ${i + 1}`,
  teller: clean(p?.teller, 16) || `Teller ${i + 1}`,
  color: COLORS[i % COLORS.length],
  seed: (i * 2) % 10 + 1,
  turns: [], // one log per finished turn
})

const scoreOf = (p) => p.turns.flat().filter((w) => w.got).length
const timeOf = (p) => p.turns.flat().reduce((sum, w) => sum + (w.got ? w.ms : 0), 0)

// Best first. Equal results share a place.
export function henyoRanking(h) {
  const rows = h.pairs.map((p, i) => ({ i, score: scoreOf(p), ms: timeOf(p), played: p.turns.length }))
  const compare = (a, b) => b.score - a.score || (h.mode === 'one' ? a.ms - b.ms : 0)
  rows.sort((a, b) => compare(a, b) || a.i - b.i)
  rows.forEach((r, n) => { r.place = n && compare(rows[n - 1], r) === 0 ? rows[n - 1].place : n + 1 })
  return rows
}
export const henyoChampions = (h) => henyoRanking(h).filter((r) => r.place === 1 && r.score > 0).map((r) => r.i)

// The pair with the fewest turns goes next, in the order they were listed.
export const nextPair = (h) => h.pairs.reduce((best, p, i) => (p.turns.length < h.pairs[best].turns.length ? i : best), 0)
export const allPlayed = (h) => h.pairs.every((p) => p.turns.length >= h.rounds)
export const wordsLeft = (h) => Math.max(0, h.words.length - h.at)

export function startHenyo(a) {
  const mode = HENYO_MODES.some((m) => m.id === a.mode) ? a.mode : 'one'
  const words = (a.words ?? []).slice(0, MAX_WORDS)
  return {
    phase: 'ready',
    mode,
    seconds: between(a.seconds ?? HENYO_MODES.find((m) => m.id === mode).seconds, 5, 600),
    rounds: between(a.rounds ?? 1, 1, 10),
    showCategory: a.showCategory !== false,
    pairs: (a.pairs ?? []).slice(0, MAX_PAIRS).map(newPair),
    turn: 0,
    words,
    at: 1, // the next word to hand out
    word: words[0] ?? null,
    log: [],
    hidden: false,
    clock: null,
    config: a.config ?? null,
  }
}

// Hands out the next word. After the last one, the list starts over.
function advance(h) {
  const at = h.at >= h.words.length ? 0 : h.at
  return { at: at + 1, word: h.words[at] ?? h.word, hidden: false }
}

const finish = (h, log, now) => ({
  ...h,
  phase: 'done',
  log,
  clock: stop(h.clock, now),
  pairs: h.pairs.map((p, i) => (i === h.turn ? { ...p, turns: [...p.turns, log] } : p)),
})

// Corrects the turn that just ended, in the log and in the pair's results.
const relog = (h, log) => ({
  ...h,
  log,
  pairs: h.pairs.map((p, i) => (i === h.turn ? { ...p, turns: [...p.turns.slice(0, -1), log] } : p)),
})

const ready = (h, turn) => ({ ...h, ...advance(h), phase: 'ready', turn, log: [], clock: null })

export const HENYO_UNDOABLE = new Set(['W_START', 'W_RIGHT', 'W_SKIP', 'W_EXPIRE', 'W_STOP', 'W_SWAP', 'W_SET_WORD', 'W_NEXT', 'W_REDO', 'W_FINISH', 'W_REMOVE_PAIR'])

export function henyoStep(h, a, now) {
  const playing = h.phase === 'play'
  const entry = (got, how) => {
    const used = h.clock.total - clockLeft(h.clock, now)
    const before = h.log.reduce((sum, w) => sum + w.ms, 0)
    return { ...h.word, got, how, ms: Math.max(0, used - before) }
  }
  switch (a.type) {
    case 'W_START':
      return h.phase === 'ready' && h.word ? [{ ...h, phase: 'play', log: [], clock: newClock(h.seconds * 1000, now) }, 'start'] : null
    case 'W_RIGHT': {
      if (!playing) return null
      const log = [...h.log, entry(true, 'right')]
      return h.mode === 'one' ? [finish(h, log, now), 'award'] : [{ ...h, ...advance(h), log }, 'points']
    }
    case 'W_SKIP': {
      if (!playing) return null
      const log = [...h.log, entry(false, 'skip')]
      return h.mode === 'one' ? [finish(h, log, now), 'miss'] : [{ ...h, ...advance(h), log }, 'miss']
    }
    case 'W_EXPIRE':
      return playing && clockLeft(h.clock, now) === 0 ? [finish(h, [...h.log, entry(false, 'time')], now), 'timeup'] : null
    case 'W_STOP':
      return playing ? [finish(h, [...h.log, entry(false, 'time')], now), 'timeup'] : null
    // A different word that does not count for or against the pair.
    case 'W_SWAP':
      return playing || h.phase === 'ready' ? [{ ...h, ...advance(h) }, playing ? 'flop' : null] : null
    case 'W_SET_WORD':
      return (playing || h.phase === 'ready') && a.word?.text ? [{ ...h, word: a.word, hidden: false }, playing ? 'flop' : null] : null
    case 'W_HIDE':
      return [{ ...h, hidden: !h.hidden }, null]
    case 'W_ADD_TIME': {
      if (!playing) return null
      const left = clockLeft(h.clock, now)
      const change = Math.max(1000 - left, (Number(a.seconds) || 0) * 1000)
      return [{ ...h, clock: { total: h.clock.total + change, left: left + change, since: h.clock.since === null ? null : now } }, null]
    }
    case 'W_SET_SECONDS':
      return h.phase === 'ready' ? [{ ...h, seconds: between(a.seconds, 5, 600) }, null] : null
    case 'W_FLIP':
      return h.phase === 'done' && h.log[a.index]
        ? [relog(h, h.log.map((w, i) => (i === a.index ? { ...w, got: !w.got } : w))), null] : null
    case 'W_SET_TIME':
      return h.phase === 'done' && h.log[a.index]
        ? [relog(h, h.log.map((w, i) => (i === a.index ? { ...w, ms: Math.max(0, Number(a.ms) || 0) } : w))), null] : null
    // Throws the finished turn away, so the pair can play it again.
    case 'W_REDO':
      return h.phase === 'done'
        ? [ready({ ...h, pairs: h.pairs.map((p, i) => (i === h.turn ? { ...p, turns: p.turns.slice(0, -1) } : p)) }, h.turn), 'flop'] : null
    case 'W_NEXT':
      return h.phase === 'done' || h.phase === 'over' ? [ready(h, h.pairs[a.pair] ? a.pair : nextPair(h)), 'flop'] : null
    case 'W_PICK_PAIR':
      return h.phase === 'ready' && h.pairs[a.pair] ? [{ ...h, turn: a.pair }, null] : null
    case 'W_FINISH':
      return h.phase === 'ready' || h.phase === 'done' ? [{ ...h, phase: 'over', clock: null }, henyoChampions(h).length ? 'win' : 'flop'] : null
    case 'W_ADD_PAIR':
      return h.pairs.length < MAX_PAIRS ? [{ ...h, pairs: [...h.pairs, newPair(a.pair, h.pairs.length)] }, null] : null
    case 'W_EDIT_PAIR':
      return h.pairs[a.pair]
        ? [{ ...h, pairs: h.pairs.map((p, i) => (i === a.pair ? { ...p, guesser: clean(a.guesser, 16) || p.guesser, teller: clean(a.teller, 16) || p.teller } : p)) }, null] : null
    case 'W_REMOVE_PAIR': {
      if (h.phase !== 'ready' || !h.pairs[a.pair] || h.pairs.length < 2) return null
      const next = { ...h, pairs: h.pairs.filter((_, i) => i !== a.pair) }
      return [{ ...next, turn: h.turn === a.pair ? nextPair(next) : h.turn - (h.turn > a.pair ? 1 : 0) }, null]
    }
    // New words come up next.
    case 'W_ADD_WORDS': {
      const known = new Set(h.words.map((w) => w.id))
      const extra = (a.words ?? []).filter((w) => w?.id && w.text && !known.has(w.id))
      return extra.length ? [{ ...h, words: [...h.words.slice(0, h.at), ...extra, ...h.words.slice(h.at)].slice(0, MAX_WORDS) }, null] : null
    }
    default:
      return null
  }
}

// Undo keeps the time that is left, instead of giving the pair a full clock again.
export function undoHenyo(back, current) {
  const h = { ...back, words: current?.words ?? back.words ?? [] }
  if (h.phase !== 'play') return h
  const c = current?.clock ?? { ...back.clock, since: null }
  return { ...h, clock: { ...c, left: Math.max(1000, c.left) } }
}
