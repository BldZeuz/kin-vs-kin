// Song library for Videoke Showdown:
// 1. Drop-in files in public/songs/ (+ optional songs.json)
// 2. Host browser session uploads (in-memory, opaque IDs u0, u1, ...)
// 3. Free Apple iTunes Search API (no key required!) with opaque audio proxying
// 4. YouTube URL parser + free oEmbed title/artist lookup
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|webm)$/i
const MAX_UPLOADS = 30
const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/

const YT_LIST_RE = /^[a-zA-Z0-9_-]{10,64}$/

function parseStart(value) {
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(String(value ?? '').trim())
  return m ? Math.min(3600, (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0)) : 0
}

// A link to a video ({ videoId, startSec }) or to a whole playlist ({ playlistId }).
export function parseYoutubeLink(input) {
  const raw = String(input ?? '').trim()
  if (!raw) return null
  if (YT_ID_RE.test(raw)) return { videoId: raw, startSec: 0 }
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const parts = url.pathname.split('/').filter(Boolean)
    const video = (id) => (YT_ID_RE.test(id ?? '') ? { videoId: id, startSec: parseStart(url.searchParams.get('t') ?? url.searchParams.get('start')) } : null)
    if (host === 'youtu.be') return video(parts[0])
    if (!['youtube.com', 'music.youtube.com', 'm.youtube.com'].includes(host)) return null
    if (url.searchParams.get('v')) return video(url.searchParams.get('v'))
    if (['shorts', 'embed', 'live'].includes(parts[0])) return video(parts[1])
    const list = url.searchParams.get('list') ?? ''
    if (parts[0] === 'playlist' && YT_LIST_RE.test(list)) return { playlistId: list }
  } catch { /* not a link */ }
  return null
}

export const parseYoutubeId = (input) => parseYoutubeLink(input)?.videoId ?? null

const EXTRAS = /\b(official|video|videoclip|lyrics?|audio|visuali[sz]er|karaoke|remaster(ed)?|performance|live|mv|m\/v|hd|hq|4k)\b/i

// "Band - Song (Official Video) ft. Someone" -> { title: 'Song', artist: 'Band' }
export function cleanYoutubeTitle(rawTitle, rawChannel = '') {
  const channel = String(rawChannel).replace(/\s*-\s*Topic$/i, '').replace(/\s*VEVO$/i, '').replace(/\s+Official$/i, '').trim()
  const whole = String(rawTitle ?? '').replace(/\s+/g, ' ').trim()
  const segments = whole.split(/\s*[|｜]\s*/).filter(Boolean)
  let text = segments.find((s) => !EXTRAS.test(s.replace(/[([][^)\]]*[)\]]/g, ''))) ?? segments[0] ?? ''
  text = text.replace(/\s*[([]([^)\]]*)[)\]]/g, (all, inside) => (EXTRAS.test(inside) || /^(ft|feat)\b/i.test(inside.trim()) ? '' : all))
    .replace(/\s+(official\s+)?(music|lyrics?)\s+video$/i, '')
  const tidy = (s) => (s.replace(/\s+(ft|feat|featuring)\b\.?\s.*$/i, '').trim().replace(/^["“'](.*)["”']$/, '$1').trim() || s.trim())
  // K-pop style: BTS 'Dynamite' Official MV
  const quoted = /^(.+?)\s+[‘“'"]([^’”"]{3,}?)[’”'"](?=\s|$)/.exec(text)
  if (quoted && !/\s[-–—]\s/.test(quoted[1])) return { title: tidy(quoted[2].split(/\s+[-–—]\s+/)[0]), artist: tidy(quoted[1]) }
  const [first, ...rest] = text.split(/\s+[-–—]\s+/)
  if (!rest.length) return { title: tidy(first) || whole, artist: channel }
  const last = rest.join(' - ')
  // "Song - Band" uploads are spotted by the channel's own name.
  const names = (part) => normText(channel).length > 2 && normText(part).includes(normText(channel))
  return names(last) && !names(first) ? { title: tidy(first), artist: tidy(last) } : { title: tidy(last), artist: tidy(first) }
}

const XML = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const unescapeXml = (s) => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) => (
  dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : XML[name] ?? all
))

// Strict allowlist for proxied iTunes audio URLs to prevent SSRF.
export function isSafeAppleAudioUrl(rawUrl) {
  try {
    const url = new URL(String(rawUrl ?? ''))
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    return host.endsWith('.mzstatic.com') || host.endsWith('.apple.com')
  } catch {
    return false
  }
}

const cleanCutSec = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(3600, Math.round(n * 10) / 10)
}

