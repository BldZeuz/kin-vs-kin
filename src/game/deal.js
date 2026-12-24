// Pure prize-board builder, Banker math, and reducer for Briefcase Negotiation.
import { MAX_PLAYERS } from './limits.js'
import { CURRENCIES, formatMoney, formatRung, niceRound } from './ladder.js'

export { CURRENCIES, formatMoney, formatRung }
export const MIN_CASES = 8
export const MAX_CASES = 26
export const DEFAULT_CASES = 16

export const DEAL_PRESETS = {
  family: {
    id: 'family',
    name: 'Family night, 16',
    currency: '₱',
    count: 16,
    amounts: [1, 5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 650, 800, 1000],
  },
  quick: {
    id: 'quick',
    name: 'Quick, 12',
    currency: '₱',
    count: 12,
    amounts: [1, 5, 10, 20, 50, 75, 100, 150, 200, 300, 400, 500],
  },
  stakes: {
    id: 'stakes',
    name: 'Big stakes, 20',
    currency: '₱',
    count: 20,
    amounts: [1, 5, 10, 20, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000],
  },
  classic: {
    id: 'classic',
    name: 'Classic, 26',
    currency: '$',
    count: 26,
    amounts: [1, 2, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750, 1000, 5000, 10000, 25000, 50000, 75000, 100000, 200000, 300000, 400000, 500000, 750000, 1000000],
  },
}

export const DEAL_UNDOABLE = new Set([
  'D_PICK_OWN',
  'D_SELECT_CASE',
  'D_UNSELECT_CASE',
  'D_OPEN_CASE',
  'D_RING_BANKER',
  'D_SKIP_BANKER',
  'D_SEND_OFFER',
  'D_TAKE_DEAL',
  'D_NO_DEAL',
  'D_ACCEPT_SWAP',
  'D_KEEP_CASE',
  'D_REVEAL_OWN',
  'D_SECRET_SWAP',
  'D_EDIT_PRIZE',
  'D_ADJUST_TO_OPEN',
  'D_SET_CASE_STATE',
  'D_STANDINGS',
  'D_NEXT_PLAYER',
])

const ZERO_PAYOUT = { amount: 0, label: '' }

export function buildBoard({ low, high, count = DEFAULT_CASES } = {}) {
  const n = Math.min(MAX_CASES, Math.max(MIN_CASES, Math.round(Number(count) || DEFAULT_CASES)))
  const lo = Math.max(1, Math.round(Number(low) || 1))
  const hi = Math.max(lo, Math.round(Number(high) || lo))

  const amounts = new Array(n)
  amounts[0] = lo
  amounts[n - 1] = hi
  for (let i = 1; i < n - 1; i++) {
    const raw = lo * Math.pow(hi / lo, Math.pow(i / (n - 1), 1.35))
    const prev = amounts[i - 1]
    const remaining = n - 1 - i
    let val = niceRound(raw)
    if (hi - prev >= remaining) {
      if (val <= prev) val = prev + 1
      const maxAllowed = hi - remaining
      if (val > maxAllowed) val = maxAllowed
    } else {
      val = Math.min(hi, Math.max(prev, val))
    }
    amounts[i] = val
  }
  return amounts.map((amount, id) => ({ id, amount, label: '' }))
}

export const boardFromPreset = (preset) =>
  preset.amounts.map((amount, id) => ({ id, amount, label: '' }))

const STANDARD_SCHEDULES = {
  26: [6, 5, 4, 3, 2, 1, 1, 1, 1],
  20: [5, 4, 3, 2, 1, 1, 1, 1],
  16: [4, 3, 2, 2, 1, 1, 1],
  12: [3, 2, 2, 1, 1, 1],
}

