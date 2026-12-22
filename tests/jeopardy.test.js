import { describe, expect, it } from 'vitest'
import { drawJeopardyBoard, FINAL_CLUES, JEOPARDY_CATEGORIES } from '../src/data/jeopardyQuestions.js'
import { FINAL_CLUES_TL, JEOPARDY_CATEGORIES_TL } from '../src/data/jeopardyQuestions.tl.js'
import { initialState, reduce } from '../src/game/engine.js'
import {
  categoryTitleInLang,
  clueInLang,
  currentBoard,
  ddMaxWager,
  JEOPARDY_LANGS,
  jeopardyChampions,
} from '../src/game/jeopardy.js'

const run = (s, ...as) => as.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

const makeMiniBoard = () => ({
  boards: [
    {
      round: 0,
      multiplier: 1,
      categories: [
        {
          id: 't1',
          title: 'Cat One',
          tlTitle: 'Kategorya Isa',
          clues: [
            { id: 'c1', value: 200, clue: 'Normal clue', answer: 'Normal ans', tl: { clue: 'Normal na clue', answer: 'Normal na sagot' }, dailyDouble: false, used: false },
            { id: 'c2', value: 400, clue: 'DD clue', answer: 'DD ans', tl: { clue: 'DD na clue', answer: 'DD na sagot' }, dailyDouble: true, used: false },
          ],
        },
      ],
    },
    {
      round: 1,
      multiplier: 2,
      categories: [
        {
          id: 't2',
          title: 'Cat Two',
          tlTitle: 'Kategorya Dalawa',
          clues: [
            { id: 'c3', value: 400, clue: 'Double clue', answer: 'Double ans', tl: { clue: 'Dobleng clue', answer: 'Dobleng sagot' }, dailyDouble: false, used: false },
          ],
        },
      ],
    },
  ],
  finalClue: {
    id: 'ft',
    category: 'Final Cat',
    clue: 'Final clue',
    answer: 'Final ans',
    tl: { category: 'Huling Kat', clue: 'Huling clue', answer: 'Huling sagot' },
  },
})

const startGame = (overrides = {}) => reduce(initialState(), {
  type: 'START_JEOPARDY',
  now: 0,
  players: [
    { name: 'Ana', color: 'tomato', seed: 1 },
    { name: 'Ben', color: 'blue', seed: 2 },
    { name: 'Cy', color: 'mustard', seed: 3 },
  ],
  ...makeMiniBoard(),
  currency: '₱',
  turnSec: 15,
  finalSec: 30,
  allowNegative: true,
  lang: 'en',
  ...overrides,
})

