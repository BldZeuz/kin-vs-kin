import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { updateSaved } from '../game/bingo.js'
import { bingoStats, recordRound } from '../game/bingoStats.js'
import { initialState, reduce } from '../game/engine.js'
import { loadRounds, saveRounds } from '../host/bingoRounds.js'
import { connect } from './socket.js'
import { publicState } from './publicState.js'

const SAVE = 'kvk-game'

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE))
    if (!saved?.fx) return initialState()
    // A refresh pauses the clock and leaves at least a second on it.
    const s = { ...reduce(saved, { type: 'PAUSE', now: Date.now() }) }
    for (const key of ['classic', 'quick', 'millionaire', 'jeopardy', 'tune', 'henyo']) {
      if (s[key]?.clock) s[key] = { ...s[key], clock: { ...s[key].clock, left: Math.max(1000, s[key].clock.left) } }
      if (s[key]?.phoneClock) s[key] = { ...s[key], phoneClock: { ...s[key].phoneClock, left: Math.max(1000, s[key].phoneClock.left) } }
    }
    if (s.bingo) s.bingo = updateSaved(s.bingo)
    return s
  } catch {
    return initialState()
  }
}

export function useGame() {
  const [state, send] = useReducer(reduce, undefined, load)
  useEffect(() => { localStorage.setItem(SAVE, JSON.stringify(state)) }, [state])
  const dispatch = useCallback((action) => send({ ...action, now: Date.now() }), [])
  return [state, dispatch]
}

// Finds the host code: automatic on the computer running the game.
export function useHostCode() {
  const [code, setCode] = useState(null)
  const [needed, setNeeded] = useState(false)
  const save = useCallback((c) => {
    if (c) sessionStorage.setItem('kvk-code', c)
    else sessionStorage.removeItem('kvk-code')
    setCode(c)
    setNeeded(!c)
  }, [])
  useEffect(() => {
    fetch('/api/host-code')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r) => save(r.code))
      .catch(() => save(sessionStorage.getItem('kvk-code')))
  }, [save])
  return { code, needed, save }
}

export function useHostSync(state, code, onWrongCode, dispatch) {
  const [status, setStatus] = useState({ online: false, boards: 0, buzzers: [0, 0], replaced: false })
  const socket = useRef(null)
  const latest = useRef(state)
  useEffect(() => { latest.current = state }, [state])

  useEffect(() => {
    if (!code) return
    const push = () => socket.current.send({ type: 'state', state: publicState(latest.current, Date.now()) })
    const pushStats = () => socket.current.send({ type: 'stats', stats: bingoStats(loadRounds(), latest.current.bingo) })
    socket.current = connect('host', {
      onOpen: (ws) => ws.send(JSON.stringify({ type: 'hello', code })),
      onMessage: (m) => {
        if (m.type === 'welcome') { setStatus((s) => ({ ...s, online: true })); push(); pushStats() }
        if (m.type === 'buzz') {
          if (latest.current.screen === 'jeopardy') dispatch({ type: 'J_BUZZ', player: m.family })
          else if (latest.current.screen === 'tune') dispatch({ type: 'T_BUZZ', player: m.family })
          else dispatch({ type: 'BUZZ', family: m.family })
        }
        if (m.type === 'bingo-join') dispatch({ type: 'B_JOIN', id: m.id, name: m.name })
        if (m.type === 'bingo-claim') dispatch({ type: 'B_CLAIM', id: m.id })
        if (m.type === 'bingo-roll') dispatch({ type: 'B_ROLL', id: m.id, pick: crypto.getRandomValues(new Uint32Array(1))[0] })
        if (m.type === 'bingo-change') dispatch({ type: 'B_CHANGE', id: m.id })
        if (m.type === 'buzzers') setStatus((s) => ({ ...s, buzzers: m.counts }))
        if (m.type === 'boards') setStatus((s) => ({ ...s, boards: m.count }))
      },
      onClose: (refused) => {
        setStatus((s) => ({ ...s, online: false, replaced: refused === 'replaced' }))
        if (refused === 'wrong code') onWrongCode()
      },
    })
    // Keeps a free Render service awake while a game is being hosted.
    const awake = setInterval(() => socket.current.send({ type: 'ping' }), 60000)
    return () => { clearInterval(awake); socket.current.close() }
  }, [code, onWrongCode, dispatch])

  useEffect(() => {
    socket.current?.send({ type: 'state', state: publicState(state, Date.now()) })
  }, [state])
  // Keeps the statistics page up to date while bingo is played.
  const { bingo } = state
  useEffect(() => {
    const before = loadRounds()
    const rounds = bingo ? recordRound(before, bingo, Date.now()) : before
    if (rounds !== before) saveRounds(rounds)
    socket.current?.send({ type: 'stats', stats: bingoStats(rounds, bingo) })
  }, [bingo])
  return status
}
