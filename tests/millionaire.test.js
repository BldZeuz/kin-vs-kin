import { describe, expect, it } from 'vitest'
import { drawMillionaireDeck, millionaireQuestions } from '../src/data/millionaireQuestions.js'
import { CLIMB_QUESTIONS_TL } from '../src/data/climbQuestions.tl.js'
import { clockLeft, initialState, reduce } from '../src/game/engine.js'
import {
  buildLadder,
  defaultSafeHavens,
  formatMoney,
  formatRung,
  ladderFromPreset,
  PRESETS,
} from '../src/game/ladder.js'
import {
  countsToPercents,
  currentPayout,
  currentQuestion,
  MILLIONAIRE_LANGS,
  pickFiftyEliminations,
  questionInLang,
  safePayout,
  simulateAudience,
} from '../src/game/millionaire.js'

const makeQ = (id, correct = 1, level = 1) => ({
  id,
  level,
  question: `Question ${id}?`,
  options: [`${id}-A`, `${id}-B`, `${id}-C`, `${id}-D`],
  correct,
  note: `Note for ${id}`,
  tl: {
    question: `Tanong ${id}?`,
    options: [`TL-${id}-A`, `TL-${id}-B`, `TL-${id}-C`, `TL-${id}-D`],
    note: `Tala para sa ${id}`,
  },
})

const startGame = (overrides = {}) => reduce(initialState(), {
  type: 'START_MILLIONAIRE',
  now: 0,
  player: { name: 'Ana', color: 'bottle', seed: 3 },
  currency: '₱',
  ladder: [
    { amount: 50, label: '', safe: false },
    { amount: 100, label: '', safe: true },
    { amount: 250, label: '', safe: false },
    { amount: 500, label: 'Free Dinner', safe: true },
    { amount: 1000, label: '', safe: false },
  ],
  questions: [makeQ('q1', 1, 1), makeQ('q2', 2, 1), makeQ('q3', 0, 2), makeQ('q4', 3, 2), makeQ('q5', 1, 3)],
  backups: { 1: [makeQ('b1', 0, 1)], 2: [makeQ('b2', 2, 2)], 3: [makeQ('b3', 3, 3)] },
  turnSec: 0,
  phoneSec: 30,
  ...overrides,
})

const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

describe('prize ladder math', () => {
  it('preserves lowest and highest amounts and stays monotonic', () => {
    const l1 = buildLadder({ low: 50, high: 1000, count: 10 })
    expect(l1).toHaveLength(10)
    expect(l1[0].amount).toBe(50)
    expect(l1.at(-1).amount).toBe(1000)
    for (let i = 1; i < l1.length; i++) expect(l1[i].amount).toBeGreaterThan(l1[i - 1].amount)

    const l2 = buildLadder({ low: 100, high: 1000000, count: 15 })
    expect(l2).toHaveLength(15)
    expect(l2[0].amount).toBe(100)
    expect(l2.at(-1).amount).toBe(1000000)
    for (let i = 1; i < l2.length; i++) expect(l2[i].amount).toBeGreaterThan(l2[i - 1].amount)
  })

  it('handles tiny and equal ranges and clamps rung count', () => {
    expect(buildLadder({ low: 1, high: 5, count: 5 }).map((r) => r.amount)).toEqual([1, 2, 3, 4, 5])
    expect(buildLadder({ low: 100, high: 100, count: 2 }).map((r) => r.amount)).toEqual([100, 100, 100, 100, 100])
    expect(buildLadder({ low: 10, high: 500, count: 99 })).toHaveLength(15)
  })

  it('computes safe havens and formats values and custom labels', () => {
    expect(defaultSafeHavens(15)).toEqual([4, 9])
    expect(ladderFromPreset(PRESETS.classic)[4].safe).toBe(true)
    expect(formatMoney(1000000, '$')).toBe('$1,000,000')
    expect(formatMoney(500, '')).toBe('500 pts')
    expect(formatRung({ amount: 500, label: 'Free Milk Tea' }, '₱')).toBe('Free Milk Tea')
    expect(formatRung({ amount: 500, label: '' }, '₱')).toBe('₱500')
  })
})

