import { describe, expect, it } from 'vitest'
import { surveys } from '../src/data/surveys.js'
import { quickQuestions } from '../src/data/quickQuestions.js'
import { surveysTl } from '../src/data/surveys.tl.js'
import { surveysCeb } from '../src/data/surveys.ceb.js'
import { quickTl } from '../src/data/quickQuestions.tl.js'
import { quickCeb } from '../src/data/quickQuestions.ceb.js'
import { localize } from '../src/data/lang.js'
import { bankOf, currentSurvey, initialState, quickSurvey, reduce } from '../src/game/engine.js'
import { matchAnswer, normalize } from '../src/game/match.js'

const SETS = [
  ['tl', 'surveys', surveys, surveysTl],
  ['ceb', 'surveys', surveys, surveysCeb],
  ['tl', 'quick', quickQuestions, quickTl],
  ['ceb', 'quick', quickQuestions, quickCeb],
]

describe.each(SETS)('%s %s translations', (lang, _name, pool, table) => {
  it('matches the English ids exactly and has unique questions', () => {
    const enIds = pool.map((q) => q.id).sort()
    const trIds = Object.keys(table).sort()
    expect(trIds).toEqual(enIds)
    const questions = pool.map((q) => table[q.id].question)
    expect(new Set(questions).size).toBe(pool.length)
  })

  it.each(pool)('$id is well formed and matches in both languages', (en) => {
    const t = table[en.id]
    expect(t.question.trim().length, t.question).toBeGreaterThan(0)
    expect(t.question.length, t.question).toBeLessThanOrEqual(110)
    expect(t.answers.length).toBe(en.answers.length)

    // No duplicate or empty normalized wording within the translation itself.
    const owner = new Map()
    t.answers.forEach((a, i) => {
      expect(a.text.trim().length, `${en.id}[${i}] empty`).toBeGreaterThan(0)
      expect(a.text.length, `${en.id}[${i}] "${a.text}" too long`).toBeLessThanOrEqual(24)
      for (const w of [a.text, ...a.also]) {
        const key = normalize(w)
        expect(key, `${en.id}[${i}] "${w}" empty after cleanup`).not.toBe('')
        expect(owner.get(key) ?? i, `${en.id} "${w}" is in two answers`).toBe(i)
        owner.set(key, i)
      }
    })

    const loc = localize(en, lang)
    expect(loc.question).toBe(t.question)
    expect(loc.answers.map((a) => a.points)).toEqual(en.answers.map((a) => a.points))
    expect(loc.answers.map((a) => a.text)).toEqual(t.answers.map((a) => a.text))

    // Every translation wording resolves to its own index.
    t.answers.forEach((a, i) => {
      for (const w of [a.text, ...a.also]) {
        expect(matchAnswer(w, loc.answers).index, `${lang} ${en.id} "${w}"`).toBe(i)
      }
    })

    // Every English answer display text resolves to its own index too.
    en.answers.forEach((a, i) => {
      expect(matchAnswer(a.text, loc.answers).index, `en->${lang} ${en.id} "${a.text}"`).toBe(i)
    })
  })
})

describe('localize en', () => {
  it('keeps English display and accepts Tagalog and Bisaya answers', () => {
    const m01 = surveys.find((s) => s.id === 'm01')
    const loc = localize(m01, 'en')
    expect(loc.question).toBe(m01.question)
    expect(loc.answers.map((a) => a.text)).toEqual(m01.answers.map((a) => a.text))
    expect(loc.answers.map((a) => a.points)).toEqual(m01.answers.map((a) => a.points))
    expect(matchAnswer('pitaka', loc.answers).index).toBe(3)
    expect(matchAnswer('kalan', loc.answers).index).toBe(5)
    expect(matchAnswer('pultahan', loc.answers).index).toBe(4)
  })

  it('attaches byLang views for mid-game switching without losing match aliases', () => {
    const m01 = surveys.find((s) => s.id === 'm01')
    const loc = localize(m01, 'tl')
    expect(loc.byLang.en.question).toBe(m01.question)
    expect(loc.byLang.tl.question).toBe(surveysTl.m01.question)
    expect(loc.byLang.ceb.question).toBe(surveysCeb.m01.question)
    expect(loc.byLang.en.answers).toEqual(m01.answers.map((a) => a.text))
  })
})

