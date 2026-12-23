import { lyricCut } from '../game/lyricSync.js'

export const hasLyrics = (song) => Boolean(song.beforeLine && song.blankLine) || (Array.isArray(song.lyrics) && song.lyrics.length >= 2)

// Songs with sound that cannot yet stop by themselves before the missing line.
// Songs without lyrics are meant for the other mini-games, so they are left alone.
export const needsSync = (song) => ['file', 'youtube'].includes(song.kind) && hasLyrics(song) && !lyricCut(song)

const WHY = {
  'no-key': 'Syncing Apple clips needs GROQ_API_KEY on the server.',
  'bad-key': 'The server’s GROQ_API_KEY was refused.',
  limit: 'The free AI limit was reached. Try again in a few minutes.',
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Finds the stop point for each song. `save(song)` stores it. Groq's free plan
// allows 10 clips a minute on each of its two models, hence the pause between them.
export async function syncSongs(code, songs, save, onProgress, pauseMs = 3100) {
  const ask = async (path, body) => {
    const res = await fetch(path, {
      headers: { 'x-host-code': code, ...(body && { 'content-type': 'application/json' }) },
      ...(body && { method: 'POST', body: JSON.stringify(body) }),
    }).catch(() => null)
    return res?.ok ? res.json() : null
  }
  let done = 0
  const failed = []
  let stopped = null
  for (const [i, song] of songs.entries()) {
    onProgress(i, songs.length)
    const { title, artist } = song
    let cut = null
    if (song.source === 'itunes') {
      const started = Date.now()
      let res = await ask('/api/songs/sync', { id: song.id, title, artist })
      if (res?.reason === 'limit') {
        await wait(pauseMs * 7)
        res = await ask('/api/songs/sync', { id: song.id, title, artist })
      }
      if (WHY[res?.reason]) {
        stopped = WHY[res.reason]
        break
      }
      if (res?.ok) cut = res
      if (i < songs.length - 1) await wait(Math.max(0, pauseMs - (Date.now() - started)))
    } else {
      const res = await ask(`/api/songs/lyrics?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`)
      if (res?.continueStopSec != null) cut = res
    }
    if (!cut) {
      failed.push(title)
      continue
    }
    const { beforeLine, blankLine, continueStartSec, continueStopSec } = cut
    await save({ ...song, beforeLine, blankLine, continueStartSec, continueStopSec, cutChecked: true })
    done++
  }
  return { done, failed, stopped }
}
