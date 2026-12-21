import { describe, expect, it } from 'vitest'
import { initialState, reduce } from '../src/game/engine.js'
import { publicState } from '../src/sync/publicState.js'

const survey = (id) => ({
  id, question: `Question ${id}`,
  answers: [0, 1, 2, 3, 4].map((i) => ({ text: `secret-${id}-${i}`, points: 30 - i, also: [`alias-${id}-${i}`] })),
})
const run = (s, ...as) => as.reduce((x, a) => reduce(x, { now: 0, ...a }), s)
const seen = (s) => JSON.stringify(publicState(s, 0))

describe('what the TV can see', () => {
  const start = run(initialState(), {
    type: 'START_CLASSIC', surveys: ['a', 'b', 'c', 't'].map(survey),
    families: [0, 1].map((i) => ({ name: `F${i}`, color: 'blue', players: ['x', 'y'] })),
  })
  it('hides answers, aliases, and the question during the intro', () => {
    expect(seen(start)).not.toMatch(/secret|alias|Question/)
    expect(seen(run(start, { type: 'SHOW_QUESTION' }))).toMatch(/Question a/)
    expect(seen(run(start, { type: 'SHOW_QUESTION' }))).not.toMatch(/secret|alias/)
  })
  it('shows only flipped answers, also after undo', () => {
    const s = run(start, { type: 'SHOW_QUESTION' }, { type: 'BUZZ', family: 0 }, { type: 'RULE', index: 2 })
    expect(seen(s)).toMatch(/secret-a-2/)
    expect(seen(s)).not.toMatch(/secret-a-[0134]|alias|past|surveys/)
    expect(seen(run(s, { type: 'UNDO' }))).not.toMatch(/secret/)
  })

  const q0 = run(initialState(), { type: 'START_QUICK', players: ['A', 'B'], questions: ['a', 'b', 'c', 'd', 'e'].map(survey) }, { type: 'Q_START' })
  const answer = (t) => Array.from({ length: 5 }, (_, i) => ({ type: 'Q_ANSWER', text: `${t}-${i}`, index: t === 'typed' ? 0 : 1 }))
  const reveal = (n) => Array.from({ length: n }, () => ({ type: 'Q_REVEAL' }))
  it('never sends typed Quick Five answers before their reveal', () => {
    const s = run(q0, ...answer('typed'))
    expect(seen(run(q0, answer('typed')[0]))).not.toMatch(/typed|Question|secret/)
    expect(seen(s)).not.toMatch(/typed|secret/)
    expect(seen(run(s, ...reveal(1)))).toMatch(/typed-0/)
    expect(seen(run(s, ...reveal(1)))).not.toMatch(/typed-1|"points":30/)
  })
  it('covers player one while player two is up', () => {
    const s = run(q0, ...answer('typed'), ...reveal(10), { type: 'Q_HANDOFF' })
    expect(seen(s)).not.toMatch(/typed|Question/)
    expect(publicState(s, 0).quick.total).toBe(null)
    expect(seen(run(s, { type: 'Q_START' }, answer('later')[0]))).not.toMatch(/typed|later/)
  })

  it('never leaks byLang and only shows questionEn when enabled outside intro', () => {
    const multi = (id) => ({
      ...survey(id),
      question: `TL-${id}`,
      byLang: {
        en: { question: `EN-${id}`, answers: [0, 1, 2, 3, 4].map((i) => `en-${id}-${i}`) },
        tl: { question: `TL-${id}`, answers: [0, 1, 2, 3, 4].map((i) => `tl-${id}-${i}`) },
        ceb: { question: `CEB-${id}`, answers: [0, 1, 2, 3, 4].map((i) => `ceb-${id}-${i}`) },
      },
    })
    const base = run(initialState(), {
      type: 'START_CLASSIC',
      lang: 'tl',
      surveys: ['a', 'b', 'c', 't'].map(multi),
      families: [0, 1].map((i) => ({ name: `F${i}`, color: 'blue', players: ['x', 'y'] })),
    })
    expect(seen(base)).not.toMatch(/byLang|EN-a|TL-a|CEB-a/)
    const shown = run(base, { type: 'SHOW_QUESTION' })
    expect(publicState(shown, 0).classic.question).toBe('TL-a')
    expect(publicState(shown, 0).classic.questionEn).toBe(null)
    expect(seen(shown)).not.toMatch(/byLang|EN-a|CEB-a/)
    const withSub = run(shown, { type: 'TOGGLE_EN_SUB' })
    expect(publicState(withSub, 0).classic.questionEn).toBe('EN-a')
    expect(seen(withSub)).not.toMatch(/byLang|CEB-a/)
  })
})

