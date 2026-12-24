// Zero-dependency Cloud Firestore REST history store for played question IDs.
// Uses a Firebase Service Account (RS256 JWT -> OAuth2 access token) so only
// the Render server reads/writes Firestore; TV boards and phones never touch it.
import { createSign } from 'node:crypto'

export const HISTORY_GAMES = ['classic', 'quick', 'climb', 'jeopardyCats', 'jeopardyFinal', 'tuneClassic', 'tuneBid', 'tuneReverse', 'tuneContinue', 'tuneLyrics', 'henyo']
const MAX_IDS = 500
const MAX_ID_LEN = 64
const DEFAULT_PROJECT = 'famfued'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/datastore'

export const emptyHistory = () => Object.fromEntries(HISTORY_GAMES.map((g) => [g, []]))

const clone = (h) => Object.fromEntries(HISTORY_GAMES.map((g) => [g, [...(h[g] ?? [])]]))

function cleanIds(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const out = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const id = item.trim()
    if (!id || id.length > MAX_ID_LEN || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out.slice(-MAX_IDS)
}

function mergeOrdered(base, extra) {
  const cleanExtra = cleanIds(extra)
  const extraSet = new Set(cleanExtra)
  return [...cleanIds(base).filter((x) => !extraSet.has(x)), ...cleanExtra].slice(-MAX_IDS)
}

export function parseFirebaseCredentials(env = process.env) {
  const rawJson = env.FIREBASE_SERVICE_ACCOUNT?.trim()
  if (rawJson) {
    let text = rawJson
    if (!text.startsWith('{')) {
      try { text = Buffer.from(rawJson, 'base64').toString('utf8') } catch { return null }
    }
    try {
      const parsed = JSON.parse(text)
      const projectId = String(env.FIREBASE_PROJECT_ID?.trim() || parsed.project_id || DEFAULT_PROJECT)
      const clientEmail = String(parsed.client_email || '').trim()
      const privateKey = String(parsed.private_key || '').replace(/\\n/g, '\n').trim()
      if (!clientEmail || !privateKey) return null
      return { projectId, clientEmail, privateKey }
    } catch {
      return null
    }
  }
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim()
  const privateKey = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim()
  if (clientEmail && privateKey) {
    return {
      projectId: env.FIREBASE_PROJECT_ID?.trim() || DEFAULT_PROJECT,
      clientEmail,
      privateKey,
    }
  }
  return null
}

const b64url = (input) => Buffer.from(input).toString('base64url')

function signJwt({ clientEmail, privateKey }, nowMs) {
  const iat = Math.floor(nowMs / 1000)
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = b64url(JSON.stringify({ iss: clientEmail, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 }))
  const body = `${header}.${payload}`
  const signer = createSign('RSA-SHA256')
  signer.update(body)
  signer.end()
  return `${body}.${signer.sign(privateKey).toString('base64url')}`
}

function toFirestoreFields(history) {
  const fields = {}
  for (const g of HISTORY_GAMES) {
    fields[g] = {
      arrayValue: {
        values: cleanIds(history[g]).map((stringValue) => ({ stringValue })),
      },
    }
  }
  return fields
}

function fromFirestoreDoc(doc) {
  const fields = doc?.fields ?? {}
  const out = emptyHistory()
  for (const g of HISTORY_GAMES) {
    const vals = fields[g]?.arrayValue?.values
    if (Array.isArray(vals)) {
      out[g] = cleanIds(vals.map((v) => v?.stringValue).filter((s) => typeof s === 'string'))
    }
  }
  return out
}

export function validHistoryPatch(body) {
  if (!body || typeof body !== 'object') return false
  if (body.merge !== undefined) {
    if (!body.merge || typeof body.merge !== 'object') return false
    return Object.entries(body.merge).every(([k, v]) => HISTORY_GAMES.includes(k) && Array.isArray(v) && v.length <= MAX_IDS)
  }
  if (!HISTORY_GAMES.includes(body.game)) return false
  if (!Array.isArray(body.ids) || body.ids.length > MAX_IDS) return false
  if (body.replace !== undefined && typeof body.replace !== 'boolean') return false
  return true
}

export const MAX_SAVED_SONGS = 300
const SAVED_KINDS = new Set(['file', 'youtube', 'external'])

export function validSavedSong(song) {
  if (!song || typeof song !== 'object') return false
  if (typeof song.id !== 'string' || !song.id.trim() || song.id.length > 64) return false
  if (song.uploaded) return false
  if (!SAVED_KINDS.has(song.kind)) return false
  if (typeof song.title !== 'string' || !song.title.trim() || song.title.length > 140) return false
  return true
}

const cleanCutSec = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(3600, Math.round(n * 10) / 10)
}

