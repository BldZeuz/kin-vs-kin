// Pure rules for Bingo. A card is made from the round's seed and its card
// number, so phones, the TV and the host all draw the same card from two numbers.
export const LETTERS = 'BINGO'
export const TOP = 75
export const FREE = 12 // the middle square
export const MAX_GUESTS = 100
export const MAX_CARDS = 6
export const NAME_LENGTH = 14
export const ROLLS = [0, 3, 5, 8] // seconds of suspense before a number lands

const ALL = Array.from({ length: 25 }, (_, i) => i)
const rows = [0, 1, 2, 3, 4].map((r) => ALL.filter((i) => Math.floor(i / 5) === r))
const columns = [0, 1, 2, 3, 4].map((c) => ALL.filter((i) => i % 5 === c))
const down = [0, 6, 12, 18, 24]
const up = [4, 8, 12, 16, 20]

// Each pattern lists the ways to win. Any one complete way is a bingo.
export const PATTERNS = [
  { id: 'line', name: 'Any line', hint: 'Five in a row: across, down or diagonal', ways: [...rows, ...columns, down, up] },
  { id: 'corners', name: 'Four corners', hint: 'All four corners', ways: [[0, 4, 20, 24]] },
  { id: 'x', name: 'Big X', hint: 'Both diagonals', ways: [[...new Set([...down, ...up])]] },
  { id: 'm', name: 'Letter M', hint: 'Both sides, meeting at the free square', ways: [[...columns[0], ...columns[4], 6, FREE, 8].sort((a, b) => a - b)] },
  { id: 'frame', name: 'Frame', hint: 'Every square around the edge', ways: [ALL.filter((i) => i < 5 || i > 19 || i % 5 === 0 || i % 5 === 4)] },
  { id: 'full', name: 'Blackout', hint: 'The whole card', ways: [ALL] },
]
// The Lucky mode: a normal card, won by any 15 of its numbers (or 5 to 24). The
// free square does not count.
export const LUCKY = 15
export const LUCKY_MIN = 5
export const LUCKY_MAX = 24
const luckyPattern = (id) => {
  const count = Number(/^lucky:(\d+)$/.exec(id)?.[1])
  return count >= LUCKY_MIN && count <= LUCKY_MAX ? { id, name: `Lucky ${count}`, hint: `Any ${count} numbers on your card`, ways: [], count } : null
}

export const PATTERN_NAME = 14
export const MAX_PATTERNS = 8 // how many fit on the TV at once

// A pattern the host drew. Its id holds the squares and the name, so the TV and
// the phones can show it without being sent anything else.
export function customId(squares, name) {
  const bits = squares.reduce((sum, i) => sum | (1 << i), 0)
  return `my:${bits.toString(36)}:${String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, PATTERN_NAME).trim() || 'My pattern'}`
}
function customPattern(id) {
  const [, code, name] = /^my:([0-9a-z]{1,6}):(.+)$/.exec(id) ?? []
  const bits = parseInt(code, 36)
  const way = ALL.filter((i) => bits & (1 << i))
  const numbers = way.filter((i) => i !== FREE).length
  // The free square alone would win before the first number.
  if (!numbers || customId(way, name) !== id) return null
  return { id, name, hint: numbers === 1 ? 'Fill this square' : `Fill these ${numbers} squares`, ways: [way] }
}
export const isCustom = (id) => typeof id === 'string' && customPattern(id) !== null
export const patternOf = (id) => PATTERNS.find((p) => p.id === id) ?? luckyPattern(id) ?? customPattern(id) ?? PATTERNS[0]
// Keeps the menu order, drops anything unknown, and never leaves the list empty.
const tidyPatterns = (ids, or) => {
  if (!Array.isArray(ids)) return or
  const picked = [...PATTERNS.map((p) => p.id).filter((id) => ids.includes(id)), ...new Set(ids.filter(isCustom))].slice(0, MAX_PATTERNS)
  return picked.length ? picked : or
}
export const patternNames = (ids) => ids.map((id) => patternOf(id).name).join(' + ')
export const letterOf = (n) => LETTERS[Math.ceil(n / 15) - 1]
export const callName = (n) => `${letterOf(n)} ${n}`
export const cardLabel = (no) => String(no).padStart(3, '0')

