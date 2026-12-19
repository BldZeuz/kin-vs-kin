import { describe, expect, it } from 'vitest'
import { GAMES } from '../src/games.js'
import { initialState, reduce } from '../src/game/engine.js'
import { levelForRung } from '../src/game/ladder.js'
import { champions, currentQuestion, totalBackups } from '../src/game/millionaire.js'
import { publicState } from '../src/sync/publicState.js'

const mk = (id, level = 1, correct = 1) => ({
  id, level, question: `Prompt-${id}`, options: [0, 1, 2, 3].map((i) => `opt-${id}-${i}`), correct, note: `secret-note-${id}`,
})
const deck = (tag) => ({ questions: [1, 5, 8, 12, 15].map((l, i) => mk(`${tag}${i}`, l)), backups: { 1: [mk(`${tag}b1`, 1)], 12: [mk(`${tag}b12`, 12)] } })
const run = (s, ...as) => as.reduce((x, a) => reduce(x, { now: 0, ...a }), s)
const ladder = [50, 100, 250, 500, 1000].map((amount, i) => ({ amount, label: '', safe: i === 1 }))
const game = (names = ['Ana'], extra = {}) => run(initialState(), {
  type: 'START_MILLIONAIRE', contestants: names.map((name, i) => ({ name, color: 'blue', seed: i + 1 })), ladder, ...deck('a'), ...extra,
})
const open = { type: 'M_SHOW_QUESTION' }
const right = [open, { type: 'M_SELECT', index: 1 }, { type: 'M_REVEAL_RESULT' }]
const climb = (s, n) => Array.from({ length: n }).reduce((x) => run(x, ...right, { type: 'M_NEXT' }), s)
const fail = [open, { type: 'M_SELECT', index: 0 }, { type: 'M_REVEAL_RESULT' }, { type: 'M_NEXT' }]
const walk = [{ type: 'M_WALK' }, { type: 'M_NEXT' }]
const next = (tag) => ({ type: 'M_NEXT_PLAYER', ...deck(tag) })
const ask = { type: 'M_AUDIENCE_SET', percents: [10, 70, 10, 10] }
const USES = {
  fifty: { type: 'M_FIFTY', indices: [0, 3] }, phone: { type: 'M_PHONE_START' }, audience: ask,
  switchQ: { type: 'M_SWITCH_QUESTION', consumeLifeline: true },
}

describe('picking a game', () => {
  it('shows the picked game on the TV and forgets it when leaving', () => {
    for (const { id } of GAMES) {
      const s = run(initialState(), { type: 'PICK_GAME', game: id })
      expect(publicState(s, 0).lobby).toBe(id)
      expect(publicState(run(s, { type: 'PICK_GAME', game: null }), 0).lobby).toBe(null)
      expect(publicState(run(s, { type: 'QUIT' }), 0).lobby).toBe(null)
    }
    expect(publicState(run(initialState(), { type: 'PICK_GAME', game: '<img>' }), 0).lobby).toBe(null)
    expect(publicState({ ...initialState(), lobby: 'secret' }, 0).lobby).toBe(null)
  })
  it('cannot change the game mid-play', () => {
    const s = game()
    expect(run(s, { type: 'PICK_GAME', game: 'quick' })).toBe(s)
    expect(publicState(run(initialState(), { type: 'PICK_GAME', game: 'millionaire' }, { type: 'START_MILLIONAIRE', ladder, ...deck('a') }), 0).lobby).toBe(null)
  })
})

describe('lifelines', () => {
  for (const [key, use] of Object.entries(USES)) {
    it(`refuses ${key} once used, until the host restores it`, () => {
      const used = run(game(), open, use, { type: 'M_PHONE_END' })
      expect(used.millionaire.lifelines[key].used).toBe(true)
      expect(run(used, use)).toBe(used)
      const again = run(used, { type: 'M_TOGGLE_LIFELINE', key }, use)
      expect(again.millionaire.lifelines[key].used).toBe(true)
      expect(again).not.toBe(used)
    })
    it(`refuses ${key} when it is switched off`, () => {
      const s = run(game(['Ana'], { lifelines: { [key]: false } }), open)
      expect(run(s, use)).toBe(s)
    })
  }
  it('still lets the host swap a bad question for free', () => {
    const s = run(game(['Ana'], { lifelines: { switchQ: false } }), open, { type: 'M_SWITCH_QUESTION' })
    expect(currentQuestion(s.millionaire).id).toBe('ab1')
  })
  it('waits for all four answers before 50:50 or a vote', () => {
    const s = run(game(), { ...open, showAll: false })
    expect(run(s, USES.fifty)).toBe(s)
    expect(run(s, ask)).toBe(s)
  })
  it('drops an outdated vote when 50:50 follows it', () => {
    expect(run(game(), open, ask, USES.fifty).millionaire.audience).toBe(null)
  })
  it('switches to the nearest difficulty', () => {
    const s = run(climb(game(), 3), open, USES.switchQ)
    expect(currentQuestion(s.millionaire).id).toBe('ab12')
    expect(totalBackups(s.millionaire)).toBe(1)
  })
})

