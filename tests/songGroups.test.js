import { describe, expect, it } from 'vitest'
import { SONG_GROUPS, inSongGroups, songFacts } from '../src/data/songGroups.js'
import { SONG_IDEAS } from '../src/data/songIdeas.js'
import { BUILT_IN_SONGS } from '../src/data/tuneSongs.js'
import { cleanSavedSong } from '../server/historyStore.js'

const ideas = SONG_IDEAS.flatMap((g) => g.songs)
const inGroup = (song, ...ids) => inSongGroups(song, ids)

describe('song groups', () => {
  it('has a real year on every song idea', () => {
    expect(ideas.filter((s) => !(s.year >= 1950 && s.year <= 2026)).map((s) => s.title)).toEqual([])
  })

  it('offers plenty of ideas for every group except the built-in folk songs', () => {
    for (const g of SONG_GROUPS.filter((x) => x.id !== 'folk')) {
      expect(ideas.filter((s) => inGroup(s, g.id)).length, g.name).toBeGreaterThanOrEqual(10)
    }
    expect(BUILT_IN_SONGS.some((s) => inGroup(s, 'folk'))).toBe(true)
  })

  it('tells OPM and decades apart, even for a song saved from YouTube with no year', () => {
    const bimbo = { title: 'Ang Huling El Bimbo', artist: 'Eraserheads', year: '' }
    expect(songFacts(bimbo)).toMatchObject({ year: 1995, from: 'opm' })
    expect(inGroup(bimbo, 'opm-80s90s')).toBe(true)
    expect(inGroup(bimbo, '80s90s')).toBe(true)
    expect(inGroup(bimbo, 'opm-modern')).toBe(false)
    expect(inGroup(bimbo, 'opm-modern', 'opm')).toBe(true)
    const abba = { title: 'Dancing Queen', artist: 'ABBA', year: '' }
    expect([inGroup(abba, 'opm'), inGroup(abba, 'world'), inGroup(abba, '60s70s')]).toEqual([false, true, true])
  })

  it('knows a known singer, trusts the real year over a compilation year, and lets the host decide', () => {
    expect(songFacts({ title: 'Some Other Song', artist: 'Eraserheads', year: '' })).toMatchObject({ year: null, from: 'opm' })
    expect(songFacts({ title: 'Dancing Queen', artist: 'ABBA', year: '1992' }).year).toBe(1976)
    expect(songFacts({ title: 'My Song', artist: 'Nobody', year: '2003', origin: 'opm' })).toMatchObject({ year: 2003, from: 'opm' })
    expect(songFacts({ title: 'Dancing Queen', artist: 'ABBA', year: '2001', origin: 'world' }).year).toBe(2001)
  })

  it('plays everything when nothing is chosen, and Christmas songs only when asked for', () => {
    const xmas = ideas.find((s) => s.title === 'Last Christmas')
    expect(inSongGroups(xmas, [])).toBe(true)
    expect(inSongGroups(xmas, undefined)).toBe(true)
    expect(inGroup(xmas, '80s90s')).toBe(false)
    expect(inGroup(xmas, '80s90s', 'christmas')).toBe(true)
  })

  it('keeps the year and origin when a song is saved', () => {
    const song = { title: 'My Song', artist: 'Nobody', year: '2003', origin: 'opm', youtubeId: 'dQw4w9WgXcQ' }
    expect(cleanSavedSong(song)).toMatchObject({ year: '2003', origin: 'opm' })
    expect(cleanSavedSong({ ...song, origin: 'x' }).origin).toBe('')
  })
})
