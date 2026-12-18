import { useEffect, useState } from 'react'
import { connect } from './socket.js'

// The TV side: receives public state, sends nothing.
export function useBoardSync() {
  const [sync, setSync] = useState({ view: null, online: false, hostOnline: false, at: 0 })
  useEffect(() => {
    const socket = connect('board', {
      onMessage: (m) => m.type === 'state' && setSync({
        view: m.state, online: true, hostOnline: m.hostOnline, at: performance.now() - m.age,
      }),
      onClose: () => setSync((s) => ({ ...s, online: false })),
    })
    return socket.close
  }, [])
  return sync
}
