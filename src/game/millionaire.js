// Pure reducer and helpers for Top of the Block. One player climbs at a time.
import { newClock, stop } from './clock.js'
import { MAX_PLAYERS } from './limits.js'
import { LEVELS, levelForRung } from './ladder.js'

export const MILLIONAIRE_UNDOABLE = new Set([
  'M_SHOW_QUESTION',
  'M_REVEAL_OPTION',
  'M_SELECT',
  'M_UNSELECT',
  'M_REVEAL_RESULT',
  'M_NEXT',
  'M_WALK',
  'M_REVEAL_WALK_ANSWER',
  'M_FORCE_WRONG',
  'M_FIFTY',
  'M_PHONE_START',
  'M_AUDIENCE_SET',
  'M_SWITCH_QUESTION',
  'M_TOGGLE_LIFELINE',
  'M_JUMP_RUNG',
  'M_EDIT_QUESTION',
  'M_EDIT_RUNG',
  'M_STANDINGS',
  'M_NEXT_PLAYER',
])

const ZERO_PAYOUT = { amount: 0, label: '' }

export const MILLIONAIRE_LANGS = [
  { id: 'en', label: 'English' },
  { id: 'tl', label: 'Tagalog' },
]

const VALID_M_LANGS = new Set(['en', 'tl'])

// Returns a question object displaying in `lang` (English or Tagalog only).
export function questionInLang(q, lang = 'en') {
  if (!q || lang !== 'tl' || !q.tl) return q
  return {
    ...q,
    question: q.tl.question || q.question,
    options: Array.isArray(q.tl.options) && q.tl.options.length === 4 ? q.tl.options : q.options,
    note: q.tl.note ?? q.note,
  }
}

export const currentQuestion = (m) => m.questions[m.rung]
export const currentPayout = (m) => (m.cleared > 0 ? m.ladder[m.cleared - 1] : ZERO_PAYOUT)
export const safePayout = (m) => {
  for (let i = m.cleared - 1; i >= 0; i--) {
    if (m.ladder[i]?.safe) return m.ladder[i]
  }
  return ZERO_PAYOUT
}

export const usable = (m, key) => m.lifelines[key].enabled && !m.lifelines[key].used

// Games saved before turns existed only have `player`.
export const contestantsOf = (m) => m.contestants ?? [m.player]
export const turnOf = (m) => m.turn ?? 0
export const isLastTurn = (m) => turnOf(m) >= contestantsOf(m).length - 1

// The floor a payout belongs to, which settles equal amounts on an edited ladder.
const paidFloor = (m) => {
  if (m.lastOutcome !== 'wrong') return m.cleared
  for (let i = m.cleared - 1; i >= 0; i--) if (m.ladder[i].safe) return i + 1
  return 0
}

// Indexes of the players with the highest prize. Ties are shared.
export function champions(m) {
  const done = (m.results ?? []).filter(Boolean)
  const beats = (a, b) => a.payout.amount - b.payout.amount || a.paid - b.paid
  const best = done.reduce((top, x) => (!top || beats(x, top) > 0 ? x : top), null)
  if (!best || (best.payout.amount === 0 && best.paid === 0)) return []
  return m.results.flatMap((x, i) => (x && beats(x, best) === 0 ? [i] : []))
}

export function pickFiftyEliminations(correct, random = Math.random) {
  const wrong = [0, 1, 2, 3].filter((i) => i !== correct)
  const out = []
  while (out.length < 2 && wrong.length > 0) {
    out.push(wrong.splice(Math.floor(random() * wrong.length), 1)[0])
  }
  return out.sort((a, b) => a - b)
}

export function countsToPercents(counts, eliminated = []) {
  const elim = new Set(eliminated)
  const active = [0, 1, 2, 3].map((i) => (elim.has(i) ? 0 : Math.max(0, Math.round(Number(counts[i]) || 0))))
  const total = active.reduce((s, n) => s + n, 0)
  if (total === 0) return [0, 0, 0, 0]
  const raw = active.map((n) => (n * 100) / total)
  const out = raw.map((v) => Math.floor(v))
  let rem = 100 - out.reduce((s, n) => s + n, 0)
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v), active: !elim.has(i) }))
    .filter((x) => x.active)
    .sort((a, b) => b.frac - a.frac)
  for (let k = 0; k < rem && order.length > 0; k++) {
    out[order[k % order.length].i] += 1
  }
  return out
}