export function defaultSchedule(count) {
  if (STANDARD_SCHEDULES[count]) return [...STANDARD_SCHEDULES[count]]
  const target = Math.max(1, count - 2)
  const out = []
  let rem = target
  let step = Math.max(2, Math.round(count / 4))
  while (rem > 0) {
    if (step >= 2 && rem > 1) {
      const take = Math.min(step, rem)
      out.push(take)
      rem -= take
      step -= 1
    } else {
      out.push(1)
      rem -= 1
    }
  }
  return out
}

export function shuffleCases(board, rigged = {}, random = Math.random) {
  const n = board.length
  const validIds = new Set(board.map((p) => p.id))
  const assigned = new Map()
  const usedIds = new Set()

  if (rigged && typeof rigged === 'object') {
    for (const [k, rawId] of Object.entries(rigged)) {
      const num = Number(k)
      const prizeId = Number(rawId)
      if (!Number.isInteger(num) || num < 1 || num > n) continue
      if (!validIds.has(prizeId) || usedIds.has(prizeId)) continue
      assigned.set(num, prizeId)
      usedIds.add(prizeId)
    }
  }

  const bag = board.map((p) => p.id).filter((id) => !usedIds.has(id))
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }

  return Array.from({ length: n }, (_, idx) => {
    const num = idx + 1
    const prizeId = assigned.has(num) ? assigned.get(num) : bag.shift()
    return { num, prizeId, opened: false }
  })
}

export const prizeById = (d, id) => d.board.find((p) => p.id === id) ?? ZERO_PAYOUT

export function remainingPrizes(d) {
  const ids = new Set(d.cases.filter((c) => !c.opened).map((c) => c.prizeId))
  return d.board.filter((p) => ids.has(p.id))
}

export const othersUnopened = (d) =>
  d.cases.filter((c) => !c.opened && c.num !== d.playerCase)

export function isHighPrize(d, prizeId) {
  const sorted = [...d.board].sort((a, b) => a.amount - b.amount || a.id - b.id)
  const pos = sorted.findIndex((p) => p.id === prizeId)
  return pos >= Math.floor(d.board.length / 2)
}

export function expectedValue(d) {
  const rem = remainingPrizes(d)
  if (!rem.length) return 0
  return rem.reduce((sum, p) => sum + p.amount, 0) / rem.length
}

export function suggestedOffer(d) {
  const rem = remainingPrizes(d)
  if (!rem.length) return 0
  const ev = expectedValue(d)
  const totalToOpen = Math.max(1, d.cases.length - 2)
  const opened = d.cases.filter((c) => c.opened).length
  const progress = Math.min(1, opened / totalToOpen)
  const factor = 0.38 + 0.54 * Math.pow(progress, 1.4)
  const amounts = rem.map((p) => p.amount)
  const minAmt = Math.min(...amounts)
  const maxAmt = Math.max(...amounts)
  return Math.max(minAmt, Math.min(maxAmt, niceRound(ev * factor)))
}

export const dealContestants = (d) => d.contestants ?? [d.player]
export const dealTurn = (d) => d.turn ?? 0
export const dealIsLastTurn = (d) => dealTurn(d) >= dealContestants(d).length - 1

export function dealChampions(d) {
  const done = (d.results ?? []).filter(Boolean)
  const best = done.reduce((top, x) => (!top || x.payout.amount > top.payout.amount ? x : top), null)
  if (!best || (best.payout.amount === 0 && !best.payout.label)) return []
  return d.results.flatMap((x, i) => (x && x.payout.amount === best.payout.amount ? [i] : []))
}

const tidyPlayer = (p, i) => ({
  name: p?.name?.trim() || `Player ${i + 1}`,
  color: p?.color || 'plum',
  seed: Number.isInteger(p?.seed) ? p.seed : i + 1,
})

const freshTurn = ({ cases, schedule }) => ({
  cases: cases.map((c) => ({ num: c.num, prizeId: c.prizeId, opened: Boolean(c.opened) })),
  phase: 'pick_own',
  round: 0,
  toOpen: schedule[0] ?? 1,
  playerCase: null,
  selectedCase: null,
  lastReveal: null,
  offer: null,
  offerHistory: [],
  dealt: false,
  swapped: false,
  payout: ZERO_PAYOUT,
})

