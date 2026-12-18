import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { createServer } from '../server/app.js'
import { createJudge, validItems } from '../server/judge.js'
import { resolveHostCode } from '../server/hostCode.js'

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