// A small repeatable random generator (mulberry32).
function randomFrom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function drawCard(random) {
  const byColumn = [0, 1, 2, 3, 4].map((c) => {
    const pool = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1)
    return Array.from({ length: 5 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
  })
  return ALL.map((i) => (i === FREE ? 0 : byColumn[i % 5][Math.floor(i / 5)]))
}

const decks = new Map()

// Card `no` (from 1) of a round. No two cards share the same set of numbers, so
// two cards can never be the same, even in a different order.
export function cardFor(seed, no) {
  let deck = decks.get(seed)
  if (!deck) {
    if (decks.size > 4) decks.clear()
    deck = { random: randomFrom(seed), taken: new Set(), cards: [] }
    decks.set(seed, deck)
  }
  while (deck.cards.length < no) {
    const card = drawCard(deck.random)
    const key = [...card].sort((a, b) => a - b).join()
    if (deck.taken.has(key)) continue
    deck.taken.add(key)
    deck.cards.push(card)
  }
  return deck.cards[no - 1]
}

// The squares that make the bingo, or null.
export function winningCells(card, called, pattern) {
  const has = new Set(called)
  const { ways, count } = patternOf(pattern)
  if (count) {
    const cells = ALL.filter((i) => has.has(card[i]))
    return cells.length >= count ? cells : null
  }
  return ways.find((way) => way.every((i) => i === FREE || has.has(card[i]))) ?? null
}

const cardOf = (b, no) => cardFor(b.seed, no)
// What wins in this game. Lucky leaves the chosen patterns alone for later.
export const winsWith = (b) => (b.lucky ? [`lucky:${b.lucky}`] : b.patterns)

// The chosen patterns a card has complete now and has not won with before.
const newPatterns = (b, no) => winsWith(b).filter((id) => !b.winners.some((w) => w.card === no && w.patterns.includes(id))
  && winningCells(cardOf(b, no), b.called, id))

// The first card of a player that wins right now with any of the chosen patterns.
export const readyCard = (b, player) => player.cards.find((no) => newPatterns(b, no).length) ?? null

export const winnerCells = (b, w) => [...new Set(w.patterns.flatMap((id) => winningCells(cardOf(b, w.card), b.called, id) ?? []))]

// Games saved before several patterns could be chosen, or before Lucky had sizes.
export const updateSaved = (b) => {
  if (!b.patterns) return { ...b, patterns: tidyPatterns([b.pattern], ['line']), winners: b.winners.map((w) => ({ ...w, patterns: [w.pattern] })) }
  return b.lucky === true ? { ...b, lucky: LUCKY, winners: b.winners.map((w) => ({ ...w, patterns: [`lucky:${LUCKY}`] })) } : b
}

// A quiet balance, shown only on the statistics page. Every win a player is ahead of the player
// with the fewest makes a number that would finish their card 20% less likely to
// come up, and never less than half as likely. If it also finishes the card of
// someone with the fewest wins, nothing changes. Numbers the host taps are untouched.
const BALANCE = 0.2
const BALANCE_LOWEST = 0.5
const winsOf = (b, p) => (p.wins ?? 0) + b.winners.filter((w) => w.id === p.id).length
// Each player's chance in the current game, from 0.5 to 1, where 1 is normal.
export function balanceOf(b) {
  const wins = b.players.map((p) => winsOf(b, p))
  const fewest = Math.min(...wins)
  return new Map(b.players.map((p, i) => [p.id, Math.max(BALANCE_LOWEST, 1 - BALANCE * (wins[i] - fewest))]))
}
function drawNumber(b, pick) {
  const left = Array.from({ length: TOP }, (_, i) => i + 1).filter((n) => !b.called.includes(n))
  const chances = balanceOf(b)
  const weight = new Map()
  if ([...chances.values()].some((c) => c < 1)) {
    const has = new Set(b.called)
    const waysOf = winsWith(b).map((id) => [id, patternOf(id)])
    b.players.forEach((p) => {
      const chance = chances.get(p.id)
      for (const no of p.cards) {
        const card = cardOf(b, no)
        const open = card.filter((n) => n && !has.has(n))
        const finish = (n) => weight.set(n, Math.max(chance, weight.get(n) ?? 0))
        for (const [id, { ways, count }] of waysOf) {
          if (b.winners.some((w) => w.card === no && w.patterns.includes(id))) continue
          // One short of the count: any number still open finishes it.
          if (count && 24 - open.length === count - 1) open.forEach(finish)
          for (const way of ways) {
            const need = way.filter((i) => i !== FREE && !has.has(card[i]))
            if (need.length === 1) finish(card[need[0]])
          }
        }
      }
    })
  }
  const weights = left.map((n) => weight.get(n) ?? 1)
  let at = (pick / 4294967296) * weights.reduce((sum, w) => sum + w, 0)
  return left.find((_, i) => (at -= weights[i]) < 0) ?? left.at(-1)
}

export const winnersNow = (b) => b.winners.filter((w) => w.at === b.called.length)
// A choice made for one player wins over the setting for everyone.
export const marksItself = (b, player) => player.auto ?? b.autoMark
export const isFull = (b) => b.players.length >= b.maxPlayers

// The host can choose who rolls. Like marking, that wins over the setting for everyone.
export const mayRoll = (b, player) => Boolean(player.rolls ?? b.playersRoll)
export const rollers = (b) => b.players.filter((p) => mayRoll(b, p))
// They take turns in the order they joined. Null means only the host rolls.
export const roller = (b) => rollers(b).find((p) => p.id === b.turn) ?? rollers(b)[0] ?? null
const passTurn = (b) => {
  const all = rollers(b)
  return all[(all.indexOf(roller(b)) + 1) % all.length]?.id ?? null
}
// Players may change cards only until the first number rolls.
export const cardsLocked = (b) => !['join', 'play'].includes(b.phase) || b.called.length > 0 || Boolean(b.rolling)
export const canRoll = (b) => b.phase === 'play' && !b.rolling && b.called.length < TOP

const clamp = (n, lo, hi, or) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Math.round(Number(n)))) : or)
const tidyLucky = (n, or) => (n === undefined ? or : n ? clamp(n, LUCKY_MIN, LUCKY_MAX, LUCKY) : 0)
const tidyLimits = (a, old = {}) => ({
  cardsEach: clamp(a.cardsEach, 1, MAX_CARDS, old.cardsEach ?? 1),
  maxPlayers: clamp(a.maxPlayers, 1, MAX_GUESTS, old.maxPlayers ?? 50),
  lucky: tidyLucky(a.lucky, old.lucky ?? 0),
  patterns: tidyPatterns(a.patterns, old.patterns ?? ['line']),
  roll: ROLLS.includes(a.roll) ? a.roll : old.roll ?? 0,
  autoMark: a.autoMark === undefined ? Boolean(old.autoMark) : Boolean(a.autoMark),
  playersRoll: Boolean(a.playersRoll ?? old.playersRoll),
  changeCards: Boolean(a.changeCards ?? old.changeCards),
})

