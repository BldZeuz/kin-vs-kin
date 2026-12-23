import { describe, expect, it } from 'vitest'
import { BUILT_IN_SONGS, drawTuneDeck, isEligibleForMode, songKey, TUNE_MODES } from '../src/data/tuneSongs.js'
import { initialState, reduce } from '../src/game/engine.js'
import { blankMask, currentSong, tuneChampions } from '../src/game/tune.js'

const run = (s, ...as) => as.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

const sampleSongs = [
  {
    id: 'a1', kind: 'synth', title: 'Alpha Song', artist: 'Band A', year: '2001',
    category: 'Pop', hint: 'Opening piano', tempo: 120,
    melody: [[60, 1], [64, 1], [67, 2]],
    beforeLine: 'First line of song',
    blankLine: 'secret missing words here',
    lyrics: ['Line one', 'Line two', 'Line three'],
  },
  {
    id: 'a2', kind: 'file', title: 'Beta Track', artist: 'Singer B', year: '2010',
    category: 'OPM', hint: 'Chorus hook', audioUrl: '/api/song-audio/f0', startSec: 10,
    beforeLine: 'Before beta',
    blankLine: 'after beta words',
    lyrics: ['Beta one', 'Beta two'],
  },
]

const startGame = (mode = 'classic', overrides = {}) => reduce(initialState(), {
  type: 'START_TUNE',
  now: 0,
  mode,
  players: [
    { name: 'Ana', color: 'tomato', seed: 1 },
    { name: 'Ben', color: 'blue', seed: 2 },
    { name: 'Cy', color: 'mustard', seed: 3 },
  ],
  songs: sampleSongs,
  points: 100,
  artistBonus: 50,
  clipSec: 15,
  turnSec: 12,
  bidMax: 10,
  ...overrides,
})

describe('tune song bank', () => {
  it('has 22 unique built-in songs with valid melodies and lyric filtering', () => {
    expect(TUNE_MODES.map((m) => m.id)).toEqual(['classic', 'bid', 'reverse', 'continue', 'lyrics'])
    expect(BUILT_IN_SONGS).toHaveLength(22)
    expect(new Set(BUILT_IN_SONGS.map((s) => s.id)).size).toBe(22)
    for (const s of BUILT_IN_SONGS) {
      expect(s.title.trim().length).toBeGreaterThan(0)
      expect(s.melody.length).toBeGreaterThan(5)
    }
    const contDeck = drawTuneDeck({ mode: 'continue', count: 5 })
    expect(contDeck).toHaveLength(5)
    expect(contDeck.every((s) => isEligibleForMode(s, 'continue'))).toBe(true)

    const used = BUILT_IN_SONGS.slice(0, 18).map((s) => s.id)
    const fresh = drawTuneDeck({ mode: 'classic', count: 4, usedIds: BUILT_IN_SONGS.slice(0, 18).map(songKey) })
    expect(fresh.every((s) => !used.includes(s.id))).toBe(true)

    // YouTube tracks work in classic/bid but are excluded from Reverse Clip
    const ytSong = { id: 'yt-abc12345678', kind: 'youtube', youtubeId: 'abc12345678', title: 'YT Song', artist: 'A' }
    expect(isEligibleForMode(ytSong, 'classic')).toBe(true)
    expect(isEligibleForMode(ytSong, 'bid')).toBe(true)
    expect(isEligibleForMode(ytSong, 'reverse')).toBe(false)
    expect(isEligibleForMode(sampleSongs[1], 'reverse')).toBe(true)
  })
})

