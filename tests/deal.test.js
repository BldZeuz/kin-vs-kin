import { describe, expect, it } from 'vitest'
import {
  boardFromPreset,
  buildBoard,
  DEAL_PRESETS,
  dealChampions,
  defaultSchedule,
  expectedValue,
  MAX_CASES,
  MIN_CASES,
  prizeById,
  shuffleCases,
  suggestedOffer,
} from '../src/game/deal.js'
import { initialState, reduce } from '../src/game/engine.js'

const makeBoard = (amounts = [1, 10, 50, 100, 200, 400, 600, 1000]) =>
  amounts.map((amount, id) => ({ id, amount, label: id === 7 ? 'Grand Prize' : '' }))

const fixedCases = (board) =>
  board.map((p, i) => ({ num: i + 1, prizeId: p.id, opened: false }))

const startDealGame = (overrides = {}) => {
  const board = overrides.board ?? makeBoard()
  const cases = overrides.cases ?? fixedCases(board)
  return reduce(initialState(), {
    type: 'START_DEAL',
    now: 0,
    contestants: [{ name: 'Ana', color: 'plum', seed: 2 }],
    currency: '₱',
    board,
    cases,
    schedule: overrides.schedule ?? defaultSchedule(board.length),
    twoStepReveal: true,
    allowSwap: true,
    ...overrides,
  })
}

const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

describe('briefcase board builder & schedules', () => {
  it('preserves lowest/highest amounts, stays monotonic, and clamps count', () => {
    const b1 = buildBoard({ low: 1, high: 1000, count: 16 })
    expect(b1).toHaveLength(16)
    expect(b1[0].amount).toBe(1)
    expect(b1.at(-1).amount).toBe(1000)
    for (let i = 1; i < b1.length; i++) expect(b1[i].amount).toBeGreaterThan(b1[i - 1].amount)

    expect(buildBoard({ low: 5, high: 500, count: 2 })).toHaveLength(MIN_CASES)
    expect(buildBoard({ low: 5, high: 500, count: 99 })).toHaveLength(MAX_CASES)
    expect(buildBoard({ low: 100, high: 100, count: 8 }).map((p) => p.amount)).toEqual(Array(8).fill(100))
    expect(boardFromPreset(DEAL_PRESETS.classic)).toHaveLength(26)
  })

  it('builds round opening schedules summing to count - 2 for every case count', () => {
    for (let n = MIN_CASES; n <= MAX_CASES; n++) {
      const sched = defaultSchedule(n)
      expect(sched.every((k) => Number.isInteger(k) && k >= 1)).toBe(true)
      expect(sched.reduce((a, b) => a + b, 0)).toBe(n - 2)
    }
  })

  it('shuffles all prizes once and honors secret rigged placements', () => {
    const board = makeBoard()
    const cases = shuffleCases(board, { 3: 7, 1: 0, 99: 2, 4: 7 })
    expect(cases).toHaveLength(board.length)
    expect(cases.find((c) => c.num === 3).prizeId).toBe(7)
    expect(cases.find((c) => c.num === 1).prizeId).toBe(0)
    expect(new Set(cases.map((c) => c.prizeId)).size).toBe(board.length)
  })
})

describe('banker math', () => {
  it('computes EV and keeps suggested offers bounded while rising with progress', () => {
    let s = startDealGame()
    const ev0 = expectedValue(s.deal)
    expect(ev0).toBeCloseTo((1 + 10 + 50 + 100 + 200 + 400 + 600 + 1000) / 8)
    const offer0 = suggestedOffer(s.deal)
    expect(offer0).toBeGreaterThanOrEqual(1)
    expect(offer0).toBeLessThanOrEqual(1000)

    // Opening low cases raises EV and offer
    s = run(s, { type: 'D_PICK_OWN', num: 8 }, { type: 'D_OPEN_CASE', num: 1 }, { type: 'D_OPEN_CASE', num: 2 }, { type: 'D_OPEN_CASE', num: 3 })
    expect(expectedValue(s.deal)).toBeGreaterThan(ev0)
    expect(suggestedOffer(s.deal)).toBeGreaterThan(offer0)
  })
})

