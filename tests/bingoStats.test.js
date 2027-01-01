import { describe, expect, it } from 'vitest'
import { cardFor } from '../src/game/bingo.js'
import { bingoStats, MAX_ROUNDS, recordRound } from '../src/game/bingoStats.js'
import { initialState, reduce } from '../src/game/engine.js'

const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)
const start = () => run(initialState(), { type: 'START_BINGO', seed: 42 }, { type: 'B_JOIN', id: 'p1', name: 'Lola' }, { type: 'B_JOIN', id: 'p2', name: 'Ben' }, { type: 'B_START' })
const winRow = (s) => run(s, ...cardFor(s.bingo.seed, 1).slice(0, 5).map((number) => ({ type: 'B_CALL', number })), { type: 'B_CLAIM', id: 'p1' })

describe('bingo statistics', () => {
  it('counts a round once, however often it is saved', () => {
    const s = winRow(start())
    const once = recordRound([], s.bingo, 1000)
    expect(recordRound(once, s.bingo, 2000)).toBe(once)
    const stats = bingoStats(once, s.bingo)
    expect(stats).toMatchObject({ rounds: 1, players: 2, wins: 1, averageCalls: 5 })
    expect(stats.table).toEqual([
      { name: 'Lola', rounds: 1, wins: 1, roundsWon: 1, fastest: 5, balance: 80 },
      { name: 'Ben', rounds: 1, wins: 0, roundsWon: 0, fastest: null, balance: 100 },
    ])
    expect(stats.numbers).toHaveLength(5)
    expect(stats.recent[0]).toMatchObject({ at: 1000, game: 'Any line', calls: 5 })
  })
  it('follows a player through new rounds and a new name', () => {
    let s = winRow(start())
    let rounds = recordRound([], s.bingo, 1)
    s = run(s, { type: 'B_NEW_ROUND', sameCards: true }, { type: 'B_RENAME', id: 'p1', name: 'Nena' })
    expect(recordRound(rounds, s.bingo, 2)).toBe(rounds) // nothing called yet
    s = run(s, { type: 'B_START' }, { type: 'B_CALL', number: 7 })
    rounds = recordRound(rounds, s.bingo, 3)
    expect(bingoStats(rounds).table[0]).toMatchObject({ name: 'Nena', rounds: 2, wins: 1, roundsWon: 1, fastest: 5 })
  })
  it('takes back a win or a round that was undone', () => {
    const s = winRow(start())
    const rounds = recordRound([], s.bingo, 1)
    const noWin = recordRound(rounds, run(s, { type: 'B_UNCALL', number: s.bingo.called[0] }).bingo, 2)
    expect(bingoStats(noWin)).toMatchObject({ rounds: 1, wins: 0, averageCalls: null })
    expect(recordRound(noWin, start().bingo, 3)).toEqual([])
  })
  it('shows the balance of the players in this game only', () => {
    let s = winRow(start())
    const rounds = recordRound([], s.bingo, 1)
    const shown = (b) => bingoStats(rounds, b).table.map((p) => p.balance)
    const withWins = (wins) => ({ ...s.bingo, winners: [], players: s.bingo.players.map((p) => (p.id === 'p1' ? { ...p, wins } : p)) })
    expect([0, 1, 2, 3, 9].map((n) => shown(withWins(n))[0])).toEqual([100, 80, 60, 50, 50])
    s = run(s, { type: 'B_NEW_ROUND', seed: 9 })
    expect(shown(s.bingo)).toEqual([80, 100])
    expect(shown(run(s, { type: 'B_REMOVE', id: 'p2' }).bingo)).toEqual([100, null])
    expect(shown(null)).toEqual([null, null])
  })
  it('keeps the wins of someone who was removed', () => {
    const s = run(winRow(start()), { type: 'B_REMOVE', id: 'p1' })
    expect(bingoStats(recordRound([], s.bingo, 1)).table[0]).toMatchObject({ name: 'Lola', wins: 1 })
  })
  it('never sends player ids, and stays small enough to send', () => {
    const players = Array.from({ length: 100 }, (_, i) => `${i}`)
    let rounds = []
    for (let r = 0; r < MAX_ROUNDS + 5; r++) {
      const b = { seed: r, round: 1, patterns: ['line'], called: Array.from({ length: 75 }, (_, i) => i + 1), players: players.map((i) => ({ id: `id-${r % 9}-${i}`, name: 'A'.repeat(14) })), winners: [] }
      rounds = recordRound(rounds, b, r)
    }
    expect(rounds).toHaveLength(MAX_ROUNDS)
    const sent = JSON.stringify(bingoStats(rounds))
    expect(sent).not.toContain('id-')
    expect(sent.length).toBeLessThan(40000)
    expect(JSON.stringify(rounds).length).toBeLessThan(2_000_000)
  })
})
