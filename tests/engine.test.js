import { describe, expect, it } from 'vitest'
import { bankOf, clockLeft, initialState, quickTotal, reduce } from '../src/game/engine.js'

const survey = (id, n = 5) => ({
  id, question: `Q ${id}`,
  answers: Array.from({ length: n }, (_, i) => ({ text: `${id} answer ${i}`, points: 30 - i * 5, also: [] })),
})
const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)
const rule = (index) => ({ type: 'RULE', index })
const start = () => run(initialState(), {
  type: 'START_CLASSIC',
  families: [
    { name: 'Reyes', color: 'tomato', players: ['Ana', 'Ben', 'Cy'] },
    { name: 'Okoro', color: 'blue', players: ['Dee', 'Eli'] },
  ],
  surveys: [survey('a'), survey('b'), survey('c'), survey('t')],
})
const buzz = (family) => ({ type: 'BUZZ', family })
const playing = () => run(start(), { type: 'SHOW_QUESTION' }, buzz(0), rule(0), { type: 'CHOOSE', play: true })
const sweep = (s, fam) => run(s, { type: 'SHOW_QUESTION' }, buzz(fam), rule(0), { type: 'CHOOSE', play: true }, rule(1), rule(2), rule(3), rule(4), { type: 'NEXT' })

describe('face-off', () => {
  it('top answer wins at once', () => {
    const s = run(start(), { type: 'SHOW_QUESTION' }, buzz(1), rule(0))
    expect(s.classic.phase).toBe('choose')
    expect(s.classic.winner).toBe(1)
  })
  it('lets the other family beat a lower answer', () => {
    let s = run(start(), { type: 'SHOW_QUESTION' }, buzz(0), rule(3))
    expect(s.classic.phase).toBe('answer')
    expect(s.classic.answering).toBe(1)
    s = run(s, rule(2))
    expect(s.classic.winner).toBe(1)
  })
  it('keeps the first family when the second misses or ranks lower', () => {
    const s = run(start(), { type: 'SHOW_QUESTION' }, buzz(0), rule(2))
    expect(run(s, rule(null)).classic.winner).toBe(0)
    expect(run(s, rule(4)).classic.winner).toBe(0)
  })
  it('moves to the next pair when both miss', () => {
    const s = run(start(), { type: 'SHOW_QUESTION' }, buzz(0), rule(null), rule(null))
    expect(s.classic.phase).toBe('buzz')
    expect(s.classic.pair).toBe(1)
    expect(s.classic.strikes).toBe(0)
  })
})

describe('board play', () => {
  it('pass hands control to the other family', () => {
    const s = run(start(), { type: 'SHOW_QUESTION' }, buzz(0), rule(0), { type: 'CHOOSE', play: false })
    expect(s.classic.control).toBe(1)
  })
  it('rotates players on hits and misses, ignores repeats', () => {
    let s = playing()
    expect(s.classic.turn).toBe(1)
    s = run(s, rule(1))
    expect(s.classic.turn).toBe(2)
    expect(run(s, rule(1))).toBe(s)
    s = run(s, rule(null))
    expect(s.classic.turn).toBe(0)
    expect(s.classic.strikes).toBe(1)
  })
  it('successful steal takes the bank including the stolen answer', () => {
    let s = run(playing(), rule(null), rule(null), rule(null))
    expect(s.classic.phase).toBe('steal')
    expect(bankOf(s.classic)).toBe(30)
    s = run(s, rule(1))
    expect(s.classic.phase).toBe('award')
    expect(s.classic.award).toEqual({ family: 1, points: 55, how: 'steal' })
    expect(s.fx.type).toBe('stealWin')
    expect(s.classic.families.map((f) => f.score)).toEqual([0, 55])
  })
  it('failed steal leaves the bank with the playing family', () => {
    const s = run(playing(), rule(null), rule(null), rule(null), rule(null))
    expect(s.classic.award).toEqual({ family: 0, points: 30, how: 'defend' })
    expect(s.fx.type).toBe('stealFail')
    expect(s.classic.families.map((f) => f.score)).toEqual([30, 0])
    const after = run(s, { type: 'REVEAL_NEXT' })
    expect(after.classic.revealed[4]).toBe(true)
    expect(after.classic.families[0].score).toBe(30)
  })
  it('clearing the board marks a sweep award and emits award fx', () => {
    const s = run(playing(), rule(1), rule(2), rule(3), rule(4))
    expect(s.classic.phase).toBe('award')
    expect(s.classic.award).toEqual({ family: 0, points: 100, how: 'sweep' })
    expect(s.fx.type).toBe('award')
  })
  it('multiplies rounds by 1, 2, 3 and ends after three', () => {
    let s = sweep(start(), 0)
    expect(s.classic.families[0].score).toBe(100)
    s = sweep(s, 1)
    expect(s.classic.families[1].score).toBe(200)
    s = sweep(s, 0)
    expect(s.classic.families[0].score).toBe(400)
    expect(s.classic.phase).toBe('over')
    expect(s.classic.champion).toBe(0)
  })
  it('breaks ties with the top answer only', () => {
    let s = start()
    s = { ...s, classic: { ...s.classic, round: 2, families: s.classic.families.map((f, i) => ({ ...f, score: i ? 300 : 0 })) } }
    s = sweep(s, 0)
    expect(s.classic.tiebreak).toBe(true)
    s = run(s, { type: 'SHOW_QUESTION' }, buzz(0), rule(2))
    expect(s.classic.answering).toBe(1)
    s = run(s, rule(0))
    expect(s.classic.phase).toBe('over')
    expect(s.classic.champion).toBe(1)
  })
  it('undo restores the previous ruling and keeps mute', () => {
    let s = run(playing(), rule(null), { type: 'MUTE' }, { type: 'UNDO' })
    expect(s.classic.strikes).toBe(0)
    expect(s.muted).toBe(true)
    expect(s.classic.clock.since).toBe(null)
  })
  it('pauses and resumes the clock', () => {
    let s = reduce(playing(), { type: 'PAUSE', now: 5000 })
    expect(clockLeft(s.classic.clock, 99999)).toBe(15000)
    s = reduce(s, { type: 'RESUME', now: 100000 })
    expect(clockLeft(s.classic.clock, 101000)).toBe(14000)
  })
})