export function simulateAudience(correct, eliminated = [], level = 1, mode = 'helpful', random = Math.random) {
  const elim = new Set(eliminated)
  const active = [0, 1, 2, 3].filter((i) => !elim.has(i))
  if (active.length === 0) return [0, 0, 0, 0]
  if (active.length === 1) {
    const solo = [0, 0, 0, 0]
    solo[active[0]] = 100
    return solo
  }

  const weights = [0, 0, 0, 0]
  if (mode === 'chaotic') {
    const wrong = active.filter((i) => i !== correct)
    const decoy = wrong.length ? wrong[Math.floor(random() * wrong.length)] : null
    const trollPick = decoy !== null && random() < 0.6
    for (const i of active) {
      if (trollPick && i === decoy) weights[i] = 48 + random() * 24
      else if (trollPick && i === correct) weights[i] = 12 + random() * 14
      else weights[i] = 18 + random() * 18
    }
  } else {
    // The neighbors are sure of easy questions and split on hard ones.
    const target = 70 - (level * 40) / LEVELS + random() * 16
    const rest = 100 - target
    const wrong = active.filter((i) => i !== correct)
    const wRaw = wrong.map(() => 0.3 + random())
    const wSum = wRaw.reduce((s, n) => s + n, 0) || 1
    weights[correct] = elim.has(correct) ? 0 : target
    wrong.forEach((idx, k) => { weights[idx] = (rest * wRaw[k]) / wSum })
  }

  const sum = weights.reduce((s, n) => s + n, 0) || 1
  const raw = weights.map((w, i) => (elim.has(i) ? 0 : (w * 100) / sum))
  const out = raw.map((v) => Math.floor(v))
  const rem = 100 - out.reduce((s, n) => s + n, 0)
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v), active: !elim.has(i) }))
    .filter((x) => x.active)
    .sort((a, b) => b.frac - a.frac)
  for (let k = 0; k < rem && order.length > 0; k++) {
    out[order[k % order.length].i] += 1
  }
  return out
}

const tidyPlayer = (p, i) => ({
  name: p?.name?.trim() || `Player ${i + 1}`,
  color: p?.color || 'tomato',
  seed: Number.isInteger(p?.seed) ? p.seed : i + 1,
})

// Everything that starts over for each player.
const freshClimb = ({ questions, backups }) => ({
  questions,
  backups: backups ?? {},
  rung: 0,
  cleared: 0,
  phase: 'intro',
  shownOptions: 0,
  selected: null,
  eliminated: [],
  lastOutcome: null,
  revealWalkAnswer: false,
  won: false,
  payout: ZERO_PAYOUT,
  clock: null,
  phoneClock: null,
  audience: null,
})

export function startMillionaire({
  player,
  contestants = [player],
  currency = '₱',
  ladder,
  questions,
  backups,
  lifelines,
  turnSec = 0,
  phoneSec = 30,
  lang = 'en',
  config = null,
}) {
  const people = contestants.slice(0, MAX_PLAYERS).map(tidyPlayer)
  const life = (key) => ({ enabled: lifelines?.[key] ?? true, used: false })
  return {
    ...freshClimb({ questions, backups }),
    contestants: people,
    turn: 0,
    results: people.map(() => null),
    player: people[0],
    currency,
    lang: VALID_M_LANGS.has(lang) ? lang : 'en',
    ladder: ladder.map((r) => ({ amount: Number(r.amount) || 0, label: r.label?.trim() || '', safe: Boolean(r.safe) })),
    turnSec: Math.max(0, Math.round(Number(turnSec) || 0)),
    phoneSec: Math.max(5, Math.round(Number(phoneSec) || 30)),
    lifelines: { fifty: life('fifty'), phone: life('phone'), audience: life('audience'), switchQ: life('switchQ') },
    config,
  }
}

// Takes a spare question from the nearest difficulty, the easier one on a tie.
function pullBackup(backups, level) {
  const near = Object.keys(backups).map(Number).filter((l) => backups[l].length)
    .sort((a, b) => Math.abs(a - level) - Math.abs(b - level) || a - b)[0]
  if (near === undefined) return null
  const [question, ...rest] = backups[near]
  return { question, backups: { ...backups, [near]: rest } }
}

