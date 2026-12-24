import { describe, expect, it } from 'vitest'
import { initialState, reduce } from '../src/game/engine.js'
import { allPlayed, henyoChampions, henyoRanking, nextPair, wordsLeft } from '../src/game/henyo.js'
import { publicState } from '../src/sync/publicState.js'
import { cleanWords, HENYO_GROUPS, henyoDeck } from '../src/data/henyoWords.js'
import { createWordMaker, validWordRequest } from '../server/words.js'

const words = ['Aso', 'Pusa', 'Kalabaw', 'Manok', 'Baboy', 'Isda'].map((text) => ({ id: text.toLowerCase(), text, category: 'Animals' }))
const pairs = [{ guesser: 'Ana', teller: 'Ben' }, { guesser: 'Cy', teller: 'Dee' }, { guesser: 'Eli', teller: 'Fe' }]
const start = (extra) => reduce(initialState(), { type: 'START_HENYO', mode: 'one', seconds: 60, pairs, words, ...extra, now: 0 })
const at = (s, now, type, more) => reduce(s, { type, ...more, now })

describe('one word', () => {
  it('ranks the fastest guess first, and a skip last', () => {
    let s = start()
    s = at(at(s, 0, 'W_START'), 30000, 'W_RIGHT')
    expect(s.henyo.phase).toBe('done')
    s = at(at(at(s, 31000, 'W_NEXT'), 40000, 'W_START'), 52000, 'W_RIGHT')
    s = at(at(at(s, 60000, 'W_NEXT'), 70000, 'W_START'), 71000, 'W_SKIP')
    expect(henyoRanking(s.henyo).map((r) => [r.i, r.ms, r.place])).toEqual([[1, 12000, 1], [0, 30000, 2], [2, 0, 3]])
    expect(allPlayed(s.henyo)).toBe(true)
    expect(at(s, 80000, 'W_FINISH').fx.type).toBe('win')
  })

  it('does not count paused or added time against the pair', () => {
    let s = at(start(), 0, 'W_START')
    s = at(at(s, 10000, 'PAUSE'), 50000, 'RESUME')
    s = at(at(s, 51000, 'W_ADD_TIME', { seconds: 10 }), 55000, 'W_RIGHT')
    expect(s.henyo.log[0].ms).toBe(15000)
  })

  it('ends without a point when the time is up, and the host can still accept it', () => {
    let s = at(start(), 0, 'W_START')
    expect(at(s, 59000, 'W_EXPIRE').henyo.phase).toBe('play')
    s = at(s, 60000, 'W_EXPIRE')
    expect(henyoChampions(s.henyo)).toEqual([])
    s = at(s, 61000, 'W_FLIP', { index: 0 })
    s = at(s, 61000, 'W_SET_TIME', { index: 0, ms: 59000 })
    expect(henyoRanking(s.henyo)[0]).toMatchObject({ i: 0, score: 1, ms: 59000 })
  })
})

describe('most words', () => {
  const many = () => at(start({ mode: 'many' }), 0, 'W_START')

  it('moves on after every guess or skip and counts only guesses', () => {
    let s = at(at(at(many(), 5000, 'W_RIGHT'), 8000, 'W_SKIP'), 12000, 'W_RIGHT')
    expect(s.henyo).toMatchObject({ phase: 'play', word: { text: 'Manok' } })
    s = at(s, 60000, 'W_EXPIRE')
    expect(s.henyo.log.map((w) => [w.text, w.got, w.ms])).toEqual([['Aso', true, 5000], ['Pusa', false, 3000], ['Kalabaw', true, 4000], ['Manok', false, 48000]])
    expect(henyoRanking(s.henyo)[0]).toMatchObject({ i: 0, score: 2 })
  })

  it('shares the win when pairs guess the same number', () => {
    let s = at(at(many(), 1000, 'W_RIGHT'), 60000, 'W_EXPIRE')
    s = at(at(at(at(s, 60000, 'W_NEXT'), 60000, 'W_START'), 99000, 'W_RIGHT'), 120000, 'W_EXPIRE')
    expect(henyoChampions(s.henyo)).toEqual([0, 1])
  })

  it('starts the list over when the words run out', () => {
    let s = many()
    for (let i = 1; i <= 6; i++) s = at(s, i * 1000, 'W_RIGHT')
    expect(s.henyo.word.text).toBe('Aso')
  })

  it('undoes a wrong tap without giving time back or losing the word list', () => {
    let s = at(many(), 20000, 'W_RIGHT')
    expect(s.past.at(-1).henyo.words).toBe(null)
    s = at(s, 21000, 'UNDO')
    expect(s.henyo.word.text).toBe('Aso')
    expect(s.henyo.words).toHaveLength(6)
    expect(publicState(s, 21000).henyo.clock).toMatchObject({ left: 39000, running: true })
  })
})

