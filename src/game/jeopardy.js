// Pure reducer and helpers for Block Trivia (Jeopardy!).
import { MAX_PLAYERS } from './limits.js'
import { newClock } from './clock.js'

export const JEOPARDY_LANGS = [
  { id: 'en', label: 'English' },
  { id: 'tl', label: 'Tagalog' },
]

const VALID_J_LANGS = new Set(['en', 'tl'])

export const JEOPARDY_PRESETS = {
  classic: { id: 'classic', name: 'Classic (2 Rounds + Final)', rounds: 2, cols: 5, rows: 5, baseValue: 200, ddCounts: [1, 2] },
  party: { id: 'party', name: 'Fast Party (1 Round + Final)', rounds: 1, cols: 5, rows: 5, baseValue: 200, ddCounts: [1] },
  mini: { id: 'mini', name: 'Quick Mini (4×4 + Final)', rounds: 1, cols: 4, rows: 4, baseValue: 100, ddCounts: [1] },
}

export const JEOPARDY_UNDOABLE = new Set([
  'J_PICK_CLUE',
  'J_OPEN_BUZZ',
  'J_BUZZ',
  'J_JUDGE',
  'J_SKIP_CLUE',
  'J_DD_WAGER',
  'J_NEXT',
  'J_START_ROUND',
  'J_FINAL_SHOW_CLUE',
  'J_FINAL_START_REVEAL',
  'J_FINAL_SHOW_ANSWER',
  'J_FINAL_JUDGE',
  'J_FINISH',
  'J_ADJUST_SCORE',
  'J_SET_PICKER',
  'J_EDIT_CLUE',
  'J_TOGGLE_DD',
  'J_TOGGLE_USED',
  'J_ADVANCE_STAGE',
])

export const categoryTitleInLang = (cat, lang = 'en') =>
  lang === 'tl' && cat?.tlTitle ? cat.tlTitle : (cat?.title ?? '')

export function clueInLang(clue, lang = 'en') {
  if (!clue || lang !== 'tl' || !clue.tl) return clue
  return {
    ...clue,
    clue: clue.tl.clue || clue.clue,
    answer: clue.tl.answer || clue.answer,
  }
}

export function finalInLang(finalClue, lang = 'en') {
  if (!finalClue || lang !== 'tl' || !finalClue.tl) return finalClue
  return {
    ...finalClue,
    category: finalClue.tl.category || finalClue.category,
    clue: finalClue.tl.clue || finalClue.clue,
    answer: finalClue.tl.answer || finalClue.answer,
  }
}

export const currentBoard = (j) => j.boards[j.round]
export const activeClueObj = (j) =>
  j.active ? currentBoard(j)?.categories?.[j.active.cat]?.clues?.[j.active.row] ?? null : null

export const maxClueValue = (j) => {
  const b = currentBoard(j)
  if (!b) return 0
  return b.categories.reduce((m, c) => Math.max(m, ...c.clues.map((x) => x.value)), 0)
}

export const ddMaxWager = (j) => Math.max(j.players[j.picker]?.score ?? 0, maxClueValue(j))
export const finalMaxWager = (j, player) => Math.max(0, j.players[player]?.score ?? 0, maxClueValue(j))

export const boardRemaining = (j) => {
  const b = currentBoard(j)
  if (!b) return 0
  return b.categories.reduce((sum, c) => sum + c.clues.filter((x) => !x.used).length, 0)
}

export function jeopardyChampions(j) {
  if (!j.players.length) return []
  const best = Math.max(...j.players.map((p) => p.score))
  return j.players.flatMap((p, i) => (p.score === best ? [i] : []))
}

export const formatScore = (value, currency = '₱') => {
  const n = Math.round(Number(value) || 0)
  const sign = n < 0 ? '−' : ''
  const abs = Math.abs(n).toLocaleString('en-US')
  if (!currency) return `${sign}${abs}`
  return `${sign}${currency}${abs}`
}

const tidyPlayer = (p, i) => ({
  name: p?.name?.trim() || `Player ${i + 1}`,
  color: p?.color || ['tomato', 'blue', 'mustard', 'bottle'][i % 4],
  seed: Number.isInteger(p?.seed) ? p.seed : i + 1,
  score: 0,
})

const lowestScorer = (players) => {
  let pick = 0
  for (let i = 1; i < players.length; i++) {
    if (players[i].score < players[pick].score) pick = i
  }
  return pick
}

