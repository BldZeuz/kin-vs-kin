// Bingo statistics. Every round is kept as one small record, and the totals are
// always worked out from those records, so undoing a win also undoes its statistics.
import { balanceOf, patternNames, TOP, winsWith } from './bingo.js'

export const MAX_ROUNDS = 300
const SHOWN_PLAYERS = 200
const SHOWN_ROUNDS = 10

const idOf = (b) => `${b.seed}-${b.round}`

// Adds or updates the round being played. Without any numbers there is no round yet.
// Returns the same list when nothing changed.
export function recordRound(rounds, b, now) {
  const id = idOf(b)
  const old = rounds.find((r) => r.id === id)
  const others = rounds.filter((r) => r !== old)
  if (!b.called.length) return old ? others : rounds
  const round = {
    id,
    at: old?.at ?? now,
    game: patternNames(winsWith(b)),
    called: b.called,
    players: b.players.map((p) => [p.id, p.name]),
    winners: b.winners.map((w) => ({ id: w.id, name: w.name, calls: w.at, place: w.place })),
  }
  return old && JSON.stringify(old) === JSON.stringify(round) ? rounds : [...others, round].slice(-MAX_ROUNDS)
}

const average = (list) => (list.length ? Math.round(list.reduce((sum, n) => sum + n, 0) / list.length) : null)

// What the statistics page receives. Player ids stay with the host. `b` is the game
// being played, if any: only its players have a balance, as a percentage.
export function bingoStats(rounds, b = null) {
  const chances = b ? balanceOf(b) : new Map()
  const people = new Map()
  const person = (id, name) => {
    if (!people.has(id)) people.set(id, { name, rounds: 0, wins: 0, roundsWon: 0, fastest: null, balance: chances.has(id) ? Math.round(100 * chances.get(id)) : null })
    const p = people.get(id)
    p.name = name // the newest name
    return p
  }
  const times = Array(TOP).fill(0)
  for (const r of rounds) {
    for (const n of r.called) times[n - 1]++
    const names = new Map([...r.winners.map((w) => [w.id, w.name]), ...r.players])
    for (const [id, name] of names) {
      const p = person(id, name)
      const won = r.winners.filter((w) => w.id === id)
      p.rounds++
      p.wins += won.length
      if (won.length) p.roundsWon++
      for (const w of won) p.fastest = Math.min(p.fastest ?? TOP, w.calls)
    }
  }
  const won = rounds.filter((r) => r.winners.length)
  return {
    rounds: rounds.length,
    players: people.size,
    wins: rounds.reduce((sum, r) => sum + r.winners.length, 0),
    averageCalls: average(won.map((r) => Math.min(...r.winners.map((w) => w.calls)))),
    table: [...people.values()]
      .sort((a, b) => b.wins - a.wins || b.roundsWon / b.rounds - a.roundsWon / a.rounds || a.name.localeCompare(b.name))
      .slice(0, SHOWN_PLAYERS),
    numbers: times.map((count, i) => ({ number: i + 1, count })).filter((n) => n.count)
      .sort((a, b) => b.count - a.count || a.number - b.number).slice(0, 10),
    recent: rounds.slice(-SHOWN_ROUNDS).reverse().map((r) => ({
      at: r.at, game: r.game, calls: r.called.length, players: r.players.length,
      winners: r.winners.map(({ name, calls, place }) => ({ name, calls, place })),
    })),
  }
}