describe('briefcase negotiation reducer', () => {
  it('plays full No Deal game to final choice, swap, and reveal', () => {
    let s = run(startDealGame(), { type: 'D_PICK_OWN', num: 1 })
    expect(s.deal.phase).toBe('pick_open')
    expect(s.deal.playerCase).toBe(1)

    // 2-step select then open
    s = run(s, { type: 'D_SELECT_CASE', num: 2 })
    expect(s.deal.selectedCase).toBe(2)
    s = run(s, { type: 'D_UNSELECT_CASE' })
    expect(s.deal.selectedCase).toBe(null)
    s = run(s, { type: 'D_SELECT_CASE', num: 2 }, { type: 'D_OPEN_CASE', num: 2 })
    expect(s.deal.cases.find((c) => c.num === 2).opened).toBe(true)
    expect(s.fx.type).toBe('caseLow')

    // Open remaining cases down to last 2
    for (const num of [3, 4, 5, 6, 7]) {
      s = run(s, { type: 'D_OPEN_CASE', num })
    }
    expect(s.deal.toOpen).toBe(0)
    // Cannot open the last remaining non-player case (#8)
    expect(run(s, { type: 'D_OPEN_CASE', num: 8 })).toBe(s)

    s = run(s, { type: 'D_RING_BANKER' })
    expect(s.deal.phase).toBe('banker_ring')
    expect(s.fx.type).toBe('ring')

    s = run(s, { type: 'D_SEND_OFFER', amount: 400, note: 'Take it!' })
    expect(s.deal.phase).toBe('offer')
    s = run(s, { type: 'D_NO_DEAL' })
    expect(s.deal.phase).toBe('final_choice')
    expect(s.fx.type).toBe('nodeal')

    // Swap for case #8 (which holds 1000 / Grand Prize)
    s = run(s, { type: 'D_ACCEPT_SWAP', num: 8 })
    expect(s.deal.playerCase).toBe(8)
    expect(s.deal.swapped).toBe(true)
    expect(s.deal.phase).toBe('reveal_own')

    s = run(s, { type: 'D_REVEAL_OWN' })
    expect(s.deal.phase).toBe('over')
    expect(s.deal.payout).toEqual({ amount: 1000, label: 'Grand Prize' })
    expect(s.fx.type).toBe('win')
  })

  it('locks payout on DEAL and lets host play out remaining cases for fun', () => {
    let s = run(startDealGame(), { type: 'D_PICK_OWN', num: 8 }, { type: 'D_OPEN_CASE', num: 1 }, { type: 'D_RING_BANKER' })
    s = run(s, { type: 'D_SEND_OFFER', amount: 350, label: '₱350 + Ice Cream' }, { type: 'D_TAKE_DEAL' })
    expect(s.deal.phase).toBe('dealt_playout')
    expect(s.deal.dealt).toBe(true)
    expect(s.deal.payout).toEqual({ amount: 350, label: '₱350 + Ice Cream' })
    expect(s.fx.type).toBe('deal')

    // Opening extra cases does not change the locked payout
    s = run(s, { type: 'D_OPEN_CASE', num: 2 }, { type: 'D_OPEN_CASE', num: 7 })
    expect(s.fx.type).toBe('caseHigh')
    expect(s.deal.payout.amount).toBe(350)

    s = run(s, { type: 'D_REVEAL_OWN' })
    expect(s.deal.phase).toBe('over')
    expect(s.deal.payout).toEqual({ amount: 350, label: '₱350 + Ice Cream' })
  })

  it('supports secret swaps, live prize edits, skip banker, cues, and undo preserving mute', () => {
    let s = run(startDealGame(), { type: 'D_PICK_OWN', num: 1 }, { type: 'D_OPEN_CASE', num: 2 })
    // Cannot secretly swap an opened case
    expect(run(s, { type: 'D_SECRET_SWAP', a: 2, b: 3 })).toBe(s)
    // Swapping two unopened cases exchanges their prizeIds
    const before1 = s.deal.cases.find((c) => c.num === 1).prizeId
    const before8 = s.deal.cases.find((c) => c.num === 8).prizeId
    s = run(s, { type: 'D_SECRET_SWAP', a: 1, b: 8 })
    expect(s.deal.cases.find((c) => c.num === 1).prizeId).toBe(before8)
    expect(s.deal.cases.find((c) => c.num === 8).prizeId).toBe(before1)

    s = run(s, { type: 'D_EDIT_PRIZE', id: 7, patch: { amount: 2500, label: 'Jackpot' } })
    expect(prizeById(s.deal, 7)).toEqual({ id: 7, amount: 2500, label: 'Jackpot' })

    s = run(s, { type: 'D_ADJUST_TO_OPEN', delta: 2 })
    expect(s.deal.toOpen).toBe(3)

    s = run(s, { type: 'D_CUE', sound: 'ring' })
    expect(s.fx.type).toBe('ring')

    s = run(s, { type: 'D_SKIP_BANKER' })
    expect(s.deal.round).toBe(1)

    s = run(s, { type: 'MUTE' }, { type: 'UNDO' })
    expect(s.deal.round).toBe(0)
    expect(s.muted).toBe(true)
  })

  it('ranks multiple players and shares ties in standings', () => {
    const contestants = [
      { name: 'Ana', color: 'plum', seed: 1 },
      { name: 'Ben', color: 'blue', seed: 2 },
    ]
    let s = startDealGame({ contestants })
    // Ana takes 300 deal
    s = run(s, { type: 'D_PICK_OWN', num: 1 }, { type: 'D_RING_BANKER' }, { type: 'D_SEND_OFFER', amount: 300 }, { type: 'D_TAKE_DEAL' }, { type: 'D_REVEAL_OWN' }, { type: 'D_STANDINGS' })
    expect(s.deal.phase).toBe('standings')
    expect(s.deal.results[0].payout.amount).toBe(300)

    // Ben takes 500 deal
    s = run(s, { type: 'D_NEXT_PLAYER', cases: fixedCases(makeBoard()) })
    expect(s.deal.turn).toBe(1)
    expect(s.deal.phase).toBe('pick_own')
    s = run(s, { type: 'D_PICK_OWN', num: 2 }, { type: 'D_RING_BANKER' }, { type: 'D_SEND_OFFER', amount: 500 }, { type: 'D_TAKE_DEAL' }, { type: 'D_REVEAL_OWN' }, { type: 'D_STANDINGS' })
    expect(dealChampions(s.deal)).toEqual([1])
  })
})