describe('videoke showdown engine', () => {
  it('runs classic buzz-in with wrong rebound lockout and artist bonus', () => {
    let s = run(startGame('classic'), { type: 'T_START_ROUND' })
    expect(s.tune.phase).toBe('play')
    expect(s.tune.playback.playing).toBe(true)
    expect(s.tune.playback.mode).toBe('normal')

    // Player 1 buzzes and misses -> locked out & back to play
    s = run(s, { type: 'T_BUZZ', player: 1 })
    expect(s.tune.playback.playing).toBe(false)
    expect(s.tune.phase).toBe('answer')
    s = run(s, { type: 'T_JUDGE', correct: false })
    expect(s.tune.phase).toBe('play')
    expect(s.tune.tried).toEqual([1])
    expect(run(s, { type: 'T_BUZZ', player: 1 })).toBe(s)

    // Player 2 buzzes and nails title + artist bonus
    s = run(s, { type: 'T_BUZZ', player: 2 }, { type: 'T_JUDGE', correct: true, bonus: true })
    expect(s.tune.phase).toBe('reveal')
    expect(s.tune.players[2].score).toBe(150)

    s = run(s, { type: 'T_NEXT' })
    expect(s.tune.round).toBe(1)
    expect(s.tune.phase).toBe('intro')
  })

  it('runs Bid-a-Note bidding, locks exact seconds, and awards double points', () => {
    let s = run(startGame('bid'), { type: 'T_START_ROUND' })
    expect(s.tune.phase).toBe('bidding')
    s = run(s, { type: 'T_BID', player: 0, sec: 6 }, { type: 'T_BID', player: 1, sec: 3 }, { type: 'T_LOCK_BID' })
    expect(s.tune.phase).toBe('bid_play')
    expect(s.tune.playback.durationSec).toBe(3)
    expect(s.tune.answering).toBe(1)
    expect(s.fx.type).toBe('bidLock')

    s = run(s, { type: 'T_JUDGE', correct: true })
    expect(s.tune.players[1].score).toBe(200)
  })

  it('lets the host correct a bid that was set too low', () => {
    const s = run(startGame('bid'), { type: 'T_START_ROUND' }, { type: 'T_BID', player: 1, sec: 2 }, { type: 'T_BID', player: 0, sec: 4 })
    expect(s.tune.bid).toMatchObject({ bidder: 0, sec: 4 })
    expect(run(s, { type: 'T_BID', player: 0, sec: 99 }).tune.bid.sec).toBe(10)
  })

  it('plays Reverse Clip backwards and allows forward replay on reveal', () => {
    let s = run(startGame('reverse'), { type: 'T_START_ROUND' })
    expect(s.tune.playback.mode).toBe('reverse')
    s = run(s, { type: 'T_REVEAL' }, { type: 'T_PLAY_CLIP', reverse: false, full: true })
    expect(s.tune.playback.mode).toBe('normal')
    expect(s.tune.playback.durationSec).toBe(null)
  })

  it('masks Continue-the-Lyrics blanks, aligns audio cut points, and steps Guess-by-Lyrics lines', () => {
    expect(blankMask('secret missing words here')).toEqual(['______', '_______', '_____', '____'])

    const alignedSongs = [{
      ...sampleSongs[1],
      continueStartSec: 42.3,
      continueStopSec: 49.7,
    }]
    let c = run(startGame('continue', { songs: alignedSongs }), { type: 'T_START_ROUND' }, { type: 'T_PLAY_CLIP' })
    expect(c.tune.playback).toMatchObject({ playing: true, mode: 'normal', startSec: 42.3, durationSec: 7.4 })

    c = run(c, { type: 'T_REVEAL' }, { type: 'T_PLAY_CLIP', fromBlank: true })
    expect(c.tune.playback).toMatchObject({ playing: true, mode: 'normal', startSec: 49.7, durationSec: 20 })

    c = run(c, { type: 'T_PLAY_CLIP', full: true })
    expect(c.tune.playback).toMatchObject({ playing: true, mode: 'normal', startSec: null, durationSec: null })

    let s = run(startGame('lyrics'), { type: 'T_START_ROUND' })
    expect(s.tune.lyricStep).toBe(1)
    s = run(s, { type: 'T_NEXT_LYRIC' }, { type: 'T_NEXT_LYRIC' })
    expect(s.tune.lyricStep).toBe(3)
    expect(run(s, { type: 'T_NEXT_LYRIC' })).toBe(s)
  })

  it('supports host overrides, undo, and champion calculation', () => {
    let s = run(startGame('classic'),
      { type: 'T_ADJUST_SCORE', player: 0, delta: 250 },
      { type: 'T_SET_MODE', mode: 'reverse' },
      { type: 'T_EDIT_SONG', patch: { title: 'New Title' } },
    )
    expect(s.tune.mode).toBe('reverse')
    expect(currentSong(s.tune).title).toBe('New Title')
    s = run(s, { type: 'UNDO' })
    expect(currentSong(s.tune).title).toBe('Alpha Song')
    s = run(s, { type: 'T_FINISH' })
    expect(s.tune.phase).toBe('over')
    expect(tuneChampions(s.tune)).toEqual([0])
    expect(s.fx.type).toBe('win')
  })
})