const applyScore = (players, index, delta, allowNegative) =>
  players.map((p, i) => {
    if (i !== index) return p
    const next = p.score + delta
    return { ...p, score: allowNegative ? next : Math.max(0, next) }
  })

const mapCell = (boards, round, cat, row, fn) =>
  boards.map((b, ri) => (ri !== round ? b : {
    ...b,
    categories: b.categories.map((c, ci) => (ci !== cat ? c : {
      ...c,
      clues: c.clues.map((cl, r) => (r !== row ? cl : fn(cl))),
    })),
  }))

export function startJeopardy({
  players,
  boards,
  finalClue,
  currency = '₱',
  turnSec = 15,
  finalSec = 30,
  allowNegative = true,
  lang = 'en',
  config = null,
}) {
  const people = players.slice(0, MAX_PLAYERS).map(tidyPlayer)
  return {
    players: people,
    boards,
    finalClue,
    finalState: {
      wagers: people.map(() => 0),
      locked: people.map(() => false),
      judged: people.map(() => null),
      answerShown: false,
    },
    currency,
    lang: VALID_J_LANGS.has(lang) ? lang : 'en',
    turnSec: Math.max(0, Math.round(Number(turnSec) || 0)),
    finalSec: Math.max(0, Math.round(Number(finalSec) || 0)),
    allowNegative: Boolean(allowNegative),
    round: 0,
    phase: 'board',
    picker: 0,
    active: null,
    answering: null,
    tried: [],
    wager: 0,
    lastResult: null,
    clock: null,
    config,
  }
}

