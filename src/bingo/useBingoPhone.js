import { useCallback, useEffect, useRef, useState } from 'react'
import { connect } from '../sync/socket.js'

const KEY = 'kvk-bingo-key'
const CODE = 'kvk-bingo-code'
const MARKS = 'kvk-bingo-marks'
const store = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode: lasts until the page closes */ } },
}

// Stays on this phone, so closing the page or losing signal keeps the same card.
function phoneKey() {
  const saved = store.get(KEY)
  if (/^[a-f0-9]{32}$/.test(saved ?? '')) return saved
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  store.set(KEY, key)
  return key
}

export function useBingoPhone() {
  // The part after # never leaves the phone, so the code stays out of server logs.
  const [code, setCode] = useState(() => window.location.hash.slice(1).toUpperCase() || store.get(CODE) || '')
  const [key] = useState(phoneKey)
  const [wrong, setWrong] = useState(false)
  const [sync, setSync] = useState({ id: null, view: null, hostOnline: false })
  const socket = useRef(null)
  useEffect(() => {
    if (!code) return
    const link = connect('card', {
      onOpen: (ws) => ws.send(JSON.stringify({ type: 'hello', code, key })),
      onMessage: (m) => {
        if (m.type === 'joined') { store.set(CODE, code); setSync((s) => ({ ...s, id: m.id })) }
        if (m.type === 'state') setSync((s) => ({ ...s, view: m.state, hostOnline: m.hostOnline }))
      },
      onClose: (refused) => {
        setSync((s) => ({ ...s, id: null }))
        if (refused) { setWrong(true); setCode('') }
      },
    })
    socket.current = link
    return () => link.close()
  }, [code, key])
  const enter = (c) => { setWrong(false); setCode(c) }
  const say = useCallback((msg) => socket.current?.send(msg), [])
  return { ...sync, code, wrong, enter, say }
}

// Taps belong to one round of one seed and are forgotten after it.
export function useMarks(round) {
  const [saved, setSaved] = useState(() => { try { return JSON.parse(store.get(MARKS)) ?? {} } catch { return {} } })
  const marks = saved.round === round ? saved.marks : []
  const toggle = (n) => {
    const next = { round, marks: marks.includes(n) ? marks.filter((x) => x !== n) : [...marks, n] }
    store.set(MARKS, JSON.stringify(next))
    setSaved(next)
  }
  return [marks, toggle]
}
