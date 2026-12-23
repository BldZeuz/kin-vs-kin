import { describe, expect, it, vi } from 'vitest'
import { createClipSync } from '../server/clipSync.js'
import { isEligibleForMode } from '../src/data/tuneSongs.js'
import { initialState, reduce } from '../src/game/engine.js'
import { lyricCut, pickMissingLine, syncClip } from '../src/game/lyricSync.js'
import { needsSync, syncSongs } from '../src/host/syncSongs.js'

const run = (s, ...as) => as.reduce((acc, a) => reduce(acc, { now: 0, ...a }), s)

// An invented song, with times counted from the start of the full recording.
const LINES = [
  ['Morning buses roll on by', 12], ['Paper cups and coffee steam', 16], ['Someone hums a melody', 20],
  ['Pockets full of borrowed time', 24], ['We keep dancing round the kitchen', 60], ['Every window glowing gold', 64],
  ['You and me on lantern street', 68], ['Singing till the kettle cries', 72], ['Barefoot on the wooden floor', 76],
  ['Neighbours knocking on the door', 80], ['Winter came with heavy shoes', 100], ['You and me on lantern street', 140],
].map(([text, timeSec]) => ({ text, timeSec }))

// What a listener would hear in a clip that starts `from` seconds into the song.
const hear = (from, sec = 30) => LINES.flatMap(({ text, timeSec }) =>
  text.split(' ').map((word, i) => ({ word: ` ${word}`, start: timeSec + i * 0.4 - from })))
  .filter((w) => w.start >= 0 && w.start < sec)

const song = { id: 's1', kind: 'file', source: 'upload', title: 'Lantern Street', artist: 'A', audioUrl: '/api/song-audio/f0', beforeLine: 'Every window glowing gold', blankLine: 'You and me on lantern street', continueStartSec: 57.5, continueStopSec: 67.9 }
const start = (s = song, players = 2) => run(initialState(), {
  type: 'START_TUNE', mode: 'continue', turnSec: 12, songs: [s],
  players: [{ name: 'Ana' }, { name: 'Ben' }].slice(0, players),
}, { type: 'T_START_ROUND' })

