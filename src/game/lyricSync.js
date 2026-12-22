// Picks the line to leave out in Continue the Lyrics, and works out where a
// short clip sits inside a song. Pure functions, used by the server and the host.
const plain = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '')
const tokens = (s) => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const flat = (s) => tokens(s).join('')
const tenth = (n) => Math.round(n * 10) / 10

const LEAD_SEC = 14 // the most music to play before the missing line

// lines: [{ text, timeSec }] in order. Prefers the famous line: one with the
// song's title in it, then one that comes back later in the song.
export function pickMissingLine(lines, title = '', { minStop = 0, maxStop = Infinity, early = 0.15 } = {}) {
  const name = flat(title.replace(/\s*[([].*?[)\]]/g, ''))
  const times = new Map()
  for (const l of lines) times.set(flat(l.text), (times.get(flat(l.text)) ?? 0) + 1)
  const timed = lines.some((l) => l.timeSec != null)

  let best = null
  for (let i = 1; i < lines.length; i++) {
    const [before, blank] = [lines[i - 1], lines[i]]
    const words = tokens(blank.text)
    if (words.length < 3 || words.length > 10 || new Set(words).size < 3) continue
    if (flat(before.text).includes(flat(blank.text))) continue
    if (timed) {
      const gap = blank.timeSec - before.timeSec
      if (before.timeSec == null || blank.timeSec == null || gap < 1 || gap > 12) continue
      if (blank.timeSec < minStop || blank.timeSec > maxStop) continue
    }
    const score = (name.length > 2 && flat(blank.text).includes(name) ? 4 : 0)
      + (times.get(flat(blank.text)) > 1 ? 2 : 0)
      + (words.length >= 4 ? 1 : 0)
      + (lines.length >= 6 && i < 3 ? -1 : 0)
      + (tokens(before.text).length >= 2 ? 0 : -2)
    if (!best || score > best.score) best = { i, score }
  }
  if (!best) return null

  const { i } = best
  const found = { beforeLine: lines[i - 1].text, blankLine: lines[i].text, continueStartSec: null, continueStopSec: null }
  if (!timed) return found
  // Start at the top of a line, and never let the missing line be heard early.
  let k = i - 1
  while (k > 0 && lines[k - 1].timeSec != null && lines[i].timeSec - lines[k - 1].timeSec <= LEAD_SEC
    && !flat(lines[k - 1].text).includes(flat(lines[i].text))) k--
  const quiet = k === 0 || lines[k - 1].timeSec == null || lines[k].timeSec - lines[k - 1].timeSec > 6
  const start = Math.max(0, tenth(lines[k].timeSec - (quiet ? 2.5 : 0.2)))
  return { ...found, continueStartSec: start, continueStopSec: Math.max(start + 1, tenth(lines[i].timeSec - early)) }
}

// Every place where a lyric line is sung in the transcript.
function findLine(line, heard) {
  const want = tokens(line.text)
  if (want.length < 3) return []
  const hits = []
  for (let i = 0; i < heard.length; i++) {
    if (heard[i].w !== want[0] && heard[i].w !== want[1]) continue
    let at = i
    let same = 0
    for (const w of want) {
      const j = heard.findIndex((h, n) => n >= at && n <= at + 2 && h.w === w)
      if (j >= 0) { same++; at = j + 1 }
    }
    // Starting on the second word: the line began about one word earlier.
    const start = heard[i].start - (heard[i].w === want[0] ? 0 : 0.3)
    if (same / want.length >= 0.6 && same >= 3 && !(hits.at(-1)?.start > start - 1)) hits.push({ start: Math.max(0, start), same })
  }
  return hits
}

// words: what was heard in the clip, [{ word, start }]. lines: the full lyrics,
// with times counted from the start of the whole song when they are known.
export function syncClip(words, lines, title = '', clipSec = 30) {
  const heard = (words ?? []).flatMap((x) => tokens(x.word).map((w) => ({ w, start: Number(x.start) || 0 })))
  const found = lines.flatMap((l, i) => findLine(l, heard).map((h) => ({ ...h, i })))
  if (new Set(found.map((h) => flat(lines[h.i].text))).size < 2) return null

  let clipLines
  if (lines.filter((l) => l.timeSec != null).length > lines.length / 2) {
    // Each heard line suggests where the clip was cut; the most agreed-on spot wins.
    let win = []
    for (const h of found) {
      if (lines[h.i].timeSec == null) continue
      const cut = lines[h.i].timeSec - h.start
      const agree = found.filter((o) => lines[o.i].timeSec != null && Math.abs(lines[o.i].timeSec - o.start - cut) <= 1)
      const weight = (list) => list.reduce((n, o) => n + o.same, 0)
      if (new Set(agree.map((o) => o.i)).size >= 2 && weight(agree) > weight(win)) win = agree
    }
    if (!win.length) return null
    const cuts = win.map((h) => lines[h.i].timeSec - h.start).sort((a, b) => a - b)
    const cut = cuts[Math.floor(cuts.length / 2)]
    clipLines = lines.map((l, i) => ({
      text: l.text,
      timeSec: win.find((h) => h.i === i)?.start ?? (l.timeSec == null ? null : l.timeSec - cut),
    })).filter((l) => l.timeSec != null && l.timeSec >= 0 && l.timeSec < clipSec)
  } else {
    // No times known: use only what was heard, in the order of the lyrics.
    clipLines = lines.map((l, i) => ({ text: l.text, timeSec: found.find((h) => h.i === i)?.start ?? null }))
  }
  return pickMissingLine(clipLines, title, { minStop: 3, maxStop: clipSec - 2.5, early: 0.2 })
}

// Where to play from and stop, or null when the song has no trusted stop point.
// Apple clips start mid-song, so theirs counts only once checked against the clip.
export function lyricCut(song) {
  if (!song || (song.source === 'itunes' && !song.cutChecked) || song.continueStopSec == null) return null
  const start = Math.max(0, Number(song.continueStartSec) || 0)
  const stop = Number(song.continueStopSec)
  return Number.isFinite(stop) && stop > start ? { start: tenth(start), stop: tenth(stop) } : null
}