// When the rolling numbers change, in ms: quick at first, then slower and slower.
export function rollTimes(ms) {
  const times = []
  for (let t = 0; t < ms - 150; t += 80 + 400 * (t / ms) ** 2) times.push(Math.round(t))
  return times
}

const land = (b, number) => [{ ...b, called: [...b.called, number], rolling: null, miss: null, turn: passTurn(b) }, 'ball']

export function startBingo(a) {
  return {
    phase: 'join',
    round: 1,
    seed: a.seed >>> 0,
    nextCard: 1,
    players: [],
    open: true,
    called: [],
    rolling: null,
    winners: [],
    miss: null,
    turn: null, // the player who rolls next, when players roll
    link: null,
    ...tidyLimits(a),
  }
}

const freeName = (players, id, raw) => {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim()
  if (!name) return null
  const taken = new Set(players.filter((p) => p.id !== id).map((p) => p.name.toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name
  for (let n = 2; ; n++) {
    const next = `${name.slice(0, NAME_LENGTH - String(n).length - 1).trim()} ${n}`
    if (!taken.has(next.toLowerCase())) return next
  }
}

// Gives a player exactly `count` cards. New ones always get a number nobody had.
function dealTo(b, id, count, keep = true) {
  let { nextCard } = b
  const players = b.players.map((p) => {
    if (id !== null && p.id !== id) return p
    const cards = keep ? p.cards.slice(0, count) : []
    while (cards.length < count) cards.push(nextCard++)
    return { ...p, cards }
  })
  return { ...b, players, nextCard }
}

export function bingoStep(b, a) {
  const player = a.id !== undefined ? b.players.find((p) => p.id === a.id) : null
  switch (a.type) {
    // A guest typed a name on their phone. Doing it again changes the name.
    case 'B_JOIN': {
      const name = freeName(b.players, a.id, a.name)
      if (typeof a.id !== 'string' || !a.id || !name) return null
      if (player) return b.phase === 'join' && name !== player.name ? [{ ...b, players: b.players.map((p) => (p === player ? { ...p, name } : p)) }, null] : null
      if (!b.open || isFull(b)) return null
      return [dealTo({ ...b, players: [...b.players, { id: a.id, name, cards: [] }] }, a.id, b.cardsEach), 'lock']
    }
    case 'B_RENAME': {
      const name = player && freeName(b.players, a.id, a.name)
      return name ? [{ ...b, players: b.players.map((p) => (p === player ? { ...p, name } : p)) }, null] : null
    }
    case 'B_REMOVE':
      return player ? [{ ...b, turn: player === roller(b) ? passTurn(b) : b.turn, players: b.players.filter((p) => p !== player) }, null] : null
    case 'B_CARDS': {
      const count = clamp(a.count, 1, MAX_CARDS, null)
      return player && count && count !== player.cards.length ? [dealTo(b, a.id, count), null] : null
    }
    case 'B_AUTO_MARK':
      return player ? [{ ...b, players: b.players.map((p) => (p === player ? { ...p, auto: Boolean(a.on) } : p)) }, null] : null
    case 'B_MAY_ROLL':
      return player ? [{ ...b, turn: !a.on && player === roller(b) ? passTurn(b) : b.turn, players: b.players.map((p) => (p === player ? { ...p, rolls: Boolean(a.on) } : p)) }, null] : null
    case 'B_NEW_CARDS':
      return player ? [dealTo(b, a.id, player.cards.length, false), null] : null
    // A player asks for other cards from their own phone.
    case 'B_CHANGE':
      return player && b.changeCards && !cardsLocked(b) ? [dealTo(b, a.id, player.cards.length, false), null] : null
    case 'B_LIMITS': {
      const next = { ...b, ...tidyLimits(a, b) }
      if (b.phase === 'win') next.patterns = b.patterns
      // Switching it for everyone replaces the choices made for single players.
      if (next.autoMark !== b.autoMark) next.players = next.players.map((p) => ({ ...p, auto: undefined }))
      if (next.playersRoll !== Boolean(b.playersRoll)) next.players = next.players.map((p) => ({ ...p, rolls: undefined }))
      if (b.phase !== 'join') {
        next.cardsEach = b.cardsEach
        next.lucky = b.lucky ?? 0
      }
      return [next.cardsEach === b.cardsEach ? next : dealTo(next, null, next.cardsEach), null]
    }
    case 'B_OPEN':
      return [{ ...b, open: Boolean(a.open) }, null]
    case 'B_LINK':
      return a.link?.url === b.link?.url && a.link?.code === b.link?.code ? null : [{ ...b, link: a.link ?? null }, null]
    case 'B_START':
      return b.phase === 'join' && b.players.length ? [{ ...b, phase: 'play', open: false }, 'start'] : null
    case 'B_CALL':
      if (b.phase !== 'play' || b.rolling || !Number.isInteger(a.number) || a.number < 1 || a.number > TOP || b.called.includes(a.number)) return null
      return b.roll ? [{ ...b, rolling: { number: a.number, ms: b.roll * 1000 }, miss: null }, null] : land(b, a.number)
    // A player pressed Roll. `pick` is a random number, so the phone never chooses.
    case 'B_ROLL': {
      if (!player || player !== roller(b) || !canRoll(b)) return null
      return bingoStep(b, { type: 'B_DRAW', pick: a.pick })
    }
    case 'B_SKIP_TURN':
      return roller(b) && canRoll(b) ? [{ ...b, turn: passTurn(b) }, null] : null
    // The host's button. `pick` is a random whole number below 2^32.
    case 'B_DRAW':
      return canRoll(b) ? bingoStep(b, { type: 'B_CALL', number: drawNumber(b, a.pick) }) : null
    case 'B_LAND':
      return b.rolling ? land(b, b.rolling.number) : null
    case 'B_ROLL_CANCEL':
      return b.rolling ? [{ ...b, rolling: null }, 'flop'] : null
    // Taking a number back also takes back any bingo that needed it.
    case 'B_UNCALL': {
      if (!b.called.includes(a.number)) return null
      const called = b.called.filter((n) => n !== a.number)
      const winners = b.winners
        .map((w) => ({ ...w, at: Math.min(w.at, called.length), patterns: w.patterns.filter((id) => winningCells(cardOf(b, w.card), called, id)) }))
        .filter((w) => w.patterns.length)
      const next = { ...b, called, winners, miss: null }
      return [{ ...next, phase: b.phase === 'win' && !winnersNow(next).length ? 'play' : b.phase }, 'flop']
    }
    // The card is checked here, so a phone can never fake a bingo.
    case 'B_CLAIM': {
      if (!player || !['play', 'win'].includes(b.phase)) return null
      const card = readyCard(b, player)
      if (!card) {
        return winnersNow(b).some((w) => w.id === player.id) ? null : [{ ...b, miss: { id: player.id, name: player.name, count: (b.miss?.count ?? 0) + 1 } }, null]
      }
      const at = b.called.length
      const place = new Set(b.winners.filter((w) => w.at < at).map((w) => w.at)).size + 1
      return [{ ...b, phase: 'win', rolling: null, miss: null, winners: [...b.winners, { id: player.id, name: player.name, card, patterns: newPatterns(b, card), place, at }] }, 'win']
    }
    case 'B_CONTINUE':
      return b.phase === 'win' && b.called.length < TOP ? [{ ...b, phase: 'play' }, 'flop'] : null
    case 'B_NEW_ROUND': {
      const fresh = { ...b, phase: 'join', round: b.round + 1, open: true, called: [], rolling: null, winners: [], miss: null, turn: null, players: b.players.map((p) => ({ ...p, wins: winsOf(b, p) })) }
      if (a.sameCards) return [fresh, 'flop']
      let nextCard = 1
      const players = fresh.players.map((p) => ({ ...p, cards: p.cards.map(() => nextCard++) }))
      return [{ ...fresh, seed: a.seed >>> 0, players, nextCard }, 'flop']
    }
    default:
      return null
  }
}