export function parseTimedLyrics(rawText) {
  const out = []
  for (const raw of String(rawText ?? '').split(/\r?\n/)) {
    const m = raw.match(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/)
    const timeSec = m
      ? Math.round((Number(m[1]) * 60 + Number(m[2]) + Number((m[3] || '0').padEnd(3, '0')) / 1000) * 10) / 10
      : null
    const noTime = raw.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, '').trim()
    if (!noTime) continue
    // Drop pure section headers like [Chorus], [Verse 1], (Bridge)
    if (/^[([][^\])]+[)\]]$/.test(noTime)) continue
    const line = noTime.replace(/\s+/g, ' ').trim()
    if (line.length < 4) continue
    if (out.length && out[out.length - 1].text === line) continue
    out.push({ text: line, timeSec })
  }
  return out
}

export function cleanLyricLines(rawText) {
  return parseTimedLyrics(rawText).map((x) => x.text)
}

const normText = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
const wordCount = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length

export function autoPickLyrics(inputLines, title = '') {
  const timed = (Array.isArray(inputLines) ? inputLines : []).map((item) => (
    typeof item === 'string'
      ? { text: item, timeSec: null }
      : { text: String(item?.text ?? ''), timeSec: cleanCutSec(item?.timeSec) }
  )).filter((item) => item.text)
  const clean = timed.map((x) => x.text)
  if (clean.length < 2) {
    return { beforeLine: '', blankLine: '', lyrics: clean.slice(0, 4), continueStartSec: null, continueStopSec: null }
  }

  const normTitle = normText(title)
  const spoilerFree = (line) => !normTitle || normTitle.length < 4 || !normText(line).includes(normTitle)

  // Guess by Lyrics: pick up to 4 distinct spoiler-free lines (3-14 words)
  const seen = new Set()
  const picked = []
  const tryAdd = (line) => {
    const key = normText(line)
    if (!key || seen.has(key) || picked.length >= 4) return
    seen.add(key)
    picked.push(line)
  }
  for (const line of clean) {
    const wc = wordCount(line)
    if (spoilerFree(line) && wc >= 3 && wc <= 14) tryAdd(line)
  }
  if (picked.length < 4) {
    for (const line of clean) {
      if (spoilerFree(line)) tryAdd(line)
    }
  }
  if (picked.length < 4) {
    for (const line of clean) tryAdd(line)
  }

  // Continue the Lyrics: prefer an adjacent pair slightly past line 0 with 3-10 words in blankLine
  let beforeLine = ''
  let blankLine = ''
  let pickIdx = 0
  const startIdx = clean.length >= 6 ? 2 : 0
  for (let i = startIdx; i < clean.length - 1; i++) {
    const wc = wordCount(clean[i + 1])
    if (wc >= 3 && wc <= 10 && normText(clean[i]) !== normText(clean[i + 1])) {
      beforeLine = clean[i]
      blankLine = clean[i + 1]
      pickIdx = i
      break
    }
  }
  if (!beforeLine) {
    beforeLine = clean[0]
    blankLine = clean[1]
    pickIdx = 0
  }

  let continueStartSec = null
  let continueStopSec = null
  const tBefore = timed[pickIdx]?.timeSec
  const tBlank = timed[pickIdx + 1]?.timeSec
  if (tBefore != null && tBlank != null && tBlank > tBefore) {
    const prevTime = timed[pickIdx - 1]?.timeSec
    const leadSec = prevTime != null && prevTime < tBefore && (tBefore - prevTime) <= 8
      ? prevTime
      : Math.max(0, tBefore - 2.5)
    continueStartSec = Math.round(leadSec * 10) / 10
    continueStopSec = Math.max(continueStartSec + 1, Math.round((tBlank - 0.15) * 10) / 10)
  }

  return { beforeLine, blankLine, lyrics: picked, continueStartSec, continueStopSec }
}

function parseName(filename) {
  const base = String(filename ?? '').replace(AUDIO_EXT, '').trim()
  const parts = base.split(/\s+-\s+/)
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
  }
  return { artist: 'Unknown Artist', title: base || 'Uploaded Song' }
}

