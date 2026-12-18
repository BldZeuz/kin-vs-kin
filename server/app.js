import express from 'express'
import http from 'node:http'
import os from 'node:os'
import { createJudge, validItems } from './judge.js'
import { createRelay } from './relay.js'
import { buzzCodeFor, sameCode } from './hostCode.js'

const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const LOCAL_NAME = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

export const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map((n) => n.address)

export function createServer({ hostCode, hosted = false, publicUrl, apiKey, model, fetchImpl, timeoutMs }) {
  const app = express()
  const server = http.createServer(app)
  const buzzCode = buzzCodeFor(hostCode)
  const judge = createJudge({ apiKey, model, fetchImpl, timeoutMs })
  const relay = createRelay(server, { hostCode, buzzCode })
  app.disable('x-powered-by')
  app.use(express.json({ limit: '20kb' }))

  app.get('/healthz', (_req, res) => res.send('ok'))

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
    res.json({ ai: Boolean(apiKey), hosted, buzzCode, boards: sites.map((s) => `${s}/board`), buzzers: sites.map((s) => `${s}/buzz`) })
  })
  app.post('/api/judge', hostOnly, async (req, res) => {
    if (!validItems(req.body?.items)) return res.status(400).json({ ok: false, reason: 'bad-request' })
    res.json(await judge(req.body.items))
  })
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  return { app, server, relay }
}
