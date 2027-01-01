// Builds the only data the TV ever receives. It copies allowed fields one by
// one, so anything new in the game state stays private unless added here.
import { bankOf, clockLeft, currentSurvey, multiplier, quickPoints, quickSurvey, quickTotal, rowShown } from '../game/engine.js'
import { gameById } from '../games.js'
import { champions, contestantsOf, currentPayout, currentQuestion, isLastTurn, questionInLang, safePayout, turnOf } from '../game/millionaire.js'
import { dealChampions, dealContestants, dealIsLastTurn, dealTurn, othersUnopened, prizeById } from '../game/deal.js'
import { activeClueObj, categoryTitleInLang, clueInLang, currentBoard, ddMaxWager, finalInLang, jeopardyChampions } from '../game/jeopardy.js'
import { blankMask, currentSong, tuneChampions } from '../game/tune.js'
import { cardsLocked, isFull, marksItself, roller, winnerCells, winnersNow, winsWith } from '../game/bingo.js'
import { henyoChampions, henyoRanking } from '../game/henyo.js'

const publicClock = (c, now) => c && { left: clockLeft(c, now), total: c.total, running: c.since !== null }

function classicView(c, now) {
  const survey = currentSurvey(c)
  const rawSurvey = c.surveys[c.tiebreak ? 3 : c.round]
  const lang = c.lang ?? 'en'
  const showSub = c.phase !== 'intro' && Boolean(c.showEn) && lang !== 'en' && Boolean(rawSurvey?.byLang?.en?.question)
  const answers = survey.answers.map((a, i) => (c.revealed[i] ? { text: a.text, points: a.points } : null))
  return {
    phase: c.phase,
    round: c.round,
    tiebreak: c.tiebreak,
    multiplier: multiplier(c),
    lang,
    families: c.families.map(({ name, color, players, score }) => ({ name, color, players, score })),
    question: c.phase === 'intro' ? null : survey.question,
    questionEn: showSub ? rawSurvey.byLang.en.question : null,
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
    award: c.award ? { ...c.award } : null,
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
    questions: q.questions.map((_, i) => (asked && (q.phase === 'done' || q.shown > i * 2) ? quickSurvey(q, i).question : null)),
    rows: [0, 1].map((p) => q.questions.map((_, i) => row(p, i))),
    total: betweenPlayers ? null : quickTotal(q),
    won: q.phase === 'done' ? q.won : null,
    clock: publicClock(q.clock, now),
  }
}

const publicPlayer = ({ name, color, seed }) => ({ name, color, seed })