describe('mid-game language switching in Kin vs. Kin and Quick Five', () => {
  const run = (s, ...as) => as.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

  it('switches display language mid-round without losing revealed state, bank, strikes, or cross-language matching', () => {
    const deck = surveys.slice(0, 4).map((s) => localize(s, 'tl'))
    const en0 = surveys[0]
    let s = run(initialState(), {
      type: 'START_CLASSIC',
      lang: 'tl',
      families: [
        { name: 'Reyes', color: 'tomato', players: ['Ana', 'Ben'] },
        { name: 'Santos', color: 'blue', players: ['Cy', 'Dee'] },
      ],
      surveys: deck,
    }, { type: 'SHOW_QUESTION' }, { type: 'BUZZ', family: 0 }, { type: 'RULE', index: 0 }, { type: 'CHOOSE', play: true }, { type: 'RULE', index: null })

    expect(currentSurvey(s.classic).question).toBe(surveysTl[en0.id].question)
    const bankBefore = bankOf(s.classic)
    const strikesBefore = s.classic.strikes
    const turnBefore = s.classic.turn
    const revealedBefore = [...s.classic.revealed]

    s = run(s, { type: 'TOGGLE_EN_SUB' })
    expect(s.classic.showEn).toBe(true)

    s = run(s, { type: 'SET_LANG', lang: 'en' })
    expect(s.classic.lang).toBe('en')
    expect(s.classic.showEn).toBe(false)
    expect(currentSurvey(s.classic).question).toBe(en0.question)
    expect(currentSurvey(s.classic).answers[0].text).toBe(en0.answers[0].text)
    expect(s.classic.revealed).toEqual(revealedBefore)
    expect(bankOf(s.classic)).toBe(bankBefore)
    expect(s.classic.strikes).toBe(strikesBefore)
    expect(s.classic.turn).toBe(turnBefore)

    // Tagalog and Bisaya answers still match after switching to English!
    const switched = currentSurvey(s.classic)
    expect(matchAnswer(surveysTl[en0.id].answers[1].text, switched.answers).index).toBe(1)
    expect(matchAnswer(surveysCeb[en0.id].answers[2].text, switched.answers).index).toBe(2)

    // Undo preserves the newly chosen language
    s = run(s, { type: 'UNDO' })
    expect(s.classic.lang).toBe('en')
    expect(s.classic.showEn).toBe(false)

    // Switch to Bisaya and verify
    s = run(s, { type: 'SET_LANG', lang: 'ceb' }, { type: 'TOGGLE_EN_SUB' })
    expect(s.classic.lang).toBe('ceb')
    expect(s.classic.showEn).toBe(true)
    expect(currentSurvey(s.classic).question).toBe(surveysCeb[en0.id].question)

    // Ignores invalid languages
    expect(run(s, { type: 'SET_LANG', lang: 'fr' })).toBe(s)
  })

  it('switches Quick Five display language mid-game and preserves lang across undo', () => {
    const qs = quickQuestions.slice(0, 5).map((q) => localize(q, 'ceb'))
    let s = run(initialState(), { type: 'START_QUICK', lang: 'ceb', players: ['A', 'B'], questions: qs }, { type: 'Q_START' })
    expect(quickSurvey(s.quick, 0).question).toBe(quickCeb[qs[0].id].question)
    s = run(s, { type: 'SET_LANG', lang: 'en' })
    expect(quickSurvey(s.quick, 0).question).toBe(quickQuestions[0].question)
    expect(run(s, { type: 'SET_LANG', lang: 'xx' })).toBe(s)
  })
})
