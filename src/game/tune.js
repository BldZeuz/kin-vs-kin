// Pure reducer and helpers for Videoke Showdown (Name That Tune + 5 mini-games).
import { MAX_PLAYERS } from './limits.js'
import { newClock } from './clock.js'
import { lyricCut } from './lyricSync.js'

export const TUNE_MODE_IDS = ['classic', 'bid', 'reverse', 'continue', 'lyrics']

export const TUNE_UNDOABLE = new Set([
  'T_START_ROUND',
  'T_BID',
  'T_LOCK_BID',
  'T_BUZZ',
  'T_JUDGE',
  'T_HINT',
  'T_NEXT_LYRIC',
  'T_REVEAL',
  'T_NEXT',
  'T_ADJUST_SCORE',
  'T_SET_MODE',
  'T_EDIT_SONG',
  'T_SKIP_SONG',
  'T_SHIFT_CUT',
  'T_FINISH',
])

export const currentSong = (t) => t.songs[t.round] ?? null

export function blankMask(text) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  return words.map((w) => '_'.repeat(Math.max(3, Math.min(7, w.replace(/[^a-zA-Z0-9]/g, '').length || 4))))
}

export function tuneChampions(t) {
  if (!t.players.length) return []
  const best = Math.max(...t.players.map((p) => p.score))
  return t.players.flatMap((p, i) => (p.score === best ? [i] : []))
}

const tidyPlayer = (p, i) => ({
  name: p?.name?.trim() || `Player ${i + 1}`,
  color: p?.color || ['tomato', 'blue', 'mustard', 'bottle'][i % 4],
  seed: Number.isInteger(p?.seed) ? p.seed : i + 1,
  score: 0,
})

const nextRoundState = (t, round) => ({
  ...t,
  round,
  phase: 'intro',
  bid: { sec: t.bidMax, bidder: round % t.players.length, passed: [] },
  answering: null,
  tried: [],
  hintsShown: 0,
  lyricStep: 1,
  playback: { id: t.playback.id, playing: false, mode: 'normal', startSec: null, durationSec: null },
  lastResult: null,
  clock: null,
})

export function startTune({
  players,
  mode = 'classic',
  songs = [],
  points = 100,
  artistBonus = 50,
  clipSec = 15,
  turnSec = 12,
  bidMax = 10,
  config = null,
}) {
  const people = players.slice(0, MAX_PLAYERS).map(tidyPlayer)
  const safeMode = TUNE_MODE_IDS.includes(mode) ? mode : 'classic'
  return {
    players: people,
    mode: safeMode,
    songs,
    round: 0,
    phase: 'intro',
    points: Math.max(10, Math.round(Number(points) || 100)),
    artistBonus: Math.max(0, Math.round(Number(artistBonus) || 0)),
    clipSec: Math.max(3, Math.round(Number(clipSec) || 15)),
    turnSec: Math.max(0, Math.round(Number(turnSec) || 0)),
    bidMax: Math.max(3, Math.min(20, Math.round(Number(bidMax) || 10))),
    bid: { sec: Math.max(3, Math.min(20, Math.round(Number(bidMax) || 10))), bidder: 0, passed: [] },
    answering: null,
    tried: [],
    hintsShown: 0,
    lyricStep: 1,
    playback: { id: 0, playing: false, mode: 'normal', startSec: null, durationSec: null },
    lastResult: null,
    clock: null,
    config,
  }
}

const AFTER_LINE_SEC = 20

