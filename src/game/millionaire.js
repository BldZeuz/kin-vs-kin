// Pure reducer and helpers for Who Wants to Be a Millionaire (solo hot seat).
import { newClock, stop } from './clock.js'
import { tierForRung } from './ladder.js'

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
])

const ZERO_PAYOUT = { amount: 0, label: '' }

export const currentQuestion = (m) => m.questions[m.rung]
export const currentPayout = (m) => (m.cleared > 0 ? m.ladder[m.cleared - 1] : ZERO_PAYOUT)
export const safePayout = (m) => {
  for (let i = m.cleared - 1; i >= 0; i--) {
    if (m.ladder[i]?.safe) return m.ladder[i]
  }
  return ZERO_PAYOUT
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

export function simulateAudience(correct, eliminated = [], tier = 1, mode = 'helpful', random = Math.random) {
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
    const [lowPct, span] = tier === 1 ? [62, 16] : tier === 2 ? [42, 16] : [30, 16]
    const target = Math.min(86, lowPct + random() * span)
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

export const startMillionaire = ({
  player,
  currency = '₱',
  ladder,
  questions,
  backups = { 1: [], 2: [], 3: [] },
  lifelines,
  turnSec = 0,
  phoneSec = 30,
  config = null,
}) => ({
  player: {
    name: player?.name?.trim() || 'Player 1',
    color: player?.color || 'tomato',
    seed: Number.isInteger(player?.seed) ? player.seed : 1,
  },
  currency,
  ladder: ladder.map((r) => ({ amount: Number(r.amount) || 0, label: r.label?.trim() || '', safe: Boolean(r.safe) })),
  questions,
  backups: { 1: [...(backups[1] ?? [])], 2: [...(backups[2] ?? [])], 3: [...(backups[3] ?? [])] },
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
  turnSec: Math.max(0, Math.round(Number(turnSec) || 0)),
  phoneSec: Math.max(5, Math.round(Number(phoneSec) || 30)),
  clock: null,
  phoneClock: null,
  lifelines: {
    fifty: { enabled: lifelines?.fifty ?? true, used: false },
    phone: { enabled: lifelines?.phone ?? true, used: false },
    audience: { enabled: lifelines?.audience ?? true, used: false },
    switchQ: { enabled: lifelines?.switchQ ?? true, used: false },
  },
  audience: null,
  config,
})

function pullBackup(backups, tier) {
  const copy = { 1: [...(backups[1] ?? [])], 2: [...(backups[2] ?? [])], 3: [...(backups[3] ?? [])] }
  const order = [tier, ...[1, 2, 3].filter((t) => t !== tier)]
  for (const t of order) {
    if (copy[t].length > 0) {
      const next = copy[t].shift()
      return { question: next, backups: copy }
    }
  }
  return null
}

export function totalBackups(m) {
  return (m.backups?.[1]?.length ?? 0) + (m.backups?.[2]?.length ?? 0) + (m.backups?.[3]?.length ?? 0)
}

export function millionaireStep(m, a, now) {
  switch (a.type) {
    case 'M_SHOW_QUESTION': {
      if (m.phase !== 'intro') return null
      const showAll = a.showAll ?? true
      const shownOptions = showAll ? 4 : 0
      const clock = showAll && m.turnSec > 0 ? newClock(m.turnSec * 1000, now) : null
      return [{ ...m, phase: 'question', shownOptions, selected: null, eliminated: [], audience: null, clock, phoneClock: null }, 'start']
    }
    case 'M_REVEAL_OPTION': {
      if (m.phase !== 'question' || m.shownOptions >= 4) return null
      const shownOptions = a.all ? 4 : Math.min(4, m.shownOptions + 1)
      const clock = shownOptions === 4 && m.turnSec > 0 && !m.clock ? newClock(m.turnSec * 1000, now) : m.clock
      return [{ ...m, shownOptions, clock }, 'flop']
    }
    case 'M_SELECT': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      const { index } = a
      if (!Number.isInteger(index) || index < 0 || index > 3) return null
      if (index >= m.shownOptions || m.eliminated.includes(index)) return null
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
        }, rungObj.safe ? 'safe' : 'award']
      }
      return [{
        ...m, phase: 'result', lastOutcome: 'wrong', payout: safePayout(m),
        clock: null, phoneClock: null,
      }, 'wrong']
    }
    case 'M_FORCE_WRONG': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      return [{
        ...m, phase: 'result', lastOutcome: 'wrong', payout: safePayout(m),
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
      const q = currentQuestion(m)
      const raw = Array.isArray(a.indices) ? [...new Set(a.indices)] : null
      if (!raw || raw.length !== 2) return null
      if (!raw.every((i) => Number.isInteger(i) && i >= 0 && i <= 3 && i !== q.correct)) return null
      const eliminated = raw.sort((x, y) => x - y)
      const lostPick = m.selected !== null && eliminated.includes(m.selected)
      return [{
        ...m,
        eliminated,
        selected: lostPick ? null : m.selected,
        phase: lostPick ? 'question' : m.phase,
        lifelines: a.free ? m.lifelines : { ...m.lifelines, fifty: { ...m.lifelines.fifty, used: true } },
      }, 'lifeline']
    }
    case 'M_PHONE_START': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      const secs = Math.max(5, Math.round(Number(a.seconds ?? m.phoneSec) || m.phoneSec))
      return [{
        ...m,
        clock: stop(m.clock, now),
        phoneClock: newClock(secs * 1000, now),
        lifelines: a.free ? m.lifelines : { ...m.lifelines, phone: { ...m.lifelines.phone, used: true } },
      }, 'lifeline']
    }
    case 'M_PHONE_END':
      return m.phoneClock ? [{ ...m, phoneClock: null }, 'flop'] : null
    case 'M_AUDIENCE_SET': {
      if (m.phase !== 'question' && m.phase !== 'locked') return null
      if (!Array.isArray(a.percents) || a.percents.length !== 4) return null
      const percents = a.percents.map((n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
      const shown = a.shown ?? true
      const mode = a.mode ?? 'helpful'
      return [{
        ...m,
        audience: { percents, shown, mode },
        lifelines: shown && !a.free ? { ...m.lifelines, audience: { ...m.lifelines.audience, used: true } } : m.lifelines,
      }, shown ? 'lifeline' : null]
    }
    case 'M_AUDIENCE_HIDE':
      return m.audience ? [{ ...m, audience: { ...m.audience, shown: false } }, null] : null
    case 'M_SWITCH_QUESTION': {
      if (!['intro', 'question', 'locked'].includes(m.phase)) return null
      const tier = currentQuestion(m)?.tier ?? tierForRung(m.rung, m.ladder.length)
      const drawn = pullBackup(m.backups, tier)
      if (!drawn) return null
      const questions = m.questions.map((item, i) => (i === m.rung ? drawn.question : item))
      const stayIntro = m.phase === 'intro'
      return [{
        ...m,
        questions,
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
      const options = Array.isArray(patch.options) && patch.options.length === 4
        ? patch.options.map((o, i) => (typeof o === 'string' && o.trim() ? o.trim() : cur.options[i]))
        : cur.options
      const correct = Number.isInteger(patch.correct) && patch.correct >= 0 && patch.correct <= 3 ? patch.correct : cur.correct
      const updated = {
        ...cur,
        question: typeof patch.question === 'string' && patch.question.trim() ? patch.question.trim() : cur.question,
        options,
        correct,
        note: typeof patch.note === 'string' ? patch.note.trim() : cur.note,
      }
      const questions = m.questions.map((item, i) => (i === m.rung ? updated : item))
      const eliminated = m.eliminated.includes(correct) ? [] : m.eliminated
      const selected = m.selected !== null && eliminated.includes(m.selected) ? null : m.selected
      return [{ ...m, questions, eliminated, selected }, null]
    }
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
      if (!Number.isInteger(rung) || rung < 0 || rung >= m.ladder.length) return null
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
    case 'M_CUE':
      return a.sound ? [m, a.sound] : null
    default:
      return null
  }
}