export function jeopardyStep(j, a, now) {
  switch (a.type) {
    case 'J_PICK_CLUE': {
      if (j.phase !== 'board') return null
      const cell = currentBoard(j)?.categories?.[a.cat]?.clues?.[a.row]
      if (!cell || cell.used) return null
      if (cell.dailyDouble) {
        return [{
          ...j,
          active: { cat: a.cat, row: a.row },
          phase: 'dd_wager',
          answering: j.picker,
          tried: [],
          wager: Math.min(cell.value, ddMaxWager(j)),
          lastResult: null,
          clock: null,
        }, 'dailyDouble']
      }
      return [{
        ...j,
        active: { cat: a.cat, row: a.row },
        phase: 'clue_read',
        answering: null,
        tried: [],
        wager: 0,
        lastResult: null,
        clock: null,
      }, 'start']
    }
    case 'J_OPEN_BUZZ':
      if (j.phase !== 'clue_read') return null
      return [{
        ...j,
        phase: 'clue_buzz',
        clock: j.turnSec > 0 ? newClock(j.turnSec * 1000, now) : null,
      }, 'flop']
    case 'J_BUZZ': {
      if (j.phase !== 'clue_read' && j.phase !== 'clue_buzz') return null
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= j.players.length) return null
      if (j.tried.includes(p)) return null
      return [{
        ...j,
        phase: 'clue_answer',
        answering: p,
        clock: j.turnSec > 0 ? newClock(j.turnSec * 1000, now) : null,
      }, 'buzz']
    }
    case 'J_JUDGE': {
      if (j.phase !== 'clue_answer' && j.phase !== 'dd_clue') return null
      const cell = activeClueObj(j)
      if (!cell || j.answering === null) return null
      const correct = Boolean(a.correct)
      const isDd = j.phase === 'dd_clue'
      const amount = isDd ? j.wager : cell.value
      const delta = correct ? amount : -amount
      const players = applyScore(j.players, j.answering, delta, j.allowNegative)
      const actualDelta = players[j.answering].score - j.players[j.answering].score
      const lastResult = { player: j.answering, delta: actualDelta, correct }
      if (correct) {
        return [{
          ...j,
          players,
          phase: 'clue_reveal',
          picker: j.answering,
          clock: null,
          lastResult,
        }, 'award']
      }
      if (isDd) {
        return [{ ...j, players, phase: 'clue_reveal', clock: null, lastResult }, 'wrong']
      }
      const tried = j.tried.includes(j.answering) ? j.tried : [...j.tried, j.answering]
      if (tried.length < j.players.length) {
        return [{
          ...j,
          players,
          tried,
          phase: 'clue_buzz',
          answering: null,
          clock: j.turnSec > 0 ? newClock(j.turnSec * 1000, now) : null,
          lastResult,
        }, 'strike']
      }
      return [{ ...j, players, tried, phase: 'clue_reveal', answering: null, clock: null, lastResult }, 'miss']
    }
    case 'J_SKIP_CLUE':
      if (!['clue_read', 'clue_buzz', 'clue_answer'].includes(j.phase)) return null
      return [{ ...j, phase: 'clue_reveal', answering: null, clock: null, lastResult: null }, 'miss']
    case 'J_DD_WAGER': {
      if (j.phase !== 'dd_wager') return null
      const wager = Math.max(0, Math.min(ddMaxWager(j), Math.round(Number(a.amount) || 0)))
      return [{
        ...j,
        phase: 'dd_clue',
        wager,
        answering: j.picker,
        clock: j.turnSec > 0 ? newClock(j.turnSec * 1000, now) : null,
      }, 'lock']
    }
    case 'J_NEXT': {
      if (j.phase !== 'clue_reveal' || !j.active) return null
      const boards = mapCell(j.boards, j.round, j.active.cat, j.active.row, (cl) => ({ ...cl, used: true }))
      const base = {
        ...j,
        boards,
        active: null,
        answering: null,
        tried: [],
        wager: 0,
        lastResult: null,
        clock: null,
      }
      if (boardRemaining(base) > 0) return [{ ...base, phase: 'board' }, 'flop']
      if (j.round + 1 < j.boards.length) {
        return [{ ...base, round: j.round + 1, phase: 'round_intro', picker: lowestScorer(j.players) }, 'boardFill']
      }
      return [{ ...base, phase: 'final_category' }, 'start']
    }
    case 'J_START_ROUND':
      return j.phase === 'round_intro' ? [{ ...j, phase: 'board' }, 'boardFill'] : null
    case 'J_FINAL_SET_WAGER': {
      if (j.phase !== 'final_category') return null
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= j.players.length) return null
      const max = finalMaxWager(j, p)
      const val = Math.max(0, Math.min(max, Math.round(Number(a.amount) || 0)))
      const wagers = j.finalState.wagers.map((w, i) => (i === p ? val : w))
      const locked = j.finalState.locked.map((l, i) => (i === p ? (a.lock ?? l) : l))
      return [{ ...j, finalState: { ...j.finalState, wagers, locked } }, null]
    }
    case 'J_FINAL_SHOW_CLUE':
      if (j.phase !== 'final_category') return null
      return [{
        ...j,
        phase: 'final_clue',
        clock: j.finalSec > 0 ? newClock(j.finalSec * 1000, now) : null,
      }, 'start']
    case 'J_FINAL_START_REVEAL':
      if (j.phase !== 'final_clue') return null
      return [{ ...j, phase: 'final_reveal', clock: null }, 'flop']
    case 'J_FINAL_SHOW_ANSWER':
      if (j.phase !== 'final_reveal' || j.finalState.answerShown) return null
      return [{ ...j, finalState: { ...j.finalState, answerShown: true } }, 'reveal']
    case 'J_FINAL_JUDGE': {
      if (j.phase !== 'final_reveal') return null
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= j.players.length) return null
      if (j.finalState.judged[p] !== null) return null
      const correct = Boolean(a.correct)
      const wager = j.finalState.wagers[p] ?? 0
      const delta = correct ? wager : -wager
      const players = applyScore(j.players, p, delta, j.allowNegative)
      const actualDelta = players[p].score - j.players[p].score
      const judged = j.finalState.judged.map((x, i) => (i === p ? { correct, wager, delta: actualDelta } : x))
      return [{ ...j, players, finalState: { ...j.finalState, judged } }, correct ? 'award' : 'wrong']
    }
    case 'J_FINISH':
      if (j.phase !== 'final_reveal') return null
      return [{ ...j, phase: 'over', clock: null, finalState: { ...j.finalState, answerShown: true } }, 'win']
    case 'J_TIMEUP':
      return j.clock ? [{ ...j, clock: { ...j.clock, left: 0, since: null } }, 'timeup'] : null
    case 'J_ADD_TIME': {
      if (!j.clock) return null
      const extra = Math.max(1, Math.round(Number(a.seconds) || 15)) * 1000
      const left = j.clock.left + extra
      return [{ ...j, clock: { ...j.clock, left, total: Math.max(j.clock.total, left) } }, null]
    }
    case 'J_SET_TIMER': {
      const turnSec = Math.max(0, Math.round(Number(a.seconds) || 0))
      if (turnSec <= 0) return [{ ...j, turnSec: 0, clock: null }, null]
      const clock = ['clue_buzz', 'clue_answer', 'dd_clue'].includes(j.phase) ? newClock(turnSec * 1000, now) : j.clock
      return [{ ...j, turnSec, clock }, null]
    }
    case 'J_SET_LANG':
      if (!VALID_J_LANGS.has(a.lang) || (j.lang ?? 'en') === a.lang) return null
      return [{ ...j, lang: a.lang }, null]
    case 'J_ADJUST_SCORE': {
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= j.players.length) return null
      const players = j.players.map((pl, i) => {
        if (i !== p) return pl
        const next = a.score !== undefined ? Math.round(Number(a.score) || 0) : pl.score + Math.round(Number(a.delta) || 0)
        return { ...pl, score: j.allowNegative ? next : Math.max(0, next) }
      })
      return [{ ...j, players }, null]
    }
    case 'J_SET_PICKER': {
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= j.players.length) return null
      return [{ ...j, picker: p }, null]
    }
    case 'J_EDIT_CLUE': {
      const patch = a.patch ?? {}
      const inTl = (j.lang ?? 'en') === 'tl'
      if (['final_category', 'final_clue', 'final_reveal'].includes(j.phase)) {
        const fin = j.finalClue
        if (inTl && fin.tl) {
          const tl = {
            category: typeof patch.category === 'string' && patch.category.trim() ? patch.category.trim() : fin.tl.category,
            clue: typeof patch.clue === 'string' && patch.clue.trim() ? patch.clue.trim() : fin.tl.clue,
            answer: typeof patch.answer === 'string' && patch.answer.trim() ? patch.answer.trim() : fin.tl.answer,
          }
          return [{ ...j, finalClue: { ...fin, tl } }, null]
        }
        return [{
          ...j,
          finalClue: {
            ...fin,
            category: typeof patch.category === 'string' && patch.category.trim() ? patch.category.trim() : fin.category,
            clue: typeof patch.clue === 'string' && patch.clue.trim() ? patch.clue.trim() : fin.clue,
            answer: typeof patch.answer === 'string' && patch.answer.trim() ? patch.answer.trim() : fin.answer,
          },
        }, null]
      }
      if (!j.active) return null
      const boards = mapCell(j.boards, j.round, j.active.cat, j.active.row, (cl) => {
        if (inTl && cl.tl) {
          return {
            ...cl,
            tl: {
              clue: typeof patch.clue === 'string' && patch.clue.trim() ? patch.clue.trim() : cl.tl.clue,
              answer: typeof patch.answer === 'string' && patch.answer.trim() ? patch.answer.trim() : cl.tl.answer,
            },
          }
        }
        return {
          ...cl,
          clue: typeof patch.clue === 'string' && patch.clue.trim() ? patch.clue.trim() : cl.clue,
          answer: typeof patch.answer === 'string' && patch.answer.trim() ? patch.answer.trim() : cl.answer,
        }
      })
      return [{ ...j, boards }, null]
    }
    case 'J_TOGGLE_DD': {
      if (j.phase !== 'board') return null
      const cell = currentBoard(j)?.categories?.[a.cat]?.clues?.[a.row]
      if (!cell || cell.used) return null
      return [{ ...j, boards: mapCell(j.boards, j.round, a.cat, a.row, (cl) => ({ ...cl, dailyDouble: !cl.dailyDouble })) }, null]
    }
    case 'J_TOGGLE_USED': {
      if (j.phase !== 'board') return null
      const cell = currentBoard(j)?.categories?.[a.cat]?.clues?.[a.row]
      if (!cell) return null
      return [{ ...j, boards: mapCell(j.boards, j.round, a.cat, a.row, (cl) => ({ ...cl, used: !cl.used })) }, null]
    }
    case 'J_ADVANCE_STAGE': {
      const clear = { active: null, answering: null, tried: [], wager: 0, lastResult: null, clock: null }
      if (a.target === 'next_round' && j.round + 1 < j.boards.length) {
        return [{ ...j, ...clear, round: j.round + 1, phase: 'round_intro', picker: lowestScorer(j.players) }, 'boardFill']
      }
      if (a.target === 'final') {
        return [{ ...j, ...clear, phase: 'final_category' }, 'start']
      }
      if (a.target === 'over') {
        return [{ ...j, ...clear, phase: 'over', finalState: { ...j.finalState, answerShown: true } }, 'win']
      }
      return null
    }
    default:
      return null
  }
}
