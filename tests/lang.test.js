import { describe, expect, it } from 'vitest'
import { surveys } from '../src/data/surveys.js'
import { quickQuestions } from '../src/data/quickQuestions.js'
import { surveysTl } from '../src/data/surveys.tl.js'
import { surveysCeb } from '../src/data/surveys.ceb.js'
import { quickTl } from '../src/data/quickQuestions.tl.js'
import { quickCeb } from '../src/data/quickQuestions.ceb.js'
import { localize } from '../src/data/lang.js'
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
})