export function cleanSavedSong(s) {
  return {
    id: String(s.id).trim().slice(0, 64),
    kind: s.kind,
    source: typeof s.source === 'string' ? s.source.slice(0, 24) : s.kind,
    trackId: typeof s.trackId === 'string' ? s.trackId.slice(0, 24) : '',
    youtubeId: typeof s.youtubeId === 'string' ? s.youtubeId.slice(0, 16) : '',
    r2Key: typeof s.r2Key === 'string' && /^[a-z0-9]{6,24}\.(mp3|m4a|wav|ogg|webm)$/.test(s.r2Key) ? s.r2Key : '',
    title: String(s.title).trim().slice(0, 140),
    artist: String(s.artist ?? 'Unknown Artist').trim().slice(0, 100),
    year: String(s.year ?? '').trim().slice(0, 20),
    category: String(s.category ?? 'Host Pick').trim().slice(0, 60),
    hint: String(s.hint ?? '').trim().slice(0, 160),
    startSec: Math.max(0, Math.min(3600, Math.round(Number(s.startSec) || 0))),
    continueStartSec: cleanCutSec(s.continueStartSec),
    continueStopSec: cleanCutSec(s.continueStopSec),
    cutChecked: s.cutChecked === true,
    origin: ['opm', 'world', 'kpop'].includes(s.origin) ? s.origin : '',
    beforeLine: String(s.beforeLine ?? '').trim().slice(0, 200),
    blankLine: String(s.blankLine ?? '').trim().slice(0, 200),
    lyrics: Array.isArray(s.lyrics) ? s.lyrics.map((l) => String(l).trim().slice(0, 180)).filter(Boolean).slice(0, 12) : [],
    audioUrl: typeof s.audioUrl === 'string' && s.audioUrl.startsWith('/api/song-audio/') ? s.audioUrl : '',
  }
}