describe('quick five', () => {
  const qs = ['a', 'b', 'c', 'd', 'e'].map((x) => survey(x))
  const begin = () => run(initialState(), { type: 'START_QUICK', players: ['Ana', 'Ben'], questions: qs }, { type: 'Q_START' })
  const ans = (text, index) => ({ type: 'Q_ANSWER', text, index })
  const five = (i) => Array.from({ length: 5 }, () => ans(`x${i}`, i))
  const reveal = Array.from({ length: 10 }, () => ({ type: 'Q_REVEAL' }))
  const toSecond = () => run(begin(), ...five(0), ...reveal, { type: 'Q_HANDOFF' }, { type: 'Q_START' })

  it('gives 20 then 25 seconds', () => {
    expect(begin().quick.clock.total).toBe(20000)
    expect(toSecond().quick.clock.total).toBe(25000)
  })
  it('passing returns to the skipped question', () => {
    let s = run(begin(), { type: 'Q_PASS' })
    expect(s.quick.at).toBe(1)
    s = run(s, ans('b', 1), ans('c', 1), ans('d', 1), ans('e', 1))
    expect(s.quick.at).toBe(0)
    expect(run(s, ans('apple', 1)).quick.phase).toBe('review')
  })
  it('rejects a duplicate by answer or by wording and stays put', () => {
    const s = toSecond()
    const dup = run(s, ans('other words', 0))
    expect(dup.quick.at).toBe(0)
    expect(dup.fx.type).toBe('dup')
    expect(run(s, ans('X0', null)).fx.type).toBe('dup')
  })
  it('time up moves to review; blanks score zero', () => {
    const s = run(begin(), ans('apple', 0), { type: 'Q_TIMEUP' })
    expect(s.quick.phase).toBe('review')
    expect(quickTotal(s.quick, true)).toBe(30)
  })
  it('a duplicate found during review scores zero', () => {
    let s = run(toSecond(), ...five(1))
    s = run(s, { type: 'Q_SET', player: 1, q: 0, index: 0 })
    expect(quickTotal(s.quick, true)).toBe(150 + 25 * 4)
  })
  it('wins at 200', () => {
    const s = run(toSecond(), ...five(1), ...reveal)
    expect(s.quick.phase).toBe('done')
    expect(quickTotal(s.quick)).toBe(275)
    expect(s.quick.won).toBe(true)
  })
})

describe('soundboard and tension music', () => {
  it('emits SOUND fx without adding undo steps, and persists music toggle across QUIT', () => {
    let s = run(initialState(), { type: 'SOUND', sound: 'airhorn' })
    expect(s.fx.type).toBe('airhorn')
    expect(s.past).toHaveLength(0)

    s = run(s, { type: 'TOGGLE_MUSIC' })
    expect(s.music).toBe(false)
    s = run(s, { type: 'QUIT' })
    expect(s.music).toBe(false)
  })
})