describe('question bank', () => {
  it('has 150 unique questions, 10 on each of 15 levels', () => {
    expect(new Set(millionaireQuestions.map((q) => q.id)).size).toBe(150)
    expect(new Set(millionaireQuestions.map((q) => q.question.toLowerCase())).size).toBe(150)
    for (let level = 1; level <= 15; level++) expect(millionaireQuestions.filter((q) => q.level === level)).toHaveLength(10)
  })

  it('gives each question four different answers that fit the board', () => {
    const places = [0, 0, 0, 0]
    for (const q of millionaireQuestions) {
      expect(q.options, q.question).toHaveLength(4)
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.question).toBe(4)
      expect(q.options.every((o) => o.trim() && o.length <= 30), q.question).toBe(true)
      expect(q.question.length, q.question).toBeLessThanOrEqual(90)
      places[q.correct]++
    }
    expect(places.every((n) => n >= 35)).toBe(true)
  })

  it('draws from easy to hard and skips what was used or seen', () => {
    for (let count = 5; count <= 15; count++) {
      const levels = drawMillionaireDeck(millionaireQuestions, count).questions.map((q) => q.level)
      expect(levels).toEqual([...levels].sort((a, b) => a - b))
      expect(levels.at(-1)).toBe(15)
    }
    const fours = (d) => d.questions.every((q) => q.id.endsWith('-4'))
    const ids = millionaireQuestions.map((q) => q.id)
    const rest = ids.filter((id) => !id.endsWith('-4'))
    expect(fours(drawMillionaireDeck(millionaireQuestions, 15, { used: rest }))).toBe(true)
    // With everything used, the one asked longest ago returns first.
    expect(fours(drawMillionaireDeck(millionaireQuestions, 15, { used: [...ids.filter((id) => id.endsWith('-4')), ...rest] }))).toBe(true)
    const deck = drawMillionaireDeck(millionaireQuestions, 15, { seen: rest })
    expect(fours(deck)).toBe(true)
    expect(Object.values(deck.backups).flat()).toEqual([])
  })

  it('gives six players different questions', () => {
    let seen = []
    for (let p = 0; p < 6; p++) {
      const ids = drawMillionaireDeck(millionaireQuestions, 15, { seen }).questions.map((q) => q.id)
      expect(ids.some((id) => seen.includes(id))).toBe(false)
      seen = [...seen, ...ids]
    }
  })

  it('uses a custom question on its floor', () => {
    const custom = { 0: { question: 'Who ate the adobo?', options: ['Dad', 'Mom', 'Ate', 'Dog'], correct: 3, note: '' } }
    const d = drawMillionaireDeck(millionaireQuestions, 10, { custom })
    expect(d.questions[0]).toMatchObject({ question: 'Who ate the adobo?', correct: 3, level: 1 })
    expect(Object.values(d.backups).flat()).toHaveLength(30)
  })
})

