// All game rules, as one pure reducer. Every action may carry `now` (ms).
import { gameById } from '../games.js'
import { bingoStep, startBingo } from './bingo.js'
import { newClock, clockLeft, stop, go } from './clock.js'
import { normalize } from './match.js'
import { MILLIONAIRE_UNDOABLE, millionaireStep, startMillionaire } from './millionaire.js'
import { DEAL_UNDOABLE, dealStep, startDeal } from './deal.js'
import { JEOPARDY_UNDOABLE, jeopardyStep, startJeopardy } from './jeopardy.js'
import { TUNE_UNDOABLE, startTune, tuneStep } from './tune.js'
import { HENYO_UNDOABLE, henyoStep, startHenyo, undoHenyo } from './henyo.js'

export { clockLeft }
export const MULTIPLIERS = [1, 2, 3]
export const TURN_MS = 20000
export const QUICK_MS = [20000, 25000]
export const QUICK_TARGET = 200
const MAX_UNDO = 40

export const initialState = () => ({
  screen: 'menu', lobby: null, classic: null, quick: null, millionaire: null, deal: null, jeopardy: null, tune: null, henyo: null, bingo: null, muted: false, music: true, fx: { id: 0, type: null }, past: [],
})

const VALID_LANGS = new Set(['en', 'tl', 'ceb'])

// Returns a survey view displayed in `lang`, while keeping every prior display
// wording inside `also` so cross-language answer matching stays intact.
export function surveyInLang(survey, lang = 'en') {
  const tr = survey?.byLang?.[lang]
  if (!tr) return survey
  return {
    ...survey,
    question: tr.question,
    answers: survey.answers.map((a, i) => {
      const nextText = tr.answers[i] ?? a.text
      const nextKey = normalize(nextText)
      const seen = new Set([nextKey])
      const also = []
      for (const w of [a.text, ...(a.also ?? [])]) {
        const key = normalize(w)
        if (!key || seen.has(key)) continue
        seen.add(key)
        also.push(w)
      }
      return { ...a, text: nextText, also }
    }),
  }
}

// ---- main game --------------------------------------------------------------
export const currentSurvey = (c) => surveyInLang(c.surveys[c.tiebreak ? 3 : c.round], c.lang ?? 'en')
export const multiplier = (c) => (c.tiebreak ? 1 : MULTIPLIERS[c.round])
export const bankOf = (c) =>
  c.bankLocked ?? currentSurvey(c).answers.reduce((sum, a, i) => sum + (c.revealed[i] ? a.points : 0), 0)

const freshRound = (c, extra) => {
  const next = { ...c, ...extra }
  return {
    ...next,
    phase: 'intro', revealed: currentSurvey(next).answers.map(() => false), strikes: 0,
    pair: next.round, first: null, answering: null, results: [undefined, undefined],
    winner: null, control: null, turn: 0, stealing: null, bankLocked: null, award: null, clock: null,
  }
}

const startClassic = ({ families, surveys, lang = 'en' }) =>
  freshRound({
    families: families.map((f) => ({ ...f, score: 0 })),
    surveys,
    tiebreak: false,
    champion: null,
    lang: VALID_LANGS.has(lang) ? lang : 'en',
    showEn: false,
  }, { round: 0 })

const flip = (c, index) => ({ ...c, revealed: c.revealed.map((r, i) => r || i === index) })
const onePast = (c, family, n) => (n + 1) % c.families[family].players.length

function award(c, family, how = 'sweep') {
  const points = bankOf(c) * multiplier(c)
  return {
    ...c, phase: 'award', bankLocked: bankOf(c), clock: null, award: { family, points, how },
    families: c.families.map((f, i) => (i === family ? { ...f, score: f.score + points } : f)),
  }
}

function ruleFaceoff(c, index) {
  const me = c.answering
  const other = 1 - me
  const hit = index !== null && (!c.tiebreak || index === 0)
  const next = hit ? flip(c, index) : c
  const results = c.results.map((r, i) => (i === me ? (hit ? index : null) : r))
  if (hit && index === 0) {
    if (c.tiebreak) return [{ ...next, phase: 'over', champion: me, results }, 'win']
    return [{ ...next, phase: 'choose', winner: me, results }, 'reveal']
  }
  if (results[other] === undefined) return [{ ...next, answering: other, results }, hit ? 'reveal' : 'miss']
  if (results[0] === null && results[1] === null) {
    return [{ ...next, phase: 'buzz', pair: c.pair + 1, results: [undefined, undefined], first: null, answering: null }, 'miss']
  }
  const rank = (r) => (r === null ? Infinity : r)
  return [{ ...next, phase: 'choose', winner: rank(results[0]) < rank(results[1]) ? 0 : 1, results }, hit ? 'reveal' : 'miss']
}

