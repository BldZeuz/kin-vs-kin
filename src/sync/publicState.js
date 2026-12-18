// Builds the only data the TV ever receives. It copies allowed fields one by
// one, so anything new in the game state stays private unless added here.
import { bankOf, clockLeft, currentSurvey, multiplier, quickPoints, quickTotal, rowShown } from '../game/engine.js'
import { currentPayout, currentQuestion, safePayout } from '../game/millionaire.js'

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

function millionaireView(m, now) {
  const q = currentQuestion(m)
  const showCorrect = m.phase === 'result' || m.phase === 'over' || (m.phase === 'walked' && m.revealWalkAnswer)
  const options = [0, 1, 2, 3].map((i) => {
    if (m.phase === 'intro' || i >= m.shownOptions) return null
    return { text: q.options[i], eliminated: m.eliminated.includes(i) }
  })
  return {
    phase: m.phase,
    player: { name: m.player.name, color: m.player.color, seed: m.player.seed },
    currency: m.currency,
    rung: m.rung,
    cleared: m.cleared,
    won: m.won,
    payout: m.payout,
    currentPayout: currentPayout(m),
    safePayout: safePayout(m),
    ladder: m.ladder.map(({ amount, label, safe }) => ({ amount, label, safe })),
    question: m.phase === 'intro' ? null : q.question,
    options,
    selected: m.selected,
    correct: showCorrect ? q.correct : null,
    lastOutcome: m.lastOutcome,
    revealWalkAnswer: m.revealWalkAnswer,
    lifelines: {
      fifty: { ...m.lifelines.fifty },
      phone: { ...m.lifelines.phone },
      audience: { ...m.lifelines.audience },
      switchQ: { ...m.lifelines.switchQ },
    },
    audience: m.audience?.shown ? m.audience.percents : null,
    clock: publicClock(m.clock, now),
    phoneClock: publicClock(m.phoneClock, now),
  }
}

export function publicState(s, now) {
  return {
    screen: s.screen,
    muted: s.muted,
    fx: { id: s.fx.id, type: s.fx.type },
    classic: s.screen === 'classic' && s.classic ? classicView(s.classic, now) : null,
    quick: s.screen === 'quick' && s.quick ? quickView(s.quick, now) : null,
    millionaire: s.screen === 'millionaire' && s.millionaire ? millionaireView(s.millionaire, now) : null,
  }
}