describe('millionaire game engine', () => {
  it('wins the top prize when all rungs are answered correctly', () => {
    let s = startGame()
    const corrects = [1, 2, 0, 3, 1]
    corrects.forEach((ans, i) => {
      s = run(s, { type: 'M_SHOW_QUESTION', showAll: true }, { type: 'M_SELECT', index: ans }, { type: 'M_REVEAL_RESULT' })
      if (i < corrects.length - 1) {
        expect(s.millionaire.phase).toBe('result')
        expect(s.millionaire.lastOutcome).toBe('correct')
        s = run(s, { type: 'M_NEXT' })
      }
    })
    expect(s.millionaire.phase).toBe('over')
    expect(s.millionaire.won).toBe(true)
    expect(s.millionaire.payout.amount).toBe(1000)
    expect(s.fx.type).toBe('win')
  })

  it('reveals options step by step and allows changing or clearing selection', () => {
    let s = run(startGame(), { type: 'M_SHOW_QUESTION', showAll: false })
    expect(s.millionaire.shownOptions).toBe(0)
    // Cannot select an unrevealed option
    expect(run(s, { type: 'M_SELECT', index: 0 })).toBe(s)
    s = run(s, { type: 'M_REVEAL_OPTION' }, { type: 'M_REVEAL_OPTION' })
    expect(s.millionaire.shownOptions).toBe(2)
    s = run(s, { type: 'M_SELECT', index: 0 })
    expect(s.millionaire.phase).toBe('locked')
    s = run(s, { type: 'M_UNSELECT' })
    expect(s.millionaire.phase).toBe('question')
    expect(s.millionaire.selected).toBe(null)
    s = run(s, { type: 'M_REVEAL_OPTION', all: true }, { type: 'M_SELECT', index: 1 }, { type: 'M_SELECT', index: 2 })
    expect(s.millionaire.selected).toBe(2)
  })

  it('drops to highest cleared safe haven on wrong answer', () => {
    // Miss Q1 before any safe haven -> 0
    const s0 = run(startGame(), { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 0 }, { type: 'M_REVEAL_RESULT' })
    expect(s0.millionaire.lastOutcome).toBe('wrong')
    expect(s0.millionaire.payout.amount).toBe(0)

    // Clear Q1 & Q2 (Q2 safe = 100), miss Q3 -> 100
    let s = run(startGame(),
      { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 1 }, { type: 'M_REVEAL_RESULT' }, { type: 'M_NEXT' },
      { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 2 }, { type: 'M_REVEAL_RESULT' }, { type: 'M_NEXT' },
      { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 3 }, { type: 'M_REVEAL_RESULT' },
    )
    expect(s.millionaire.payout.amount).toBe(100)
    expect(safePayout(s.millionaire).amount).toBe(100)
    s = run(s, { type: 'M_NEXT' })
    expect(s.millionaire.phase).toBe('over')
    expect(s.millionaire.won).toBe(false)
  })

  it('locks payout on walk away and optionally reveals the real answer', () => {
    let s = run(startGame(),
      { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 1 }, { type: 'M_REVEAL_RESULT' }, { type: 'M_NEXT' },
      { type: 'M_SHOW_QUESTION' }, { type: 'M_WALK' },
    )
    expect(s.millionaire.phase).toBe('walked')
    expect(s.millionaire.payout.amount).toBe(50)
    expect(currentPayout(s.millionaire).amount).toBe(50)
    expect(s.millionaire.revealWalkAnswer).toBe(false)
    s = run(s, { type: 'M_REVEAL_WALK_ANSWER' })
    expect(s.millionaire.revealWalkAnswer).toBe(true)
    expect(s.millionaire.payout.amount).toBe(50)
  })

  it('handles 50:50, phone timer, audience simulation/counts, and switch question', () => {
    let s = startGame({ turnSec: 30 })
    s = reduce(s, { type: 'M_SHOW_QUESTION', now: 1000 })
    // Auto 50:50 returns 2 wrong indices
    const two = pickFiftyEliminations(1)
    expect(two).toHaveLength(2)
    expect(two).not.toContain(1)

    // Manual 50:50 clears an eliminated selection
    s = reduce(s, { type: 'M_SELECT', index: 0, now: 5000 })
    s = reduce(s, { type: 'M_FIFTY', indices: [0, 3], now: 5000 })
    expect(s.millionaire.eliminated).toEqual([0, 3])
    expect(s.millionaire.selected).toBe(null)
    expect(s.millionaire.phase).toBe('question')
    expect(s.millionaire.lifelines.fifty.used).toBe(true)

    // Audience sims sum to 100 and zero eliminated indices
    for (const mode of ['helpful', 'chaotic']) {
      const pct = simulateAudience(1, [0, 3], 1, mode)
      expect(pct[0]).toBe(0)
      expect(pct[3]).toBe(0)
      expect(pct.reduce((a, b) => a + b, 0)).toBe(100)
    }
    expect(countsToPercents([10, 2, 1, 0], [0])).toEqual([0, 67, 33, 0])
    s = reduce(s, { type: 'M_AUDIENCE_SET', percents: [0, 75, 25, 0], mode: 'manual' })
    expect(s.millionaire.audience.shown).toBe(true)
    expect(s.millionaire.lifelines.audience.used).toBe(true)

    // Phone a Friend pauses main clock and runs phoneClock
    s = reduce(s, { type: 'M_PHONE_START', seconds: 30, now: 6000 })
    expect(s.millionaire.clock.since).toBe(null)
    expect(s.millionaire.phoneClock.total).toBe(30000)
    s = reduce(s, { type: 'M_ADD_TIME', seconds: 15, now: 6000 })
    expect(clockLeft(s.millionaire.phoneClock, 6000)).toBe(45000)
    s = reduce(s, { type: 'M_PHONE_END', now: 7000 })
    expect(s.millionaire.phoneClock).toBe(null)

    // Switch Question consumes lifeline and pulls backup
    s = reduce(s, { type: 'M_SWITCH_QUESTION', consumeLifeline: true, now: 8000 })
    expect(currentQuestion(s.millionaire).id).toBe('b1')
    expect(s.millionaire.lifelines.switchQ.used).toBe(true)
    expect(s.millionaire.eliminated).toEqual([])
  })

  it('supports live host overrides, cues, and undo preserving mute', () => {
    let s = run(startGame(), { type: 'M_SHOW_QUESTION' })
    s = run(s, { type: 'M_EDIT_QUESTION', patch: { question: 'Edited?', options: ['W', 'X', 'Y', 'Z'], correct: 2 } })
    expect(currentQuestion(s.millionaire).question).toBe('Edited?')
    expect(currentQuestion(s.millionaire).correct).toBe(2)

    s = run(s, { type: 'M_EDIT_RUNG', index: 0, patch: { amount: 77, label: 'Bonus', safe: true } })
    expect(s.millionaire.ladder[0]).toEqual({ amount: 77, label: 'Bonus', safe: true })

    s = run(s, { type: 'M_JUMP_RUNG', rung: 3 })
    expect(s.millionaire.rung).toBe(3)
    expect(s.millionaire.cleared).toBe(3)
    expect(s.millionaire.phase).toBe('intro')

    s = run(s, { type: 'M_TOGGLE_LIFELINE', key: 'fifty', field: 'used' })
    expect(s.millionaire.lifelines.fifty.used).toBe(true)

    s = run(s, { type: 'M_CUE', sound: 'lock' })
    expect(s.fx.type).toBe('lock')

    s = run(s, { type: 'MUTE' }, { type: 'UNDO' })
    expect(s.millionaire.lifelines.fifty.used).toBe(false)
    expect(s.muted).toBe(true)
  })

  it('supports English and Tagalog mid-game toggling only (no Bisaya) and keeps 50:50 / selection aligned', () => {
    expect(MILLIONAIRE_LANGS.map((l) => l.id)).toEqual(['en', 'tl'])

    let s = run(startGame(), { type: 'M_SHOW_QUESTION' }, { type: 'M_FIFTY', indices: [0, 3] }, { type: 'M_SELECT', index: 2 })
    expect(s.millionaire.lang).toBe('en')

    // Rejects Bisaya ('ceb') or unknown values
    expect(run(s, { type: 'M_SET_LANG', lang: 'ceb' })).toBe(s)
    expect(run(s, { type: 'M_SET_LANG', lang: 'es' })).toBe(s)

    // Switch to Tagalog mid-question
    s = run(s, { type: 'M_SET_LANG', lang: 'tl' })
    expect(s.millionaire.lang).toBe('tl')
    expect(s.millionaire.eliminated).toEqual([0, 3])
    expect(s.millionaire.selected).toBe(2)
    expect(s.millionaire.shownOptions).toBe(4)
    expect(questionInLang(currentQuestion(s.millionaire), 'tl').question).toBe('Tanong q1?')
    expect(currentQuestion(s.millionaire).correct).toBe(1)

    // Live edit while in Tagalog updates q.tl without overwriting English
    s = run(s, { type: 'M_EDIT_QUESTION', patch: { question: 'Bagong tanong?' } })
    expect(currentQuestion(s.millionaire).tl.question).toBe('Bagong tanong?')
    expect(currentQuestion(s.millionaire).question).toBe('Question q1?')

    // Undo preserves chosen language
    s = run(s, { type: 'UNDO' })
    expect(s.millionaire.lang).toBe('tl')

    // Back to English
    s = run(s, { type: 'M_SET_LANG', lang: 'en' })
    expect(s.millionaire.lang).toBe('en')
    expect(questionInLang(currentQuestion(s.millionaire), 'en').question).toBe('Question q1?')
  })
})