export function startDeal({
  player,
  contestants = [player],
  currency = '₱',
  board,
  cases,
  schedule,
  twoStepReveal = true,
  allowSwap = true,
  config = null,
}) {
  const people = contestants.slice(0, MAX_PLAYERS).map(tidyPlayer)
  const cleanBoard = board.map((p, idx) => ({
    id: p.id ?? idx,
    amount: Math.max(0, Math.round(Number(p.amount) || 0)),
    label: p.label?.trim() || '',
  }))
  const sched = Array.isArray(schedule) && schedule.length ? [...schedule] : defaultSchedule(cleanBoard.length)
  const initCases = Array.isArray(cases) && cases.length === cleanBoard.length ? cases : shuffleCases(cleanBoard)
  return {
    ...freshTurn({ cases: initCases, schedule: sched }),
    contestants: people,
    turn: 0,
    results: people.map(() => null),
    player: people[0],
    currency,
    board: cleanBoard,
    schedule: sched,
    twoStepReveal: Boolean(twoStepReveal),
    allowSwap: Boolean(allowSwap),
    config,
  }
}

const findCase = (d, num) => d.cases.find((c) => c.num === num) ?? null

export function dealStep(d, a) {
  switch (a.type) {
    case 'D_PICK_OWN': {
      if (d.phase !== 'pick_own') return null
      if (!findCase(d, a.num)) return null
      return [{ ...d, playerCase: a.num, phase: 'pick_open', round: 0, toOpen: d.schedule[0] ?? 1 }, 'start']
    }
    case 'D_SELECT_CASE': {
      if (d.phase !== 'pick_open' && d.phase !== 'dealt_playout') return null
      const c = findCase(d, a.num)
      if (!c || c.opened || c.num === d.playerCase) return null
      if (d.selectedCase === c.num) return null
      return [{ ...d, selectedCase: c.num }, 'lock']
    }
    case 'D_UNSELECT_CASE':
      return d.selectedCase !== null ? [{ ...d, selectedCase: null }, 'flop'] : null
    case 'D_OPEN_CASE': {
      if (d.phase !== 'pick_open' && d.phase !== 'dealt_playout') return null
      const c = findCase(d, a.num)
      if (!c || c.opened || c.num === d.playerCase) return null
      if (d.phase === 'pick_open' && othersUnopened(d).length <= 1) return null
      const p = prizeById(d, c.prizeId)
      const high = isHighPrize(d, p.id)
      const cases = d.cases.map((x) => (x.num === c.num ? { ...x, opened: true } : x))
      const lastReveal = { num: c.num, amount: p.amount, label: p.label, high }
      if (d.phase === 'dealt_playout') {
        return [{ ...d, cases, selectedCase: null, lastReveal }, high ? 'caseHigh' : 'caseLow']
      }
      const nextOthers = cases.filter((x) => !x.opened && x.num !== d.playerCase).length
      const toOpen = nextOthers <= 1 ? 0 : Math.max(0, d.toOpen - 1)
      return [{ ...d, cases, selectedCase: null, lastReveal, toOpen }, high ? 'caseHigh' : 'caseLow']
    }
    case 'D_RING_BANKER': {
      if (d.phase !== 'pick_open' && d.phase !== 'final_choice') return null
      if (othersUnopened(d).length < 1) return null
      return [{ ...d, phase: 'banker_ring', selectedCase: null }, 'ring']
    }
    case 'D_SKIP_BANKER': {
      if (d.phase !== 'banker_ring' && d.phase !== 'pick_open') return null
      const others = othersUnopened(d).length
      if (others <= 1) {
        return [{ ...d, phase: d.allowSwap ? 'final_choice' : 'reveal_own', offer: null, selectedCase: null }, 'flop']
      }
      const round = d.round + 1
      const toOpen = Math.max(1, Math.min(others - 1, d.schedule[round] ?? 1))
      return [{ ...d, phase: 'pick_open', round, toOpen, offer: null, selectedCase: null }, 'flop']
    }
    case 'D_SEND_OFFER': {
      if (d.phase !== 'banker_ring' && d.phase !== 'offer') return null
      const offer = {
        amount: Math.max(0, Math.round(Number(a.amount) || 0)),
        label: String(a.label ?? '').trim(),
        note: String(a.note ?? '').trim(),
        swapOffered: Boolean(a.swapOffered),
      }
      return [{ ...d, phase: 'offer', offer }, 'start']
    }
    case 'D_TAKE_DEAL': {
      if (d.phase !== 'offer' || !d.offer) return null
      const entry = { round: d.round + 1, amount: d.offer.amount, label: d.offer.label, taken: true }
      return [{
        ...d,
        dealt: true,
        payout: { amount: d.offer.amount, label: d.offer.label },
        offerHistory: [...d.offerHistory, entry],
        offer: null,
        selectedCase: null,
        phase: 'dealt_playout',
      }, 'deal']
    }
    case 'D_NO_DEAL': {
      if (d.phase !== 'offer' || !d.offer) return null
      const entry = { round: d.round + 1, amount: d.offer.amount, label: d.offer.label, taken: false }
      const offerHistory = [...d.offerHistory, entry]
      const others = othersUnopened(d).length
      if (others <= 1) {
        return [{
          ...d,
          offerHistory,
          offer: null,
          lastReveal: null,
          selectedCase: null,
          phase: d.allowSwap ? 'final_choice' : 'reveal_own',
        }, 'nodeal']
      }
      const round = d.round + 1
      const toOpen = Math.max(1, Math.min(others - 1, d.schedule[round] ?? 1))
      return [{
        ...d,
        offerHistory,
        offer: null,
        lastReveal: null,
        selectedCase: null,
        round,
        toOpen,
        phase: 'pick_open',
      }, 'nodeal']
    }
    case 'D_ACCEPT_SWAP': {
      if (d.phase === 'final_choice') {
        const target = a.num ?? othersUnopened(d)[0]?.num
        const c = findCase(d, target)
        if (!c || c.opened || c.num === d.playerCase) return null
        return [{ ...d, playerCase: c.num, swapped: true, selectedCase: null, phase: 'reveal_own' }, 'lifeline']
      }
      if (d.phase === 'offer' && d.offer?.swapOffered) {
        const c = findCase(d, a.num)
        if (!c || c.opened || c.num === d.playerCase) return null
        const entry = {
          round: d.round + 1,
          amount: d.offer.amount,
          label: d.offer.label || `Swapped to #${c.num}`,
          taken: 'swap',
        }
        const others = othersUnopened(d).length
        if (others <= 1) {
          return [{
            ...d,
            playerCase: c.num,
            swapped: true,
            offer: null,
            selectedCase: null,
            offerHistory: [...d.offerHistory, entry],
            phase: 'reveal_own',
          }, 'lifeline']
        }
        const round = d.round + 1
        const toOpen = Math.max(1, Math.min(others - 1, d.schedule[round] ?? 1))
        return [{
          ...d,
          playerCase: c.num,
          swapped: true,
          offer: null,
          selectedCase: null,
          offerHistory: [...d.offerHistory, entry],
          round,
          toOpen,
          phase: 'pick_open',
        }, 'lifeline']
      }
      return null
    }
    case 'D_KEEP_CASE':
      return d.phase === 'final_choice' ? [{ ...d, phase: 'reveal_own', selectedCase: null }, 'lock'] : null
    case 'D_REVEAL_OWN': {
      if (d.phase !== 'reveal_own' && d.phase !== 'dealt_playout') return null
      const own = findCase(d, d.playerCase)
      if (!own) return null
      const cases = d.cases.map((x) => (x.num === own.num ? { ...x, opened: true } : x))
      const ownPrize = prizeById(d, own.prizeId)
      const high = isHighPrize(d, ownPrize.id)
      const lastReveal = { num: own.num, amount: ownPrize.amount, label: ownPrize.label, high }
      const payout = d.dealt ? d.payout : { amount: ownPrize.amount, label: ownPrize.label }
      const fx = d.dealt ? 'award' : high ? 'win' : 'award'
      return [{ ...d, cases, lastReveal, payout, selectedCase: null, phase: 'over' }, fx]
    }
    case 'D_SECRET_SWAP': {
      const ca = findCase(d, a.a)
      const cb = findCase(d, a.b)
      if (!ca || !cb || ca.num === cb.num || ca.opened || cb.opened) return null
      const cases = d.cases.map((x) => {
        if (x.num === ca.num) return { ...x, prizeId: cb.prizeId }
        if (x.num === cb.num) return { ...x, prizeId: ca.prizeId }
        return x
      })
      return [{ ...d, cases }, null]
    }
    case 'D_EDIT_PRIZE': {
      const idx = d.board.findIndex((p) => p.id === a.id)
      if (idx < 0) return null
      const patch = a.patch ?? {}
      const board = d.board.map((p, i) => {
        if (i !== idx) return p
        return {
          ...p,
          amount: patch.amount !== undefined ? Math.max(0, Math.round(Number(patch.amount) || 0)) : p.amount,
          label: patch.label !== undefined ? String(patch.label).trim() : p.label,
        }
      })
      return [{ ...d, board }, null]
    }
    case 'D_ADJUST_TO_OPEN': {
      if (d.phase !== 'pick_open') return null
      const maxOpen = Math.max(0, othersUnopened(d).length - 1)
      const toOpen = Math.max(0, Math.min(maxOpen, d.toOpen + Math.round(Number(a.delta) || 0)))
      return toOpen === d.toOpen ? null : [{ ...d, toOpen }, null]
    }
    case 'D_SET_CASE_STATE': {
      const c = findCase(d, a.num)
      if (!c || c.num === d.playerCase) return null
      const opened = Boolean(a.opened)
      if (c.opened === opened) return null
      const cases = d.cases.map((x) => (x.num === c.num ? { ...x, opened } : x))
      const lastReveal = !opened && d.lastReveal?.num === c.num ? null : d.lastReveal
      return [{ ...d, cases, lastReveal, selectedCase: null }, 'flop']
    }
    case 'D_STANDINGS': {
      if (d.phase !== 'over' || dealContestants(d).length < 2) return null
      const own = findCase(d, d.playerCase)
      const ownPrize = own ? prizeById(d, own.prizeId) : ZERO_PAYOUT
      const mine = {
        payout: { amount: d.payout.amount, label: d.payout.label },
        casePrize: { amount: ownPrize.amount, label: ownPrize.label },
        dealt: d.dealt,
        swapped: d.swapped,
      }
      const next = { ...d, phase: 'standings', results: d.results.map((x, i) => (i === d.turn ? mine : x)) }
      return [next, dealIsLastTurn(d) && dealChampions(next).length ? 'win' : 'flop']
    }
    case 'D_NEXT_PLAYER': {
      if (d.phase !== 'standings' || dealIsLastTurn(d)) return null
      const turn = d.turn + 1
      const nextCases = Array.isArray(a.cases) && a.cases.length === d.board.length ? a.cases : shuffleCases(d.board)
      return [{
        ...d,
        ...freshTurn({ cases: nextCases, schedule: d.schedule }),
        turn,
        player: d.contestants[turn],
      }, 'flop']
    }
    case 'D_CUE':
      return a.sound ? [d, a.sound] : null
    default:
      return null
  }
}
