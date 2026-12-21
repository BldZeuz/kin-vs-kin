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

export function parseYoutubeId(input) {
  const raw = String(input ?? '').trim()
  if (!raw) return null
  if (YT_ID_RE.test(raw)) return raw
  try {
    const url = new URL(raw)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0] ?? ''
      return YT_ID_RE.test(id) ? id : null
    }
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v') ?? ''
      if (YT_ID_RE.test(v)) return v
      const parts = url.pathname.split('/').filter(Boolean)
      if (['shorts', 'embed', 'live'].includes(parts[0]) && YT_ID_RE.test(parts[1] ?? '')) {
        return parts[1]
      }
    }
  } catch {
    return null
  }
  return null
}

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

export function cleanLyricLines(rawText) {
  const out = []
  for (const raw of String(rawText ?? '').split(/\r?\n/)) {
    const noTime = raw.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, '').trim()
    if (!noTime) continue
    // Drop pure section headers like [Chorus], [Verse 1], (Bridge)
    if (/^[([][^\])]+[)\]]$/.test(noTime)) continue
    const line = noTime.replace(/\s+/g, ' ').trim()
    if (line.length < 4) continue
    if (out.length && out[out.length - 1] === line) continue
    out.push(line)
  }
  return out
}

const normText = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
const wordCount = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length

export function autoPickLyrics(lines, title = '') {
  const clean = Array.isArray(lines) ? lines : []
  if (clean.length < 2) return { beforeLine: '', blankLine: '', lyrics: clean.slice(0, 4) }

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
  const startIdx = clean.length >= 6 ? 2 : 0
  for (let i = startIdx; i < clean.length - 1; i++) {
    const wc = wordCount(clean[i + 1])
    if (wc >= 3 && wc <= 10 && normText(clean[i]) !== normText(clean[i + 1])) {
      beforeLine = clean[i]
      blankLine = clean[i + 1]
      break
    }
  }
  if (!beforeLine) {
    beforeLine = clean[0]
    blankLine = clean[1]
  }

  return { beforeLine, blankLine, lyrics: picked }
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
    const decodedName = safeDecode(filename)
    const parsed = parseName(decodedName)
    const cleanTitle = safeDecode(title).trim() || parsed.title
    const cleanArtist = safeDecode(artist).trim() || parsed.artist
    const safeMime = /^audio\/[a-z0-9.+-]+$/i.test(String(mimeType ?? '').split(';')[0].trim())
      ? String(mimeType).split(';')[0].trim()
      : 'audio/mpeg'
    const meta = {
      id,
      kind: 'file',
      source: 'upload',
      uploaded: true,
      title: cleanTitle.slice(0, 120),
      artist: cleanArtist.slice(0, 100),
      year: '',
      category: String(category || 'Uploaded Audio').trim().slice(0, 60),
      hint: String(hint || '').trim().slice(0, 140),
      startSec: Math.max(0, Math.min(600, Number(startSec) || 0)),
      beforeLine: '',
      blankLine: '',
      lyrics: [],
      audioUrl: `/api/song-audio/${id}`,
    }
    uploads.set(id, { buffer, mimeType: safeMime, meta })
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
    if (!t) return { found: false, source: null, lines: [], beforeLine: '', blankLine: '', lyrics: [] }
    const headers = { 'User-Agent': 'BlockParty/1.0 (https://github.com/block-party)' }

    const finish = (rawLyrics, source) => {
      const lines = cleanLyricLines(rawLyrics)
      if (lines.length < 2) return null
      const picked = autoPickLyrics(lines, t)
      return { found: true, source, lines: lines.slice(0, 160), ...picked }
    }

    // 1. LRCLIB exact match (free, no API key, strong OPM/Pop/K-pop coverage)
    try {
      const exactUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(t)}&artist_name=${encodeURIComponent(a)}`
      const res = await fetchImpl(exactUrl, { headers })
      if (res.ok) {
        const data = await res.json()
        const out = finish(data?.plainLyrics || data?.syncedLyrics, 'lrclib')
        if (out) return out
      }
    } catch { /* fall through */ }

    // 2. LRCLIB fuzzy search
    try {
      const q = `${a} ${t}`.trim()
      const res = await fetchImpl(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers })
      if (res.ok) {
        const list = await res.json()
        if (Array.isArray(list)) {
          const hit = list.find((item) => item?.plainLyrics || item?.syncedLyrics)
          if (hit) {
            const out = finish(hit.plainLyrics || hit.syncedLyrics, 'lrclib')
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

    return { found: false, source: null, lines: [], beforeLine: '', blankLine: '', lyrics: [] }
  }

  async function searchItunes(query) {
    const q = String(query ?? '').trim()
    if (!q) return []
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&country=PH&limit=10`
    const res = await fetchImpl(url)
    if (!res.ok) throw new Error(`iTunes search failed (${res.status})`)
    const data = await res.json()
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

  async function lookupYoutube(input) {
    const videoId = parseYoutubeId(input)
    if (!videoId) return null
    try {
      const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
      const res = await fetchImpl(url)
      if (!res.ok) return { youtubeId: videoId, title: '', artist: '' }
      const data = await res.json()
      const title = String(data?.title ?? '').trim().slice(0, 120)
      const artist = String(data?.author_name ?? '').replace(/\s*-\s*Topic$/i, '').trim().slice(0, 100)
      return { youtubeId: videoId, title, artist }
    } catch {
      return { youtubeId: videoId, title: '', artist: '' }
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
    resolveItunesAudio,
    lookupYoutube,
    lookupLyrics,
  }
}
