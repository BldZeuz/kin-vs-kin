import { describe, expect, it } from 'vitest'
import { cardFor, customId, FREE, isCustom, letterOf, MAX_CARDS, MAX_GUESTS, MAX_PATTERNS, patternOf, PATTERNS, readyCard, rollTimes, updateSaved, winningCells } from '../src/game/bingo.js'
import { initialState, reduce } from '../src/game/engine.js'
import { publicState } from '../src/sync/publicState.js'

const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)
const join = (i) => ({ type: 'B_JOIN', id: `p${i}`, name: `Guest ${i}` })
const start = (n = 3, limits = {}) => run(initialState(), { type: 'START_BINGO', seed: 42, ...limits }, ...Array.from({ length: n }, (_, i) => join(i + 1)))
const call = (s, numbers) => run(s, ...numbers.filter((n) => n && !s.bingo.called.includes(n)).map((number) => ({ type: 'B_CALL', number })))
const row = (s, no, r = 0) => cardFor(s.bingo.seed, no).slice(r * 5, r * 5 + 5)

describe('bingo cards', () => {
  it('makes proper cards that are all different', () => {
    for (const seed of [0, 1, 4294967295]) {
      const sets = new Set()
      for (let no = 1; no <= MAX_GUESTS * MAX_CARDS; no++) {
        const card = cardFor(seed, no)
        expect(card[FREE]).toBe(0)
        const numbers = card.filter(Boolean)
        expect(new Set(numbers).size).toBe(24)
        card.forEach((n, i) => { if (n) expect('BINGO'.indexOf(letterOf(n))).toBe(i % 5) })
        sets.add([...numbers].sort((a, b) => a - b).join())
      }
      expect(sets.size).toBe(MAX_GUESTS * MAX_CARDS)
    }
  })
  it('draws the same card wherever it is made, and new cards for a new seed', () => {
    const late = cardFor(77, 9)
    for (let i = 100; i < 110; i++) cardFor(i, 1) // pushes seed 77 out of memory
    expect(cardFor(77, 9)).toEqual(late)
    expect(cardFor(78, 9)).not.toEqual(late)
  })
  it('knows every pattern', () => {
    const card = cardFor(5, 1)
    for (const p of PATTERNS) {
      const need = p.ways[0].filter((i) => i !== FREE).map((i) => card[i])
      expect(winningCells(card, need, p.id), p.id).toEqual(p.ways[0])
      expect(winningCells(card, need.slice(1), p.id), p.id).toBe(null)
    }
  })
})

it('draws the letter M', () => {
  const [way] = PATTERNS.find((p) => p.id === 'm').ways
  const drawn = [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => (way.includes(r * 5 + c) ? 'M' : '.')).join(''))
  expect(drawn).toEqual(['M...M', 'MM.MM', 'M.M.M', 'M...M', 'M...M'])
})

