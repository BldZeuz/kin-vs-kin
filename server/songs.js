// Scans public/songs/ for drop-in audio files and an optional songs.json manifest.
// Exposes deterministic opaque IDs (f0, f1, ...) so TV URLs never spoil filenames.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|webm)$/i

function parseName(filename) {
  const base = filename.replace(AUDIO_EXT, '').trim()
  const parts = base.split(/\s+-\s+/)
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
  }
  return { artist: 'Unknown Artist', title: base }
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

export function createSongLibrary(songsDir) {
  function scan() {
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

  return {
    list: () => scan().list,
    filePath: (id) => scan().paths.get(String(id)) ?? null,
  }
}