function rulePlay(c, index, now) {
  const next = { ...c, turn: onePast(c, c.control, c.turn), clock: newClock(TURN_MS, now) }
  if (index !== null) {
    const shown = flip(next, index)
    return shown.revealed.every(Boolean) ? [award(shown, c.control, 'sweep'), 'award'] : [shown, 'reveal']
  }
  const strikes = c.strikes + 1
  if (strikes < 3) return [{ ...next, strikes }, 'strike']
  return [{ ...next, strikes, phase: 'steal', stealing: 1 - c.control, clock: newClock(TURN_MS, now) }, 'strike']
}

function classicStep(c, a, now) {
  switch (a.type) {
    case 'SHOW_QUESTION':
      return c.phase === 'intro' ? [{ ...c, phase: 'buzz' }, 'start'] : null
    case 'BUZZ':
      return c.phase === 'buzz' ? [{ ...c, phase: 'answer', first: a.family, answering: a.family }, 'buzz'] : null
    case 'RULE': {
      if (a.index !== null && c.revealed[a.index]) return null
      if (c.phase === 'answer') return ruleFaceoff(c, a.index)
      if (c.phase === 'play') return rulePlay(c, a.index, now)
      if (c.phase === 'steal') {
        const good = a.index !== null
        return [award(good ? flip(c, a.index) : c, good ? c.stealing : c.control, good ? 'steal' : 'defend'), good ? 'stealWin' : 'stealFail']
      }
      return null
    }
    case 'CHOOSE': {
      if (c.phase !== 'choose') return null
      const control = a.play ? c.winner : 1 - c.winner
      const turn = (c.pair + 1) % c.families[control].players.length
      return [{ ...c, phase: 'play', control, turn, clock: newClock(TURN_MS, now) }, 'start']
    }
    case 'REVEAL_NEXT': {
      if (c.phase !== 'award') return null
      const index = c.revealed.lastIndexOf(false)
      return index < 0 ? null : [flip(c, index), 'reveal']
    }
    case 'NEXT': {
      if (c.phase !== 'award') return null
      if (c.round < 2) return [freshRound(c, { round: c.round + 1 }), 'round']
      const [x, y] = c.families.map((f) => f.score)
      if (x === y) return [freshRound(c, { tiebreak: true }), 'round']
      return [{ ...c, phase: 'over', champion: x > y ? 0 : 1 }, 'win']
    }
    case 'SET_LANG':
      if (!VALID_LANGS.has(a.lang)) return null
      return [{ ...c, lang: a.lang, showEn: a.lang === 'en' ? false : c.showEn }, null]
    case 'TOGGLE_EN_SUB':
      if ((c.lang ?? 'en') === 'en') return null
      return [{ ...c, showEn: !c.showEn }, null]
    default:
      return null
  }
}

// ---- Quick Five ---------------------------------------------------------------
export const quickSurvey = (q, i) => surveyInLang(q.questions[i], q.lang ?? 'en')

const startQuick = ({ players, questions, lang = 'en' }) => ({
  players, questions, player: 0, at: 0, phase: 'intro', clock: null, shown: 0, won: false,
  lang: VALID_LANGS.has(lang) ? lang : 'en',
  answers: [0, 1].map(() => questions.map(() => null)),
})

export function quickPoints(q, player, i) {
  const a = q.answers[player][i]
  if (!a || a.index === null) return 0
  if (player === 1 && q.answers[0][i]?.index === a.index) return 0
  return q.questions[i].answers[a.index].points
}

// How far a reveal has gone: each row takes two steps, the words then the points.
export const rowShown = (q, player, i) => {
  if (q.player > player || q.phase === 'done') return 2
  if (q.player < player || q.phase !== 'reveal') return 0
  return Math.max(0, Math.min(2, q.shown - i * 2))
}