describe('joining bingo', () => {
  it('gives each guest their own card numbers', () => {
    const { players } = start(40, { cardsEach: 3 }).bingo
    const all = players.flatMap((p) => p.cards)
    expect(all).toHaveLength(120)
    expect(new Set(all).size).toBe(120)
  })
  it('keeps a returning phone, fixes its name, and tells equal names apart', () => {
    let s = run(start(1), { type: 'B_JOIN', id: 'p1', name: '  Tita   Baby ' }, { type: 'B_JOIN', id: 'x', name: 'tita baby' }, { type: 'B_JOIN', id: 'y', name: '   ' })
    expect(s.bingo.players.map((p) => [p.name, p.cards])).toEqual([['Tita Baby', [1]], ['tita baby 2', [2]]])
    s = run(s, { type: 'B_JOIN', id: 'z', name: 'A very long name indeed' }, { type: 'B_JOIN', id: 'q', name: 'A very long name indeed' })
    expect(s.bingo.players.slice(2).map((p) => p.name)).toEqual(['A very long na', 'A very long 2'])
  })
  it('respects the player limit and closed joining', () => {
    expect(start(5, { maxPlayers: 3 }).bingo.players).toHaveLength(3)
    const closed = run(start(1), { type: 'B_OPEN', open: false })
    expect(run(closed, join(2))).toBe(closed)
    const playing = run(start(1), { type: 'B_START' })
    expect(playing.bingo.open).toBe(false)
    expect(run(playing, { type: 'B_OPEN', open: true }, join(2)).bingo.players).toHaveLength(2)
  })
  it('lets the host change cards without ever reusing a number', () => {
    let s = run(start(2), { type: 'B_LIMITS', cardsEach: 2 })
    expect(s.bingo.players.map((p) => p.cards)).toEqual([[1, 3], [2, 4]])
    s = run(s, { type: 'B_CARDS', id: 'p1', count: 1 }, { type: 'B_NEW_CARDS', id: 'p2' }, { type: 'B_REMOVE', id: 'p1' }, join(3))
    expect(s.bingo.players.map((p) => p.cards)).toEqual([[5, 6], [7, 8]])
    expect(run(s, { type: 'B_LIMITS', cardsEach: 99, maxPlayers: 9999 }).bingo).toMatchObject({ cardsEach: MAX_CARDS, maxPlayers: MAX_GUESTS })
  })
})

