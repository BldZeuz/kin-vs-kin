// The host's own songs. This browser always keeps a copy; the server adds the
// cloud copy when Firebase is set up. A song stays marked `unsynced` until the
// cloud has it, so a restart or an outage can never drop it.
const SAVED_KEY = 'kvk-saved-songs'
const SYNCED_KEY = 'kvk-saved-songs-synced'

export function readLocalSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY))
    return Array.isArray(raw) ? raw.filter((s) => s?.id) : []
  } catch { return [] }
}

function writeLocalSaved(list) {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)) } catch { /* storage is full or blocked */ }
}

const isSynced = () => { try { return localStorage.getItem(SYNCED_KEY) === '1' } catch { return false } }
const setSynced = () => { try { localStorage.setItem(SYNCED_KEY, '1') } catch { /* ignore */ } }

function call(code, method, { id, body } = {}) {
  if (!code) return Promise.resolve(null)
  return fetch(id ? `/api/saved-songs/${encodeURIComponent(id)}` : '/api/saved-songs', {
    method,
    headers: { 'content-type': 'application/json', 'x-host-code': code },
    ...(body && { body: JSON.stringify(body) }),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
}

const without = (song, ...keys) => Object.fromEntries(Object.entries(song).filter(([k]) => !keys.includes(k)))

async function upload(code, song) {
  const res = await call(code, 'POST', { body: without(song, 'unsynced') })
  if (res?.full) writeLocalSaved(readLocalSaved().filter((s) => s.id !== song.id))
  else if (res?.cloud) writeLocalSaved(readLocalSaved().map((s) => (s.id === song.id ? without(s, 'unsynced') : s)))
  return res
}

export async function saveSong(code, song) {
  const clean = { ...without(song, 'previewUrl'), unsynced: true }
  writeLocalSaved([clean, ...readLocalSaved().filter((s) => s.id !== clean.id)])
  const res = await upload(code, clean)
  return { cloud: Boolean(res?.cloud), full: Boolean(res?.full) }
}

export async function deleteSavedSong(code, id) {
  writeLocalSaved(readLocalSaved().filter((s) => s.id !== id))
  await call(code, 'DELETE', { id })
}

export async function loadSavedSongs(code) {
  const res = await call(code, 'GET')
  const remote = Array.isArray(res?.songs) ? res.songs : []
  const local = readLocalSaved()
  if (!res?.cloud) {
    const songs = [...local, ...remote.filter((r) => !local.some((l) => l.id === r.id))]
    writeLocalSaved(songs)
    return { songs, cloud: false }
  }
  // Until the first sync, anything only this browser has may be missing from the cloud.
  const waiting = local.filter((s) => s.unsynced || (!isSynced() && !remote.some((r) => r.id === s.id)))
  writeLocalSaved([...waiting.map((s) => ({ ...s, unsynced: true })), ...remote.filter((r) => !waiting.some((w) => w.id === r.id))])
  for (const song of waiting) await upload(code, song)
  setSynced()
  return { songs: readLocalSaved(), cloud: true }
}

// Every YouTube link in a piece of pasted text, once each.
export function extractYoutubeLinks(text) {
  const found = String(text ?? '').match(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"',]+/gi) ?? []
  return [...new Set(found.map((link) => link.replace(/[).;]+$/, '')))]
}