function millionaireView(m, now) {
  const lang = m.lang ?? 'en'
  const q = questionInLang(currentQuestion(m), lang)
  // A player who walked away may not want the answer shown, even at the end.
  const showCorrect = m.phase === 'result' || (m.phase === 'over' && m.lastOutcome !== null) || (['walked', 'over'].includes(m.phase) && m.revealWalkAnswer)
  const options = [0, 1, 2, 3].map((i) => {
    if (['intro', 'standings'].includes(m.phase) || i >= m.shownOptions) return null
    return { text: q.options[i], eliminated: m.eliminated.includes(i) }
  })
  const final = isLastTurn(m)
  const standings = m.phase === 'standings' ? {
    final,
    champions: final ? champions(m) : [],
    results: m.results.map((x) => x && { payout: { amount: x.payout.amount, label: x.payout.label }, floor: x.floor, won: x.won }),
  } : null
  return {
    phase: m.phase,
    player: publicPlayer(m.player),
    contestants: contestantsOf(m).map(publicPlayer),
    turn: turnOf(m),
    standings,
    celebrate: m.phase === 'over' ? m.payout.amount > 0 || Boolean(m.payout.label) : Boolean(standings?.final && standings.champions.length),
    currency: m.currency,
    lang,
    rung: m.rung,
    cleared: m.cleared,
    won: m.won,
    payout: m.payout,
    currentPayout: currentPayout(m),
    safePayout: safePayout(m),
    ladder: m.ladder.map(({ amount, label, safe }) => ({ amount, label, safe })),
    question: ['intro', 'standings'].includes(m.phase) ? null : q.question,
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

function dealView(d) {
  const openedPrizeIds = new Set(d.cases.filter((c) => c.opened).map((c) => c.prizeId))
  const board = d.board.map(({ id, amount, label }) => ({ id, amount, label, opened: openedPrizeIds.has(id) }))
  const cases = d.cases.map((c) => {
    if (!c.opened) {
      return {
        num: c.num,
        state: c.num === d.playerCase ? 'player' : c.num === d.selectedCase ? 'selected' : 'closed',
      }
    }
    const p = prizeById(d, c.prizeId)
    return { num: c.num, state: 'opened', amount: p.amount, label: p.label, isPlayer: c.num === d.playerCase }
  })
  const ownObj = d.playerCase !== null ? d.cases.find((c) => c.num === d.playerCase) : null
  const ownPrize = ownObj?.opened ? prizeById(d, ownObj.prizeId) : null
  const final = dealIsLastTurn(d)
  const standings = d.phase === 'standings' ? {
    final,
    champions: final ? dealChampions(d) : [],
    results: d.results.map((x) => x && {
      payout: { amount: x.payout.amount, label: x.payout.label },
      casePrize: { amount: x.casePrize.amount, label: x.casePrize.label },
      dealt: x.dealt,
      swapped: x.swapped,
    }),
  } : null
  return {
    phase: d.phase,
    player: publicPlayer(d.player),
    contestants: dealContestants(d).map(publicPlayer),
    turn: dealTurn(d),
    standings,
    celebrate: d.phase === 'over' ? d.payout.amount > 0 || Boolean(d.payout.label) : Boolean(standings?.final && standings.champions.length),
    currency: d.currency,
    round: d.round,
    toOpen: d.toOpen,
    playerCase: d.playerCase,
    selectedCase: d.selectedCase,
    otherCaseNum: d.phase === 'final_choice' ? (othersUnopened(d)[0]?.num ?? null) : null,
    lastReveal: d.lastReveal ? { ...d.lastReveal } : null,
    offer: d.offer ? { ...d.offer } : null,
    offerHistory: d.offerHistory.map((h) => ({ ...h })),
    dealt: d.dealt,
    swapped: d.swapped,
    allowSwap: d.allowSwap,
    payout: { amount: d.payout.amount, label: d.payout.label },
    ownCase: ownPrize ? { num: d.playerCase, amount: ownPrize.amount, label: ownPrize.label } : null,
    board,
    cases,
  }
}

function jeopardyView(j, now) {
  const lang = j.lang ?? 'en'
  const b = currentBoard(j)
  const board = b ? {
    round: b.round,
    multiplier: b.multiplier,
    categories: b.categories.map((cat) => ({
      title: categoryTitleInLang(cat, lang),
      clues: cat.clues.map(({ value, used }) => ({ value, used })),
    })),
  } : null

  const cell = activeClueObj(j)
  const activeCat = j.active ? b?.categories?.[j.active.cat] : null
  let activeClue = null
  if (cell && activeCat) {
    const loc = clueInLang(cell, lang)
    const catTitle = categoryTitleInLang(activeCat, lang)
    if (j.phase === 'dd_wager') {
      activeClue = { category: catTitle, value: cell.value, dailyDouble: true, clue: null, answer: null, wager: j.wager, maxWager: ddMaxWager(j) }
    } else if (['clue_read', 'clue_buzz', 'clue_answer', 'dd_clue'].includes(j.phase)) {
      activeClue = { category: catTitle, value: cell.value, dailyDouble: cell.dailyDouble, clue: loc.clue, answer: null, wager: j.wager }
    } else if (j.phase === 'clue_reveal') {
      activeClue = { category: catTitle, value: cell.value, dailyDouble: cell.dailyDouble, clue: loc.clue, answer: loc.answer, wager: j.wager }
    }
  }

  let final = null
  if (['final_category', 'final_clue', 'final_reveal', 'over'].includes(j.phase) && j.finalClue) {
    const fin = finalInLang(j.finalClue, lang)
    const showClue = j.phase !== 'final_category'
    const showAnswer = j.phase === 'over' || (j.phase === 'final_reveal' && j.finalState.answerShown)
    final = {
      category: fin.category,
      clue: showClue ? fin.clue : null,
      answer: showAnswer ? fin.answer : null,
      wagersLocked: j.finalState.locked.map(Boolean),
      judged: j.phase === 'final_reveal' || j.phase === 'over'
        ? j.finalState.judged.map((x) => (x ? { correct: x.correct, wager: x.wager, delta: x.delta } : null))
        : null,
    }
  }

  return {
    phase: j.phase,
    round: j.round,
    totalRounds: j.boards.length,
    currency: j.currency,
    lang,
    players: j.players.map(({ name, color, seed, score }) => ({ name, color, seed, score })),
    picker: j.picker,
    answering: j.answering,
    tried: [...j.tried],
    lastResult: j.lastResult ? { ...j.lastResult } : null,
    board,
    activeClue,
    final,
    champions: j.phase === 'over' ? jeopardyChampions(j) : [],
    celebrate: j.phase === 'over',
    clock: publicClock(j.clock, now),
  }
}

function tuneView(t, now) {
  const song = currentSong(t)
  const revealed = t.phase === 'reveal' || t.phase === 'over'
  const showPlayback = Boolean(song && song.kind !== 'external' && t.playback.playing)
  const playback = {
    id: t.playback.id,
    playing: showPlayback,
    mode: t.playback.mode,
    durationSec: t.playback.durationSec,
    kind: showPlayback ? song.kind : null,
    audioUrl: showPlayback && song.kind === 'file' ? song.audioUrl : null,
    youtubeId: showPlayback && song.kind === 'youtube' ? song.youtubeId : null,
    startSec: showPlayback && (song.kind === 'file' || song.kind === 'youtube') ? (t.playback.startSec ?? song.startSec ?? 0) : 0,
    melody: showPlayback && song.kind === 'synth' ? song.melody : null,
    tempo: showPlayback && song.kind === 'synth' ? song.tempo : null,
  }
  const hints = song ? {
    category: t.hintsShown >= 1 || revealed ? song.category : null,
    year: t.hintsShown >= 2 || revealed ? song.year : null,
    hint: t.hintsShown >= 3 || revealed ? song.hint : null,
  } : { category: null, year: null, hint: null }

  const lyricsData = song && t.phase !== 'intro' ? {
    beforeLine: t.mode === 'continue' ? song.beforeLine : null,
    blankSlots: t.mode === 'continue' && !revealed ? blankMask(song.blankLine) : null,
    shownLyrics: t.mode === 'lyrics' ? (song.lyrics ?? []).slice(0, revealed ? song.lyrics.length : t.lyricStep) : null,
    totalLyrics: t.mode === 'lyrics' ? (song.lyrics?.length ?? 0) : 0,
  } : null

  return {
    phase: t.phase,
    mode: t.mode,
    round: t.round,
    totalRounds: t.songs.length,
    points: t.points,
    artistBonus: t.artistBonus,
    players: t.players.map(({ name, color, seed, score }) => ({ name, color, seed, score })),
    bid: { sec: t.bid.sec, bidder: t.bid.bidder },
    answering: t.answering,
    tried: [...t.tried],
    hints,
    lyrics: lyricsData,
    playback,
    reveal: revealed && song ? {
      title: song.title,
      artist: song.artist,
      year: song.year,
      category: song.category,
      blankLine: song.blankLine || '',
    } : null,
    lastResult: t.lastResult ? { ...t.lastResult } : null,
    champions: t.phase === 'over' ? tuneChampions(t) : [],
    celebrate: t.phase === 'over',
    clock: publicClock(t.clock, now),
  }
}

// The guesser may peek between turns, so a word is sent only while it is in play.
function henyoView(h, now) {
  const playing = h.phase === 'play'
  return {
    phase: h.phase,
    mode: h.mode,
    seconds: h.seconds,
    rounds: h.rounds,
    pairs: h.pairs.map(({ guesser, teller, color, seed }) => ({ guesser, teller, color, seed })),
    ranking: henyoRanking(h).map(({ i, score, ms, played, place }) => ({ i, score, ms, played, place })),
    turn: h.turn,
    turnNumber: (h.pairs[h.turn]?.turns.length ?? 0) + (h.phase === 'done' ? 0 : 1),
    hidden: playing && h.hidden,
    word: playing && !h.hidden ? h.word?.text ?? null : null,
    category: playing && h.showCategory ? h.word?.category ?? null : null,
    got: h.log.filter((w) => w.got).length,
    log: h.phase === 'done' ? h.log.map(({ text, got, ms }) => ({ text, got, ms })) : [],
    champions: h.phase === 'over' ? henyoChampions(h) : [],
    celebrate: h.phase === 'over' && henyoChampions(h).length > 0,
    clock: playing ? publicClock(h.clock, now) : null,
  }
}

// Phones read this too, to find their own cards.
function bingoView(b) {
  return {
    phase: b.phase,
    round: b.round,
    seed: b.seed,
    lucky: Boolean(b.lucky),
    patterns: winsWith(b),
    called: b.called,
    // Only that it is rolling: the number itself stays with the host until it lands.
    rolling: b.rolling ? { ms: b.rolling.ms } : null,
    turn: b.phase === 'play' && roller(b) ? { id: roller(b).id, name: roller(b).name } : null,
    canChange: Boolean(b.changeCards) && !cardsLocked(b),
    players: b.players.map((p) => ({ id: p.id, name: p.name, cards: p.cards, ...(marksItself(b, p) && { auto: true }) })),
    maxPlayers: b.maxPlayers,
    full: isFull(b),
    open: b.open,
    link: b.open && b.link ? { url: b.link.url, code: b.link.code } : null,
    miss: b.miss && { id: b.miss.id, count: b.miss.count },
    past: b.winners.filter((w) => w.at < b.called.length || b.phase !== 'win').map(({ name, place }) => ({ name, place })),
    winners: b.phase === 'win' ? winnersNow(b).map((w) => ({
      id: w.id, name: w.name, card: w.card, place: w.place, patterns: w.patterns, cells: winnerCells(b, w),
    })) : [],
    celebrate: b.phase === 'win',
  }
}

export function publicState(s, now) {
  return {
    screen: s.screen,
    lobby: s.screen === 'menu' ? gameById(s.lobby)?.id ?? null : null,
    muted: s.muted,
    music: s.music ?? true,
    fx: { id: s.fx.id, type: s.fx.type },
    classic: s.screen === 'classic' && s.classic ? classicView(s.classic, now) : null,
    quick: s.screen === 'quick' && s.quick ? quickView(s.quick, now) : null,
    millionaire: s.screen === 'millionaire' && s.millionaire ? millionaireView(s.millionaire, now) : null,
    deal: s.screen === 'deal' && s.deal ? dealView(s.deal) : null,
    jeopardy: s.screen === 'jeopardy' && s.jeopardy ? jeopardyView(s.jeopardy, now) : null,
    tune: s.screen === 'tune' && s.tune ? tuneView(s.tune, now) : null,
    henyo: s.screen === 'henyo' && s.henyo ? henyoView(s.henyo, now) : null,
    bingo: s.screen === 'bingo' && s.bingo ? bingoView(s.bingo) : null,
  }
}