export function tuneStep(t, a, now) {
  const song = currentSong(t)
  const nextPlayId = () => (t.playback?.id ?? 0) + 1
  const cut = t.mode === 'continue' && song?.kind !== 'external' ? lyricCut(song) : null
  const upToLine = () => ({ id: nextPlayId(), playing: true, mode: 'normal', startSec: cut.start, durationSec: Math.max(0.5, Math.round((cut.stop - cut.start) * 10) / 10) })
  // On the answer, the song picks up exactly where it stopped.
  const onReveal = () => (cut
    ? { id: nextPlayId(), playing: true, mode: 'normal', startSec: cut.stop, durationSec: AFTER_LINE_SEC }
    : { ...t.playback, playing: false })

  switch (a.type) {
    case 'T_START_ROUND': {
      if (t.phase !== 'intro' || !song) return null
      if (t.mode === 'bid') {
        return [{
          ...t,
          phase: 'bidding',
          bid: { sec: t.bidMax, bidder: t.round % t.players.length, passed: [] },
          hintsShown: 1,
          answering: null,
          tried: [],
          lastResult: null,
          clock: null,
          playback: { ...t.playback, playing: false },
        }, 'start']
      }
      const isAudio = t.mode === 'classic' || t.mode === 'reverse'
      const canRev = t.mode !== 'reverse' || song.kind !== 'youtube'
      const playback = cut ? upToLine() : isAudio && song.kind !== 'external' && canRev
        ? { id: nextPlayId(), playing: true, mode: t.mode === 'reverse' ? 'reverse' : 'normal', durationSec: t.clipSec }
        : { ...t.playback, playing: false }
      return [{
        ...t,
        phase: 'play',
        answering: null,
        tried: [],
        lyricStep: 1,
        hintsShown: t.mode === 'reverse' ? 1 : 0,
        lastResult: null,
        playback,
        clock: t.turnSec > 0 ? newClock((t.turnSec + (cut ? playback.durationSec : 0)) * 1000, now) : null,
      }, 'start']
    }
    case 'T_BID': {
      if (t.phase !== 'bidding') return null
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= t.players.length) return null
      const sec = Math.max(1, Math.min(t.bidMax, Math.round(Number(a.sec) || t.bid.sec - 1)))
      return [{ ...t, bid: { ...t.bid, bidder: p, sec } }, 'flop']
    }
    case 'T_LOCK_BID': {
      if (t.phase !== 'bidding' || !song) return null
      const bidder = Number.isInteger(a.player) && a.player >= 0 && a.player < t.players.length ? a.player : t.bid.bidder
      const sec = Number.isFinite(Number(a.sec)) ? Math.max(1, Math.min(t.bidMax, Math.round(Number(a.sec)))) : t.bid.sec
      const playback = song.kind !== 'external'
        ? { id: nextPlayId(), playing: true, mode: 'normal', durationSec: sec }
        : { ...t.playback, playing: false }
      return [{
        ...t,
        phase: 'bid_play',
        bid: { ...t.bid, bidder, sec },
        answering: bidder,
        playback,
        clock: t.turnSec > 0 ? newClock((sec + t.turnSec) * 1000, now) : null,
      }, 'bidLock']
    }
    case 'T_PLAY_CLIP': {
      if (!song || song.kind === 'external') return null
      if (!['play', 'bid_play', 'answer', 'reveal'].includes(t.phase)) return null
      const wantReverse = a.reverse !== undefined ? Boolean(a.reverse) : (t.phase !== 'reveal' && t.mode === 'reverse')
      const reverse = song.kind === 'youtube' ? false : wantReverse
      const hasOverride = a.startSec !== undefined || a.durationSec !== undefined
      const startSec = a.startSec !== undefined && a.startSec !== null
        ? Math.max(0, Math.round(Number(a.startSec) * 10) / 10)
        : null
      const durationSec = a.full
        ? null
        : Math.max(0.5, Math.round((Number(a.durationSec) || (t.phase === 'bid_play' ? t.bid.sec : t.clipSec)) * 10) / 10)

      if (cut && !hasOverride && !a.full) {
        if (t.phase !== 'reveal') return [{ ...t, playback: upToLine() }, null]
        if (a.fromBlank) return [{ ...t, playback: onReveal() }, null]
      }

      return [{
        ...t,
        playback: { id: nextPlayId(), playing: true, mode: reverse ? 'reverse' : 'normal', startSec, durationSec },
      }, null]
    }
    case 'T_STOP_PLAY':
      return t.playback.playing ? [{ ...t, playback: { ...t.playback, playing: false } }, null] : null
    case 'T_BUZZ': {
      if (t.phase !== 'play') return null
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= t.players.length) return null
      if (t.tried.includes(p)) return null
      return [{
        ...t,
        phase: 'answer',
        answering: p,
        playback: { ...t.playback, playing: false },
        clock: t.turnSec > 0 ? newClock(t.turnSec * 1000, now) : null,
      }, 'buzz']
    }
    case 'T_HINT':
      if (!['bidding', 'play', 'bid_play', 'answer'].includes(t.phase)) return null
      if (t.hintsShown >= 3) return null
      return [{ ...t, hintsShown: t.hintsShown + 1 }, 'flop']
    case 'T_NEXT_LYRIC': {
      if (t.phase !== 'play' || t.mode !== 'lyrics' || !song?.lyrics?.length) return null
      if (t.lyricStep >= song.lyrics.length) return null
      return [{ ...t, lyricStep: t.lyricStep + 1 }, 'flop']
    }
    case 'T_JUDGE': {
      if (t.phase !== 'answer' && t.phase !== 'bid_play') return null
      if (t.answering === null) return null
      const correct = Boolean(a.correct)
      const bonus = correct && Boolean(a.bonus) && t.artistBonus > 0
      if (correct) {
        const base = t.mode === 'bid' ? t.points * 2 : t.points
        const delta = base + (bonus ? t.artistBonus : 0)
        const players = t.players.map((p, i) => (i === t.answering ? { ...p, score: p.score + delta } : p))
        return [{
          ...t,
          players,
          phase: 'reveal',
          playback: onReveal(),
          clock: null,
          lastResult: { player: t.answering, delta, correct: true, bonus },
        }, 'award']
      }
      if (t.phase === 'bid_play') {
        return [{
          ...t,
          phase: 'reveal',
          playback: onReveal(),
          clock: null,
          lastResult: { player: t.answering, delta: 0, correct: false, bonus: false },
        }, 'wrong']
      }
      const tried = t.tried.includes(t.answering) ? t.tried : [...t.tried, t.answering]
      if (tried.length < t.players.length) {
        return [{
          ...t,
          tried,
          phase: 'play',
          answering: null,
          clock: t.turnSec > 0 ? newClock(t.turnSec * 1000, now) : null,
          lastResult: { player: t.answering, delta: 0, correct: false, bonus: false },
        }, 'strike']
      }
      return [{
        ...t,
        tried,
        phase: 'reveal',
        answering: null,
        playback: onReveal(),
        clock: null,
        lastResult: { player: t.answering, delta: 0, correct: false, bonus: false },
      }, 'miss']
    }
    case 'T_REVEAL':
      if (!['bidding', 'play', 'bid_play', 'answer'].includes(t.phase)) return null
      return [{
        ...t,
        phase: 'reveal',
        playback: onReveal(),
        clock: null,
      }, 'reveal']
    case 'T_NEXT':
      if (t.phase !== 'reveal') return null
      if (t.round + 1 < t.songs.length) return [nextRoundState(t, t.round + 1), 'flop']
      return [{ ...t, phase: 'over', playback: { ...t.playback, playing: false }, clock: null }, 'win']
    case 'T_TIMEUP':
      return t.clock ? [{ ...t, clock: { ...t.clock, left: 0, since: null }, playback: { ...t.playback, playing: false } }, 'timeup'] : null
    case 'T_ADD_TIME': {
      if (!t.clock) return null
      const extra = Math.max(1, Math.round(Number(a.seconds) || 10)) * 1000
      const left = t.clock.left + extra
      return [{ ...t, clock: { ...t.clock, left, total: Math.max(t.clock.total, left) } }, null]
    }
    case 'T_ADJUST_SCORE': {
      const p = a.player
      if (!Number.isInteger(p) || p < 0 || p >= t.players.length) return null
      const players = t.players.map((pl, i) => {
        if (i !== p) return pl
        const score = a.score !== undefined ? Math.round(Number(a.score) || 0) : pl.score + Math.round(Number(a.delta) || 0)
        return { ...pl, score }
      })
      return [{ ...t, players }, null]
    }
    case 'T_SET_MODE': {
      if (!TUNE_MODE_IDS.includes(a.mode)) return null
      if (!Array.isArray(a.songs)) return [{ ...t, mode: a.mode }, null]
      // Upcoming songs are swapped for ones the new mini-game can use.
      const from = t.phase === 'intro' ? t.round : t.round + 1
      if (t.phase === 'intro' && !a.songs.length) return null
      return [{ ...t, mode: a.mode, songs: [...t.songs.slice(0, from), ...a.songs] }, null]
    }
    case 'T_EDIT_SONG': {
      if (!song) return null
      const patch = a.patch ?? {}
      const songs = t.songs.map((s, i) => (i !== t.round ? s : {
        ...s,
        title: typeof patch.title === 'string' && patch.title.trim() ? patch.title.trim() : s.title,
        artist: typeof patch.artist === 'string' && patch.artist.trim() ? patch.artist.trim() : s.artist,
        category: typeof patch.category === 'string' && patch.category.trim() ? patch.category.trim() : s.category,
        hint: typeof patch.hint === 'string' ? patch.hint.trim() : s.hint,
      }))
      return [{ ...t, songs }, null]
    }
    case 'T_SHIFT_CUT': {
      // The host heard it stop too early or too late.
      if (!cut || !['play', 'answer'].includes(t.phase)) return null
      const continueStopSec = Math.max(cut.start + 1, Math.round((cut.stop + (Number(a.delta) || 0)) * 10) / 10)
      if (continueStopSec === cut.stop) return null
      const songs = t.songs.map((s, i) => (i === t.round ? { ...s, continueStartSec: cut.start, continueStopSec, cutChecked: true } : s))
      return [{ ...t, songs, playback: { ...upToLine(), durationSec: Math.round((continueStopSec - cut.start) * 10) / 10 } }, null]
    }
    case 'T_SKIP_SONG':
      if (t.round + 1 < t.songs.length) return [nextRoundState(t, t.round + 1), 'flop']
      return [{ ...t, phase: 'over', playback: { ...t.playback, playing: false }, clock: null }, 'win']
    case 'T_FINISH':
      return [{ ...t, phase: 'over', playback: { ...t.playback, playing: false }, clock: null }, 'win']
    default:
      return null
  }
}
