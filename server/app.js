import express from 'express'
import { existsSync, readdirSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { createJudge, validItems } from './judge.js'
import { createHistoryStore, HISTORY_GAMES, validHistoryPatch } from './historyStore.js'
import { createRelay } from './relay.js'
import { createSongLibrary } from './songs.js'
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

export function createServer({ hostCode, hosted = false, publicUrl, apiKey, model, fetchImpl, timeoutMs, soundsDir, songsDir, songLibrary, firebaseCredentials, historyStore }) {
  const app = express()
  const server = http.createServer(app)
  const buzzCode = buzzCodeFor(hostCode)
  const judge = createJudge({ apiKey, model, fetchImpl, timeoutMs })
  const store = historyStore ?? createHistoryStore({ credentials: firebaseCredentials, fetchImpl })
  const songs = songLibrary ?? createSongLibrary(songsDir)
  const relay = createRelay(server, { hostCode, buzzCode })
  app.disable('x-powered-by')
  app.use(express.json({ limit: '20kb' }))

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
      hosted,
      buzzCode,
      cloudHistory: store.enabled,
      firebaseProject: store.enabled ? store.projectId : null,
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
  app.get('/api/songs', hostOnly, (_req, res) => {
    res.json({ songs: songs.list() })
  })
  app.get('/api/song-audio/:id', (req, res) => {
    const file = songs.filePath(req.params.id)
    if (!file) return res.status(404).end()
    res.set('Cache-Control', 'no-store')
    res.set('Content-Disposition', 'inline')
    res.sendFile(file)
  })
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  return { app, server, relay }
}