function readManifest(dir) {
  const p = path.join(dir, 'songs.json')
  if (!existsSync(p)) return {}
  try {
    const raw = JSON.parse(readFileSync(p, 'utf8'))
    if (Array.isArray(raw)) {
      return Object.fromEntries(raw.filter((x) => x?.file).map((x) => [String(x.file), x]))
    }
    return raw && typeof raw === 'object' ? raw : {}
  } catch {
    return {}
  }
}

function safeDecode(value) {
  if (typeof value !== 'string') return ''
  try { return decodeURIComponent(value) } catch { return value }
}

const MIME_TO_EXT = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
}

export function parseUploadMeta({ filename = 'song.mp3', mimeType = 'audio/mpeg', title = '', artist = '', startSec = 0 } = {}) {
  const decodedName = safeDecode(filename)
  const parsed = parseName(decodedName)
  const cleanTitle = (safeDecode(title).trim() || parsed.title).slice(0, 120)
  const cleanArtist = (safeDecode(artist).trim() || parsed.artist).slice(0, 100)
  const rawMime = String(mimeType ?? '').split(';')[0].trim().toLowerCase()
  const safeMime = /^audio\/[a-z0-9.+-]+$/i.test(rawMime) ? rawMime : 'audio/mpeg'
  const extMatch = AUDIO_EXT.exec(decodedName)
  const ext = extMatch ? extMatch[1].toLowerCase() : (MIME_TO_EXT[safeMime] ?? 'mp3')
  const safeStart = Math.max(0, Math.min(600, Number(startSec) || 0))
  return { title: cleanTitle, artist: cleanArtist, safeMime, ext, startSec: safeStart }
}

