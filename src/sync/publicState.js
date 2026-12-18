// Builds the only data the TV ever receives. It copies allowed fields one by
// one, so anything new in the game state stays private unless added here.
import { bankOf, clockLeft, currentSurvey, multiplier, quickPoints, quickTotal, rowShown } from '../game/engine.js'

const publicClock = (c, now) => c && { left: clockLeft(c, now), total: c.total, running: c.since !== null }

function classicView(c, now) {
  const survey = currentSurvey(c)
  const answers = survey.answers.map((a, i) => (c.revealed[i] ? { text: a.text, points: a.points } : null))
  return {
    phase: c.phase,
    round: c.round,
    tiebreak: c.tiebreak,
    multiplier: multiplier(c),
    families: c.families.map(({ name, color, players, score }) => ({ name, color, players, score })),
    question: c.phase === 'intro' ? null : survey.question,
    answers: c.tiebreak ? answers.slice(0, 1) : answers,
    bank: bankOf(c),
    strikes: c.strikes,
    pair: c.pair,
    first: c.first,
    answering: c.answering,
    winner: c.winner,
    control: c.control,
    turn: c.turn,
    stealing: c.stealing,
    award: c.award,
    champion: c.champion,
    clock: publicClock(c.clock, now),
  }
}

function quickView(q, now) {
  const betweenPlayers = q.player === 1 && (q.phase === 'intro' || q.phase === 'run' || q.phase === 'review')
  const row = (player, i) => {
    if (betweenPlayers) return null
    const step = rowShown(q, player, i)
    if (!step) return null
    const a = q.answers[player][i]
    return { text: a?.text || 'No answer', points: step === 2 ? quickPoints(q, player, i) : null }
  }
  const asked = q.phase === 'reveal' || q.phase === 'done'
  return {
    phase: q.phase,
    player: q.player,
    players: q.players,
    at: q.phase === 'run' ? q.at : null,
    covered: betweenPlayers,
    questions: q.questions.map((s, i) => (asked && (q.phase === 'done' || q.shown > i * 2) ? s.question : null)),
    rows: [0, 1].map((p) => q.questions.map((_, i) => row(p, i))),
    total: betweenPlayers ? null : quickTotal(q),
    won: q.phase === 'done' ? q.won : null,
    clock: publicClock(q.clock, now),
  }
}

export function publicState(s, now) {
  return {
    screen: s.screen,
    muted: s.muted,
    fx: { id: s.fx.id, type: s.fx.type },
    classic: s.screen === 'classic' && s.classic ? classicView(s.classic, now) : null,
    quick: s.screen === 'quick' && s.quick ? quickView(s.quick, now) : null,
  }
}
