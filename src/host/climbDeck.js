import { drawMillionaireDeck, millionaireQuestions } from '../data/millionaireQuestions.js'

const KEY = 'kvk-used-climb'
export function usedQuestions() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch { return [] }
}

// A question counts as used once it has been on the TV, not when it is drawn.
export const markUsed = (id) => localStorage.setItem(KEY, JSON.stringify([...usedQuestions().filter((x) => x !== id), id]))

// `custom` is the host's own list: [{ player, floor, question, options, correct, note }].
export const drawFor = (player, count, custom = [], seen = []) => drawMillionaireDeck(millionaireQuestions, count, {
  used: usedQuestions(), seen,
  custom: Object.fromEntries(custom.filter((q) => q.player === player && q.floor < count).map(({ player: _p, floor, ...q }) => [floor, q])),
})
