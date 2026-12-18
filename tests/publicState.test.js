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
