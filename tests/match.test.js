import { describe, expect, it } from 'vitest'
import { matchAnswer, normalize } from '../src/game/match.js'

const answers = [
  { text: 'Brush teeth', points: 40, also: ['clean teeth'] },
  { text: 'Vehicle', points: 30, also: ['car', 'truck'] },
  { text: 'Strawberries', points: 10, also: [] },
  { text: 'Dog', points: 5, also: ['puppy'] },
]
const idx = (g) => matchAnswer(g, answers).index

describe('matchAnswer', () => {
  it('accepts exact text, case and punctuation differences', () => {
    expect(idx('BRUSH teeth!')).toBe(0)
    expect(matchAnswer('brush teeth', answers).how).toBe('exact')
  })
  it('accepts synonyms, fillers, plurals', () => {
    expect(idx('my car')).toBe(1)
    expect(idx('the trucks')).toBe(1)
    expect(idx('strawberry')).toBe(2)
    expect(idx('puppies')).toBe(3)
  })
  it('accepts extra words around a phrase', () => expect(idx('brush my teeth quickly')).toBe(0))
  it('accepts small typos in long words and says so', () => {
    expect(matchAnswer('vehicel', answers)).toEqual({ index: 1, how: 'close' })
  })
  it('rejects near misses and empty text', () => {
    expect(idx('card')).toBe(null)
    expect(idx('dog food')).toBe(null)
    expect(idx('fog')).toBe(null)
    expect(idx('')).toBe(null)
    expect(idx('the')).toBe(null)
  })
  it('folds accents', () => expect(normalize('Café')).toBe('cafe'))
})