describe('Tagalog question bank', () => {
  it('mirrors all 150 English questions 1-to-1 with valid bounds and aligned correct indices', () => {
    expect(CLIMB_QUESTIONS_TL).toHaveLength(15)
    const seenQ = new Set()
    CLIMB_QUESTIONS_TL.forEach((rows, l) => {
      expect(rows).toHaveLength(10)
      rows.forEach((row, i) => {
        const [qText, right, w1, w2, w3] = row
        expect(qText.trim().length, `l${l + 1}-${i + 1}`).toBeGreaterThan(0)
        expect(qText.length, `l${l + 1}-${i + 1}: ${qText}`).toBeLessThanOrEqual(95)
        const key = qText.trim().toLowerCase()
        expect(seenQ.has(key), `duplicate TL question: ${qText}`).toBe(false)
        seenQ.add(key)
        const opts = [right, w1, w2, w3]
        expect(new Set(opts.map((o) => o.trim().toLowerCase())).size, `l${l + 1}-${i + 1}`).toBe(4)
        expect(opts.every((o) => o.trim() && o.length <= 30), `l${l + 1}-${i + 1}: ${opts.join('|')}`).toBe(true)
        const mapped = millionaireQuestions.find((x) => x.id === `l${l + 1}-${i + 1}`)
        expect(mapped.tl.options[mapped.correct], mapped.id).toBe(right)
      })
    })
  })
})