describe('rulings', () => {
  it('does not show a pick as right after ruling it wrong', () => {
    const s = run(game(), open, { type: 'M_SELECT', index: 1 }, { type: 'M_FORCE_WRONG' })
    expect(s.millionaire).toMatchObject({ phase: 'result', lastOutcome: 'wrong', selected: null })
    expect(run(game(), open, { type: 'M_SELECT', index: 2 }, { type: 'M_FORCE_WRONG' }).millionaire.selected).toBe(2)
  })
  it('locking the same answer again changes nothing', () => {
    const s = run(game(), open, { type: 'M_SELECT', index: 1 })
    expect(run(s, { type: 'M_SELECT', index: 1 })).toBe(s)
  })
  it('unlocks when an edit removes the locked pick', () => {
    const s = run(game(), open, USES.fifty, { type: 'M_SELECT', index: 2 }, { type: 'M_EDIT_QUESTION', patch: { correct: 0 } })
    expect(s.millionaire).toMatchObject({ phase: 'locked', selected: 2, eliminated: [] })
  })
  it('keeps a walk-away answer off the TV unless the host shows it', () => {
    const hidden = run(game(), open, ...walk)
    expect(hidden.millionaire.phase).toBe('over')
    expect(publicState(hidden, 0).millionaire.correct).toBe(null)
    const shown = run(game(), open, walk[0], { type: 'M_REVEAL_WALK_ANSWER' }, walk[1])
    expect(publicState(shown, 0).millionaire.correct).toBe(1)
  })
})

describe('several players', () => {
  const standings = { type: 'M_STANDINGS' }
  it('gives each player a fresh start and ranks by prize', () => {
    let s = run(climb(game(['Ana', 'Ben', 'Cy']), 3), ...fail)
    expect(s.millionaire.phase).toBe('over')
    s = run(s, standings)
    expect(s.millionaire.results[0]).toMatchObject({ payout: { amount: 100 }, floor: 3, won: false })
    s = run(s, next('b'))
    expect(s.millionaire).toMatchObject({ turn: 1, rung: 0, cleared: 0, phase: 'intro', player: { name: 'Ben' } })
    s = run(climb(run(s, open, USES.fifty, { type: 'M_UNSELECT' }, { type: 'M_SELECT', index: 1 }, { type: 'M_REVEAL_RESULT' }, { type: 'M_NEXT' }), 2), ...walk, standings)
    expect(s.millionaire.results[1]).toMatchObject({ payout: { amount: 250 }, floor: 3 })
    s = run(s, next('c'))
    expect(Object.values(s.millionaire.lifelines).some((l) => l.used)).toBe(false)
    s = run(s, ...fail, standings)
    expect(run(s, next('d'))).toBe(s)
    expect(champions(s.millionaire)).toEqual([1])
    expect(publicState(s, 0).millionaire.standings).toMatchObject({ final: true, champions: [1] })
  })
  it('shares a tie, and nobody wins with nothing', () => {
    const turnOf = (s, n) => run(climb(s, n), ...walk, standings)
    expect(champions(turnOf(run(turnOf(game(['Ana', 'Ben']), 2), next('b')), 2).millionaire)).toEqual([0, 1])
    const none = run(run(game(['Ana', 'Ben']), ...fail, standings, next('b')), ...fail, standings)
    expect(champions(none.millionaire)).toEqual([])
  })
  it('has no standings for a single player', () => {
    const s = run(game(), ...fail)
    expect(run(s, standings)).toBe(s)
  })
  it('undoes the hand-over to the next player', () => {
    const before = run(game(['Ana', 'Ben']), ...fail, standings)
    const back = run(before, next('b'), { type: 'UNDO' })
    expect(back.millionaire).toMatchObject({ turn: 0, phase: 'standings', player: { name: 'Ana' } })
    expect(run(back, { type: 'UNDO' }).millionaire.phase).toBe('over')
  })
  it('never sends private data to the TV at any step', () => {
    let s = game(['Ana', 'Ben'])
    const steps = [open, ask, USES.fifty, { type: 'M_WALK' }, { type: 'M_NEXT' }, standings, next('b'), open]
    for (const a of steps) {
      s = run(s, a)
      const text = JSON.stringify(publicState(s, 0))
      expect(text).not.toMatch(/secret-note|backups|Prompt-[ab][1-4b]/)
      expect(publicState(s, 0).millionaire.correct).toBe(null)
    }
  })
  it('loads a saved game from before turns existed', () => {
    const s = game()
    const old = { ...s.millionaire }
    for (const key of ['contestants', 'turn', 'results']) delete old[key]
    const saved = { ...s, millionaire: old }
    expect(publicState(saved, 0).millionaire.player.name).toBe('Ana')
    expect(run(saved, ...fail).millionaire.phase).toBe('over')
  })
})

describe('levels', () => {
  it('always ends on the hardest level', () => {
    for (let n = 5; n <= 15; n++) {
      const levels = Array.from({ length: n }, (_, i) => levelForRung(i, n))
      expect([levels[0], levels.at(-1)]).toEqual([1, 15])
      expect(new Set(levels).size).toBe(n)
    }
  })
})