describe('Continue the Lyrics follows the music', () => {
  it('leaves out the line with the title and stops just before it', () => {
    const p = pickMissingLine(LINES, 'Lantern Street')
    expect(p).toMatchObject({ beforeLine: 'Every window glowing gold', blankLine: 'You and me on lantern street', continueStopSec: 67.9 })
    expect(p.continueStartSec).toBe(57.5)
  })

  it('finds the same line inside a clip cut from an unknown place', () => {
    const cut = syncClip(hear(51.3), LINES, 'Lantern Street')
    expect(cut.blankLine).toBe('You and me on lantern street')
    expect(cut.continueStopSec).toBeCloseTo(68 - 51.3 - 0.2, 0)
    expect(cut.continueStopSec).toBeLessThan(68 - 51.3)
  })

  it('copes with misheard words, and gives up when nothing matches', () => {
    const fuzzy = hear(51.3).map((w, i) => (i % 5 === 3 ? { ...w, word: 'mmm' } : w))
    expect(syncClip(fuzzy, LINES, 'Lantern Street').continueStopSec).toBeCloseTo(16.5, 0)
    expect(syncClip([{ word: 'la', start: 1 }, { word: 'la', start: 2 }], LINES, 'Lantern Street')).toBe(null)
    expect(syncClip(undefined, LINES, 'Lantern Street')).toBe(null)
  })

  it('works from the clip alone when the lyrics have no times', () => {
    const cut = syncClip(hear(51.3), LINES.map(({ text }) => ({ text, timeSec: null })), 'Lantern Street')
    expect(cut.blankLine).toBe('You and me on lantern street')
    expect(cut.continueStopSec).toBeCloseTo(16.5, 0)
  })

  it('does not trust old times on Apple clips', () => {
    const apple = { ...song, source: 'itunes' }
    expect(lyricCut(apple)).toBe(null)
    expect(isEligibleForMode(apple, 'continue')).toBe(false)
    expect(isEligibleForMode({ ...apple, cutChecked: true }, 'continue')).toBe(true)
  })

  it('plays by itself, stops at the line, and carries on from there on the answer', () => {
    const s = start()
    expect(s.tune.playback).toMatchObject({ playing: true, startSec: 57.5, durationSec: 10.4 })
    expect(s.tune.clock.left).toBe(22400) // thinking time starts after the music

    const buzzed = run(s, { type: 'T_BUZZ', player: 0 })
    expect(buzzed.tune.playback.playing).toBe(false)
    const right = run(buzzed, { type: 'T_JUDGE', correct: true })
    const shown = run(s, { type: 'T_REVEAL' })
    const allWrong = run(buzzed, { type: 'T_JUDGE', correct: false }, { type: 'T_BUZZ', player: 1 }, { type: 'T_JUDGE', correct: false })
    for (const end of [right, shown, allWrong]) {
      expect(end.tune.phase).toBe('reveal')
      expect(end.tune.playback).toMatchObject({ playing: true, startSec: 67.9 })
      expect(end.tune.playback.id).toBeGreaterThan(s.tune.playback.id)
    }
    // One wrong answer with someone still to guess must not give the line away.
    expect(run(buzzed, { type: 'T_JUDGE', correct: false }).tune.playback.playing).toBe(false)
  })

  it('lets the host move the stop point, and undo it', () => {
    const s = run(start(), { type: 'T_SHIFT_CUT', delta: -0.5 })
    expect(s.tune.songs[0].continueStopSec).toBe(67.4)
    expect(s.tune.playback).toMatchObject({ playing: true, startSec: 57.5, durationSec: 9.9 })
    expect(run(s, { type: 'UNDO' }).tune.songs[0].continueStopSec).toBe(67.9)
  })

  it('sends the clip to Groq and reports problems plainly', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ duration: 30, words: hear(51.3) }) }))
    const ask = { audio: new ArrayBuffer(8), title: 'Lantern Street', artist: 'A', lines: LINES }
    expect(await createClipSync({ apiKey: 'k', fetchImpl })(ask)).toMatchObject({ ok: true, blankLine: 'You and me on lantern street' })
    const form = fetchImpl.mock.calls[0][1].body
    expect(form.get('timestamp_granularities[]')).toBe('word')
    expect(form.get('response_format')).toBe('verbose_json')

    expect(await createClipSync({ fetchImpl })(ask)).toEqual({ ok: false, reason: 'no-key' })
    expect(await createClipSync({ apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 429 }) })(ask)).toEqual({ ok: false, reason: 'limit' })
    expect(await createClipSync({ apiKey: 'k', fetchImpl })({ ...ask, lines: [] })).toEqual({ ok: false, reason: 'no-lyrics' })
  })

  it('moves to the next Whisper when one is at its limit, then to Cloudflare', async () => {
    const audio = new Uint8Array([1, 2, 3]).buffer
    const ask = { audio, title: 'Lantern Street', artist: 'A', lines: LINES }
    const limited = { ok: false, status: 429 }
    const warn = () => {}
    const turbo = vi.fn(async (_u, { body }) => (body.get('model') === 'whisper-large-v3' ? limited : { ok: true, json: async () => ({ duration: 30, words: hear(51.3) }) }))
    expect(await createClipSync({ apiKey: 'k', fetchImpl: turbo, warn })(ask)).toMatchObject({ ok: true })
    expect(turbo).toHaveBeenCalledTimes(2)

    const cloudflare = { accountId: 'acc', token: 'cf' }
    const cf = vi.fn(async (url) => (url.includes('groq') ? limited : {
      ok: true, json: async () => ({ result: { transcription_info: { duration: 30 }, segments: [{ words: hear(51.3) }] } }),
    }))
    expect(await createClipSync({ apiKey: 'k', cloudflare, fetchImpl: cf, warn })(ask)).toMatchObject({ ok: true, blankLine: 'You and me on lantern street' })
    const [url, req] = cf.mock.calls[2]
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/acc/ai/run/@cf/openai/whisper-large-v3-turbo')
    expect(JSON.parse(req.body).audio).toBe('AQID')
    expect(req.headers.authorization).toBe('Bearer cf')
  })

  it('only offers to sync songs that have lyrics', () => {
    const apple = { ...song, source: 'itunes' }
    expect(needsSync(apple)).toBe(true)
    expect(needsSync({ ...apple, beforeLine: '', blankLine: '', lyrics: [] })).toBe(false)
    expect(needsSync({ kind: 'youtube', title: 'Buzz-in only' })).toBe(false)
    expect(needsSync({ ...apple, cutChecked: true })).toBe(false)
    expect(needsSync(song)).toBe(false)
  })

  it('saves synced songs and lists the ones with no match', async () => {
    const saved = []
    vi.stubGlobal('fetch', async (_url, { body }) => ({
      ok: true,
      json: async () => (JSON.parse(body).id === 'itunes-1' ? { ok: true, beforeLine: 'b', blankLine: 'c', continueStartSec: 1, continueStopSec: 9 } : { ok: false, reason: 'no-match' }),
    }))
    const songs = ['itunes-1', 'itunes-2'].map((id) => ({ id, source: 'itunes', kind: 'file', title: id, artist: 'x' }))
    const out = await syncSongs('CODE', songs, (s) => saved.push(s), () => {}, 0)
    vi.unstubAllGlobals()
    expect(out).toEqual({ done: 1, failed: ['itunes-2'], stopped: null })
    expect(saved).toEqual([expect.objectContaining({ id: 'itunes-1', continueStopSec: 9, cutChecked: true })])
  })
})
