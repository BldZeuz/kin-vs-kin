// The host's own songs. This browser always keeps a copy; the server adds the
// cloud copy when Firebase is set up. A song stays marked `unsynced` until the
// cloud has it, so a restart or an outage can never drop it.
const SAVED_KEY = 'kvk-saved-songs'
const SYNCED_KEY = 'kvk-saved-songs-synced'
const MISSING_KEY = 'kvk-saved-songs-missing'

const readList = (key) => {
  try {
    const raw = JSON.parse(localStorage.getItem(key))
    return Array.isArray(raw) ? raw.filter((s) => s?.id) : []
  } catch { return [] }
}
const writeList = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list))
    return true
  } catch { return false } // storage is full or blocked
}

export const readLocalSaved = () => readList(SAVED_KEY)
const writeLocalSaved = (list) => writeList(SAVED_KEY, list)

// Songs this browser had that the cloud no longer lists. They were removed on
// another device or lost, and only the host can tell, so they are never dropped.
export const readMissing = () => readList(MISSING_KEY)
export const forgetMissing = () => writeList(MISSING_KEY, [])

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
  const missing = local.filter((s) => !waiting.includes(s) && !remote.some((r) => r.id === s.id))
  const aside = [...missing, ...readMissing().filter((s) => !missing.some((m) => m.id === s.id))]
    .filter((s) => !remote.some((r) => r.id === s.id))
  // If they cannot be set aside, leave this browser's list as it is.
  if (!writeList(MISSING_KEY, aside) && missing.length) return { songs: local, cloud: true }
  writeLocalSaved([...waiting.map((s) => ({ ...s, unsynced: true })), ...remote.filter((r) => !waiting.some((w) => w.id === r.id))])
  for (const song of waiting) await upload(code, song)
  setSynced()
  return { songs: readLocalSaved(), cloud: true }
}

// Puts the missing songs back here and in the cloud. Any that do not fit stay aside.
export async function restoreMissing(code) {
  for (const song of readMissing()) {
    if ((await saveSong(code, song)).full) break
    writeList(MISSING_KEY, readMissing().filter((s) => s.id !== song.id))
  }
  return readLocalSaved()
}

// Every YouTube link in a piece of pasted text, once each.
export function extractYoutubeLinks(text) {
  const found = String(text ?? '').match(/(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"',]+/gi) ?? []
  return [...new Set(found.map((link) => link.replace(/[).;]+$/, '')))]
}
