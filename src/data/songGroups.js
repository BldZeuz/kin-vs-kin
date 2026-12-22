// Song groups for Videoke Showdown, so a game fits who is playing.
import { SONG_IDEAS } from './songIdeas.js'
import { plain } from './tuneSongs.js'

const OPM_LISTS = ['opm-bands', 'opm-now', 'hugot', 'classics']
const KNOWN = new Map() // plain title -> songs with that title from Song Ideas
const OPM_ARTISTS = new Set([plain('Jose Mari Chan')])
const KPOP_ARTISTS = new Set()
for (const { id, songs } of SONG_IDEAS) {
  for (const s of songs) {
    const artist = plain(s.artist)
    KNOWN.set(plain(s.title), [...(KNOWN.get(plain(s.title)) ?? []), { list: id, artist, year: s.year }])
    if (OPM_LISTS.includes(id)) OPM_ARTISTS.add(artist)
    if (id === 'kpop') KPOP_ARTISTS.add(artist)
  }
}

const TAGALOG = new Set('ang ng mga ko mo sa ikaw ako hindi di na kung sana ay kay siya puso mahal pag ka lang nang wala may'.split(' '))
function soundsTagalog(song) {
  const words = [song.beforeLine, song.blankLine, ...(song.lyrics ?? [])].join(' ').toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)
  return words.length >= 6 && words.filter((w) => TAGALOG.has(w)).length / words.length >= 0.2
}

const yearOf = (v) => {
  const y = /^(19|20)\d\d$/.test(String(v ?? '').trim()) ? Number(v) : null
  return y && y >= 1920 ? y : null
}

// The song's year (or null) and where it is from. What the host typed wins, then
// the Song Ideas list, then whatever the song itself tells us.
export function songFacts(song) {
  const artist = plain(song.artist)
  const known = (KNOWN.get(plain(song.title)) ?? []).find((k) => artist && (k.artist.includes(artist) || artist.includes(k.artist)))
  const folk = song.kind === 'synth'
  const christmas = known?.list === 'christmas' || /christmas|pasko|holiday/i.test(`${song.title} ${song.category}`)
  const from = song.origin
    || (folk ? 'folk'
      : OPM_ARTISTS.has(artist) || OPM_LISTS.includes(known?.list) || /\bopm\b|pinoy|pilipino|filipino/i.test(song.category ?? '') || soundsTagalog(song) ? 'opm'
        : KPOP_ARTISTS.has(artist) || /k-?pop/i.test(song.category ?? '') ? 'kpop' : 'world')
  return { year: folk ? null : (song.origin ? null : known?.year) ?? yearOf(song.year), from, list: known?.list ?? null, christmas }
}

const between = (f, a, b) => f.year !== null && f.year >= a && f.year <= b
const group = (id, name, test) => ({ id, name, test })

export const SONG_GROUPS = [
  group('opm', 'All OPM', (f) => f.from === 'opm'),
  group('opm-80s90s', 'OPM 80s to 90s', (f) => f.from === 'opm' && between(f, 1980, 1999)),
  group('opm-2000s', 'OPM 2000s', (f) => f.from === 'opm' && between(f, 2000, 2009)),
  group('opm-modern', 'Modern OPM (2010 to now)', (f) => f.from === 'opm' && between(f, 2010, 2100)),
  group('opm-love', 'OPM love songs', (f) => f.list === 'hugot'),
  group('60s70s', '60s to 70s songs', (f) => between(f, 1960, 1979)),
  group('80s90s', '80s to 90s songs', (f) => between(f, 1980, 1999)),
  group('2000s', '2000s songs', (f) => between(f, 2000, 2009)),
  group('2010s', '2010s songs', (f) => between(f, 2010, 2019)),
  group('genz', 'Gen Z (2020 to now)', (f) => between(f, 2020, 2100)),
  group('world', 'International', (f) => f.from === 'world'),
  group('kpop', 'K-pop', (f) => f.from === 'kpop'),
  group('bands', 'Bands and rock', (f) => f.list === 'rock' || f.list === 'opm-bands'),
  group('belters', 'Videoke belters', (f) => f.list === 'belters' || f.list === 'hugot'),
  group('christmas', 'Christmas', (f) => f.christmas),
  group('folk', 'Folk and nursery', (f) => f.from === 'folk'),
]

// True when the song is in any chosen group. No choice means every song.
// Christmas songs only join a game that asks for them.
export function inSongGroups(song, ids) {
  const chosen = SONG_GROUPS.filter((g) => ids?.includes(g.id))
  if (!chosen.length) return true
  const facts = songFacts(song)
  return chosen.some((g) => (!facts.christmas || g.id === 'christmas') && g.test(facts))
}
