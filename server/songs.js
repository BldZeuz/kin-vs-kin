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
    searchItunes,
    resolveItunesAudio,
    lookupYoutube,
  }
}
