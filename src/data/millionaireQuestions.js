import { levelForRung } from '../game/ladder.js'
import { CLIMB_QUESTIONS } from './climbQuestions.js'
import { CLIMB_QUESTIONS_TL } from './climbQuestions.tl.js'

// Places the right answer evenly across A to D, keeping Tagalog aligned 1-to-1.
export const millionaireQuestions = CLIMB_QUESTIONS.flatMap((rows, l) => rows.map(([question, right, ...rest], i) => {
  const note = rest.pop()
  const correct = (i * 3 + l) % 4
  const tlRow = CLIMB_QUESTIONS_TL[l]?.[i]
  const tl = tlRow ? (() => {
    const [tlQ, tlRight, ...tlRest] = tlRow
    const tlNote = tlRest.pop()
    return { question: tlQ, options: tlRest.toSpliced(correct, 0, tlRight), note: tlNote }
  })() : null
  return { id: `l${l + 1}-${i + 1}`, level: l + 1, question, options: rest.toSpliced(correct, 0, right), correct, note, tl }
}))

const SPARES = 2

function shuffle(list, random) {
  const bag = [...list]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

// Draws one question per floor, plus a few spares per level for swaps.
// `used` lists ids from earlier games, oldest first: those come back only when
// a level has nothing new. `seen` ids were asked in this game, oldest first. With
// many players a level can run dry: then a new question comes from a level close
// by, and only after that does the one asked longest ago return.
export function drawMillionaireDeck(pool, count, { used = [], seen = [], custom = {} } = {}, random = Math.random) {
  const levels = new Map()
  for (const q of shuffle(pool, random)) {
    if (!seen.includes(q.id)) levels.set(q.level, [...(levels.get(q.level) ?? []), q])
  }
  for (const list of levels.values()) list.sort((a, b) => used.lastIndexOf(a.id) - used.lastIndexOf(b.id))
  const own = Array.from({ length: count }, (_, i) => {
    const level = levelForRung(i, count)
    return custom[i] ? { ...custom[i], id: `custom-${i + 1}`, level } : levels.get(level)?.shift()
  })
  const asked = pool.filter((q) => seen.includes(q.id)).sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id))
  const questions = own.map((q, i) => {
    if (q) return q
    const level = levelForRung(i, count)
    const near = [1, -1, 2, -2].map((step) => levels.get(level + step)).find((list) => list?.length)
    return near ? near.shift() : asked.splice(asked.findIndex((x) => x.level === level), 1)[0]
  })
  return { questions, backups: Object.fromEntries([...levels].map(([level, list]) => [level, list.slice(0, SPARES)])) }
}
