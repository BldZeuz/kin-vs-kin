// Passes the host's public game state to every TV and phone buzzer.
// Boards can only listen; a buzzer can only say "buzz" for its family or player;
// a bingo phone can only give its name, ask for other cards, roll and call bingo for itself.
import { createHash } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { MAX_PLAYERS } from '../src/game/limits.js'
import { sameCode } from './hostCode.js'

const send = (ws, msg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg))

export function createRelay(server, { hostCode, buzzCode, now = Date.now }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
  const boards = new Set()
  const buzzers = new Map() // socket -> family or player number, or null while choosing
  const cards = new Map() // bingo phone socket -> its player id
  const statsPages = new Set()
  let host = null
  let last = null
  let stats = null // the host's bingo statistics, for /statistics

  const tellHost = () => host && send(host, { type: 'boards', count: boards.size })
  const stateMessage = () => ({ type: 'state', state: last?.state ?? null, age: last ? now() - last.at : 0, hostOnline: Boolean(host) })
  const tellBoards = () => [...boards, ...buzzers.keys(), ...cards.keys()].forEach((b) => send(b, stateMessage()))
  const tellBuzzers = () => {
    if (!host) return
    const slots = last?.state?.jeopardy?.players?.length || last?.state?.tune?.players?.length || 2
    send(host, {
      type: 'buzzers',
      counts: Array.from({ length: slots }, (_, f) => [...buzzers.values()].filter((x) => x === f).length),
    })
  }

  function addBuzzer(ws) {
    ws.on('message', (raw) => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      const validSlot = msg?.family === null || (Number.isInteger(msg?.family) && msg.family >= 0 && msg.family < MAX_PLAYERS)
      if (msg?.type === 'join' && validSlot) {
        if (!sameCode(msg.code, buzzCode)) return void setTimeout(() => ws.close(4003, 'wrong code'), 500)
        buzzers.set(ws, msg.family)
        send(ws, { type: 'joined' })
        send(ws, stateMessage())
        tellBuzzers()
      } else if (msg?.type === 'buzz' && (buzzers.get(ws) ?? null) !== null) {
        const canClassic = last?.state?.classic?.phase === 'buzz'
        const canJeopardy = last?.state?.jeopardy?.phase === 'clue_buzz'
        const canTune = last?.state?.tune?.phase === 'play'
        if (canClassic || canJeopardy || canTune) {
          // Passed on in order of arrival. The host's game takes the first and ignores the rest.
          if (host) send(host, { type: 'buzz', family: buzzers.get(ws) })
        }
      }
    })
    ws.on('close', () => { if (buzzers.delete(ws)) tellBuzzers() })
  }

  // Each phone keeps a secret key. Everyone can see player ids, but only the phone
  // with the key behind an id can act as that player.
  function addCardPhone(ws) {
    let lastSaid = 0
    ws.on('message', (raw) => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      if (msg?.type === 'hello' && typeof msg.key === 'string' && /^[a-f0-9]{32}$/.test(msg.key)) {
        if (!sameCode(msg.code, buzzCode)) return void setTimeout(() => ws.close(4003, 'wrong code'), 500)
        const id = createHash('sha256').update(msg.key).digest('hex').slice(0, 12)
        cards.set(ws, id)
        send(ws, { type: 'joined', id })
        return send(ws, stateMessage())
      }
      const id = cards.get(ws)
      if (!id || !host || !last?.state?.bingo || !['name', 'claim', 'roll', 'change'].includes(msg?.type)) return
      if (now() - lastSaid < 300) return
      lastSaid = now()
      if (msg.type !== 'name') send(host, { type: `bingo-${msg.type}`, id })
      else if (typeof msg.name === 'string' && msg.name.trim()) send(host, { type: 'bingo-join', id, name: msg.name.slice(0, 40) })
    })
    ws.on('close', () => cards.delete(ws))
  }

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x')
    if (url.pathname !== '/sync') return
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => {})
      ws.alive = true
      ws.on('pong', () => { ws.alive = true })
      if (url.searchParams.get('role') === 'buzzer') return addBuzzer(ws)
      if (url.searchParams.get('role') === 'card') return addCardPhone(ws)
      if (url.searchParams.get('role') === 'stats') {
        statsPages.add(ws)
        send(ws, { type: 'stats', stats })
        return void ws.on('close', () => statsPages.delete(ws))
      }
      if (url.searchParams.get('role') !== 'host') {
        boards.add(ws)
        send(ws, stateMessage())
        tellHost()
        ws.on('close', () => { boards.delete(ws); tellHost() })
        return
      }
      // The code travels in the first message, not the address.
      ws.on('message', (raw) => {
        let msg
        try { msg = JSON.parse(raw) } catch { return }
        if (msg.type === 'hello') {
          if (!sameCode(msg.code, hostCode)) return void setTimeout(() => ws.close(4003, 'wrong code'), 500)
          if (host && host !== ws) host.close(4001, 'replaced')
          host = ws
          send(ws, { type: 'welcome' })
          tellBuzzers()
          tellHost()
          tellBoards()
        } else if (msg.type === 'state' && ws === host) {
          last = { state: msg.state, at: now() }
          tellBoards()
        } else if (msg.type === 'stats' && ws === host) {
          stats = msg.stats ?? null
          statsPages.forEach((page) => send(page, { type: 'stats', stats }))
        }
      })
      ws.on('close', () => {
        if (ws !== host) return
        host = null
        tellBoards()
      })
    })
  })
  // Drops screens that vanished without saying goodbye, so the TV count stays true.
  const heartbeat = setInterval(() => wss.clients.forEach((ws) => {
    if (!ws.alive) return ws.terminate()
    ws.alive = false
    ws.ping()
  }), 30000)
  heartbeat.unref()
  return { close: () => { clearInterval(heartbeat); wss.clients.forEach((c) => c.terminate()); wss.close() } }
}