describe('jeopardy question bank', () => {
  it('has 24 unique categories x 5 clues and 20 final clues aligned in English and Tagalog', () => {
    expect(JEOPARDY_CATEGORIES).toHaveLength(24)
    expect(FINAL_CLUES).toHaveLength(20)
    const ids = new Set()
    const titles = new Set()
    for (const cat of JEOPARDY_CATEGORIES) {
      expect(JEOPARDY_CATEGORIES_TL[cat.id]).toBeTruthy()
      expect(titles.has(cat.title)).toBe(false)
      titles.add(cat.title)
      expect(cat.title.length, cat.title).toBeLessThanOrEqual(26)
      expect(cat.tlTitle.length, cat.tlTitle).toBeLessThanOrEqual(26)
      expect(cat.clues).toHaveLength(5)
      for (const cl of cat.clues) {
        expect(ids.has(cl.id)).toBe(false)
        ids.add(cl.id)
        expect(cl.clue.length, cl.id).toBeLessThanOrEqual(135)
        expect(cl.answer.length, cl.id).toBeLessThanOrEqual(52)
        expect(cl.tl?.clue.length, cl.id).toBeLessThanOrEqual(135)
        expect(cl.tl?.answer.length, cl.id).toBeLessThanOrEqual(52)
      }
    }
    for (const f of FINAL_CLUES) {
      expect(FINAL_CLUES_TL[f.id]).toBeTruthy()
      expect(f.clue.length, f.id).toBeLessThanOrEqual(135)
      expect(f.answer.length, f.id).toBeLessThanOrEqual(52)
      expect(f.tl?.clue.length, f.id).toBeLessThanOrEqual(135)
      expect(f.tl?.answer.length, f.id).toBeLessThanOrEqual(52)
    }
  })

  it('draws unique categories across rounds and places daily doubles off row 0', () => {
    const drawn = drawJeopardyBoard({ rounds: 2, cols: 5, rows: 5, baseValue: 200, ddCounts: [1, 2] })
    const allIds = drawn.boards.flatMap((b) => b.categories.map((c) => c.id))
    expect(new Set(allIds).size).toBe(10)
    expect(drawn.boards[0].categories[0].clues.map((c) => c.value)).toEqual([200, 400, 600, 800, 1000])
    expect(drawn.boards[1].categories[0].clues.map((c) => c.value)).toEqual([400, 800, 1200, 1600, 2000])
    const dd0 = drawn.boards[0].categories.flatMap((c) => c.clues.map((cl, r) => ({ r, dd: cl.dailyDouble }))).filter((x) => x.dd)
    const dd1 = drawn.boards[1].categories.flatMap((c) => c.clues.map((cl, r) => ({ r, dd: cl.dailyDouble }))).filter((x) => x.dd)
    expect(dd0).toHaveLength(1)
    expect(dd1).toHaveLength(2)
    expect([...dd0, ...dd1].every((x) => x.r >= 1)).toBe(true)
  })

  it('skips used categories and final clues, recycling oldest played first', () => {
    const usedCats = JEOPARDY_CATEGORIES.slice(0, 10).map((c) => c.id)
    const fresh = drawJeopardyBoard({ rounds: 1, cols: 4, rows: 5, usedCategories: usedCats, usedFinal: FINAL_CLUES.slice(0, -1).map((f) => f.id) })
    expect(fresh.boards[0].categories.every((c) => !usedCats.includes(c.id))).toBe(true)
    expect(fresh.finalClue.id).toBe(FINAL_CLUES.at(-1).id)

    // When all categories are used, oldest-used returns first
    const allCats = JEOPARDY_CATEGORIES.map((c) => c.id)
    const recycled = drawJeopardyBoard({ rounds: 1, cols: 2, rows: 5, usedCategories: allCats, usedFinal: FINAL_CLUES.map((f) => f.id) })
    expect(recycled.boards[0].categories.map((c) => c.id)).toEqual([allCats[0], allCats[1]])
    expect(recycled.finalClue.id).toBe(FINAL_CLUES[0].id)
  })
})

