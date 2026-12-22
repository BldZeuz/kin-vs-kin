// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSongLibrary } from '../server/songs.js'
import { SONG_IDEAS } from '../src/data/songIdeas.js'
import { BUILT_IN_SONGS, songKey } from '../src/data/tuneSongs.js'

const all = SONG_IDEAS.flatMap((g) => g.songs)

describe('song ideas', () => {
  it('has complete songs, each listed once', () => {
    expect(all.length).toBeGreaterThan(200)
    for (const g of SONG_IDEAS) expect(g.name && g.songs.length, g.id).toBeGreaterThanOrEqual(8)
    for (const s of all) {
      expect(s.trackId, s.title).toMatch(/^\d{4,15}$/)
      expect(s.title && s.artist).toBeTruthy()
    }
    expect(new Set(all.map((s) => s.trackId)).size).toBe(all.length)
    expect(new Set(all.map(songKey)).size).toBe(all.length)
    expect(new Set(SONG_IDEAS.map((g) => g.id)).size).toBe(SONG_IDEAS.length)
    expect(BUILT_IN_SONGS.length).toBeGreaterThan(0)
  })

  it('looks up many songs in one request and ignores unsafe answers', async () => {
    const urls = []
    const track = (trackId, previewUrl) => ({ trackId, trackName: `Song ${trackId}`, artistName: 'A', previewUrl })
    const lib = createSongLibrary(null, {
      fetchImpl: async (url) => {
        urls.push(url)
        return { ok: true, status: 200, json: async () => ({ results: [track(11111, 'https://audio-ssl.itunes.apple.com/a.m4a'), track(22222, 'https://evil.example/a.m4a')] }) }
      },
    })
    const songs = await lib.lookupItunes(['11111', '22222', '11111', 'x&term=1'])
    expect(urls).toEqual(['https://itunes.apple.com/lookup?id=11111,22222&country=PH'])
    expect(songs.map((s) => s.id)).toEqual(['itunes-11111'])
    expect(await lib.lookupItunes(['nope'])).toEqual([])
    expect(urls).toHaveLength(1)
  })
})