export const quickTotal = (q, all = false) =>
  [0, 1].reduce((sum, p) => sum + q.questions.reduce((s, _, i) => s + (all || rowShown(q, p, i) === 2 ? quickPoints(q, p, i) : 0), 0), 0)

const nextBlank = (q, from) => {
  const mine = q.answers[q.player]
  for (let k = 1; k <= 5; k++) if (!mine[(from + k) % 5]) return (from + k) % 5
  return null
}

const setAnswer = (q, player, i, value) => ({
  ...q, answers: q.answers.map((row, p) => (p === player ? row.map((v, n) => (n === i ? value : v)) : row)),
})

function quickStep(q, a, now) {
  switch (a.type) {
    case 'Q_START':
      return q.phase === 'intro' ? [{ ...q, phase: 'run', at: 0, shown: 0, clock: newClock(QUICK_MS[q.player], now) }, 'start'] : null
    case 'Q_ANSWER': {
      if (q.phase !== 'run' || !normalize(a.text)) return null
      const before = q.player === 1 ? q.answers[0][q.at] : null
      const repeat = before && ((a.index !== null && before.index === a.index) || normalize(before.text) === normalize(a.text))
      if (repeat) return [q, 'dup']
      const next = setAnswer(q, q.player, q.at, { text: a.text.trim(), index: a.index })
      const at = nextBlank(next, q.at)
      return at === null ? [{ ...next, phase: 'review', clock: stop(q.clock, now) }, 'flop'] : [{ ...next, at }, null]
    }
    case 'Q_PASS':
      return q.phase === 'run' ? [{ ...q, at: nextBlank(q, q.at) ?? q.at }, null] : null
    case 'Q_GOTO':
      return q.phase === 'run' ? [{ ...q, at: a.q }, null] : null
    case 'Q_TIMEUP':
      return q.phase === 'run' ? [{ ...q, phase: 'review', clock: { ...q.clock, left: 0, since: null } }, 'timeup'] : null
    case 'Q_SET': {
      const old = q.answers[a.player][a.q]
      const text = old?.text ?? (a.index === null ? '' : q.questions[a.q].answers[a.index].text)
      return [setAnswer(q, a.player, a.q, { text, index: a.index }), null]
    }
    case 'Q_REVEAL': {
      if (q.phase !== 'review' && q.phase !== 'reveal') return null
      if (q.phase === 'reveal' && q.shown >= 10) return null
      const shown = q.phase === 'review' ? 1 : q.shown + 1
      const next = { ...q, phase: 'reveal', shown }
      const points = quickPoints(q, q.player, Math.floor((shown - 1) / 2))
      if (shown === 10 && q.player === 1) {
        const won = quickTotal(next) >= QUICK_TARGET
        return [{ ...next, phase: 'done', won }, won ? 'win' : points ? 'points' : 'miss']
      }
      return [next, shown % 2 ? 'flop' : points ? 'points' : 'miss']
    }
    case 'Q_HANDOFF':
      return q.phase === 'reveal' && q.player === 0 && q.shown >= 10
        ? [{ ...q, player: 1, phase: 'intro', shown: 0, at: 0, clock: null }, 'flop'] : null
    case 'SET_LANG':
      if (!VALID_LANGS.has(a.lang)) return null
      return [{ ...q, lang: a.lang }, null]
    default:
      return null
  }
}

// ---- root -----------------------------------------------------------------------
const UNDOABLE = new Set(['BUZZ', 'RULE', 'CHOOSE', 'REVEAL_NEXT', 'NEXT', 'SHOW_QUESTION', 'Q_REVEAL'])
const withFx = (s, type) => (type ? { ...s, fx: { id: s.fx.id + 1, type } } : s)

function onClock(s, fn) {
  const key = s.screen
  if (key === 'menu' || !s[key]) return s
  const game = s[key]
  if (key === 'millionaire' && game.phoneClock) {
    return { ...s, [key]: { ...game, phoneClock: fn(game.phoneClock) } }
  }
  return game.clock ? { ...s, [key]: { ...game, clock: fn(game.clock) } } : s
}

const STEPPERS = { classic: classicStep, quick: quickStep, millionaire: millionaireStep, deal: dealStep, jeopardy: jeopardyStep, tune: tuneStep, henyo: henyoStep, bingo: bingoStep }
const isUndoable = (type) => UNDOABLE.has(type) || MILLIONAIRE_UNDOABLE.has(type) || DEAL_UNDOABLE.has(type) || JEOPARDY_UNDOABLE.has(type) || TUNE_UNDOABLE.has(type) || HENYO_UNDOABLE.has(type)