describe('host control', () => {
  it('changes the word without counting it', () => {
    let s = at(start(), 0, 'W_START')
    s = at(s, 1000, 'W_SWAP')
    expect(s.henyo).toMatchObject({ word: { text: 'Pusa' }, log: [] })
    s = at(s, 2000, 'W_SET_WORD', { word: { id: 'x', text: 'Jeepney', category: 'Things' } })
    expect(s.henyo.word.text).toBe('Jeepney')
  })

  it('adds, picks, renames and removes pairs during the game', () => {
    let s = at(start(), 0, 'W_ADD_PAIR', { pair: { guesser: 'Gab', teller: 'Hya' } })
    s = at(s, 0, 'W_PICK_PAIR', { pair: 3 })
    s = at(s, 0, 'W_REMOVE_PAIR', { pair: 0 })
    expect(s.henyo.pairs[s.henyo.turn].guesser).toBe('Gab')
    s = at(s, 0, 'W_EDIT_PAIR', { pair: s.henyo.turn, guesser: 'Hya', teller: 'Gab' })
    expect(s.henyo.pairs[s.henyo.turn]).toMatchObject({ guesser: 'Hya', teller: 'Gab' })
  })

  it('replays a turn from scratch and picks the next pair with the fewest turns', () => {
    let s = at(at(start(), 0, 'W_START'), 9000, 'W_RIGHT')
    expect(nextPair(s.henyo)).toBe(1)
    s = at(s, 9000, 'W_REDO')
    expect(s.henyo).toMatchObject({ phase: 'ready', turn: 0, log: [] })
    expect(s.henyo.pairs[0].turns).toEqual([])
  })

  it('puts added words next', () => {
    let s = at(start(), 0, 'W_ADD_WORDS', { words: [{ id: 'new', text: 'Bago', category: 'Mine' }, words[2]] })
    expect(wordsLeft(s.henyo)).toBe(6)
    expect(at(s, 0, 'W_SWAP').henyo.word.text).toBe('Bago')
  })
})

describe('what the TV receives', () => {
  it('sends the word only while it is in play, and never the next words', () => {
    const s = start()
    expect(JSON.stringify(publicState(s, 0))).not.toMatch(/Aso|Pusa|Isda/)
    const p = at(s, 0, 'W_START')
    expect(publicState(p, 0).henyo).toMatchObject({ word: 'Aso', category: 'Animals' })
    expect(JSON.stringify(publicState(p, 0))).not.toMatch(/Pusa|Isda/)
    const hidden = at(p, 0, 'W_HIDE')
    expect(JSON.stringify(publicState(hidden, 0))).not.toContain('Aso')
    expect(publicState(at(p, 5000, 'W_RIGHT'), 5000).henyo.log).toEqual([{ text: 'Aso', got: true, ms: 5000 }])
  })
})

describe('words', () => {
  it('has at least 40 different words in every category', () => {
    for (const g of HENYO_GROUPS) {
      expect(cleanWords(g.words), g.name).toHaveLength(g.words.length)
      expect(g.words.length, g.name).toBeGreaterThanOrEqual(40)
    }
  })

  it('mixes only the chosen categories and leaves played words for last', () => {
    const groups = [{ name: 'A', words: ['Aso', 'Pusa', 'aso '] }, { name: 'B', words: ['Niño', 'Pusa'] }]
    const { deck, fresh } = henyoDeck(groups, ['aso'])
    expect(deck.map((w) => w.id).sort()).toEqual(['aso', 'nino', 'pusa'])
    expect(deck.at(-1).id).toBe('aso')
    expect(fresh).toBe(2)
  })
})

describe('AI words', () => {
  const ask = { category: 'Animals', count: 3, lang: 'mix', level: 'easy', avoid: ['Pusa'] }
  const reply = (words) => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ words }) } }] }) })

  it('drops repeats, words to avoid and extras', async () => {
    const make = createWordMaker({ apiKey: 'k', fetchImpl: async () => reply(['Aso', 'aso', 'PUSA', '', 7, 'x'.repeat(41), 'Baka', 'Isda', 'Daga']) })
    expect(await make(ask)).toEqual({ ok: true, words: ['Aso', 'Baka', 'Isda'] })
  })

  it('moves to the next model at the limit, and reports it when all fail', async () => {
    const seen = []
    const make = createWordMaker({ apiKey: 'k', cloudflare: { accountId: 'a', token: 't' }, warn: () => {}, fetchImpl: async (url) => {
      seen.push(url)
      return url.includes('groq') ? { ok: false, status: 429 } : reply(['Aso'])
    } })
    expect(await make(ask)).toEqual({ ok: true, words: ['Aso'] })
    expect(seen).toHaveLength(3)
    expect(await createWordMaker({})(ask)).toEqual({ ok: false, reason: 'no-key' })
  })

  it('refuses requests that are not valid', () => {
    expect(validWordRequest(ask)).toBe(true)
    for (const bad of [{ category: '' }, { count: 41 }, { count: 1.5 }, { lang: 'toString' }, { level: 'x' }, { avoid: [1] }]) {
      expect(validWordRequest({ ...ask, ...bad }), JSON.stringify(bad)).toBe(false)
    }
  })
})