export const totalBackups = (m) => Object.values(m.backups ?? {}).reduce((sum, list) => sum + list.length, 0)

export function millionaireStep(m, a, now) {
  switch (a.type) {
    case 'M_SHOW_QUESTION': {
      if (m.phase !== 'intro') return null
      const showAll = a.showAll ?? true
      const shownOptions = showAll ? 4 : 0
      const clock = showAll && m.turnSec > 0 ? newClock(m.turnSec * 1000, now) : null
      return [{ ...m, phase: 'question', shownOptions, selected: null, eliminated: [], audience: null, clock, phoneClock: null }, 'lights']
    }
    case 'M_REVEAL_OPTION': {
      if (m.phase !== 'question' || m.shownOptions >= 4) return null
      const shownOptions = a.all ? 4 : Math.min(4, m.shownOptions + 1)
      const clock = shownOptions === 4 && m.turnSec > 0 && !m.clock ? newClock(m.turnSec * 1000, now) : m.clock
      return [{ ...m, shownOptions, clock }, 'option']
    }
    case 'M_SELECT': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      const { index } = a
      if (!Number.isInteger(index) || index < 0 || index > 3) return null
      if (index >= m.shownOptions || m.eliminated.includes(index)) return null
      if (m.phase === 'locked' && m.selected === index) return null
      return [{ ...m, phase: 'locked', selected: index, clock: stop(m.clock, now), phoneClock: null }, 'lock']
    }
    case 'M_UNSELECT':
      return m.phase === 'locked' ? [{ ...m, phase: 'question', selected: null }, 'flop'] : null
    case 'M_REVEAL_RESULT': {
      if (m.phase !== 'locked' || m.selected === null) return null
      const q = currentQuestion(m)
      if (m.selected === q.correct) {
        const cleared = Math.max(m.cleared, m.rung + 1)
        const rungObj = m.ladder[m.rung]
        if (m.rung >= m.ladder.length - 1) {
          return [{
            ...m, cleared, phase: 'over', won: true, payout: rungObj,
            lastOutcome: 'correct', clock: null, phoneClock: null,
          }, 'win']
        }
        return [{
          ...m, cleared, phase: 'result', payout: rungObj,
          lastOutcome: 'correct', clock: null, phoneClock: null,
        }, rungObj.safe ? 'safe' : 'right']
      }
      return [{
        ...m, phase: 'result', lastOutcome: 'wrong', payout: safePayout(m),
        clock: null, phoneClock: null,
      }, 'wrong']
    }
    case 'M_FORCE_WRONG': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      // A correct pick that was ruled wrong must not show as the right answer.
      const selected = m.selected === currentQuestion(m).correct ? null : m.selected
      return [{
        ...m, selected, phase: 'result', lastOutcome: 'wrong', payout: safePayout(m),
        clock: null, phoneClock: null,
      }, 'wrong']
    }
    case 'M_NEXT': {
      if (m.phase === 'result' && m.lastOutcome === 'wrong') {
        return [{ ...m, phase: 'over', won: false, clock: null, phoneClock: null }, 'flop']
      }
      if (m.phase === 'walked') {
        return [{ ...m, phase: 'over', won: false, clock: null, phoneClock: null }, 'flop']
      }
      if (m.phase === 'result' && m.lastOutcome === 'correct') {
        if (m.rung >= m.ladder.length - 1) {
          return [{ ...m, phase: 'over', won: true, payout: m.ladder[m.rung], clock: null, phoneClock: null }, 'win']
        }
        return [{
          ...m, rung: m.rung + 1, phase: 'intro', shownOptions: 0,
          selected: null, eliminated: [], lastOutcome: null, revealWalkAnswer: false,
          audience: null, clock: null, phoneClock: null,
        }, 'flop']
      }
      return null
    }
    case 'M_WALK': {
      if (!['intro', 'question', 'locked'].includes(m.phase)) return null
      return [{
        ...m, phase: 'walked', payout: currentPayout(m), revealWalkAnswer: false,
        clock: null, phoneClock: null,
      }, 'walk']
    }
    case 'M_REVEAL_WALK_ANSWER':
      return m.phase === 'walked' && !m.revealWalkAnswer ? [{ ...m, revealWalkAnswer: true }, 'reveal'] : null
    case 'M_TIMEUP':
      return m.phase === 'question' && m.clock
        ? [{ ...m, clock: { ...m.clock, left: 0, since: null } }, 'timeup']
        : null
    case 'M_PHONE_TIMEUP':
      return m.phoneClock
        ? [{ ...m, phoneClock: { ...m.phoneClock, left: 0, since: null } }, 'timeup']
        : null
    case 'M_ADD_TIME': {
      const extra = Math.max(1, Math.round(Number(a.seconds) || 15)) * 1000
      if (m.phoneClock) {
        const left = m.phoneClock.left + extra
        return [{ ...m, phoneClock: { ...m.phoneClock, left, total: Math.max(m.phoneClock.total, left) } }, null]
      }
      if (m.clock) {
        const left = m.clock.left + extra
        return [{ ...m, clock: { ...m.clock, left, total: Math.max(m.clock.total, left) } }, null]
      }
      return null
    }
    case 'M_SET_TIMER': {
      const turnSec = Math.max(0, Math.round(Number(a.seconds) || 0))
      if (turnSec <= 0) return [{ ...m, turnSec: 0, clock: null }, null]
      const clock = m.phase === 'question' && m.shownOptions === 4 ? newClock(turnSec * 1000, now) : m.clock
      return [{ ...m, turnSec, clock }, null]
    }
    case 'M_FIFTY': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      if (!usable(m, 'fifty') || m.shownOptions < 4) return null
      const q = currentQuestion(m)
      const raw = Array.isArray(a.indices) ? [...new Set(a.indices)] : null
      if (!raw || raw.length !== 2) return null
      if (!raw.every((i) => Number.isInteger(i) && i >= 0 && i <= 3 && i !== q.correct)) return null
      const eliminated = raw.sort((x, y) => x - y)
      const lostPick = m.selected !== null && eliminated.includes(m.selected)
      return [{
        ...m,
        eliminated,
        audience: null,
        selected: lostPick ? null : m.selected,
        phase: lostPick ? 'question' : m.phase,
        lifelines: { ...m.lifelines, fifty: { ...m.lifelines.fifty, used: true } },
      }, 'lifeline']
    }
    case 'M_PHONE_START': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      if (!usable(m, 'phone')) return null
      const secs = Math.max(5, Math.round(Number(a.seconds ?? m.phoneSec) || m.phoneSec))
      return [{
        ...m,
        clock: stop(m.clock, now),
        phoneClock: newClock(secs * 1000, now),
        lifelines: { ...m.lifelines, phone: { ...m.lifelines.phone, used: true } },
      }, 'lifeline']
    }
    case 'M_PHONE_END':
      return m.phoneClock ? [{ ...m, phoneClock: null }, 'flop'] : null
    case 'M_AUDIENCE_SET': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      if (!usable(m, 'audience') || m.shownOptions < 4) return null
      if (!Array.isArray(a.percents) || a.percents.length !== 4) return null
      const percents = a.percents.map((n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
      return [{
        ...m,
        audience: { percents, shown: true },
        lifelines: { ...m.lifelines, audience: { ...m.lifelines.audience, used: true } },
      }, 'lifeline']
    }
    case 'M_AUDIENCE_HIDE':
      return m.audience ? [{ ...m, audience: { ...m.audience, shown: false } }, null] : null
    case 'M_SWITCH_QUESTION': {
      if (!['intro', 'question', 'locked'].includes(m.phase)) return null
      if (a.consumeLifeline && !usable(m, 'switchQ')) return null
      const drawn = pullBackup(m.backups, currentQuestion(m)?.level ?? levelForRung(m.rung, m.ladder.length))
      if (!drawn) return null
      const questions = m.questions.map((item, i) => (i === m.rung ? drawn.question : item))
      const stayIntro = m.phase === 'intro'
      return [{
        ...m,
        questions,
        seen: [...(m.seen ?? []), currentQuestion(m).id],
        backups: drawn.backups,
        phase: stayIntro ? 'intro' : 'question',
        shownOptions: stayIntro ? 0 : 4,
        selected: null,
        eliminated: [],
        audience: null,
        phoneClock: null,
        clock: !stayIntro && m.turnSec > 0 ? newClock(m.turnSec * 1000, now) : null,
        lifelines: a.consumeLifeline ? { ...m.lifelines, switchQ: { ...m.lifelines.switchQ, used: true } } : m.lifelines,
      }, a.consumeLifeline ? 'lifeline' : 'flop']
    }
    case 'M_TOGGLE_LIFELINE': {
      const { key, field = 'used' } = a
      if (!m.lifelines[key] || (field !== 'used' && field !== 'enabled')) return null
      return [{
        ...m,
        lifelines: { ...m.lifelines, [key]: { ...m.lifelines[key], [field]: !m.lifelines[key][field] } },
      }, null]
    }
    case 'M_EDIT_QUESTION': {
      const cur = currentQuestion(m)
      const patch = a.patch ?? {}
      const inTl = (m.lang ?? 'en') === 'tl' && Boolean(cur.tl)
      const base = inTl ? cur.tl : cur
      const options = Array.isArray(patch.options) && patch.options.length === 4
        ? patch.options.map((o, i) => (typeof o === 'string' && o.trim() ? o.trim() : base.options[i]))
        : base.options
      const correct = Number.isInteger(patch.correct) && patch.correct >= 0 && patch.correct <= 3 ? patch.correct : cur.correct
      const editedText = typeof patch.question === 'string' && patch.question.trim() ? patch.question.trim() : base.question
      const editedNote = typeof patch.note === 'string' ? patch.note.trim() : base.note
      const updated = inTl
        ? { ...cur, correct, tl: { question: editedText, options, note: editedNote } }
        : { ...cur, question: editedText, options, correct, note: editedNote }
      const questions = m.questions.map((item, i) => (i === m.rung ? updated : item))
      const eliminated = m.eliminated.includes(correct) ? [] : m.eliminated
      const selected = m.selected !== null && eliminated.includes(m.selected) ? null : m.selected
      const phase = m.phase === 'locked' && selected === null ? 'question' : m.phase
      return [{ ...m, questions, eliminated, selected, phase }, null]
    }
    case 'M_SET_LANG':
      if (!VALID_M_LANGS.has(a.lang) || (m.lang ?? 'en') === a.lang) return null
      return [{ ...m, lang: a.lang }, null]
    case 'M_EDIT_RUNG': {
      const { index, patch = {} } = a
      if (!Number.isInteger(index) || index < 0 || index >= m.ladder.length) return null
      const ladder = m.ladder.map((r, i) => {
        if (i !== index) return r
        return {
          amount: patch.amount !== undefined ? Math.max(0, Math.round(Number(patch.amount) || 0)) : r.amount,
          label: patch.label !== undefined ? String(patch.label).trim() : r.label,
          safe: patch.safe !== undefined ? Boolean(patch.safe) : r.safe,
        }
      })
      return [{ ...m, ladder }, null]
    }
    case 'M_JUMP_RUNG': {
      const { rung } = a
      if (!Number.isInteger(rung) || rung < 0 || rung >= m.ladder.length || m.phase === 'standings') return null
      return [{
        ...m,
        rung,
        cleared: rung,
        phase: 'intro',
        shownOptions: 0,
        selected: null,
        eliminated: [],
        lastOutcome: null,
        revealWalkAnswer: false,
        won: false,
        payout: rung > 0 ? m.ladder[rung - 1] : ZERO_PAYOUT,
        audience: null,
        clock: null,
        phoneClock: null,
      }, 'flop']
    }
    case 'M_STANDINGS': {
      if (m.phase !== 'over' || contestantsOf(m).length < 2) return null
      const mine = { payout: m.payout, floor: m.cleared, paid: paidFloor(m), won: m.won }
      const next = { ...m, phase: 'standings', results: m.results.map((x, i) => (i === m.turn ? mine : x)) }
      return [next, isLastTurn(m) && champions(next).length ? 'win' : 'flop']
    }
    case 'M_NEXT_PLAYER': {
      if (m.phase !== 'standings' || isLastTurn(m)) return null
      const turn = m.turn + 1
      const lifelines = Object.fromEntries(Object.entries(m.lifelines).map(([key, l]) => [key, { ...l, used: false }]))
      return [{ ...m, ...freshClimb(a), seen: a.seen ?? [], turn, player: m.contestants[turn], lifelines }, 'flop']
    }
    case 'M_CUE':
      return a.sound ? [m, a.sound] : null
    default:
      return null
  }
}