export function createSongLibrary(songsDir, { fetchImpl = fetch } = {}) {
  const uploads = new Map() // id -> { buffer, mimeType, meta }
  const itunesCache = new Map() // trackId -> previewUrl
  let uploadSeq = 0

  function scanDisk() {
    if (!songsDir || !existsSync(songsDir)) return { list: [], paths: new Map() }
    const manifest = readManifest(songsDir)
    let files
    try {
      files = readdirSync(songsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && AUDIO_EXT.test(e.name))
        .map((e) => e.name)
        .sort((a, b) => a.localeCompare(b))
    } catch {
      return { list: [], paths: new Map() }
    }

    const list = []
    const paths = new Map()
    files.forEach((filename, i) => {
      const id = `f${i}`
      const full = path.resolve(songsDir, filename)
      const meta = manifest[filename] ?? {}
      const parsed = parseName(filename)
      paths.set(id, full)
      list.push({
        id,
        kind: 'file',
        source: 'folder',
        title: typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim() : parsed.title,
        artist: typeof meta.artist === 'string' && meta.artist.trim() ? meta.artist.trim() : parsed.artist,
        year: typeof meta.year === 'string' || typeof meta.year === 'number' ? String(meta.year).trim() : '',
        category: typeof meta.category === 'string' && meta.category.trim() ? meta.category.trim() : 'Custom Library',
        hint: typeof meta.hint === 'string' ? meta.hint.trim() : '',
        startSec: Math.max(0, Number(meta.startSec) || 0),
        clipSec: Math.max(0, Number(meta.clipSec) || 0),
        continueStartSec: cleanCutSec(meta.continueStartSec),
        continueStopSec: cleanCutSec(meta.continueStopSec),
        beforeLine: typeof meta.beforeLine === 'string' ? meta.beforeLine.trim() : '',
        blankLine: typeof meta.blankLine === 'string' ? meta.blankLine.trim() : '',
        lyrics: Array.isArray(meta.lyrics) ? meta.lyrics.map((l) => String(l).trim()).filter(Boolean) : [],
        audioUrl: `/api/song-audio/${id}`,
      })
    })
    return { list, paths }
  }

  function addUpload({ filename = 'song.mp3', mimeType = 'audio/mpeg', buffer, title, artist, startSec = 0, category = 'Uploaded Audio', hint = '' }) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) return null
    if (uploads.size >= MAX_UPLOADS) {
      const oldestKey = uploads.keys().next().value
      if (oldestKey !== undefined) uploads.delete(oldestKey)
    }
    const id = `u${uploadSeq++}`
    const parsedMeta = parseUploadMeta({ filename, mimeType, title, artist, startSec })
    const meta = {
      id,
      kind: 'file',
      source: 'upload',
      uploaded: true,
      title: parsedMeta.title,
      artist: parsedMeta.artist,
      year: '',
      category: String(category || 'Uploaded Audio').trim().slice(0, 60),
      hint: String(hint || '').trim().slice(0, 140),
      startSec: parsedMeta.startSec,
      continueStartSec: null,
      continueStopSec: null,
      beforeLine: '',
      blankLine: '',
      lyrics: [],
      audioUrl: `/api/song-audio/${id}`,
    }
    uploads.set(id, { buffer, mimeType: parsedMeta.safeMime, meta })
    return meta
  }

  const getUpload = (id) => uploads.get(String(id)) ?? null
  const removeUpload = (id) => uploads.delete(String(id))

  function updateUpload(id, patch = {}) {
    const entry = uploads.get(String(id))
    if (!entry) return null
    const m = entry.meta
    if (typeof patch.title === 'string' && patch.title.trim()) m.title = patch.title.trim().slice(0, 120)
    if (typeof patch.artist === 'string' && patch.artist.trim()) m.artist = patch.artist.trim().slice(0, 100)
    if (typeof patch.category === 'string' && patch.category.trim()) m.category = patch.category.trim().slice(0, 60)
    if (typeof patch.hint === 'string') m.hint = patch.hint.trim().slice(0, 140)
    if (patch.startSec !== undefined) m.startSec = Math.max(0, Math.min(600, Number(patch.startSec) || 0))
    if (patch.continueStartSec !== undefined) m.continueStartSec = cleanCutSec(patch.continueStartSec)
    if (patch.continueStopSec !== undefined) m.continueStopSec = cleanCutSec(patch.continueStopSec)
    if (typeof patch.beforeLine === 'string') m.beforeLine = patch.beforeLine.trim().slice(0, 200)
    if (typeof patch.blankLine === 'string') m.blankLine = patch.blankLine.trim().slice(0, 200)
    if (Array.isArray(patch.lyrics)) {
      m.lyrics = patch.lyrics.map((l) => String(l).trim().slice(0, 180)).filter(Boolean).slice(0, 12)
    }
    return { ...m }
  }

  async function lookupLyrics({ title, artist = '' }) {
    const t = String(title ?? '').trim()
    const a = String(artist ?? '').trim()
    if (!t) return { found: false, source: null, synced: false, lines: [], timedLines: [], beforeLine: '', blankLine: '', lyrics: [], continueStartSec: null, continueStopSec: null }
    const headers = { 'User-Agent': 'BlockParty/1.0 (https://github.com/block-party)' }

    const finish = (rawLyrics, source) => {
      const timed = parseTimedLyrics(rawLyrics)
      if (timed.length < 2) return null
      const hasTimes = timed.some((x) => x.timeSec != null)
      const picked = autoPickLyrics(timed, t)
      const capped = timed.slice(0, 160)
      return {
        found: true,
        source,
        synced: hasTimes,
        lines: capped.map((x) => x.text),
        timedLines: capped,
        ...picked,
      }
    }

    // 1. LRCLIB exact match (free, no API key, strong OPM/Pop/K-pop coverage)
    try {
      const exactUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(t)}&artist_name=${encodeURIComponent(a)}`
      const res = await fetchImpl(exactUrl, { headers })
      if (res.ok) {
        const data = await res.json()
        const out = finish(data?.syncedLyrics || data?.plainLyrics, 'lrclib')
        if (out) return out
      }
    } catch { /* fall through */ }

    // 2. LRCLIB fuzzy search (prefer synced LRC results first)
    try {
      const q = `${a} ${t}`.trim()
      const res = await fetchImpl(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers })
      if (res.ok) {
        const list = await res.json()
        if (Array.isArray(list)) {
          const hit = list.find((item) => item?.syncedLyrics) || list.find((item) => item?.plainLyrics)
          if (hit) {
            const out = finish(hit.syncedLyrics || hit.plainLyrics, 'lrclib')
            if (out) return out
          }
        }
      }
    } catch { /* fall through */ }

    // 3. Fallback: lyrics.ovh (free, no API key)
    if (a) {
      try {
        const res = await fetchImpl(`https://api.lyrics.ovh/v1/${encodeURIComponent(a)}/${encodeURIComponent(t)}`)
        if (res.ok) {
          const data = await res.json()
          const out = finish(data?.lyrics, 'lyrics.ovh')
          if (out) return out
        }
      } catch { /* fall through */ }
    }

    return { found: false, source: null, synced: false, lines: [], timedLines: [], beforeLine: '', blankLine: '', lyrics: [], continueStartSec: null, continueStopSec: null }
  }

  async function searchItunes(query) {
    const q = String(query ?? '').trim()
    if (!q) return []
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&country=PH&limit=10`
    const res = await fetchImpl(url)
    if (!res.ok) throw new Error(`iTunes search failed (${res.status})`)
    const data = await res.json()
    return readItunes(data)
  }

  // Many known songs in one request, so adding a whole group stays quick.
  async function lookupItunes(ids) {
    const wanted = [...new Set(ids)].filter((id) => /^\d{4,15}$/.test(id)).slice(0, 100)
    if (!wanted.length) return []
    const res = await fetchImpl(`https://itunes.apple.com/lookup?id=${wanted.join(',')}&country=PH`)
    if (!res.ok) throw new Error(`iTunes lookup failed (${res.status})`)
    return readItunes(await res.json())
  }

  function readItunes(data) {
    const items = Array.isArray(data?.results) ? data.results : []
    const out = []
    for (const item of items) {
      const trackId = String(item?.trackId ?? '')
      if (!/^\d{4,15}$/.test(trackId)) continue
      if (!isSafeAppleAudioUrl(item?.previewUrl)) continue
      itunesCache.set(trackId, item.previewUrl)
      const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : ''
      out.push({
        id: `itunes-${trackId}`,
        kind: 'file',
        source: 'itunes',
        trackId,
        title: String(item.trackName ?? '').trim().slice(0, 120),
        artist: String(item.artistName ?? 'Unknown Artist').trim().slice(0, 100),
        year,
        category: String(item.primaryGenreName ?? 'Music').trim().slice(0, 60),
        hint: String(item.collectionName ?? '').trim().slice(0, 120),
        startSec: 0,
        beforeLine: '',
        blankLine: '',
        lyrics: [],
        audioUrl: `/api/song-audio/itunes-${trackId}`,
        previewUrl: item.previewUrl,
      })
    }
    return out
  }

  async function resolveItunesAudio(trackId) {
    const id = String(trackId ?? '')
    if (!/^\d{4,15}$/.test(id)) return null
    const cached = itunesCache.get(id)
    if (cached && isSafeAppleAudioUrl(cached)) return cached
    try {
      const res = await fetchImpl(`https://itunes.apple.com/lookup?id=${id}&country=PH`)
      if (!res.ok) return null
      const data = await res.json()
      const previewUrl = data?.results?.[0]?.previewUrl
      if (!isSafeAppleAudioUrl(previewUrl)) return null
      itunesCache.set(id, previewUrl)
      return previewUrl
    } catch {
      return null
    }
  }

  // YouTube's public feed lists the first 15 videos of a playlist, no key needed.
  async function lookupPlaylist(playlistId) {
    const res = await fetchImpl(`https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`)
    if (!res.ok) return { videos: [], error: res.status === 404 ? 'no-playlist' : 'busy' }
    const videos = []
    for (const [, entry] of (await res.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
      const read = (tag) => unescapeXml(entry.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? '')
      const youtubeId = read('yt:videoId')
      if (YT_ID_RE.test(youtubeId)) videos.push({ youtubeId, ...cleanYoutubeTitle(read('title'), read('name')), startSec: 0 })
    }
    return { videos, ...(!videos.length && { error: 'no-playlist' }) }
  }

  async function lookupYoutube(input) {
    const link = parseYoutubeLink(input)
    if (!link) return null
    if (link.playlistId) return lookupPlaylist(link.playlistId).catch(() => ({ videos: [], error: 'busy' }))
    const found = { youtubeId: link.videoId, title: '', artist: '', startSec: link.startSec }
    try {
      const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${link.videoId}`)}&format=json`
      const res = await fetchImpl(url)
      // Private, deleted, or not allowed to play outside YouTube.
      if ([400, 401, 403, 404].includes(res.status)) return { ...found, error: 'unavailable' }
      if (!res.ok) return { ...found, error: 'busy' }
      const data = await res.json()
      const { title, artist } = cleanYoutubeTitle(data?.title, data?.author_name)
      return { ...found, title: title.slice(0, 120), artist: artist.slice(0, 100) }
    } catch {
      return { ...found, error: 'busy' }
    }
  }

  return {
    list: () => [...scanDisk().list, ...[...uploads.values()].map((u) => u.meta)],
    filePath: (id) => scanDisk().paths.get(String(id)) ?? null,
    addUpload,
    getUpload,
    removeUpload,
    updateUpload,
    searchItunes,
    lookupItunes,
    resolveItunesAudio,
    lookupYoutube,
    lookupLyrics,
  }
}