export function reduce(s, a) {
  const now = a.now ?? 0
  switch (a.type) {
    case 'START_CLASSIC':
      return withFx({ ...s, screen: 'classic', classic: startClassic(a), past: [] }, 'round')
    case 'START_QUICK':
      return withFx({ ...s, screen: 'quick', quick: startQuick(a), past: [] }, 'flop')
    case 'START_MILLIONAIRE':
      return withFx({ ...s, screen: 'millionaire', millionaire: startMillionaire(a), past: [] }, 'flop')
    case 'START_DEAL':
      return withFx({ ...s, screen: 'deal', deal: startDeal(a), past: [] }, 'flop')
    case 'START_JEOPARDY':
      return withFx({ ...s, screen: 'jeopardy', jeopardy: startJeopardy(a), past: [] }, 'boardFill')
    case 'START_TUNE':
      return withFx({ ...s, screen: 'tune', tune: startTune(a), past: [] }, 'flop')
    case 'START_HENYO':
      return withFx({ ...s, screen: 'henyo', henyo: startHenyo(a), past: [] }, 'flop')
    case 'START_BINGO':
      return withFx({ ...s, screen: 'bingo', bingo: startBingo(a), past: [] }, 'flop')
    // The TV shows the title screen of the game being set up.
    case 'PICK_GAME':
      return s.screen === 'menu' ? { ...s, lobby: gameById(a.game)?.id ?? null } : s
    case 'QUIT':
      return { ...initialState(), muted: s.muted, music: s.music ?? true, fx: { id: s.fx.id + 1, type: null } }
    case 'MUTE':
      return { ...s, muted: !s.muted }
    case 'TOGGLE_MUSIC':
      return { ...s, music: !(s.music ?? true) }
    case 'SOUND':
      return a.sound ? withFx(s, a.sound) : s
    case 'PAUSE':
      return onClock(s, (c) => stop(c, now))
    case 'RESUME':
      return onClock(s, (c) => go(c, now))
    case 'UNDO': {
      if (!s.past.length) return s
      const back = { ...s, ...s.past.at(-1), past: s.past.slice(0, -1) }
      if (back.screen === 'classic' && back.classic && s.classic) {
        back.classic = { ...back.classic, lang: s.classic.lang ?? back.classic.lang, showEn: s.classic.showEn ?? back.classic.showEn }
      }
      if (back.screen === 'quick' && back.quick && s.quick) {
        back.quick = { ...back.quick, lang: s.quick.lang ?? back.quick.lang }
      }
      if (back.screen === 'jeopardy' && back.jeopardy && s.jeopardy) {
        back.jeopardy = { ...back.jeopardy, lang: s.jeopardy.lang ?? back.jeopardy.lang }
      }
      if (back.screen === 'henyo' && back.henyo) return withFx({ ...back, henyo: undoHenyo(back.henyo, s.henyo) }, 'flop')
      if (back.screen === 'millionaire' && back.millionaire) {
        const m = back.millionaire
        const lang = s.millionaire?.lang ?? m.lang
        return withFx({
          ...back,
          millionaire: {
            ...m,
            lang,
            clock: m.clock ? { ...m.clock, since: null } : null,
            phoneClock: m.phoneClock ? { ...m.phoneClock, since: null } : null,
          },
        }, 'flop')
      }
      return withFx(onClock(back, (c) => ({ ...c, left: c.total, since: null })), 'flop')
    }
  }
  const key = s.screen
  if (key === 'menu' || !s[key] || !STEPPERS[key]) return s
  const result = STEPPERS[key](s[key], a, now)
  if (!Array.isArray(result)) return s
  const [next, fx] = result
  const past = isUndoable(a.type)
    ? [...s.past, { classic: s.classic, quick: s.quick, millionaire: s.millionaire, deal: s.deal, jeopardy: s.jeopardy, tune: s.tune,
      // The word list is long and only grows, so undo steps do not each keep a copy.
      henyo: s.henyo && { ...s.henyo, words: null } }].slice(-MAX_UNDO)
    : ['Q_START', 'Q_HANDOFF'].includes(a.type) ? [] : s.past
  return withFx({ ...s, [key]: next, past }, fx)
}
