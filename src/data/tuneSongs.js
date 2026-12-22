import { lyricCut } from '../game/lyricSync.js'

// Built-in public-domain, Filipino folk, and classic sing-along songs for Videoke Showdown.
// Every melody is an array of [midiNote, beats] (0 = rest). Works 100% offline!

export const TUNE_MODES = [
  { id: 'classic', name: 'Classic Buzz-In', short: 'Buzz-In', needsAudio: true, desc: 'Play the clip; first player to buzz names the song.' },
  { id: 'bid', name: 'Bid-a-Note', short: 'Bid-a-Note', needsAudio: true, desc: 'Bid down how few seconds you need (10s → 1s), then hear only that slice.' },
  { id: 'reverse', name: 'Reverse Clip', short: 'Reverse', needsAudio: true, desc: 'Hear the clip played backwards! Buzz to guess, then hear it forward.' },
  { id: 'continue', name: 'Continue the Lyrics', short: 'Continue Lyrics', needsAudio: false, desc: 'Opening lines show on TV with a blanked-out line to sing or finish.' },
  { id: 'lyrics', name: 'Guess by Lyrics', short: 'Guess Lyrics', needsAudio: false, desc: 'No music! Lyrics reveal line by line while players race to buzz in.' },
]

export const tuneModeById = (id) => TUNE_MODES.find((m) => m.id === id) ?? TUNE_MODES[0]