describe('jeopardy engine', () => {
  it('handles buzzing, rebound on wrong answer, lockout, and right answer stealing the board', () => {
    let s = run(startGame(), { type: 'J_PICK_CLUE', cat: 0, row: 0 }, { type: 'J_OPEN_BUZZ' })
    expect(s.jeopardy.phase).toBe('clue_buzz')
    s = run(s, { type: 'J_BUZZ', player: 1 })
    expect(s.jeopardy.phase).toBe('clue_answer')
    expect(s.jeopardy.answering).toBe(1)

    // Wrong answer deducts 200, locks out player 1, reopens buzzers
    s = run(s, { type: 'J_JUDGE', correct: false })
    expect(s.jeopardy.players[1].score).toBe(-200)
    expect(s.jeopardy.tried).toEqual([1])
    expect(s.jeopardy.phase).toBe('clue_buzz')
    expect(run(s, { type: 'J_BUZZ', player: 1 })).toBe(s)

    // Player 2 buzzes and answers right
    s = run(s, { type: 'J_BUZZ', player: 2 }, { type: 'J_JUDGE', correct: true })
    expect(s.jeopardy.players[2].score).toBe(200)
    expect(s.jeopardy.picker).toBe(2)
    expect(s.jeopardy.phase).toBe('clue_reveal')
  })

  it('respects allowNegative: false', () => {
    let s = run(startGame({ allowNegative: false }), { type: 'J_PICK_CLUE', cat: 0, row: 0 }, { type: 'J_BUZZ', player: 0 }, { type: 'J_JUDGE', correct: false })
    expect(s.jeopardy.players[0].score).toBe(0)
  })

  it('handles Daily Double wager clamping, Double Block transition, Final Block, and champion', () => {
    let s = run(startGame(),
      { type: 'J_PICK_CLUE', cat: 0, row: 0 }, { type: 'J_BUZZ', player: 2 }, { type: 'J_JUDGE', correct: true }, { type: 'J_NEXT' },
      { type: 'J_PICK_CLUE', cat: 0, row: 1 },
    )
    expect(s.jeopardy.phase).toBe('dd_wager')
    expect(s.fx.type).toBe('dailyDouble')
    // Max wager = max(200, 400) = 400
    expect(ddMaxWager(s.jeopardy)).toBe(400)
    s = run(s, { type: 'J_DD_WAGER', amount: 9999 })
    expect(s.jeopardy.wager).toBe(400)
    s = run(s, { type: 'J_JUDGE', correct: true })
    expect(s.jeopardy.players[2].score).toBe(600)

    // Last clue cleared -> Double Block, lowest scorer (player 0 with 0) picks first
    s = run(s, { type: 'J_NEXT' })
    expect(s.jeopardy.phase).toBe('round_intro')
    expect(s.jeopardy.round).toBe(1)
    expect(s.jeopardy.picker).toBe(0)

    // Finish Double Block -> Final Block
    s = run(s,
      { type: 'J_START_ROUND' },
      { type: 'J_PICK_CLUE', cat: 0, row: 0 },
      { type: 'J_SKIP_CLUE' },
      { type: 'J_NEXT' },
    )
    expect(s.jeopardy.phase).toBe('final_category')
    s = run(s,
      { type: 'J_FINAL_SET_WAGER', player: 0, amount: 400, lock: true },
      { type: 'J_FINAL_SET_WAGER', player: 2, amount: 300, lock: true },
      { type: 'J_FINAL_SHOW_CLUE' },
      { type: 'J_FINAL_START_REVEAL' },
      { type: 'J_FINAL_SHOW_ANSWER' },
      { type: 'J_FINAL_JUDGE', player: 0, correct: true },
      { type: 'J_FINAL_JUDGE', player: 1, correct: false },
      { type: 'J_FINAL_JUDGE', player: 2, correct: true },
      { type: 'J_FINISH' },
    )
    expect(s.jeopardy.phase).toBe('over')
    expect(s.jeopardy.players.map((p) => p.score)).toEqual([400, 0, 900])
    expect(jeopardyChampions(s.jeopardy)).toEqual([2])
    expect(s.fx.type).toBe('win')
  })

  it('supports EN/TL toggle only (no Bisaya), host overrides, and undo preserving lang & mute', () => {
    expect(JEOPARDY_LANGS.map((l) => l.id)).toEqual(['en', 'tl'])
    let s = run(startGame(), { type: 'J_PICK_CLUE', cat: 0, row: 0 })
    expect(run(s, { type: 'J_SET_LANG', lang: 'ceb' })).toBe(s)
    s = run(s, { type: 'J_SET_LANG', lang: 'tl' })
    expect(categoryTitleInLang(currentBoard(s.jeopardy).categories[0], 'tl')).toBe('Kategorya Isa')
    expect(clueInLang(currentBoard(s.jeopardy).categories[0].clues[0], 'tl').clue).toBe('Normal na clue')

    s = run(s, { type: 'J_EDIT_CLUE', patch: { clue: 'Bagong clue' } })
    expect(currentBoard(s.jeopardy).categories[0].clues[0].tl.clue).toBe('Bagong clue')
    expect(currentBoard(s.jeopardy).categories[0].clues[0].clue).toBe('Normal clue')

    s = run(s, { type: 'J_ADJUST_SCORE', player: 0, delta: 500 })
    expect(s.jeopardy.players[0].score).toBe(500)

    s = run(s, { type: 'MUTE' }, { type: 'UNDO' })
    expect(s.jeopardy.players[0].score).toBe(0)
    expect(s.jeopardy.lang).toBe('tl')
    expect(s.muted).toBe(true)

    s = run(s, { type: 'J_ADVANCE_STAGE', target: 'final' })
    expect(s.jeopardy.phase).toBe('final_category')
  })
})