describe('millionaire visibility', () => {
  const mkQ = (id, correct = 2) => ({
    id, tier: 1, question: `Prompt-${id}`,
    options: [`opt-${id}-0`, `opt-${id}-1`, `opt-${id}-2`, `opt-${id}-3`],
    correct, note: `secret-note-${id}`,
    tl: {
      question: `TL-Prompt-${id}`,
      options: [`tl-opt-${id}-0`, `tl-opt-${id}-1`, `tl-opt-${id}-2`, `tl-opt-${id}-3`],
      note: `tl-secret-note-${id}`,
    },
  })
  const start = run(initialState(), {
    type: 'START_MILLIONAIRE',
    player: { name: 'Leo', color: 'bottle', seed: 1 },
    currency: '₱',
    ladder: [
      { amount: 50, label: '', safe: false },
      { amount: 100, label: '', safe: true },
    ],
    questions: [mkQ('m1', 2), mkQ('m2', 0)],
    backups: { 1: [mkQ('mb', 1)], 2: [], 3: [] },
  })

  it('hides future questions, backups, host notes, and unrevealed options', () => {
    const intro = seen(start)
    expect(intro).not.toMatch(/Prompt-m1|Prompt-m2|Prompt-mb|opt-m1|secret-note|backups/)
    expect(publicState(start, 0).millionaire.correct).toBe(null)

    const partial = run(start, { type: 'M_SHOW_QUESTION', showAll: false }, { type: 'M_REVEAL_OPTION' })
    const pText = seen(partial)
    expect(pText).toMatch(/Prompt-m1/)
    expect(pText).toMatch(/opt-m1-0/)
    expect(pText).not.toMatch(/opt-m1-[123]|Prompt-m2|Prompt-mb|secret-note|backups/)
    expect(publicState(partial, 0).millionaire.correct).toBe(null)

    const locked = run(partial, { type: 'M_REVEAL_OPTION', all: true }, { type: 'M_SELECT', index: 1 })
    expect(publicState(locked, 0).millionaire.correct).toBe(null)
    expect(seen(locked)).not.toMatch(/secret-note|Prompt-m2|Prompt-mb/)
  })

  it('reveals correct answer only after result or walk-away reveal, and hides on undo', () => {
    const base = run(start, { type: 'M_SHOW_QUESTION' }, { type: 'M_SELECT', index: 1 })
    const res = run(base, { type: 'M_REVEAL_RESULT' })
    expect(publicState(res, 0).millionaire.correct).toBe(2)
    expect(publicState(run(res, { type: 'UNDO' }), 0).millionaire.correct).toBe(null)

    const walked = run(base, { type: 'M_WALK' })
    expect(publicState(walked, 0).millionaire.correct).toBe(null)
    expect(publicState(run(walked, { type: 'M_REVEAL_WALK_ANSWER' }), 0).millionaire.correct).toBe(2)
  })

  it('projects Tagalog text when lang is tl without leaking the tl object or notes', () => {
    const introTl = run(start, { type: 'M_SET_LANG', lang: 'tl' })
    expect(seen(introTl)).not.toMatch(/TL-Prompt|tl-opt|tl-secret-note|"tl":/)
    const shownTl = run(introTl, { type: 'M_SHOW_QUESTION' })
    const v = publicState(shownTl, 0).millionaire
    expect(v.lang).toBe('tl')
    expect(v.question).toBe('TL-Prompt-m1')
    expect(v.options.map((o) => o.text)).toEqual(['tl-opt-m1-0', 'tl-opt-m1-1', 'tl-opt-m1-2', 'tl-opt-m1-3'])
    expect(v.correct).toBe(null)
    expect(seen(shownTl)).not.toMatch(/tl-secret-note|secret-note|"tl":|"Prompt-m1"/)
  })
})

