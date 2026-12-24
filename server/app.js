import express from 'express'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { createClipSync } from './clipSync.js'
import { createJudge, validItems } from './judge.js'
import { createWordMaker, validWordRequest } from './words.js'
import { createHistoryStore, HISTORY_GAMES, validHistoryPatch, validSavedSong } from './historyStore.js'
import { createR2Store, r2KeyFromId } from './r2Store.js'
import { createRelay } from './relay.js'
import { createSongLibrary, isSafeAppleAudioUrl, parseUploadMeta } from './songs.js'
import { buzzCodeFor, sameCode } from './hostCode.js'

const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const LOCAL_NAME = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
const AUDIO_EXT = /^([a-zA-Z0-9_-]+)\.(mp3|wav|ogg|m4a|webm)$/i

export const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map((n) => n.address)

function listCustomSounds(dir) {
  if (!dir || !existsSync(dir)) return {}
  const files = {}
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue
      const m = AUDIO_EXT.exec(entry.name)
      if (!m) continue
      const key = m[1].toLowerCase()
      if (!files[key]) files[key] = `/sounds/${encodeURIComponent(entry.name)}`
    }
  } catch { /* ignore unreadable sounds dir */ }
  return files
}

export function createServer({ hostCode, hosted = false, publicUrl, apiKey, model, cloudflare, fetchImpl, timeoutMs, soundsDir, songsDir, songLibrary, firebaseCredentials, historyStore, r2Config, r2Store }) {
  const app = express()
  const server = http.createServer(app)
  const buzzCode = buzzCodeFor(hostCode)
  const judge = createJudge({ apiKey, model, cloudflare, fetchImpl, timeoutMs })
  const makeWords = createWordMaker({ apiKey, cloudflare, fetchImpl })
  const syncClip = createClipSync({ apiKey, cloudflare, fetchImpl })
  const store = historyStore ?? createHistoryStore({ credentials: firebaseCredentials, fetchImpl })
  const r2 = r2Store ?? createR2Store({ config: r2Config, fetchImpl })
  const songs = songLibrary ?? createSongLibrary(songsDir, { fetchImpl })
  const relay = createRelay(server, { hostCode, buzzCode })
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    if (req.path === '/api/songs/upload') return next()
    express.json({ limit: '20kb' })(req, res, next)
  })

  app.get('/healthz', (_req, res) => res.send('ok'))
  if (soundsDir) app.use('/sounds', express.static(soundsDir))
  app.get('/api/sounds', (_req, res) => res.json({ files: listCustomSounds(soundsDir) }))

  // At home, the computer running the game is trusted. Everyone else types the code.
  app.get('/api/host-code', (req, res) => {
    const trusted = !hosted && LOCAL.has(req.socket.remoteAddress) && LOCAL_NAME.test(req.headers.host ?? '')
    if (!trusted) return res.status(403).json({ error: 'Type the host code.' })
    res.json({ code: hostCode })
  })

  const hostOnly = (req, res, next) =>
    sameCode(req.get('x-host-code'), hostCode) ? next() : res.status(403).json({ error: 'Host only.' })

  app.get('/api/info', hostOnly, (req, res) => {
    const { port } = server.address()
    const sites = hosted ? [publicUrl].filter(Boolean) : lanAddresses().map((ip) => `http://${ip}:${port}`)
    res.json({
      ai: Boolean(apiKey),
      aiWords: Boolean(apiKey || cloudflare),
      hosted,
      buzzCode,
      cloudHistory: store.enabled,
      firebaseProject: store.enabled ? store.projectId : null,
      cloudAudio: r2.enabled,
      r2Bucket: r2.enabled ? r2.bucket : null,
      boards: sites.map((s) => `${s}/board`),
      buzzers: sites.map((s) => `${s}/buzz`),
    })
  })
  app.get('/api/history', hostOnly, async (_req, res) => {
    res.json(await store.load())
  })
  app.post('/api/history', hostOnly, async (req, res) => {
    if (!validHistoryPatch(req.body)) return res.status(400).json({ error: 'Invalid history payload.' })
    if (req.body.merge !== undefined) return res.json(await store.mergeAll(req.body.merge))
    res.json(await store.update(req.body.game, req.body.ids, { replace: Boolean(req.body.replace) }))
  })
  app.post('/api/history/reset', hostOnly, async (req, res) => {
    const game = req.body?.game ?? 'all'
    if (game !== 'all' && !HISTORY_GAMES.includes(game)) return res.status(400).json({ error: 'Invalid game key.' })
    res.json(await store.reset(game))
  })
  app.post('/api/judge', hostOnly, async (req, res) => {
    if (!validItems(req.body?.items)) return res.status(400).json({ ok: false, reason: 'bad-request' })
    res.json(await judge(req.body.items))
  })
  app.post('/api/words', hostOnly, async (req, res) => {
    if (!validWordRequest(req.body)) return res.status(400).json({ ok: false, reason: 'bad-request' })
    res.json(await makeWords(req.body))
  })
  app.get('/api/songs', hostOnly, (_req, res) => {
    res.json({ songs: songs.list(), cloudAudio: r2.enabled, r2Bucket: r2.enabled ? r2.bucket : null })
  })
  app.get('/api/songs/search', hostOnly, async (req, res) => {
    const q = String(req.query.q ?? '').trim()
    if (!q) return res.json({ songs: [] })
    try {
      res.json({ songs: await songs.searchItunes(q) })
    } catch {
      res.status(502).json({ error: 'Song search unavailable right now.' })
    }
  })
  app.get('/api/songs/lookup', hostOnly, async (req, res) => {
    try {
      res.json({ songs: await songs.lookupItunes(String(req.query.ids ?? '').split(',')) })
    } catch {
      res.status(502).json({ error: 'Song search unavailable right now.' })
    }
  })
  app.get('/api/songs/youtube', hostOnly, async (req, res) => {
    const info = await songs.lookupYoutube(req.query.url)
    if (!info) return res.status(400).json({ error: 'That is not a link to a YouTube video or playlist.' })
    res.json(info)
  })
  app.get('/api/songs/lyrics', hostOnly, async (req, res) => {
    const title = String(req.query.title ?? '').trim()
    const artist = String(req.query.artist ?? '').trim()
    if (!title) return res.status(400).json({ error: 'Song title is required.' })
    res.json(await songs.lookupLyrics({ title, artist }))
  })
  app.post('/api/songs/sync', hostOnly, async (req, res) => {
    const { id, title, artist = '' } = req.body ?? {}
    const track = /^itunes-(\d{4,15})$/.exec(id)?.[1]
    if (!track || typeof title !== 'string' || !title.trim() || typeof artist !== 'string') return res.status(400).json({ ok: false, reason: 'bad-request' })
    if (!apiKey && !cloudflare) return res.json({ ok: false, reason: 'no-key' })
    const [url, lyrics] = await Promise.all([songs.resolveItunesAudio(track), songs.lookupLyrics({ title, artist })])
    const clip = url && isSafeAppleAudioUrl(url) ? await (fetchImpl ?? fetch)(url).catch(() => null) : null
    const audio = clip?.ok ? await clip.arrayBuffer().catch(() => null) : null
    res.json(await syncClip({ audio, title, artist, lines: lyrics.timedLines }))
  })
  app.post('/api/songs/upload', hostOnly, express.raw({ type: '*/*', limit: '15mb' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Empty or invalid audio file.' })
    }
    if (r2.enabled) {
      const meta = parseUploadMeta({
        filename: req.get('x-song-filename') || 'song.mp3',
        mimeType: req.get('content-type') || 'audio/mpeg',
        title: req.get('x-song-title') || '',
        artist: req.get('x-song-artist') || '',
        startSec: req.get('x-song-start') || 0,
      })
      const token = `${Date.now().toString(36)}${randomBytes(4).toString('hex')}`
      const id = `r2-${token}-${meta.ext}`
      const r2Key = `${token}.${meta.ext}`
      const putRes = await r2.put(r2Key, req.body, meta.safeMime)
      if (!putRes.ok) return res.status(502).json({ error: 'Cloud audio upload failed.' })
      const song = {
        id,
        kind: 'file',
        source: 'r2',
        r2Key,
        title: meta.title,
        artist: meta.artist,
        year: '',
        category: 'My MP3s',
        hint: '',
        startSec: meta.startSec,
        continueStartSec: null,
        continueStopSec: null,
        beforeLine: '',
        blankLine: '',
        lyrics: [],
        audioUrl: `/api/song-audio/${id}`,
      }
      const saved = await store.saveSong(song)
      return res.status(201).json({ song: saved.song ?? song, persistent: true, cloud: saved.cloud })
    }
    const song = songs.addUpload({
      filename: req.get('x-song-filename') || 'song.mp3',
      mimeType: req.get('content-type') || 'audio/mpeg',
      buffer: req.body,
      title: req.get('x-song-title') || '',
      artist: req.get('x-song-artist') || '',
      startSec: req.get('x-song-start') || 0,
    })
    if (!song) return res.status(400).json({ error: 'Empty or invalid audio file.' })
    res.status(201).json({ song, persistent: false })
  })
  app.patch('/api/songs/upload/:id', hostOnly, (req, res) => {
    const song = songs.updateUpload(req.params.id, req.body)
    if (!song) return res.status(404).json({ error: 'Uploaded song not found.' })
    res.json({ song })
  })
  app.delete('/api/songs/upload/:id', hostOnly, (req, res) => {
    songs.removeUpload(req.params.id)
    res.json({ ok: true })
  })
  app.get('/api/saved-songs', hostOnly, async (_req, res) => {
    res.json(await store.loadSongs())
  })
  app.post('/api/saved-songs', hostOnly, async (req, res) => {
    if (!validSavedSong(req.body)) return res.status(400).json({ error: 'Invalid song.' })
    res.json(await store.saveSong(req.body))
  })
  app.delete('/api/saved-songs/:id', hostOnly, async (req, res) => {
    const r2Key = r2KeyFromId(req.params.id)
    if (r2Key && r2.enabled) await r2.remove(r2Key).catch(() => {})
    res.json(await store.deleteSong(req.params.id))
  })
  app.get('/api/song-audio/:id', async (req, res) => {
    const id = String(req.params.id)
    const r2Key = r2KeyFromId(id)
    if (r2Key) {
      if (!r2.enabled) return res.status(404).end()
      const out = await r2.get(r2Key, { range: req.headers.range })
      if (!out.ok) return res.status(out.status === 404 ? 404 : 502).end()
      res.set('Cache-Control', 'private, max-age=3600')
      res.set('Content-Type', out.contentType)
      res.set('Accept-Ranges', 'bytes')
      if (out.contentRange) res.set('Content-Range', out.contentRange)
      return res.status(out.status).send(out.buffer)
    }
    if (/^u\d+$/.test(id)) {
      const up = songs.getUpload(id)
      if (!up) return res.status(404).end()
      res.set('Cache-Control', 'no-store')
      res.set('Content-Type', up.mimeType)
      return res.send(up.buffer)
    }
    const itunesMatch = /^itunes-(\d{4,15})$/.exec(id)
    if (itunesMatch) {
      const previewUrl = await songs.resolveItunesAudio(itunesMatch[1])
      if (!previewUrl || !isSafeAppleAudioUrl(previewUrl)) return res.status(404).end()
      try {
        const upRes = await (fetchImpl ?? fetch)(previewUrl)
        if (!upRes.ok) return res.status(502).end()
        const arr = await upRes.arrayBuffer()
        res.set('Cache-Control', 'private, max-age=3600')
        res.set('Content-Type', upRes.headers?.get?.('content-type') || 'audio/mp4')
        return res.send(Buffer.from(arr))
      } catch {
        return res.status(502).end()
      }
    }
    const file = songs.filePath(id)
    if (!file) return res.status(404).end()
    res.set('Cache-Control', 'no-store')
    res.set('Content-Disposition', 'inline')
    res.sendFile(file)
  })
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  return { app, server, relay }
}
