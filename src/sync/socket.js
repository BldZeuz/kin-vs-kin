const address = (role) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/sync?role=${role}`

// A socket that reconnects by itself unless the server refused it (4xxx codes).
export function connect(role, { onOpen, onMessage, onClose }) {
  let ws = null
  let timer = null
  let done = false
  const open = () => {
    ws = new WebSocket(address(role))
    ws.onopen = () => onOpen?.(ws)
    ws.onmessage = (e) => onMessage(JSON.parse(e.data))
    ws.onclose = (e) => {
      if (done) return
      const refused = e.code >= 4000
      onClose?.(refused ? e.reason : null)
      if (!refused) timer = setTimeout(open, 1000)
    }
  }
  open()
  return {
    send: (msg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg)),
    close: () => { done = true; clearTimeout(timer); ws.close() },
  }
}