describe('briefcase negotiation visibility', () => {
  const board = [1, 10, 50, 100, 200, 400, 600, 1000].map((amount, id) => ({
    id, amount, label: id === 7 ? 'secret-grand-prize' : '',
  }))
  const cases = board.map((p, i) => ({ num: i + 1, prizeId: p.id, opened: false }))
  const start = run(initialState(), {
    type: 'START_DEAL',
    contestants: [{ name: 'Mia', color: 'plum', seed: 1 }],
    currency: '₱',
    board,
    cases,
    schedule: [2, 2, 1, 1],
  })

  it('never leaks unopened case prizes or ownCase before opening', () => {
    const v0 = publicState(start, 0).deal
    expect(v0.ownCase).toBe(null)
    expect(v0.cases.every((c) => !('amount' in c) && !('prizeId' in c))).toBe(true)

    const picked = run(start, { type: 'D_PICK_OWN', num: 8 }, { type: 'D_OPEN_CASE', num: 1 })
    const v1 = publicState(picked, 0).deal
    expect(v1.ownCase).toBe(null)
    expect(v1.cases.find((c) => c.num === 1).amount).toBe(1)
    expect(v1.cases.filter((c) => c.num !== 1).every((c) => !('amount' in c) && !('prizeId' in c))).toBe(true)

    // Secret swap changes nothing visible to the TV
    const swapped = run(picked, { type: 'D_SECRET_SWAP', a: 2, b: 8 })
    expect(publicState(swapped, 0).deal).toEqual(v1)
  })

  it('reveals ownCase only when D_REVEAL_OWN opens it, and hides on undo', () => {
    const base = run(start, { type: 'D_PICK_OWN', num: 8 }, { type: 'D_RING_BANKER' }, { type: 'D_SEND_OFFER', amount: 250 }, { type: 'D_TAKE_DEAL' })
    expect(publicState(base, 0).deal.ownCase).toBe(null)
    const revealed = run(base, { type: 'D_REVEAL_OWN' })
    expect(publicState(revealed, 0).deal.ownCase).toEqual({ num: 8, amount: 1000, label: 'secret-grand-prize' })
    expect(publicState(run(revealed, { type: 'UNDO' }), 0).deal.ownCase).toBe(null)
  })
})

describe('block trivia visibility', () => {
  const start = run(initialState(), {
    type: 'START_JEOPARDY',
    players: [
      { name: 'Ana', color: 'tomato', seed: 1 },
      { name: 'Ben', color: 'blue', seed: 2 },
    ],
    boards: [{
      round: 0,
      multiplier: 1,
      categories: [{
        id: 'c1',
        title: 'EN Cat',
        tlTitle: 'TL Cat',
        clues: [
          { id: 'j1', value: 200, clue: 'secret-en-clue', answer: 'secret-en-ans', tl: { clue: 'secret-tl-clue', answer: 'secret-tl-ans' }, dailyDouble: true, used: false },
        ],
      }],
    }],
    finalClue: {
      id: 'f1',
      category: 'Final EN',
      clue: 'final-en-clue',
      answer: 'final-en-ans',
      tl: { category: 'Final TL', clue: 'final-tl-clue', answer: 'final-tl-ans' },
    },
    lang: 'en',
  })

  it('hides clues, answers, daily doubles, and tl object on the board', () => {
    const text = seen(start)
    expect(text).toMatch(/EN Cat/)
    expect(text).not.toMatch(/secret-en-clue|secret-en-ans|secret-tl-clue|secret-tl-ans|dailyDouble|"tl":|final-en-clue|final-en-ans/)
  })

  it('hides official answer until clue_reveal and switches EN/TL cleanly', () => {
    const ddWager = run(start, { type: 'J_PICK_CLUE', cat: 0, row: 0 })
    expect(seen(ddWager)).not.toMatch(/secret-en-clue|secret-en-ans|secret-tl-clue/)
    const ddClue = run(ddWager, { type: 'J_DD_WAGER', amount: 100 })
    expect(seen(ddClue)).toMatch(/secret-en-clue/)
    expect(seen(ddClue)).not.toMatch(/secret-en-ans|secret-tl-clue|"tl":/)
    const tlClue = run(ddClue, { type: 'J_SET_LANG', lang: 'tl' })
    expect(seen(tlClue)).toMatch(/TL Cat/)
    expect(seen(tlClue)).toMatch(/secret-tl-clue/)
    expect(seen(tlClue)).not.toMatch(/secret-en-clue|secret-tl-ans|"tl":/)
    const revealed = run(tlClue, { type: 'J_JUDGE', correct: true })
    expect(publicState(revealed, 0).jeopardy.activeClue.answer).toBe('secret-tl-ans')
  })

  it('hides final clue and secret wagers during final_category', () => {
    const fin = run(start, { type: 'J_ADVANCE_STAGE', target: 'final' }, { type: 'J_FINAL_SET_WAGER', player: 0, amount: 123, lock: true })
    const text = seen(fin)
    expect(text).toMatch(/Final EN/)
    expect(text).not.toMatch(/final-en-clue|final-en-ans|123|"wagers":/)
  })
})