export const BUILT_IN_SONGS = [
  {
    id: 's01', kind: 'synth', title: 'Bahay Kubo', artist: 'Filipino Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'A small nipa hut surrounded by vegetables',
    tempo: 132,
    melody: [[67, 1], [67, 1], [69, 1], [67, 1], [64, 2], [60, 1], [62, 1], [64, 1], [62, 1], [60, 2], [67, 1], [67, 1], [69, 1], [67, 1], [64, 2], [62, 2], [60, 3], [0, 1]],
    beforeLine: 'Bahay kubo, kahit munti,',
    blankLine: 'ang halaman doon ay sari-sari',
    lyrics: ['Bahay kubo, kahit munti,', 'ang halaman doon ay sari-sari.', 'Singkamas at talong,', 'sigarilyas at mani.'],
  },
  {
    id: 's02', kind: 'synth', title: 'Leron Leron Sinta', artist: 'Filipino Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'Climbing a papaya tree with a woven basket',
    tempo: 138,
    melody: [[67, 0.5], [67, 0.5], [69, 1], [67, 1], [64, 1], [67, 1], [72, 2], [71, 1], [69, 1], [67, 1], [64, 1], [62, 2], [60, 2]],
    beforeLine: 'Leron, Leron, sinta, buko ng papaya,',
    blankLine: 'dala-dala ay buslo, sisidlan ng bunga',
    lyrics: ['Leron, Leron, sinta, buko ng papaya,', 'dala-dala’y buslo, sisidlan ng bunga.', 'Pagdating sa dulo’y nabali ang sanga,', 'kapos kapalaran, humanap ng iba.'],
  },
  {
    id: 's03', kind: 'synth', title: 'Paruparong Bukid', artist: 'Filipino Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'A field butterfly fluttering down the road',
    tempo: 126,
    melody: [[64, 1], [64, 0.5], [64, 0.5], [69, 1], [71, 1], [72, 2], [71, 1], [69, 1], [64, 1], [66, 1], [68, 2], [69, 2]],
    beforeLine: 'Paruparong bukid na lilipad-lipad,',
    blankLine: 'sa gitna ng daan papagapagaspas',
    lyrics: ['Paruparong bukid na lilipad-lipad,', 'sa gitna ng daan papagapagaspas.', 'Isang bara ang tapis, isang dangkal ang manggas,', 'ang sayang de kola, isang piyesa ang sayad.'],
  },
  {
    id: 's04', kind: 'synth', title: 'Sitsiritsit Alibangbang', artist: 'Filipino Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'Salaginto and salagubang buzzing about',
    tempo: 142,
    melody: [[60, 0.5], [64, 0.5], [67, 0.5], [67, 0.5], [67, 1], [69, 1], [67, 1], [64, 1], [65, 0.5], [65, 0.5], [62, 1], [64, 1], [60, 2]],
    beforeLine: 'Sitsiritsit, alibangbang,',
    blankLine: 'salaginto at salagubang',
    lyrics: ['Sitsiritsit, alibangbang,', 'salaginto at salagubang.', 'Ang babae sa lansangan,', 'kung gumiri’y parang tandang.'],
  },
  {
    id: 's05', kind: 'synth', title: "Magtanim Ay 'Di Biro", artist: 'Filipino Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'Planting rice bent over all day long',
    tempo: 136,
    melody: [[67, 1], [67, 0.5], [64, 0.5], [60, 1], [62, 1], [64, 1], [67, 1], [69, 2], [67, 1], [64, 1], [62, 1], [60, 2]],
    beforeLine: "Magtanim ay 'di biro,",
    blankLine: 'maghapong nakayuko',
    lyrics: ["Magtanim ay 'di biro,", 'maghapong nakayuko.', "Di naman makatayo,", "di naman makaupo."],
  },
  {
    id: 's06', kind: 'synth', title: 'Atin Cu Pung Singsing', artist: 'Kapampangan Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'A treasured heirloom ring kept in a chest',
    tempo: 118,
    melody: [[64, 1], [67, 1], [67, 1], [69, 1], [67, 2], [64, 1], [62, 1], [64, 1], [65, 1], [67, 2], [64, 2], [60, 2]],
    beforeLine: 'Atin cu pung singsing,',
    blankLine: 'metung yang timpucan',
    lyrics: ['Atin cu pung singsing,', 'metung yang timpucan.', 'Amana que iti,', 'queng indung ibatan.'],
  },
  {
    id: 's07', kind: 'synth', title: 'Dandansoy', artist: 'Visayan Folk Song', year: 'Traditional',
    category: 'Pinoy Folk Classic', hint: 'A bittersweet farewell song to Payaw',
    tempo: 110,
    melody: [[64, 1], [67, 1], [69, 1.5], [67, 0.5], [64, 2], [62, 1], [64, 1], [67, 1.5], [64, 0.5], [62, 2], [60, 2]],
    beforeLine: 'Dandansoy, bayaan ta ikaw,',
    blankLine: 'pauli ako sa Payaw',
    lyrics: ['Dandansoy, bayaan ta ikaw,', 'pauli ako sa Payaw.', 'Ugaling kon ikaw hidlawon,', 'ang Payaw imo lang lantawon.'],
  },
  {
    id: 's08', kind: 'synth', title: 'Tong Tong Tong Pakitong-Kitong', artist: 'Filipino Children’s Song', year: 'Traditional',
    category: 'Pinoy Sing-Along', hint: 'A huge, hard-to-catch crab in the sea',
    tempo: 146,
    melody: [[60, 0.5], [60, 0.5], [60, 1], [64, 0.5], [64, 0.5], [64, 1], [67, 1], [69, 1], [67, 1], [64, 1], [62, 1], [62, 1], [60, 2]],
    beforeLine: 'Tong, tong, tong, tong pakitong-kitong,',
    blankLine: 'alimango sa dagat malaki at masarap',
    lyrics: ['Tong, tong, tong, tong pakitong-kitong,', 'alimango sa dagat malaki at masarap.', 'Kay hirap hulihin,', 'sapagkat nangangagat.'],
  },
  {
    id: 's09', kind: 'synth', title: 'Happy Birthday to You', artist: 'Traditional', year: '1893',
    category: 'Party Anthem', hint: 'Sung every time someone blows out candles',
    tempo: 124,
    melody: [[60, 0.75], [60, 0.25], [62, 1], [60, 1], [65, 1], [64, 2], [60, 0.75], [60, 0.25], [62, 1], [60, 1], [67, 1], [65, 2]],
    beforeLine: 'Happy birthday to you,',
    blankLine: 'happy birthday dear friend',
    lyrics: ['Happy birthday to you,', 'happy birthday to you,', 'happy birthday, happy birthday,', 'happy birthday to you!'],
  },
  {
    id: 's10', kind: 'synth', title: 'Twinkle Twinkle Little Star', artist: 'Traditional', year: '1806',
    category: 'Childhood Classic', hint: 'Up above the world so high, like a diamond',
    tempo: 118,
    melody: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]],
    beforeLine: 'Twinkle, twinkle, little star,',
    blankLine: 'how I wonder what you are',
    lyrics: ['Twinkle, twinkle, little star,', 'how I wonder what you are.', 'Up above the world so high,', 'like a diamond in the sky.'],
  },
  {
    id: 's11', kind: 'synth', title: 'Jingle Bells', artist: 'James Lord Pierpont', year: '1857',
    category: 'Holiday Classic', hint: 'Dashing through the snow in a one-horse sleigh',
    tempo: 138,
    melody: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 3], [0, 1]],
    beforeLine: 'Jingle bells, jingle bells,',
    blankLine: 'jingle all the way',
    lyrics: ['Jingle bells, jingle bells,', 'jingle all the way!', 'Oh what fun it is to ride', 'in a one-horse open sleigh.'],
  },
  {
    id: 's12', kind: 'synth', title: 'Silent Night', artist: 'Franz Xaver Gruber', year: '1818',
    category: 'Holiday Classic', hint: 'All is calm, all is bright',
    tempo: 92,
    melody: [[67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3]],
    beforeLine: 'Silent night, holy night,',
    blankLine: 'all is calm all is bright',
    lyrics: ['Silent night, holy night,', 'all is calm, all is bright.', 'Round yon virgin mother and child,', 'holy infant so tender and mild.'],
  },
  {
    id: 's13', kind: 'synth', title: 'We Wish You a Merry Christmas', artist: 'Traditional', year: '16th Century',
    category: 'Holiday Classic', hint: 'And a happy New Year! Also mentions figgy pudding',
    tempo: 132,
    melody: [[62, 1], [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [64, 1], [64, 1], [64, 1], [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [66, 1], [62, 1]],
    beforeLine: 'We wish you a Merry Christmas,',
    blankLine: 'and a Happy New Year',
    lyrics: ['We wish you a Merry Christmas,', 'we wish you a Merry Christmas,', 'we wish you a Merry Christmas,', 'and a Happy New Year!'],
  },
  {
    id: 's14', kind: 'synth', title: 'Joy to the World', artist: 'Isaac Watts / Lowell Mason', year: '1839',
    category: 'Holiday Classic', hint: 'Descending major scale opening',
    tempo: 120,
    melody: [[72, 1.5], [71, 0.75], [69, 0.25], [67, 1.5], [65, 0.5], [64, 1], [62, 1], [60, 2], [67, 1], [69, 1.5], [69, 0.5], [71, 1.5], [71, 0.5], [72, 2]],
    beforeLine: 'Joy to the world, the Lord is come,',
    blankLine: 'let earth receive her King',
    lyrics: ['Joy to the world, the Lord is come,', 'let earth receive her King!', 'Let every heart prepare Him room,', 'and heaven and nature sing.'],
  },
  {
    id: 's15', kind: 'synth', title: 'Amazing Grace', artist: 'John Newton', year: '1779',
    category: 'Timeless Hymn', hint: 'I once was lost, but now am found',
    tempo: 98,
    melody: [[62, 1], [67, 2], [71, 0.5], [67, 0.5], [71, 2], [69, 1], [67, 2], [64, 1], [62, 2], [62, 1], [67, 2], [71, 0.5], [67, 0.5], [71, 2], [69, 1], [74, 3]],
    beforeLine: 'Amazing grace, how sweet the sound,',
    blankLine: 'that saved a wretch like me',
    lyrics: ['Amazing grace, how sweet the sound,', 'that saved a wretch like me.', 'I once was lost, but now am found,', 'was blind, but now I see.'],
  },
  {
    id: 's16', kind: 'synth', title: 'Auld Lang Syne', artist: 'Robert Burns', year: '1788',
    category: 'New Year Anthem', hint: 'Sung at midnight every December 31',
    tempo: 108,
    melody: [[60, 1], [65, 1.5], [65, 0.5], [65, 1], [69, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1], [65, 1.5], [65, 0.5], [69, 1], [72, 1], [74, 3]],
    beforeLine: 'Should old acquaintance be forgot,',
    blankLine: 'and never brought to mind',
    lyrics: ['Should old acquaintance be forgot,', 'and never brought to mind?', 'Should old acquaintance be forgot,', 'and auld lang syne!'],
  },
  {
    id: 's17', kind: 'synth', title: 'London Bridge Is Falling Down', artist: 'Traditional', year: '1744',
    category: 'Childhood Classic', hint: 'Build it up with wood and clay, my fair lady',
    tempo: 132,
    melody: [[67, 1.5], [69, 0.5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 1], [64, 1], [65, 2], [64, 1], [65, 1], [67, 2]],
    beforeLine: 'London Bridge is falling down,',
    blankLine: 'falling down falling down',
    lyrics: ['London Bridge is falling down,', 'falling down, falling down.', 'London Bridge is falling down,', 'my fair lady!'],
  },
  {
    id: 's18', kind: 'synth', title: 'Row, Row, Row Your Boat', artist: 'Traditional', year: '1852',
    category: 'Childhood Classic', hint: 'Life is but a dream — often sung as a round',
    tempo: 120,
    melody: [[60, 1.5], [60, 1.5], [60, 1], [62, 0.5], [64, 1.5], [64, 1], [62, 0.5], [64, 1], [65, 0.5], [67, 3]],
    beforeLine: 'Row, row, row your boat,',
    blankLine: 'gently down the stream',
    lyrics: ['Row, row, row your boat,', 'gently down the stream.', 'Merrily, merrily, merrily, merrily,', 'life is but a dream.'],
  },
  {
    id: 's19', kind: 'synth', title: 'Old MacDonald Had a Farm', artist: 'Traditional', year: '1917',
    category: 'Childhood Classic', hint: 'E-I-E-I-O!',
    tempo: 132,
    melody: [[67, 1], [67, 1], [67, 1], [62, 1], [64, 1], [64, 1], [62, 2], [71, 1], [71, 1], [69, 1], [69, 1], [67, 3]],
    beforeLine: 'Old MacDonald had a farm,',
    blankLine: 'E I E I O',
    lyrics: ['Old MacDonald had a farm,', 'E-I-E-I-O!', 'And on his farm he had a cow,', 'with a moo-moo here and a moo-moo there.'],
  },
  {
    id: 's20', kind: 'synth', title: 'Yankee Doodle', artist: 'Traditional', year: '1750s',
    category: 'World Classic', hint: 'Stuck a feather in his cap and called it macaroni',
    tempo: 136,
    melody: [[67, 1], [67, 1], [69, 1], [71, 1], [67, 1], [71, 1], [69, 2], [67, 1], [67, 1], [69, 1], [71, 1], [67, 2], [66, 2]],
    beforeLine: 'Yankee Doodle went to town,',
    blankLine: 'riding on a pony',
    lyrics: ['Yankee Doodle went to town,', 'riding on a pony.', 'Stuck a feather in his cap,', 'and called it macaroni.'],
  },
  {
    id: 's21', kind: 'synth', title: 'Für Elise', artist: 'Ludwig van Beethoven', year: '1810',
    category: 'Classical Masterpiece', hint: 'Famous alternating piano keys in A minor',
    tempo: 140,
    melody: [[76, 0.5], [75, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [71, 0.5], [74, 0.5], [72, 0.5], [69, 1.5], [0, 0.5], [60, 0.5], [64, 0.5], [69, 0.5], [71, 1.5], [0, 0.5], [64, 0.5], [68, 0.5], [71, 0.5], [72, 1.5]],
    beforeLine: '', blankLine: '', lyrics: [],
  },
  {
    id: 's22', kind: 'synth', title: 'Ode to Joy', artist: 'Ludwig van Beethoven', year: '1824',
    category: 'Classical Masterpiece', hint: 'Grand finale melody of Beethoven’s 9th Symphony',
    tempo: 128,
    melody: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, 0.5], [62, 2]],
    beforeLine: '', blankLine: '', lyrics: [],
  },
]