export function createHistoryStore({ credentials = null, fetchImpl = fetch, now = Date.now } = {}) {
  const enabled = Boolean(credentials?.projectId && credentials?.clientEmail && credentials?.privateKey)
  const projectId = credentials?.projectId ?? DEFAULT_PROJECT
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/block_party/history`
  const patchUrl = `${docUrl}?${HISTORY_GAMES.map((g) => `updateMask.fieldPaths=${g}`).join('&')}`
  const songsDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/block_party/songs`
  const songsPatchUrl = `${songsDocUrl}?updateMask.fieldPaths=itemsJson`

  let cache = emptyHistory()
  let songsCache = []
  let tokenState = null

  // The cloud copy must be read before anything is written over it, or a fresh
  // server would replace it with its own empty lists. `dirty` marks changes the
  // cloud has not accepted yet; they are merged into the next successful read.
  let historyLoaded = false
  let historyDirty = false
  let songsLoaded = false
  let songsDirty = false

  // One operation at a time, so a slow read cannot undo a newer write.
  let queue = Promise.resolve()
  const inOrder = (fn) => (...args) => {
    const result = queue.then(() => fn(...args))
    queue = result.catch(() => {})
    return result
  }

  // Firestore answers 404 for an empty document and for a missing database.
  async function noDatabase(res) {
    const body = await res.json().catch(() => null)
    return /database .*does not exist/i.test(body?.error?.message ?? '')
  }

  async function getToken() {
    if (tokenState && now() < tokenState.expiresAt) return tokenState.token
    const assertion = signJwt(credentials, now())
    const res = await fetchImpl(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(assertion)}`,
    })
    if (!res.ok) throw new Error(`OAuth token failed (${res.status})`)
    const data = await res.json()
    if (!data?.access_token) throw new Error('Missing access_token')
    const ttlMs = Math.max(60, (Number(data.expires_in) || 3600) - 300) * 1000
    tokenState = { token: data.access_token, expiresAt: now() + ttlMs }
    return tokenState.token
  }

  async function persist() {
    if (!enabled) return false
    historyDirty = true
    if (!historyLoaded) return (await load()).cloud
    try {
      const token = await getToken()
      const res = await fetchImpl(patchUrl, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ fields: toFirestoreFields(cache) }),
      })
      if (res.ok) historyDirty = false
      return res.ok
    } catch {
      return false
    }
  }

  async function load() {
    if (!enabled) return { cloud: false, projectId, history: clone(cache) }
    try {
      const token = await getToken()
      const res = await fetchImpl(docUrl, { headers: { authorization: `Bearer ${token}` } })
      if (res.status === 404 && await noDatabase(res)) return { cloud: false, projectId, error: 'no-database', history: clone(cache) }
      if (!res.ok && res.status !== 404) return { cloud: false, projectId, error: 'unavailable', history: clone(cache) }
      const remote = res.ok ? fromFirestoreDoc(await res.json()) : emptyHistory()
      cache = historyDirty
        ? Object.fromEntries(HISTORY_GAMES.map((g) => [g, mergeOrdered(remote[g], cache[g])]))
        : remote
      historyLoaded = true
      const cloud = historyDirty ? await persist() : true
      return { cloud, projectId, history: clone(cache) }
    } catch {
      return { cloud: false, projectId, error: 'unavailable', history: clone(cache) }
    }
  }

  async function update(game, ids, { replace = false } = {}) {
    if (!HISTORY_GAMES.includes(game)) return { cloud: false, projectId, history: clone(cache) }
    const cleaned = cleanIds(ids)
    if (!historyLoaded) await load()
    cache[game] = replace ? cleaned : mergeOrdered(cache[game], cleaned)
    const cloud = await persist()
    return { cloud, projectId, history: clone(cache) }
  }

  async function mergeAll(incoming) {
    if (!historyLoaded) await load()
    let changed = historyDirty
    for (const g of HISTORY_GAMES) {
      if (!Array.isArray(incoming?.[g])) continue
      const next = mergeOrdered(cache[g], incoming[g])
      if (next.length !== cache[g].length || next.some((v, i) => v !== cache[g][i])) {
        cache[g] = next
        changed = true
      }
    }
    const cloud = enabled ? (changed ? await persist() : true) : false
    return { cloud, projectId, history: clone(cache) }
  }

  async function reset(game = 'all') {
    if (!historyLoaded) await load()
    if (game === 'all') {
      cache = emptyHistory()
    } else if (HISTORY_GAMES.includes(game)) {
      cache[game] = []
    } else {
      return { cloud: false, projectId, history: clone(cache) }
    }
    const cloud = await persist()
    return { cloud, projectId, history: clone(cache) }
  }

  async function persistSongs() {
    if (!enabled) return false
    songsDirty = true
    if (!songsLoaded) return (await loadSongs()).cloud
    try {
      const token = await getToken()
      const res = await fetchImpl(songsPatchUrl, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          fields: { itemsJson: { stringValue: JSON.stringify(songsCache) } },
        }),
      })
      if (res.ok) songsDirty = false
      return res.ok
    } catch {
      return false
    }
  }

  async function loadSongs() {
    if (!enabled) return { cloud: false, projectId, songs: songsCache.map((s) => ({ ...s })) }
    try {
      const token = await getToken()
      const res = await fetchImpl(songsDocUrl, { headers: { authorization: `Bearer ${token}` } })
      if (res.status === 404 && await noDatabase(res)) return { cloud: false, projectId, error: 'no-database', songs: songsCache.map((s) => ({ ...s })) }
      if (!res.ok && res.status !== 404) return { cloud: false, projectId, error: 'unavailable', songs: songsCache.map((s) => ({ ...s })) }
      const doc = res.ok ? await res.json() : null
      const raw = doc?.fields?.itemsJson?.stringValue
      const parsed = raw ? JSON.parse(raw) : []
      if (!Array.isArray(parsed)) throw new Error('Unreadable song list')
      const remote = parsed.filter(validSavedSong).map(cleanSavedSong)
      const waiting = songsDirty ? songsCache : []
      songsCache = [...waiting, ...remote.filter((s) => !waiting.some((w) => w.id === s.id))].slice(0, MAX_SAVED_SONGS)
      songsLoaded = true
      const cloud = songsDirty ? await persistSongs() : true
      return { cloud, projectId, songs: songsCache.map((s) => ({ ...s })) }
    } catch {
      return { cloud: false, projectId, error: 'unavailable', songs: songsCache.map((s) => ({ ...s })) }
    }
  }

  async function saveSong(rawSong) {
    if (!validSavedSong(rawSong)) return { cloud: false, projectId, songs: songsCache.map((s) => ({ ...s })) }
    if (!songsLoaded) await loadSongs()
    const song = cleanSavedSong(rawSong)
    const others = songsCache.filter((x) => x.id !== song.id)
    if (others.length >= MAX_SAVED_SONGS) return { cloud: false, full: true, projectId, songs: songsCache.map((s) => ({ ...s })) }
    songsCache = [song, ...others]
    const cloud = await persistSongs()
    return { cloud, projectId, song, songs: songsCache.map((s) => ({ ...s })) }
  }

  async function deleteSong(id) {
    if (!songsLoaded) await loadSongs()
    songsCache = songsCache.filter((s) => s.id !== String(id))
    const cloud = await persistSongs()
    return { cloud, projectId, songs: songsCache.map((s) => ({ ...s })) }
  }

  return {
    enabled,
    projectId,
    load: inOrder(load),
    update: inOrder(update),
    mergeAll: inOrder(mergeAll),
    reset: inOrder(reset),
    loadSongs: inOrder(loadSongs),
    saveSong: inOrder(saveSong),
    deleteSong: inOrder(deleteSong),
  }
}
