import { drawMillionaireDeck, millionaireQuestions } from '../data/millionaireQuestions.js'
import { getUsed, markUsedIds } from './history.js'

export const usedQuestions = () => getUsed('climb')

// A question counts as used once it has been on the TV, not when it is drawn.
export const markUsed = (id) => markUsedIds('climb', [id])

// `custom` is the host's own list: [{ player, floor, question, options, correct, note }].
export const drawFor = (player, count, custom = [], seen = []) => drawMillionaireDeck(millionaireQuestions, count, {
  used: usedQuestions(), seen,
  custom: Object.fromEntries(custom.filter((q) => q.player === player && q.floor < count).map(({ player: _p, floor, ...q }) => [floor, q])),
})
