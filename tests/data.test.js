import { describe, expect, it } from 'vitest'
import { surveys } from '../src/data/surveys.js'
import { quickQuestions } from '../src/data/quickQuestions.js'
import { pick } from '../src/data/pick.js'
import { matchAnswer, normalize } from '../src/game/match.js'

const all = [...surveys, ...quickQuestions]
it('has 80 classic and 70 quick with unique ids and questions', () => {
  expect([surveys.length, quickQuestions.length]).toEqual([80, 70])
  expect(new Set(all.map((q) => q.id)).size).toBe(150)
  expect(new Set(all.map((q) => q.question)).size).toBe(150)
})
describe.each(all)('$id $question', (q) => {
  it('is well formed', () => {
    const pts = q.answers.map((a) => a.points)
    expect(pts.every((p) => Number.isInteger(p) && p > 0)).toBe(true)
    expect(pts).toEqual([...pts].sort((a, b) => b - a))
    expect(pts.reduce((a, b) => a + b)).toBeLessThanOrEqual(100)
    expect(q.answers.length).toBeGreaterThanOrEqual(4)
    expect(q.answers.length).toBeLessThanOrEqual(8)
  })
  it('resolves every wording to its own answer', () => {
    const owner = new Map()
    q.answers.forEach((a, i) => [a.text, ...a.also].forEach((t) => {
      const key = normalize(t)
      expect(key, `"${t}" is empty after cleanup`).not.toBe('')
      expect(owner.get(key) ?? i, `"${t}" is in two answers`).toBe(i)
      owner.set(key, i)
      expect(matchAnswer(t, q.answers).index, t).toBe(i)
    }))
  })
})
it('avoids used questions, then starts over', () => {
  const pool = surveys.slice(0, 5)
  const first = pick(pool, 4, [])
  expect(new Set(first.used).size).toBe(4)
  expect(pick(pool, 4, first.used).used).toHaveLength(4)
})
