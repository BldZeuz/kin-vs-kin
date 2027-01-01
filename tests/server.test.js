import { generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { createServer } from '../server/app.js'
import { createHistoryStore, parseFirebaseCredentials } from '../server/historyStore.js'
import { createR2Store, parseR2Config, r2KeyFromId, signR2Request } from '../server/r2Store.js'
import { autoPickLyrics, cleanLyricLines, createSongLibrary, isSafeAppleAudioUrl, parseTimedLyrics, parseYoutubeId } from '../server/songs.js'
import { createJudge, validItems } from '../server/judge.js'
import { buzzCodeFor, resolveHostCode } from '../server/hostCode.js'

const items = [{ question: 'Name a vehicle.', guess: 'hatchback', answers: ['Car', 'Boat'] }]
const reply = (content, status = 200) => ({ ok: status < 400, status, json: async () => ({ choices: [{ message: { content } }] }) })
const groq = (res) => createJudge({ apiKey: 'k', timeoutMs: 30, fetchImpl: vi.fn(res) })

describe('judge', () => {
  it('returns a match, and caches it', async () => {
    const fetchImpl = vi.fn(async () => reply('{"results":[{"item":0,"answer":0}]}'))
    const judge = createJudge({ apiKey: 'k', fetchImpl })
    expect(await judge(items)).toEqual({ ok: true, results: [0] })
    await judge(items)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
  it('returns null for no match or an impossible number', async () => {
    expect((await groq(async () => reply('{"results":[{"item":0,"answer":null}]}'))(items)).results).toEqual([null])
    expect((await groq(async () => reply('{"results":[{"item":0,"answer":9}]}'))(items)).results).toEqual([null])
  })
  it.each([[429, 'limit'], [401, 'bad-key'], [500, 'error']])('reports status %i as %s', async (status, reason) => {
    expect(await groq(async () => reply('', status))(items)).toEqual({ ok: false, reason })
  })
  it('handles broken output, timeouts and a missing key', async () => {
    expect((await groq(async () => reply('nope'))(items)).reason).toBe('error')
    const hang = (_u, { signal }) => new Promise((_r, no) => signal.addEventListener('abort', () => no(signal.reason)))
    expect((await groq(hang)(items)).reason).toBe('timeout')
    expect((await createJudge({})(items)).reason).toBe('no-key')
  })
  it('moves to a second Groq model at the limit, and lets the first one rest', async () => {
    const asked = []
    const fetchImpl = vi.fn(async (_u, { body }) => {
      asked.push(JSON.parse(body).model)
      return asked.at(-1).endsWith('-20b') ? { ...reply('', 429), headers: new Headers({ 'retry-after': '30' }) } : reply('{"results":[{"item":0,"answer":0}]}')
    })
    const judge = createJudge({ apiKey: 'k', fetchImpl, warn: () => {} })
    expect(await judge(items)).toEqual({ ok: true, results: [0] })
    expect(await judge([{ ...items[0], guess: 'sedan' }])).toEqual({ ok: true, results: [0] })
    expect(asked).toEqual(['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'openai/gpt-oss-120b'])
  })
  it('uses Cloudflare when Groq is used up, refused or missing', async () => {
    const cloudflare = { accountId: 'acc', token: 'cf' }
    const viaCloudflare = (status) => vi.fn(async (url) => (url.includes('groq') ? reply('', status) : reply('Here: {"results":[{"item":0,"answer":0}]}')))
    for (const [status, calls] of [[429, 3], [401, 2]]) {
      const fetchImpl = viaCloudflare(status)
      expect(await createJudge({ apiKey: 'k', cloudflare, fetchImpl, warn: () => {} })(items)).toEqual({ ok: true, results: [0] })
      expect(fetchImpl).toHaveBeenCalledTimes(calls)
      expect(fetchImpl.mock.calls.at(-1)[1].headers.authorization).toBe('Bearer cf')
    }
    expect((await createJudge({ cloudflare, fetchImpl: viaCloudflare(500) })(items)).ok).toBe(true)
    const none = await createJudge({ apiKey: 'k', cloudflare, fetchImpl: async () => reply('', 429), warn: () => {} })(items)
    expect(none).toEqual({ ok: false, reason: 'limit' })
  })
  it('validates input', () => {
    expect(validItems(items)).toBe(true)
    expect(validItems([{ ...items[0], guess: 'x'.repeat(81) }])).toBe(false)
    expect(validItems([])).toBe(false)
  })
})

describe('hosted online', () => {
  it('needs a long code, or makes one', () => {
    expect(() => resolveHostCode('short', true)).toThrow()
    expect(() => resolveHostCode('has spaces here', true)).toThrow()
    expect(resolveHostCode(' block-party-9 ', true)).toBe('BLOCK-PARTY-9')
    expect(resolveHostCode('', true)).toHaveLength(12)
  })
  it('never hands out the code, even to a local request', async () => {
    const app = createServer({ hostCode: 'GOOD22', hosted: true, publicUrl: 'https://x.onrender.com' })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${app.server.address().port}`
    const res = await fetch(`${base}/api/host-code`)
    expect(res.status).toBe(403)
    expect(await res.text()).not.toMatch(/GOOD22/)
    const info = await fetch(`${base}/api/info`, { headers: { 'x-host-code': 'GOOD22' } })
    expect((await info.json()).boards).toEqual(['https://x.onrender.com/board'])
    expect((await fetch(`${base}/healthz`)).status).toBe(200)
    app.relay.close()
    app.server.close()
  })
})

describe('screens', () => {
  let app, base
  beforeEach(async () => {
    app = createServer({ hostCode: 'GOOD22' })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    base = `127.0.0.1:${app.server.address().port}`
  })
  afterEach(() => { app.relay.close(); app.server.close() })
  const open = async (role) => {
    const ws = new WebSocket(`ws://${base}/sync?role=${role}`)
    ws.log = []
    ws.on('message', (m) => ws.log.push(JSON.parse(m)))
    await new Promise((r) => ws.once('open', r))
    return ws
  }
  const say = (ws, m) => ws.send(JSON.stringify(m))
  const hasState = (ws, v) => vi.waitFor(() => expect(ws.log.some((m) => m.state?.v === v)).toBe(true))

  it('relays host state, including to a board that joins late', async () => {
    const [host, board] = [await open('host'), await open('board')]
    say(host, { type: 'hello', code: 'GOOD22' })
    say(host, { type: 'state', state: { v: 1 } })
    await hasState(board, 1)
    await hasState(await open('board'), 1)
    await vi.waitFor(() => expect(host.log.at(-1)).toEqual({ type: 'boards', count: 2 }))
  })
  it('shows statistics from the host only, and does not count that page as a TV', async () => {
    const [host, page, board, fake] = [await open('host'), await open('stats'), await open('board'), await open('host')]
    say(host, { type: 'hello', code: 'GOOD22' })
    say(fake, { type: 'stats', stats: { rounds: 99 } })
    say(page, { type: 'stats', stats: { rounds: 98 } })
    say(board, { type: 'stats', stats: { rounds: 97 } })
    say(host, { type: 'stats', stats: { rounds: 3 } })
    await vi.waitFor(() => expect(page.log.at(-1)).toEqual({ type: 'stats', stats: { rounds: 3 } }))
    const late = await open('stats')
    await vi.waitFor(() => expect(late.log).toEqual([{ type: 'stats', stats: { rounds: 3 } }]))
    expect(page.log.map((m) => m.stats?.rounds ?? null)).toEqual([null, 3])
    expect(board.log.some((m) => m.type === 'stats')).toBe(false)
    expect(host.log.filter((m) => m.type === 'boards').at(-1).count).toBe(1)
  })
  it('ignores boards and hosts without the code', async () => {
    const [host, board, fake] = [await open('host'), await open('board'), await open('host')]
    say(board, { type: 'hello', code: 'GOOD22' })
    say(board, { type: 'state', state: { v: 66 } })
    say(fake, { type: 'state', state: { v: 67 } })
    const closed = new Promise((r) => fake.once('close', r))
    say(fake, { type: 'hello', code: 'WRONG' })
    expect(await closed).toBe(4003)
    say(host, { type: 'hello', code: 'GOOD22' })
    say(host, { type: 'state', state: { v: 2 } })
    await hasState(board, 2)
    expect(board.log.some((m) => m.state?.v > 60)).toBe(false)
  })
  it('passes buzzes on in order, only during a face-off', async () => {
    const code = buzzCodeFor('GOOD22')
    const [host, one, two] = [await open('host'), await open('buzzer'), await open('buzzer')]
    say(host, { type: 'hello', code: 'GOOD22' })
    const phase = (p) => say(host, { type: 'state', state: { v: p, classic: { phase: p } } })
    phase('intro')
    say(one, { type: 'join', code, family: 0 })
    say(two, { type: 'join', code, family: 1 })
    await vi.waitFor(() => expect(host.log.at(-1)).toEqual({ type: 'buzzers', counts: [1, 1] }))
    await hasState(two, 'intro')
    say(one, { type: 'buzz' }) // too early
    say(one, { type: 'state', state: { v: 99 } }) // not allowed
    phase('buzz')
    await hasState(two, 'buzz')
    say(two, { type: 'buzz' })
    const buzzes = () => host.log.filter((m) => m.type === 'buzz').map((m) => m.family)
    await vi.waitFor(() => expect(buzzes()).toEqual([1]))
    say(one, { type: 'buzz' })
    await vi.waitFor(() => expect(buzzes()).toEqual([1, 0]))
    expect(two.log.some((m) => m.state?.v === 99)).toBe(false)
    one.close()
    await vi.waitFor(() => expect(host.log.at(-1)).toEqual({ type: 'buzzers', counts: [0, 1] }))
  })
  it('supports a phone buzzer per player during Block Trivia clue_buzz only', async () => {
    const code = buzzCodeFor('GOOD22')
    const [host, p1, p3] = [await open('host'), await open('buzzer'), await open('buzzer')]
    say(host, { type: 'hello', code: 'GOOD22' })
    const jState = (phase) => say(host, {
      type: 'state',
      state: { v: phase, jeopardy: { phase, players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }] } },
    })
    jState('clue_read')
    say(p1, { type: 'join', code, family: 0 })
    say(p3, { type: 'join', code, family: 3 })
    await vi.waitFor(() => expect(host.log.at(-1)).toEqual({ type: 'buzzers', counts: [1, 0, 0, 1] }))
    say(p1, { type: 'buzz' }) // blocked during clue_read
    jState('clue_buzz')
    await hasState(p3, 'clue_buzz')
    say(p3, { type: 'buzz' })
    await vi.waitFor(() => expect(host.log.filter((m) => m.type === 'buzz').map((m) => m.family)).toEqual([3]))
  })
  it('gives each of 30 players a phone buzzer, and no more', async () => {
    const code = buzzCodeFor('GOOD22')
    const [host, phone, extra] = [await open('host'), await open('buzzer'), await open('buzzer')]
    say(host, { type: 'hello', code: 'GOOD22' })
    const players = Array.from({ length: 30 }, (_, i) => ({ name: `Guest ${i + 1}` }))
    say(host, { type: 'state', state: { v: 'big', tune: { phase: 'play', players } } })
    say(extra, { type: 'join', code, family: 30 }) // there is no player 31
    say(phone, { type: 'join', code, family: 29 })
    await hasState(phone, 'big')
    say(extra, { type: 'buzz' })
    say(phone, { type: 'buzz' })
    await vi.waitFor(() => expect(host.log.filter((m) => m.type === 'buzz').map((m) => m.family)).toEqual([29]))
    expect(host.log.findLast((m) => m.type === 'buzzers').counts).toEqual([...Array(29).fill(0), 1])
    expect(extra.log).toEqual([])
  })
  it('lets bingo phones act only as themselves', async () => {
    const code = buzzCodeFor('GOOD22')
    const [host, one, two, bad] = [await open('host'), await open('card'), await open('card'), await open('card')]
    say(host, { type: 'hello', code: 'GOOD22' })
    say(host, { type: 'state', state: { v: 'b', bingo: { phase: 'join' } } })
    const closed = new Promise((r) => bad.once('close', r))
    say(bad, { type: 'name', name: 'Too early' })
    say(bad, { type: 'hello', code: 'NOPE2', key: 'c'.repeat(32) })
    say(one, { type: 'hello', code, key: 'a'.repeat(32) })
    say(two, { type: 'hello', code, key: 'b'.repeat(32) })
    await hasState(one, 'b')
    await hasState(two, 'b')
    const [idOne, idTwo] = [one, two].map((ws) => ws.log.find((m) => m.type === 'joined').id)
    expect(idOne).not.toBe(idTwo)
    say(one, { type: 'name', name: 'Nene', id: idTwo }) // an id in the message is ignored
    say(two, { type: 'claim' })
    say(two, { type: 'state', state: { v: 99 } })
    const got = () => host.log.filter((m) => m.type.startsWith('bingo'))
    await vi.waitFor(() => expect(got()).toHaveLength(2))
    expect(got()).toContainEqual({ type: 'bingo-join', id: idOne, name: 'Nene' })
    expect(got()).toContainEqual({ type: 'bingo-claim', id: idTwo })
    await new Promise((r) => setTimeout(r, 320)) // one message each 300 ms
    say(one, { type: 'roll', id: idTwo, number: 7 })
    say(two, { type: 'change', id: idOne })
    await vi.waitFor(() => expect(got()).toHaveLength(4))
    expect(got()).toContainEqual({ type: 'bingo-roll', id: idOne })
    expect(got()).toContainEqual({ type: 'bingo-change', id: idTwo })
    expect(await closed).toBe(4003)
    expect(JSON.stringify(one.log)).not.toContain('b'.repeat(32))
  })
  it('turns away a phone with a wrong code, or one that never joined', async () => {
    const [host, phone] = [await open('host'), await open('buzzer')]
    say(host, { type: 'hello', code: 'GOOD22' })
    say(host, { type: 'state', state: { v: 1, classic: { phase: 'buzz' } } })
    const closed = new Promise((r) => phone.once('close', r))
    say(phone, { type: 'buzz' })
    say(phone, { type: 'join', code: 'GOOD22', family: 0 })
    expect(await closed).toBe(4003)
    expect(phone.log).toEqual([])
    expect(host.log.some((m) => m.type === 'buzz')).toBe(false)
  })
  it('keeps the same buzzer code after a restart', () => {
    expect(buzzCodeFor('GOOD22')).toMatch(/^[A-Z2-9]{5}$/)
    expect(buzzCodeFor('GOOD22')).toBe(buzzCodeFor('GOOD22'))
    expect(buzzCodeFor('GOOD22')).not.toBe(buzzCodeFor('GOOD23'))
  })
  it('replaces an older host window', async () => {
    const one = await open('host')
    say(one, { type: 'hello', code: 'GOOD22' })
    await vi.waitFor(() => expect(one.log[0]?.type).toBe('welcome'))
    const closed = new Promise((r) => one.once('close', r))
    say(await open('host'), { type: 'hello', code: 'GOOD22' })
    expect(await closed).toBe(4001)
  })
  it('guards host endpoints', async () => {
    expect((await fetch(`http://${base}/api/info`)).status).toBe(403)
    const judge = (code) => fetch(`http://${base}/api/judge`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-host-code': code }, body: JSON.stringify({ items }),
    })
    expect((await judge('NOPE')).status).toBe(403)
    expect(await (await judge('GOOD22')).json()).toEqual({ ok: false, reason: 'no-key' })
    expect(await (await fetch(`http://${base}/api/host-code`)).json()).toEqual({ code: 'GOOD22' })
  })
})

describe('custom sounds endpoint', () => {
  it('lists audio files case-insensitively, ignores non-audio, and serves them at /sounds', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'kvk-sounds-'))
    try {
      writeFileSync(path.join(dir, 'Strike.mp3'), 'fake-mp3')
      writeFileSync(path.join(dir, 'win.wav'), 'fake-wav')
      writeFileSync(path.join(dir, 'README.md'), 'ignore me')
      const app = createServer({ hostCode: 'GOOD22', soundsDir: dir })
      await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
      const base = `http://127.0.0.1:${app.server.address().port}`
      const res = await fetch(`${base}/api/sounds`)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({
        files: { strike: '/sounds/Strike.mp3', win: '/sounds/win.wav' },
      })
      const fileRes = await fetch(`${base}/sounds/Strike.mp3`)
      expect(fileRes.status).toBe(200)
      expect(await fileRes.text()).toBe('fake-mp3')
      app.relay.close()
      app.server.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('firebase history store & endpoints', () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  })
  const creds = { projectId: 'famfued', clientEmail: 'test@famfued.iam.gserviceaccount.com', privateKey }

  it('parses raw JSON, base64 JSON, separate env vars, and returns null when unset', () => {
    const raw = JSON.stringify({ project_id: 'famfued', client_email: 'a@b.c', private_key: 'LINE1\\nLINE2' })
    expect(parseFirebaseCredentials({})).toBe(null)
    expect(parseFirebaseCredentials({ FIREBASE_SERVICE_ACCOUNT: raw })).toEqual({
      projectId: 'famfued', clientEmail: 'a@b.c', privateKey: 'LINE1\nLINE2',
    })
    expect(parseFirebaseCredentials({ FIREBASE_SERVICE_ACCOUNT: Buffer.from(raw).toString('base64') })).toEqual({
      projectId: 'famfued', clientEmail: 'a@b.c', privateKey: 'LINE1\nLINE2',
    })
    expect(parseFirebaseCredentials({
      FIREBASE_CLIENT_EMAIL: 'x@y.z',
      FIREBASE_PRIVATE_KEY: 'K1\\nK2',
    })).toEqual({
      projectId: 'famfued', clientEmail: 'x@y.z', privateKey: 'K1\nK2',
    })
  })

  it('exchanges JWT, reads 404/200 docs, patches updates in recency order, and resets', async () => {
    let storedDoc = null
    const fetchImpl = vi.fn(async (url, opts = {}) => {
      if (url.startsWith('https://oauth2.googleapis.com/token')) {
        return { ok: true, status: 200, json: async () => ({ access_token: 'tok-123', expires_in: 3600 }) }
      }
      if (opts.method === 'PATCH') {
        storedDoc = JSON.parse(opts.body)
        return { ok: true, status: 200, json: async () => storedDoc }
      }
      if (!storedDoc) return { ok: false, status: 404, json: async () => ({}) }
      return { ok: true, status: 200, json: async () => storedDoc }
    })

    const store = createHistoryStore({ credentials: creds, fetchImpl })
    expect(store.enabled).toBe(true)
    expect(await store.load()).toEqual({
      cloud: true,
      projectId: 'famfued',
      history: { classic: [], quick: [], climb: [], jeopardyCats: [], jeopardyFinal: [], tuneClassic: [], tuneBid: [], tuneReverse: [], tuneContinue: [], tuneLyrics: [], henyo: [] },
    })

    await store.update('classic', ['m01', 'm02'])
    await store.update('classic', ['m01', 'm03'])
    const loaded = await store.load()
    expect(loaded.history.classic).toEqual(['m02', 'm01', 'm03'])

    await store.update('classic', ['m09'], { replace: true })
    expect((await store.load()).history.classic).toEqual(['m09'])

    await store.reset('classic')
    expect((await store.load()).history.classic).toEqual([])
    expect(fetchImpl.mock.calls.filter(([u]) => u.includes('oauth2.googleapis.com'))).toHaveLength(1)
  })

  it('guards /api/history routes with x-host-code and validates payloads', async () => {
    const app = createServer({ hostCode: 'GOOD22' })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${app.server.address().port}`
    expect((await fetch(`${base}/api/history`)).status).toBe(403)
    expect((await fetch(`${base}/api/history/reset`, { method: 'POST' })).status).toBe(403)

    const headers = { 'content-type': 'application/json', 'x-host-code': 'GOOD22' }
    const bad = await fetch(`${base}/api/history`, { method: 'POST', headers, body: JSON.stringify({ game: 'nope', ids: ['a'] }) })
    expect(bad.status).toBe(400)

    const ok = await fetch(`${base}/api/history`, { method: 'POST', headers, body: JSON.stringify({ game: 'jeopardyCats', ids: ['c01', 'c02'] }) })
    expect(ok.status).toBe(200)
    expect((await ok.json()).history.jeopardyCats).toEqual(['c01', 'c02'])

    const info = await (await fetch(`${base}/api/info`, { headers })).json()
    expect(info.cloudHistory).toBe(false)

    const reset = await fetch(`${base}/api/history/reset`, { method: 'POST', headers, body: JSON.stringify({ game: 'jeopardyCats' }) })
    expect((await reset.json()).history.jeopardyCats).toEqual([])
    app.relay.close()
    app.server.close()
  })
})

describe('custom songs library endpoint', () => {
  it('requires host code for /api/songs, parses Artist - Title + manifest, and streams opaque audio ids', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'kvk-songs-'))
    try {
      writeFileSync(path.join(dir, 'Eraserheads - Ang Huling El Bimbo.mp3'), 'fake-mp3-data')
      writeFileSync(path.join(dir, 'songs.json'), JSON.stringify({
        'Eraserheads - Ang Huling El Bimbo.mp3': { category: '90s OPM', startSec: 42 },
      }))
      const app = createServer({ hostCode: 'GOOD22', songsDir: dir })
      await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
      const base = `http://127.0.0.1:${app.server.address().port}`

      expect((await fetch(`${base}/api/songs`)).status).toBe(403)
      const list = await (await fetch(`${base}/api/songs`, { headers: { 'x-host-code': 'GOOD22' } })).json()
      expect(list.songs).toHaveLength(1)
      expect(list.songs[0]).toMatchObject({
        id: 'f0',
        title: 'Ang Huling El Bimbo',
        artist: 'Eraserheads',
        category: '90s OPM',
        startSec: 42,
        audioUrl: '/api/song-audio/f0',
      })

      const audio = await fetch(`${base}/api/song-audio/f0`)
      expect(audio.status).toBe(200)
      expect(await audio.text()).toBe('fake-mp3-data')
      expect((await fetch(`${base}/api/song-audio/nope`)).status).toBe(404)
      app.relay.close()
      app.server.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('parses YouTube URLs, enforces safe Apple audio hosts, searches iTunes, uploads audio, and saves playlists', async () => {
    expect(parseYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=42')).toBe('dQw4w9WgXcQ')
    expect(parseYoutubeId('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYoutubeId('not-a-url')).toBe(null)
    expect(isSafeAppleAudioUrl('https://audio-ssl.itunes.apple.com/itunes-assets/a.m4a')).toBe(true)
    expect(isSafeAppleAudioUrl('https://is1-ssl.mzstatic.com/a.m4a')).toBe(true)
    expect(isSafeAppleAudioUrl('http://audio-ssl.itunes.apple.com/a.m4a')).toBe(false)
    expect(isSafeAppleAudioUrl('https://evil.example.com/a.m4a')).toBe(false)

    const fetchImpl = vi.fn(async (url) => {
      if (url.startsWith('https://itunes.apple.com/search')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              { trackId: 123456, trackName: 'With a Smile', artistName: 'Eraserheads', primaryGenreName: 'OPM', releaseDate: '1994-01-01', collectionName: 'Circus', previewUrl: 'https://audio-ssl.itunes.apple.com/sample.m4a' },
              { trackId: 999999, trackName: 'Bad Host', artistName: 'Evil', previewUrl: 'https://evil.example.com/bad.m4a' },
            ],
          }),
        }
      }
      if (url === 'https://audio-ssl.itunes.apple.com/sample.m4a') {
        return { ok: true, status: 200, headers: new Headers({ 'content-type': 'audio/mp4' }), arrayBuffer: async () => Buffer.from('apple-bytes') }
      }
      if (url.startsWith('https://www.youtube.com/oembed')) {
        return { ok: true, status: 200, json: async () => ({ title: 'Huling El Bimbo', author_name: 'Eraserheads - Topic' }) }
      }
      return { ok: false, status: 404, json: async () => ({}) }
    })

    const app = createServer({ hostCode: 'GOOD22', fetchImpl })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${app.server.address().port}`
    const auth = { 'x-host-code': 'GOOD22' }

    // iTunes search requires auth and filters unsafe URLs
    expect((await fetch(`${base}/api/songs/search?q=eraserheads`)).status).toBe(403)
    const searched = await (await fetch(`${base}/api/songs/search?q=eraserheads`, { headers: auth })).json()
    expect(searched.songs).toHaveLength(1)
    expect(searched.songs[0]).toMatchObject({ id: 'itunes-123456', title: 'With a Smile', artist: 'Eraserheads', audioUrl: '/api/song-audio/itunes-123456' })

    // Proxied audio streams cleanly without leaking metadata
    const proxied = await fetch(`${base}/api/song-audio/itunes-123456`)
    expect(proxied.status).toBe(200)
    expect(await proxied.text()).toBe('apple-bytes')

    // YouTube oEmbed strips " - Topic"
    const yt = await (await fetch(`${base}/api/songs/youtube?url=${encodeURIComponent('https://youtu.be/dQw4w9WgXcQ')}`, { headers: auth })).json()
    expect(yt).toEqual({ youtubeId: 'dQw4w9WgXcQ', title: 'Huling El Bimbo', artist: 'Eraserheads', startSec: 0 })

    // Session upload + stream + delete
    const up = await fetch(`${base}/api/songs/upload`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'audio/mpeg', 'x-song-filename': encodeURIComponent('Ben&Ben - Leaves.mp3'), 'x-song-start': '12' },
      body: Buffer.from('upload-audio-bytes'),
    })
    expect(up.status).toBe(201)
    const { song } = await up.json()
    expect(song).toMatchObject({ id: 'u0', title: 'Leaves', artist: 'Ben&Ben', startSec: 12, audioUrl: '/api/song-audio/u0' })
    expect(await (await fetch(`${base}/api/song-audio/u0`)).text()).toBe('upload-audio-bytes')
    await fetch(`${base}/api/songs/upload/u0`, { method: 'DELETE', headers: auth })
    expect((await fetch(`${base}/api/song-audio/u0`)).status).toBe(404)

    // Saved songs CRUD (in-memory fallback when Firebase unset), preserving continue cut timestamps
    const saved = await fetch(`${base}/api/saved-songs`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'yt-dQw4w9WgXcQ',
        kind: 'youtube',
        youtubeId: 'dQw4w9WgXcQ',
        title: 'Saved YT',
        artist: 'Artist',
        continueStartSec: 42.3,
        continueStopSec: 49.7,
      }),
    })
    expect((await saved.json()).songs).toHaveLength(1)
    const listed = await (await fetch(`${base}/api/saved-songs`, { headers: auth })).json()
    expect(listed.songs[0]).toMatchObject({ title: 'Saved YT', continueStartSec: 42.3, continueStopSec: 49.7 })
    const afterDel = await (await fetch(`${base}/api/saved-songs/yt-dQw4w9WgXcQ`, { method: 'DELETE', headers: auth })).json()
    expect(afterDel.songs).toHaveLength(0)

    // Ensure createSongLibrary export works standalone too
    expect(createSongLibrary(null).list()).toEqual([])

    app.relay.close()
    app.server.close()
  })

  it('cleans lyrics, avoids title spoilers, fetches LRCLIB with search and lyrics.ovh fallback, and patches uploads', async () => {
    const cleaned = cleanLyricLines('[00:12.34] [Chorus]\n[00:13.00] Holding hands in the rain\n[00:15.00] Holding hands in the rain\n(Bridge)\nWalking down the empty street\nLooking at the bright stars tonight\nDancing under city lights tonight')
    expect(cleaned).toEqual([
      'Holding hands in the rain',
      'Walking down the empty street',
      'Looking at the bright stars tonight',
      'Dancing under city lights tonight',
    ])

    const picked = autoPickLyrics([
      'Neon Nights forever baby',
      'Walking down the quiet road alone',
      'Coffee cups on the wooden table',
      'Soft rain tapping on the window',
      'Waiting for the morning sun to rise',
    ], 'Neon Nights')
    expect(picked.lyrics.every((l) => !l.toLowerCase().includes('neon nights'))).toBe(true)
    expect(picked.lyrics).toHaveLength(4)
    expect(picked.beforeLine).toBeTruthy()
    expect(picked.blankLine).toBeTruthy()

    const fetchImpl = vi.fn(async (url) => {
      if (url.startsWith('https://lrclib.net/api/get') && url.includes('ExactHit')) {
        return { ok: true, status: 200, json: async () => ({ plainLyrics: 'First verse line here\nSecond verse line here\nThird verse line here' }) }
      }
      if (url.startsWith('https://lrclib.net/api/search') && url.includes('SearchHit')) {
        return { ok: true, status: 200, json: async () => ([{ plainLyrics: 'Plain only line\nPlain second line' }, { syncedLyrics: '[00:01.00] Alpha lyric line\n[00:03.00] Beta lyric line' }]) }
      }
      if (url.startsWith('https://api.lyrics.ovh/v1/')) {
        return { ok: true, status: 200, json: async () => ({ lyrics: 'Fallback line one here\nFallback line two here' }) }
      }
      return { ok: false, status: 404, json: async () => ({}) }
    })

    const app = createServer({ hostCode: 'GOOD22', fetchImpl })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${app.server.address().port}`
    const auth = { 'x-host-code': 'GOOD22' }

    expect((await fetch(`${base}/api/songs/lyrics?title=ExactHit`)).status).toBe(403)
    const r1 = await (await fetch(`${base}/api/songs/lyrics?title=ExactHit&artist=Band`, { headers: auth })).json()
    expect(r1).toMatchObject({ found: true, source: 'lrclib' })
    expect(r1.lines).toHaveLength(3)

    const r2 = await (await fetch(`${base}/api/songs/lyrics?title=SearchHit&artist=Band`, { headers: auth })).json()
    expect(r2).toMatchObject({ found: true, source: 'lrclib', synced: true })
    expect(r2.lines).toEqual(['Alpha lyric line', 'Beta lyric line'])
    expect(r2.timedLines).toEqual([
      { text: 'Alpha lyric line', timeSec: 1 },
      { text: 'Beta lyric line', timeSec: 3 },
    ])
    expect(r2.continueStartSec).toBe(0)
    expect(r2.continueStopSec).toBe(2.9)

    const timed = parseTimedLyrics('[00:10.50] [Verse 1]\n[00:12.00] First line here\n[00:16.40] Second line here\n[00:20.90] Third line here')
    expect(timed).toEqual([
      { text: 'First line here', timeSec: 12 },
      { text: 'Second line here', timeSec: 16.4 },
      { text: 'Third line here', timeSec: 20.9 },
    ])
    const timedPick = autoPickLyrics(timed, 'Song')
    expect(timedPick.beforeLine).toBe('First line here')
    expect(timedPick.blankLine).toBe('Second line here')
    expect(timedPick.continueStartSec).toBe(9.5)
    expect(timedPick.continueStopSec).toBe(16.3)

    const r3 = await (await fetch(`${base}/api/songs/lyrics?title=OnlyFallback&artist=Singer`, { headers: auth })).json()
    expect(r3).toMatchObject({ found: true, source: 'lyrics.ovh', synced: false, continueStartSec: null, continueStopSec: null })
    expect(r3.lines).toEqual(['Fallback line one here', 'Fallback line two here'])

    // PATCH upload with fetched lyrics and cut timestamps
    const up = await (await fetch(`${base}/api/songs/upload`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'audio/mpeg', 'x-song-filename': encodeURIComponent('Band - ExactHit.mp3') },
      body: Buffer.from('mp3-data'),
    })).json()
    const patched = await fetch(`${base}/api/songs/upload/${up.song.id}`, {
      method: 'PATCH',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({
        beforeLine: 'First verse line here',
        blankLine: 'Second verse line here',
        lyrics: r1.lyrics,
        continueStartSec: 12.2,
        continueStopSec: 18.8,
      }),
    })
    expect(patched.status).toBe(200)
    expect((await patched.json()).song).toMatchObject({
      beforeLine: 'First verse line here',
      blankLine: 'Second verse line here',
      continueStartSec: 12.2,
      continueStopSec: 18.8,
    })

    app.relay.close()
    app.server.close()
  })
})

describe('cloudflare r2 audio store & routes', () => {
  const r2Config = {
    accountId: 'acc123456',
    accessKeyId: 'KEYID',
    secretAccessKey: 'SECRETKEY',
    bucket: 'block-party-songs',
  }

  it('parses env config, validates opaque r2 ids, and generates AWS SigV4 headers', () => {
    expect(parseR2Config({})).toBe(null)
    expect(parseR2Config({
      R2_ACCOUNT_ID: 'acc123456',
      R2_ACCESS_KEY_ID: 'KEYID',
      R2_SECRET_ACCESS_KEY: 'SECRETKEY',
    })).toEqual(r2Config)
    expect(r2KeyFromId('r2-abc123def456-mp3')).toBe('abc123def456.mp3')
    expect(r2KeyFromId('r2-../evil-mp3')).toBe(null)
    expect(r2KeyFromId('f0')).toBe(null)

    const signed = signR2Request({
      method: 'PUT',
      url: 'https://acc123456.r2.cloudflarestorage.com/block-party-songs/abc123def456.mp3',
      headers: { 'content-type': 'audio/mpeg' },
      payloadHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      accessKeyId: 'KEYID',
      secretAccessKey: 'SECRETKEY',
      now: new Date('2026-12-22T00:00:00.000Z'),
    })
    expect(signed['x-amz-date']).toBe('20261222T000000Z')
    expect(signed['content-type']).toBe('audio/mpeg')
    expect(signed.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=KEYID\/20261222\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/)
  })

  it('uploads to R2, saves metadata, streams 200/206 Range audio, and deletes from R2', async () => {
    const objects = new Map()
    const fetchImpl = vi.fn(async (url, opts = {}) => {
      if (opts.method === 'PUT') {
        objects.set(url, { body: Buffer.from(opts.body), contentType: opts.headers['content-type'] })
        return { ok: true, status: 200 }
      }
      if (opts.method === 'DELETE') {
        objects.delete(url)
        return { ok: true, status: 204 }
      }
      const item = objects.get(url)
      if (!item) return { ok: false, status: 404 }
      const range = opts.headers?.range
      if (range === 'bytes=0-3') {
        const slice = item.body.subarray(0, 4)
        return {
          ok: true,
          status: 206,
          headers: new Headers({ 'content-type': item.contentType, 'content-range': `bytes 0-3/${item.body.length}` }),
          arrayBuffer: async () => slice,
        }
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': item.contentType }),
        arrayBuffer: async () => item.body,
      }
    })

    // Direct store smoke test
    const direct = createR2Store({ config: r2Config, fetchImpl })
    expect(direct.enabled).toBe(true)
    expect((await direct.put('bad/key.mp3', Buffer.from('x'))).ok).toBe(false)

    const app = createServer({ hostCode: 'GOOD22', r2Config, fetchImpl })
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${app.server.address().port}`
    const auth = { 'x-host-code': 'GOOD22' }

    const info = await (await fetch(`${base}/api/info`, { headers: auth })).json()
    expect(info.cloudAudio).toBe(true)
    expect(info.r2Bucket).toBe('block-party-songs')

    const songsList = await (await fetch(`${base}/api/songs`, { headers: auth })).json()
    expect(songsList.cloudAudio).toBe(true)

    const upRes = await fetch(`${base}/api/songs/upload`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'audio/mpeg', 'x-song-filename': encodeURIComponent('Eraserheads - Magasin.mp3'), 'x-song-start': '5' },
      body: Buffer.from('r2-mp3-payload'),
    })
    expect(upRes.status).toBe(201)
    const up = await upRes.json()
    expect(up.persistent).toBe(true)
    expect(up.song).toMatchObject({ source: 'r2', title: 'Magasin', artist: 'Eraserheads', startSec: 5 })
    expect(up.song.id).toMatch(/^r2-[a-z0-9]+-mp3$/)
    expect(objects.size).toBe(1)

    const saved = await (await fetch(`${base}/api/saved-songs`, { headers: auth })).json()
    expect(saved.songs.some((s) => s.id === up.song.id)).toBe(true)

    const full = await fetch(`${base}${up.song.audioUrl}`)
    expect(full.status).toBe(200)
    expect(full.headers.get('accept-ranges')).toBe('bytes')
    expect(await full.text()).toBe('r2-mp3-payload')

    const partial = await fetch(`${base}${up.song.audioUrl}`, { headers: { range: 'bytes=0-3' } })
    expect(partial.status).toBe(206)
    expect(partial.headers.get('content-range')).toBe('bytes 0-3/14')
    expect(await partial.text()).toBe('r2-m')

    await fetch(`${base}/api/saved-songs/${up.song.id}`, { method: 'DELETE', headers: auth })
    expect(objects.size).toBe(0)
    expect((await fetch(`${base}${up.song.audioUrl}`)).status).toBe(404)

    app.relay.close()
    app.server.close()
  })
})
