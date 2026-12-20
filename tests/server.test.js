import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { createServer } from '../server/app.js'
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
  it('supports up to 4 phone buzzers during Block Trivia clue_buzz only', async () => {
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
