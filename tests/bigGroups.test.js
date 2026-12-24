import { describe, expect, it } from 'vitest'
import { rankByScore, winTitle } from '../src/board/Crowd.jsx'
import { drawJeopardyBoard } from '../src/data/jeopardyQuestions.js'
import { drawMillionaireDeck, millionaireQuestions } from '../src/data/millionaireQuestions.js'
import { BUILT_IN_SONGS } from '../src/data/tuneSongs.js'
import { boardFromPreset, DEAL_PRESETS } from '../src/game/deal.js'
import { initialState, reduce } from '../src/game/engine.js'
import { ladderFromPreset, levelForRung, PRESETS } from '../src/game/ladder.js'
import { MAX_PLAYERS } from '../src/game/limits.js'
import { GAMES } from '../src/games.js'
import { keyLabel, keyRange, playerForKey } from '../src/host/playerKeys.js'
import { publicState } from '../src/sync/publicState.js'

const run = (s, ...actions) => actions.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)
const crowd = (n) => Array.from({ length: n }, (_, i) => ({ name: `Guest ${i + 1}`, color: 'blue', seed: (i % 10) + 1 }))
const last = MAX_PLAYERS - 1

describe('big groups', () => {
  it('says the real limit in the menu', () => {
    for (const id of ['millionaire', 'deal', 'jeopardy', 'tune']) expect(GAMES.find((g) => g.id === id).players).toContain(`to ${MAX_PLAYERS} players`)
    expect(GAMES.find((g) => g.id === 'classic').players).toBe('2 families')
    expect(GAMES.find((g) => g.id === 'quick').players).toBe('2 players')
  })

  it('lets the last of 30 players buzz and score in Block Trivia', () => {
    const drawn = drawJeopardyBoard({ rounds: 1, cols: 5, rows: 5, baseValue: 100, ddCounts: [0] })
    let s = run(initialState(), { type: 'START_JEOPARDY', ...drawn, players: crowd(MAX_PLAYERS + 5) })
    expect(s.jeopardy.players).toHaveLength(MAX_PLAYERS)
    s = run(s, { type: 'J_PICK_CLUE', cat: 0, row: 0 }, { type: 'J_OPEN_BUZZ' }, { type: 'J_BUZZ', player: last })
    expect(s.jeopardy.answering).toBe(last)
    s = run(s, { type: 'J_JUDGE', correct: true })
    expect(s.jeopardy.players[last].score).toBe(100)
    expect(publicState(s).jeopardy.players).toHaveLength(MAX_PLAYERS)
  })

  it('lets the last of 30 players buzz and bid in Videoke Showdown', () => {
    const start = (mode) => run(initialState(), { type: 'START_TUNE', mode, songs: BUILT_IN_SONGS.slice(0, 3), players: crowd(MAX_PLAYERS + 5) }, { type: 'T_START_ROUND' })
    const classic = run(start('classic'), { type: 'T_BUZZ', player: last })
    expect(classic.tune.players).toHaveLength(MAX_PLAYERS)
    expect(classic.tune.answering).toBe(last)
    expect(run(start('bid'), { type: 'T_BID', player: last, sec: 3 }).tune.bid).toMatchObject({ bidder: last, sec: 3 })
  })

  it('takes 30 turns in the two turn-based games', () => {
    const board = boardFromPreset(DEAL_PRESETS.family)
    const deal = run(initialState(), { type: 'START_DEAL', board, contestants: crowd(MAX_PLAYERS + 5) }).deal
    expect(deal.contestants).toHaveLength(MAX_PLAYERS)
    expect(deal.results).toHaveLength(MAX_PLAYERS)
    const ladder = ladderFromPreset(PRESETS.family)
    const climb = run(initialState(), { type: 'START_MILLIONAIRE', ladder, ...drawMillionaireDeck(millionaireQuestions, ladder.length), contestants: crowd(MAX_PLAYERS + 5) }).millionaire
    expect(climb.contestants).toHaveLength(MAX_PLAYERS)
  })

  it('has a full climb for every player, even when all of them reach the roof', () => {
    for (const count of [5, 15]) {
      let seen = []
      for (let p = 0; p < MAX_PLAYERS; p++) {
        const { questions } = drawMillionaireDeck(millionaireQuestions, count, { seen })
        const ids = questions.map((q) => q?.id)
        expect(ids.every(Boolean), `player ${p + 1}`).toBe(true)
        expect(new Set(ids).size, `player ${p + 1}`).toBe(count)
        questions.forEach((q, i) => expect(Math.abs(q.level - levelForRung(i, count))).toBeLessThanOrEqual(2))
        // A question may come back only once its own difficulty has run dry.
        if (p < 15) expect(ids.some((id) => seen.includes(id))).toBe(false)
        seen = [...new Set([...seen, ...ids])]
      }
    }
  })

  it('gives number keys to the first nine players only', () => {
    expect([playerForKey('1', 30), playerForKey('9', 30), playerForKey('4', 3), playerForKey('0', 30), playerForKey('r', 30)]).toEqual([0, 8, null, null, null])
    expect([keyLabel(8), keyLabel(9), keyRange(3), keyRange(30)]).toEqual(['Key 9', '', '1–3', '1–9'])
  })

  it('shares a place between equal scores and keeps big ties short', () => {
    const players = [10, 30, 30, 5].map((score, i) => ({ name: `P${i}`, color: 'blue', score }))
    expect(rankByScore(players, [1, 2], String).map((r) => [r.name, r.rank, r.best])).toEqual([['P1', 1, true], ['P2', 1, true], ['P0', 3, false], ['P3', 4, false]])
    expect(winTitle(players)).toBe('4-way tie!')
    expect(winTitle(players.slice(0, 2))).toBe('P0 & P1 tie!')
  })
})