function shuffle(list, random) {
  const bag = [...list]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

export function isEligibleForMode(song, mode) {
  if (!song) return false
  // An Apple clip may not even contain the line until it has been synced.
  if (mode === 'continue') return Boolean(song.beforeLine?.trim() && song.blankLine?.trim() && (song.source !== 'itunes' || lyricCut(song)))
  if (mode === 'lyrics') return Array.isArray(song.lyrics) && song.lyrics.length >= 2
  if (mode === 'reverse') return song.kind === 'file' || song.kind === 'synth'
  return song.kind === 'file' || song.kind === 'synth' || song.kind === 'youtube' || song.kind === 'external'
}

// Each mini-game remembers its own played songs.
export const TUNE_HISTORY = {
  classic: 'tuneClassic',
  bid: 'tuneBid',
  reverse: 'tuneReverse',
  continue: 'tuneContinue',
  lyrics: 'tuneLyrics',
}

export const plain = (text) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

// Names a song by title and artist, so the same song from YouTube and from a
// file counts as one, and a restart that renumbers uploads changes nothing.
export const songKey = (song) => (plain(song.title) ? `${plain(song.title).slice(0, 40)}|${plain(song.artist).slice(0, 20)}` : song.id)

function eligibleOnce(songs, mode) {
  const seen = new Set()
  return songs.filter((s) => {
    if (!isEligibleForMode(s, mode) || seen.has(songKey(s))) return false
    seen.add(songKey(s))
    return true
  })
}

export function freshSongs(songs, mode, usedIds) {
  const used = new Set(usedIds)
  return eligibleOnce(songs, mode).filter((s) => !used.has(songKey(s)))
}

// New songs only, the host's own first. Repeats come back only when allowed,
// starting with the one played longest ago.
export function drawTuneDeck({
  pool = BUILT_IN_SONGS,
  mode = 'classic',
  count = 8,
  usedIds = [],
  customSongs = [],
  allowRepeats = false,
  random = Math.random,
} = {}) {
  const all = eligibleOnce([...customSongs, ...pool], mode)
  const own = new Set(customSongs)
  const fresh = freshSongs(all, mode, usedIds)
  const played = all.filter((s) => !fresh.includes(s))
    .sort((a, b) => usedIds.lastIndexOf(songKey(a)) - usedIds.lastIndexOf(songKey(b)))
  return [
    ...shuffle(fresh.filter((s) => own.has(s)), random),
    ...shuffle(fresh.filter((s) => !own.has(s)), random),
    ...(allowRepeats ? played : []),
  ].slice(0, count)
}
