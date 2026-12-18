import { useCallback, useEffect, useRef, useState } from 'react'
import { connect } from '../sync/socket.js'

const SAVE = 'kvk-buzz'
const START = { joined: false, view: null, hostOnline: false }

const load = () => {
  // The part after # never leaves the phone, so the code stays out of server logs.
  const code = window.location.hash.slice(1).toUpperCase()
  let saved = null
  try { saved = JSON.parse(sessionStorage.getItem(SAVE)) } catch { /* start fresh */ }
  if (code && code !== saved?.code) return { code, family: null }
  return saved ?? { code: '', family: null }
}

export function useBuzzer() {
  const [me, setMe] = useState(load)
  const [wrong, setWrong] = useState(false)
  const [sync, setSync] = useState(START)
  const socket = useRef(null)
  const { code, family } = me

  useEffect(() => { sessionStorage.setItem(SAVE, JSON.stringify(me)) }, [me])
  const chosen = useRef(family)
  useEffect(() => {
    chosen.current = family
    socket.current?.send({ type: 'join', code, family })
  }, [code, family])
  useEffect(() => {
    if (!code) return
    const link = connect('buzzer', {
      onOpen: (ws) => ws.send(JSON.stringify({ type: 'join', code, family: chosen.current })),
      onMessage: (m) => {
        if (m.type === 'joined') setSync((s) => ({ ...s, joined: true }))
        if (m.type === 'state') setSync((s) => ({ ...s, view: m.state, hostOnline: m.hostOnline }))
      },
      onClose: (refused) => {
        setSync(START)
        if (refused) { setWrong(true); setMe({ code: '', family: null }) }
      },
    })
    socket.current = link
    return () => { link.close(); setSync(START) }
  }, [code])

  const buzz = useCallback(() => socket.current?.send({ type: 'buzz' }), [])
  const enter = (c) => { setWrong(false); setMe({ code: c, family: null }) }
  const choose = (f) => setMe((m) => ({ ...m, family: f }))
  return { ...sync, code, family, wrong, buzz, enter, choose }
}

// Stops the phone from dimming. Browsers allow this only on https pages.
export function useStayAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock = null
    let done = false
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then((l) => { lock = l; if (done) l.release() }).catch(() => {})
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { done = true; lock?.release(); document.removeEventListener('visibilitychange', ask) }
  }, [on])
}