describe('videoke showdown visibility', () => {
  const mk = (mode) => run(initialState(), {
    type: 'START_TUNE',
    mode,
    players: [
      { name: 'Ana', color: 'tomato', seed: 1 },
      { name: 'Ben', color: 'blue', seed: 2 },
    ],
    songs: [{
      id: 'f0',
      kind: 'file',
      title: 'secret-song-title',
      artist: 'secret-singer',
      year: '1999',
      category: '90s OPM',
      hint: 'secret-hint-text',
      audioUrl: '/api/song-audio/f0',
      startSec: 20,
      beforeLine: 'visible-opening-line',
      blankLine: 'hidden-answer-words',
      lyrics: ['lyric-one', 'lyric-two', 'lyric-three'],
    }],
  })

  it('never leaks title, artist, hidden lyrics, or hints before reveal', () => {
    const play = run(mk('classic'), { type: 'T_START_ROUND' })
    const text = seen(play)
    expect(text).toMatch(/\/api\/song-audio\/f0/)
    expect(text).not.toMatch(/secret-song-title|secret-singer|secret-hint-text|90s OPM|1999/)

    const rev = run(play, { type: 'T_REVEAL' })
    expect(publicState(rev, 0).tune.reveal.title).toBe('secret-song-title')
    expect(publicState(rev, 0).tune.reveal.artist).toBe('secret-singer')
  })

  it('masks continue-the-lyrics blankLine, exposes aligned cut playback, and reveals lyrics progressively', () => {
    const aligned = run(initialState(), {
      type: 'START_TUNE',
      mode: 'continue',
      players: [{ name: 'Ana', color: 'tomato', seed: 1 }, { name: 'Ben', color: 'blue', seed: 2 }],
      songs: [{
        id: 'f0',
        kind: 'file',
        title: 'secret-song-title',
        artist: 'secret-singer',
        audioUrl: '/api/song-audio/f0',
        startSec: 20,
        continueStartSec: 42.3,
        continueStopSec: 49.7,
        beforeLine: 'visible-opening-line',
        blankLine: 'hidden-answer-words',
        lyrics: ['lyric-one', 'lyric-two', 'lyric-three'],
      }],
    }, { type: 'T_START_ROUND' }, { type: 'T_PLAY_CLIP' })
    expect(seen(aligned)).toMatch(/visible-opening-line/)
    expect(seen(aligned)).not.toMatch(/hidden-answer-words|secret-song-title/)
    expect(publicState(aligned, 0).tune.playback).toMatchObject({ playing: true, startSec: 42.3, durationSec: 7.4 })

    const lyr = run(mk('lyrics'), { type: 'T_START_ROUND' })
    expect(seen(lyr)).toMatch(/lyric-one/)
    expect(seen(lyr)).not.toMatch(/lyric-two|lyric-three/)
    const step2 = run(lyr, { type: 'T_NEXT_LYRIC' })
    expect(seen(step2)).toMatch(/lyric-two/)
    expect(seen(step2)).not.toMatch(/lyric-three/)
  })

  it('never leaks title, artist, or previewUrl for iTunes and YouTube tracks before reveal', () => {
    const s = run(initialState(), {
      type: 'START_TUNE',
      mode: 'classic',
      players: [{ name: 'A', color: 'tomato', seed: 1 }, { name: 'B', color: 'blue', seed: 2 }],
      songs: [{
        id: 'itunes-123456',
        kind: 'file',
        source: 'itunes',
        title: 'secret-itunes-title',
        artist: 'secret-itunes-artist',
        previewUrl: 'https://audio-ssl.itunes.apple.com/secret.m4a',
        audioUrl: '/api/song-audio/itunes-123456',
        startSec: 0,
      }],
    }, { type: 'T_START_ROUND' })
    const text = seen(s)
    expect(text).toMatch(/\/api\/song-audio\/itunes-123456/)
    expect(text).not.toMatch(/secret-itunes-title|secret-itunes-artist|previewUrl|audio-ssl/)
  })
})