describe('playing bingo', () => {
  it('calls each number once and checks a claim itself', () => {
    let s = run(start(2), { type: 'B_START' })
    const [a, ...rest] = row(s, 1)
    s = call(s, [a])
    expect(run(s, { type: 'B_CALL', number: a })).toBe(s)
    expect(run(s, { type: 'B_CALL', number: 76 })).toBe(s)
    s = run(s, { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo).toMatchObject({ phase: 'play', winners: [], miss: { id: 'p1', count: 1 } })
    s = run(call(s, rest), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo).toMatchObject({ phase: 'win', winners: [{ id: 'p1', card: 1, place: 1 }] })
    expect(publicState(s, 0).bingo.winners[0].cells).toEqual([0, 1, 2, 3, 4])
    expect(run(s, { type: 'B_CLAIM', id: 'nobody' })).toBe(s)
  })
  it('shares a place on the same number, then plays on for the next one', () => {
    let s = run(start(3), { type: 'B_START' })
    s = run(call(s, [...row(s, 1), ...row(s, 2)]), { type: 'B_CLAIM', id: 'p1' }, { type: 'B_CLAIM', id: 'p2' }, { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo.winners.map((w) => w.place)).toEqual([1, 1])
    s = run(s, { type: 'B_CONTINUE' })
    expect(readyCard(s.bingo, s.bingo.players[0])).toBe(null) // the same card cannot win twice
    s = run(call(s, cardFor(42, 3)), { type: 'B_CLAIM', id: 'p3' })
    expect(s.bingo.winners.at(-1)).toMatchObject({ id: 'p3', place: 2 })
    // A new pattern lets an earlier winner win again.
    s = run(s, { type: 'B_CONTINUE' }, { type: 'B_LIMITS', patterns: ['full'] })
    s = run(call(s, cardFor(42, 1)), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo.winners.at(-1)).toMatchObject({ id: 'p1', patterns: ['full'] })
  })
  it('wins with any one of several patterns, once with each', () => {
    let s = run(start(1, { patterns: ['full', 'corners', 'line', 'nope'] }), { type: 'B_START' })
    expect(s.bingo.patterns).toEqual(['line', 'corners', 'full'])
    const card = cardFor(42, 1)
    s = run(call(s, [0, 4, 20, 24].map((i) => card[i])), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo.winners).toMatchObject([{ patterns: ['corners'], place: 1 }])
    s = run(s, { type: 'B_CONTINUE' })
    expect(readyCard(s.bingo, s.bingo.players[0])).toBe(null)
    s = run(call(s, card), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo.winners.at(-1)).toMatchObject({ patterns: ['line', 'full'], place: 2 })
    expect(publicState(s, 0).bingo.winners[0].cells).toHaveLength(25)
    // Taking one number back keeps the patterns that are still complete.
    s = run(s, { type: 'B_UNCALL', number: card[6] })
    expect(s.bingo).toMatchObject({ phase: 'win', winners: [{ patterns: ['corners'] }, { patterns: ['line'] }] })
  })
  it('always keeps a pattern, and opens games saved with only one', () => {
    const s = run(start(1), { type: 'B_LIMITS', patterns: [] })
    expect(s.bingo.patterns).toEqual(['line'])
    expect(updateSaved({ ...s.bingo, patterns: undefined, pattern: 'x', winners: [{ card: 1, pattern: 'x' }] })).toMatchObject({ patterns: ['x'], winners: [{ patterns: ['x'] }] })
  })
  it('rolls in secret before a number lands', () => {
    let s = run(start(1, { roll: 5 }), { type: 'B_START' }, { type: 'B_CALL', number: 66 })
    expect(s.bingo).toMatchObject({ called: [], rolling: { number: 66, ms: 5000 } })
    const seen = publicState(s, 0).bingo
    expect(seen.rolling).toEqual({ ms: 5000 })
    expect(seen.called).toEqual([])
    expect(run(s, { type: 'B_CALL', number: 7 })).toBe(s)
    expect(run(s, { type: 'B_ROLL_CANCEL' }).bingo).toMatchObject({ called: [], rolling: null })
    s = run(s, { type: 'B_LAND' })
    expect(s.bingo).toMatchObject({ called: [66], rolling: null })
    expect(run(s, { type: 'B_LAND' })).toBe(s)
    expect(run(s, { type: 'B_LIMITS', roll: 0 }, { type: 'B_CALL', number: 7 }).bingo.called).toEqual([66, 7])
    expect(run(s, { type: 'B_LIMITS', roll: 99 }).bingo.roll).toBe(5)
  })
  it('stops a roll when someone wins, and slows down as it rolls', () => {
    let s = run(start(1), { type: 'B_START' })
    s = run(call(s, row(s, 1)), { type: 'B_LIMITS', roll: 3 })
    s = run(s, { type: 'B_CALL', number: [70, 71].find((n) => !s.bingo.called.includes(n)) }, { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo).toMatchObject({ phase: 'win', rolling: null })
    for (const ms of [3000, 5000, 8000]) {
      const gaps = rollTimes(ms).slice(1).map((t, i) => t - rollTimes(ms)[i])
      expect(rollTimes(ms).at(-1)).toBeLessThan(ms)
      expect(gaps.at(-1)).toBeGreaterThan(gaps[0] * 3)
    }
  })
  it('takes back a wrong number, and the bingo that needed it', () => {
    let s = run(start(1), { type: 'B_START' })
    s = run(call(s, row(s, 1)), { type: 'B_CLAIM', id: 'p1' }, { type: 'B_UNCALL', number: row(s, 1)[2] })
    expect(s.bingo).toMatchObject({ phase: 'play', winners: [] })
    expect(s.bingo.called).toHaveLength(4)
  })
  it('starts a new round with new cards or the same ones', () => {
    const s = call(run(start(2, { cardsEach: 2 }), { type: 'B_START' }), [5, 20])
    const fresh = run(s, { type: 'B_NEW_ROUND', seed: 7 }).bingo
    expect(fresh).toMatchObject({ phase: 'join', round: 2, seed: 7, called: [], open: true })
    expect(fresh.players.map((p) => p.cards)).toEqual([[1, 2], [3, 4]])
    expect(run(s, { type: 'B_NEW_ROUND', seed: 7, sameCards: true }).bingo).toMatchObject({ seed: 42, players: s.bingo.players })
  })
  it('hides the joining code when joining is closed, and fits 100 players in one message', () => {
    const link = { url: 'http://x/bingo', code: 'ABCDE' }
    const s = run(start(100, { cardsEach: 6, maxPlayers: 100 }), { type: 'B_LINK', link })
    expect(publicState(s, 0).bingo.link).toEqual(link)
    expect(JSON.stringify(publicState(run(s, { type: 'B_START' }), 0))).not.toContain('ABCDE')
    expect(JSON.stringify(publicState(s, 0)).length).toBeLessThan(32000)
  })
})

describe('patterns the host draws', () => {
  const plus = customId([7, 11, 12, 13, 17], '  Plus   sign ')
  it('keeps its squares and name in the id', () => {
    expect(patternOf(plus)).toMatchObject({ name: 'Plus sign', hint: 'Fill these 4 squares', ways: [[7, 11, 12, 13, 17]] })
    expect(patternOf(customId(Array.from({ length: 25 }, (_, i) => i), '')).ways[0]).toHaveLength(25)
  })
  it('refuses a pattern that is empty, only the free square, or damaged', () => {
    for (const id of [customId([], 'A'), customId([12], 'A'), 'my:zzzzzz:A', 'my:3:', 'my::A', null, 7]) expect(isCustom(id)).toBe(false)
  })
  it('wins only when every drawn square is called, and reaches the TV', () => {
    let s = run(start(1, { patterns: [plus] }), { type: 'B_START' })
    expect(s.bingo.patterns).toEqual([plus])
    const card = cardFor(s.bingo.seed, s.bingo.players[0].cards[0])
    for (const i of [7, 11, 13]) s = run(s, { type: 'B_CALL', number: card[i] })
    expect(run(s, { type: 'B_CLAIM', id: 'p1' }).bingo.phase).toBe('play')
    s = run(s, { type: 'B_CALL', number: card[17] }, { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo.phase).toBe('win')
    expect(publicState(s).bingo).toMatchObject({ patterns: [plus], winners: [{ cells: [7, 11, 12, 13, 17] }] })
  })
  it('picks at most eight', () => {
    const ids = Array.from({ length: 12 }, (_, i) => customId([i], `P${i}`))
    expect(start(1, { patterns: ids }).bingo.patterns).toHaveLength(MAX_PATTERNS)
  })
})

describe('marking cards automatically', () => {
  const autos = (s) => publicState(s, 0).bingo.players.map((p) => Boolean(p.auto))
  it('can be on for one player only, and stays on in the next round', () => {
    const s = run(start(3), { type: 'B_AUTO_MARK', id: 'p2', on: true })
    expect(autos(s)).toEqual([false, true, false])
    expect(autos(run(s, { type: 'B_RENAME', id: 'p2', name: 'Lola' }, { type: 'B_NEW_ROUND', seed: 9 }))).toEqual([false, true, false])
    expect(autos(run(s, { type: 'B_LIMITS', cardsEach: 2 }))).toEqual([false, true, false])
  })
  it('can be off for one player, and the switch for everyone starts afresh', () => {
    let s = run(start(3, { autoMark: true }), { type: 'B_AUTO_MARK', id: 'p1', on: false })
    expect(autos(s)).toEqual([false, true, true])
    s = run(s, { type: 'B_LIMITS', autoMark: false })
    expect(autos(s)).toEqual([false, false, false])
    expect(autos(run(s, { type: 'B_LIMITS', autoMark: true }))).toEqual([true, true, true])
  })
})

describe('players rolling', () => {
  const roll = (i, pick = 0) => ({ type: 'B_ROLL', id: `p${i}`, pick })
  const turn = (s) => publicState(s, 0).bingo.turn?.id ?? null
  it('takes turns in joining order and ignores everyone else', () => {
    let s = run(start(3, { playersRoll: true }), roll(1))
    expect(s.bingo.called).toEqual([])
    s = run(s, { type: 'B_START' }, roll(2))
    expect([s.bingo.called, turn(s)]).toEqual([[], 'p1'])
    s = run(s, roll(1), roll(1))
    expect([s.bingo.called, turn(s)]).toEqual([[1], 'p2'])
    s = run(s, roll(2, 4294967295), roll(3))
    expect([s.bingo.called.length, turn(s)]).toEqual([3, 'p1'])
  })
  it('is off unless the host allows it', () => {
    const s = run(start(2), { type: 'B_START' }, roll(1))
    expect([s.bingo.called, turn(s)]).toEqual([[], null])
  })
  it('keeps the turn through the suspense, and after a cancelled roll', () => {
    let s = run(start(2, { playersRoll: true, roll: 3 }), { type: 'B_START' }, roll(1), roll(1), roll(2))
    expect([s.bingo.rolling?.number, turn(s)]).toEqual([1, 'p1'])
    expect(JSON.stringify(publicState(s, 0).bingo.rolling)).toBe('{"ms":3000}')
    expect(turn(run(s, { type: 'B_ROLL_CANCEL' }))).toBe('p1')
    s = run(s, { type: 'B_LAND' })
    expect([s.bingo.called, turn(s)]).toEqual([[1], 'p2'])
  })
  it('moves on when the host rolls, skips or removes someone', () => {
    let s = run(start(3, { playersRoll: true }), { type: 'B_START' }, { type: 'B_CALL', number: 9 })
    expect(turn(s)).toBe('p2')
    s = run(s, { type: 'B_REMOVE', id: 'p2' })
    expect(turn(s)).toBe('p3')
    expect(turn(run(s, { type: 'B_SKIP_TURN' }))).toBe('p1')
    s = run(s, { type: 'B_REMOVE', id: 'p3' }, { type: 'B_REMOVE', id: 'p1' })
    expect(turn(s)).toBe(null)
    expect(run(s, { type: 'B_CALL', number: 10 }).bingo.called).toEqual([9, 10])
  })
  it('can call all 75 numbers and then stops', () => {
    let s = run(start(2, { playersRoll: true }), { type: 'B_START' })
    for (let i = 0; i < 80; i++) s = run(s, roll(1, i * 7919), roll(2, i * 104729))
    expect(new Set(s.bingo.called).size).toBe(75)
    expect(s.bingo.called).toHaveLength(75)
  })
})

describe('players changing their card', () => {
  const change = { type: 'B_CHANGE', id: 'p1' }
  const cards = (s) => s.bingo.players[0].cards
  it('gives cards nobody had, until the first number rolls', () => {
    let s = run(start(2, { changeCards: true, cardsEach: 2, roll: 3 }), change)
    expect(cards(s)).toEqual([5, 6])
    s = run(s, { type: 'B_START' }, change)
    expect(cards(s)).toEqual([7, 8])
    expect(publicState(s, 0).bingo.canChange).toBe(true)
    s = run(s, { type: 'B_CALL', number: 3 }, change)
    expect(cards(s)).toEqual([7, 8])
    s = run(s, { type: 'B_LAND' }, change)
    expect(cards(s)).toEqual([7, 8])
    expect(publicState(s, 0).bingo.canChange).toBe(false)
  })
  it('is off unless the host allows it', () => {
    const s = start(2)
    expect(cards(run(s, change))).toEqual(cards(s))
    expect(publicState(s, 0).bingo.canChange).toBe(false)
  })
})

describe('choosing who rolls', () => {
  const roll = (i) => ({ type: 'B_ROLL', id: `p${i}`, pick: 0 })
  const may = (i, on = true) => ({ type: 'B_MAY_ROLL', id: `p${i}`, on })
  const turn = (s) => publicState(s, 0).bingo.turn?.id ?? null
  it('lets only the chosen person roll, every time', () => {
    let s = run(start(3), may(2), { type: 'B_START' }, roll(1), roll(3))
    expect([s.bingo.called, turn(s)]).toEqual([[], 'p2'])
    s = run(s, roll(2), roll(2), roll(1), roll(2))
    expect([s.bingo.called, turn(s)]).toEqual([[1, 2, 3], 'p2'])
    expect(turn(run(s, { type: 'B_NEW_ROUND', seed: 5 }, { type: 'B_START' }))).toBe('p2')
  })
  it('takes turns among the chosen ones only', () => {
    let s = run(start(4), may(2), may(4), { type: 'B_START' }, roll(2))
    expect(turn(s)).toBe('p4')
    s = run(s, roll(3), roll(4))
    expect([s.bingo.called, turn(s)]).toEqual([[1, 2], 'p2'])
  })
  it('goes back to the host when nobody is left to roll', () => {
    const s = run(start(3), may(2), { type: 'B_START' })
    for (const a of [may(2, false), { type: 'B_REMOVE', id: 'p2' }]) {
      const t = run(s, a)
      expect(turn(t)).toBe(null)
      expect(run(t, { type: 'B_CALL', number: 8 }).bingo.called).toEqual([8])
    }
  })
  it('can leave one person out, and the switch for everyone starts afresh', () => {
    let s = run(start(3, { playersRoll: true }), { type: 'B_START' }, may(1, false))
    expect(turn(s)).toBe('p2')
    s = run(s, roll(2), roll(3))
    expect(turn(s)).toBe('p2')
    s = run(s, { type: 'B_LIMITS', playersRoll: false, autoMark: true })
    expect([turn(s), publicState(s, 0).bingo.players.every((p) => p.auto)]).toEqual([null, true])
  })
})

describe('Lucky cards', () => {
  const lucky = (n, more) => start(n, { lucky: 15, ...more })
  it('wins on the fifteenth number and not before', () => {
    let s = run(lucky(2), { type: 'B_START' })
    const card = cardFor(s.bingo.seed, 1).filter(Boolean).slice(5, 20)
    s = run(call(s, card.slice(0, 14)), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo).toMatchObject({ phase: 'play', miss: { id: 'p1' } })
    s = run(call(s, card), { type: 'B_CLAIM', id: 'p1' })
    expect(s.bingo).toMatchObject({ phase: 'win', winners: [{ id: 'p1', patterns: ['lucky:15'] }] })
    expect(publicState(s, 0).bingo).toMatchObject({ lucky: 15, patterns: ['lucky:15'] })
    expect(publicState(s, 0).bingo.winners[0].cells).toHaveLength(15)
    expect(run(s, { type: 'B_UNCALL', number: card[7] }).bingo).toMatchObject({ phase: 'play', winners: [] })
  })
  it('can change only before the start, and keeps the chosen patterns for classic', () => {
    let s = run(start(1, { patterns: ['x'] }), { type: 'B_LIMITS', lucky: 15 }, { type: 'B_START' }, { type: 'B_LIMITS', lucky: 0 })
    expect(s.bingo.lucky).toBe(15)
    s = run(s, { type: 'B_NEW_ROUND', seed: 3 })
    expect(s.bingo.lucky).toBe(15)
    expect(publicState(run(s, { type: 'B_LIMITS', lucky: 0 }), 0).bingo).toMatchObject({ lucky: 0, patterns: ['x'] })
  })
  it('cannot be chosen as a classic pattern', () => {
    expect(start(1, { patterns: ['lucky:15'] }).bingo.patterns).toEqual(['line'])
  })
})

describe('Lucky cards of any size', () => {
  it('wins with any numbers of the card, for every size from 5 to 24', () => {
    for (let size = 5; size <= 24; size++) {
      let s = run(start(1, { lucky: size }), { type: 'B_START' })
      const numbers = cardFor(s.bingo.seed, 1).filter(Boolean).reverse().slice(0, size)
      const others = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !cardFor(s.bingo.seed, 1).includes(n)).slice(0, 10)
      s = run(call(s, [...others, ...numbers.slice(1)]), { type: 'B_CLAIM', id: 'p1' })
      expect(s.bingo.phase).toBe('play')
      s = run(call(s, numbers), { type: 'B_CLAIM', id: 'p1' })
      expect(s.bingo).toMatchObject({ phase: 'win', winners: [{ patterns: [`lucky:${size}`] }] })
      expect(publicState(s, 0).bingo.winners[0].cells).toHaveLength(size)
    }
  })
  it('opens a Lucky 15 game saved before sizes', () => {
    const old = { ...start(1, { lucky: 15 }).bingo, lucky: true, winners: [{ card: 1, patterns: ['lucky'] }] }
    expect(updateSaved(old)).toMatchObject({ lucky: 15, winners: [{ patterns: ['lucky:15'] }] })
  })
  it('keeps the size within limits', () => {
    expect([2, 99, 12, 'x'].map((lucky) => start(1, { lucky }).bingo.lucky)).toEqual([5, 24, 12, 15])
  })
})

describe('the quiet balance', () => {
  // How often the host's button gives each number, over evenly spread picks.
  const odds = (s) => {
    const count = {}
    for (let i = 0; i < 7500; i++) {
      const n = run(s, { type: 'B_DRAW', pick: Math.floor((i + 0.5) / 7500 * 4294967296) }).bingo.called.at(-1)
      count[n] = (count[n] ?? 0) + 1
    }
    return count
  }
  // Player 1 needs one number, and player 2 needs another one.
  const close = (wins) => {
    const s = run(start(3, { patterns: ['corners'] }), { type: 'B_START' })
    const [one, two] = [1, 2].map((no) => [0, 4, 20, 24].map((i) => cardFor(s.bingo.seed, no)[i]))
    const [a, b] = [one.find((n) => !two.includes(n)), two.find((n) => !one.includes(n))]
    const t = call(s, [...one, ...two].filter((n) => n !== a && n !== b))
    return [{ ...t, bingo: { ...t.bingo, players: t.bingo.players.map((p) => (p.id === 'p1' ? { ...p, wins } : p)) } }, a, b]
  }
  it('makes the finishing number 20% less likely for each win, never below half', () => {
    for (const [wins, chance] of [[0, 1], [1, 0.8], [2, 0.6], [3, 0.5], [9, 0.5]]) {
      const [s, a, b] = close(wins)
      const o = odds(s)
      expect(o[a] / o[b]).toBeCloseTo(chance, 1)
    }
  })
  it('works in Lucky too, where any open number finishes the card', () => {
    let s = run(start(2, { lucky: 10 }), { type: 'B_START' })
    const [one, two] = [1, 2].map((no) => cardFor(s.bingo.seed, no).filter(Boolean))
    s = call(s, one.filter((n) => !two.includes(n)).slice(0, 9))
    s = { ...s, bingo: { ...s.bingo, players: s.bingo.players.map((p, i) => ({ ...p, wins: i ? 0 : 3 })) } }
    const o = odds(s)
    const mine = one.find((n) => !s.bingo.called.includes(n))
    const other = Array.from({ length: 75 }, (_, i) => i + 1).find((n) => !one.includes(n))
    expect(o[mine] / o[other]).toBeCloseTo(0.5, 1)
  })
  it('counts wins over the rounds and never shows them', () => {
    let s = run(start(2, { lucky: 5 }), { type: 'B_START' })
    s = run(call(s, cardFor(s.bingo.seed, 1).filter(Boolean).slice(0, 5)), { type: 'B_CLAIM', id: 'p1' }, { type: 'B_NEW_ROUND', seed: 7 }, { type: 'B_NEW_ROUND', sameCards: true })
    expect(s.bingo.players.map((p) => p.wins)).toEqual([1, 0])
    expect(publicState(s, 0).bingo.players.every((p) => !('wins' in p))).toBe(true)
  })
})
