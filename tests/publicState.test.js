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
})

describe('millionaire visibility', () => {
  const mkQ = (id, correct = 2) => ({
    id, tier: 1, question: `Prompt-${id}`,
    options: [`opt-${id}-0`, `opt-${id}-1`, `opt-${id}-2`, `opt-${id}-3`],
    correct, note: `secret-note-${id}`,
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
})
