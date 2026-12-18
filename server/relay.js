// Passes the host's public game state to every TV. Boards can only listen.
import { WebSocketServer, WebSocket } from 'ws'
import { sameCode } from './hostCode.js'

const send = (ws, msg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg))

export function createRelay(server, { hostCode, now = Date.now }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 })
  const boards = new Set()
  let host = null
  let last = null

  const tellHost = () => host && send(host, { type: 'boards', count: boards.size })
  const stateMessage = () => ({ type: 'state', state: last?.state ?? null, age: last ? now() - last.at : 0, hostOnline: Boolean(host) })
  const tellBoards = () => boards.forEach((b) => send(b, stateMessage()))

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x')
    if (url.pathname !== '/sync') return
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => {})
      ws.alive = true
      ws.on('pong', () => { ws.alive = true })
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
          tellHost()
          tellBoards()
        } else if (msg.type === 'state' && ws === host) {
          last = { state: msg.state, at: now() }
          tellBoards()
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
