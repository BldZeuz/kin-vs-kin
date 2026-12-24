// Unified played-question history helper for the host console.
// Writes immediately to localStorage for offline speed and syncs to the server's
// Firebase Firestore history store (famfued) whenever a host code is active.
import { pick } from '../data/pick.js'

const STORAGE_KEYS = {
  classic: 'kvk-used-main',
  quick: 'kvk-used-quick',
  climb: 'kvk-used-climb',
  jeopardyCats: 'kvk-used-jeopardy-cats',
  jeopardyFinal: 'kvk-used-jeopardy-final',
  tuneClassic: 'kvk-used-tune-classic',
  tuneBid: 'kvk-used-tune-bid',
  tuneReverse: 'kvk-used-tune-reverse',
  tuneContinue: 'kvk-used-tune-continue',
  tuneLyrics: 'kvk-used-tune-lyrics',
  henyo: 'kvk-used-henyo',
}

export const HISTORY_KEYS = Object.keys(STORAGE_KEYS)

// Games whose list here matches the cloud. For these the cloud wins on the next
// visit, so a reset on one device is not undone by another device's old list.
const SYNCED_KEY = 'kvk-history-synced'
const readSynced = () => {
  try { return new Set(JSON.parse(localStorage.getItem(SYNCED_KEY)) ?? []) } catch { return new Set() }
}
const setSynced = (game, synced) => {
  const next = readSynced()
  if (synced) next.add(game)
  else next.delete(game)
  try { localStorage.setItem(SYNCED_KEY, JSON.stringify([...next])) } catch { /* ignore storage errors */ }
}
const changes = {} // game -> how many times it changed, to spot answers that are out of date
const changed = (game) => {
  setSynced(game, false)
  changes[game] = (changes[game] ?? 0) + 1
  return changes[game]
}

let activeHostCode = null
const listeners = new Set()

export const setHistoryHostCode = (code) => {
  activeHostCode = code || null
}

export const subscribeHistory = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const notify = () => listeners.forEach((fn) => fn())

const dedupeOrder = (list) => {
  const out = []
  const seen = new Set()
  for (const item of Array.isArray(list) ? list : []) {
    if (typeof item !== 'string' || !item.trim()) continue
    const id = item.trim()
    if (seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

const mergeOrdered = (base, extra) => {
  const cleanExtra = dedupeOrder(extra)
  const extraSet = new Set(cleanExtra)
  return [...dedupeOrder(base).filter((x) => !extraSet.has(x)), ...cleanExtra]
}

export function getUsed(game) {
  const key = STORAGE_KEYS[game]
  if (!key) return []
  try {
    const raw = JSON.parse(localStorage.getItem(key))
    return Array.isArray(raw) ? dedupeOrder(raw) : []
  } catch {
    return []
  }
}

export function setUsedLocal(game, ids) {
  const key = STORAGE_KEYS[game]
  if (!key) return
  try {
    localStorage.setItem(key, JSON.stringify(dedupeOrder(ids)))
  } catch { /* ignore storage errors */ }
  notify()
}

export function getAllUsed() {
  return Object.fromEntries(HISTORY_KEYS.map((g) => [g, getUsed(g)]))
}

function sendJson(url, body) {
  if (!activeHostCode) return Promise.resolve(null)
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-host-code': activeHostCode },
    body: JSON.stringify(body),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
}

export function markUsedIds(game, ids, { replace = false } = {}) {
  if (!STORAGE_KEYS[game] || !Array.isArray(ids)) return
  const clean = dedupeOrder(ids)
  if (!replace && !clean.length) return
  const next = replace ? clean : mergeOrdered(getUsed(game), clean)
  setUsedLocal(game, next)
  const mine = changed(game)
  sendJson('/api/history', { game, ids: clean, replace }).then((res) => {
    // Without the cloud, the server's list may be shorter than ours after a restart.
    if (!res?.cloud || changes[game] !== mine) return
    setSynced(game, true)
    if (!replace) setUsedLocal(game, mergeOrdered(res.history?.[game], getUsed(game)))
  })
}

export function drawPool(game, pool, count) {
  const prev = getUsed(game)
  const result = pick(pool, count, prev)
  const freshCount = pool.filter((q) => !prev.includes(q.id)).length
  const recycled = freshCount < count
  if (recycled) {
    markUsedIds(game, result.used, { replace: true })
  } else {
    markUsedIds(game, result.chosen.map((q) => q.id), { replace: false })
  }
  return result.chosen
}

export async function syncHistoryFromServer(code) {
  setHistoryHostCode(code)
  if (!code) return { cloud: false, projectId: null, history: getAllUsed() }
  try {
    const res = await fetch('/api/history', { headers: { 'x-host-code': code } })
    if (!res.ok) return { cloud: false, projectId: null, history: getAllUsed() }
    const data = await res.json()
    const cloud = Boolean(data.cloud)
    const synced = readSynced()
    const unsent = {}
    for (const g of HISTORY_KEYS) {
      const theirs = dedupeOrder(data.history?.[g])
      if (cloud && synced.has(g)) {
        setUsedLocal(g, theirs)
        continue
      }
      const ours = getUsed(g)
      setUsedLocal(g, mergeOrdered(theirs, ours))
      if (ours.some((id) => !theirs.includes(id))) unsent[g] = getUsed(g)
      else if (cloud) setSynced(g, true)
    }
    if (!Object.keys(unsent).length) return { cloud, projectId: data.projectId ?? null, error: data.error, history: getAllUsed() }
    const pushed = await sendJson('/api/history', { merge: unsent })
    if (pushed?.cloud) Object.keys(unsent).forEach((g) => setSynced(g, true))
    return { cloud: cloud && Boolean(pushed?.cloud), projectId: data.projectId ?? null, error: data.error, history: getAllUsed() }
  } catch {
    return { cloud: false, projectId: null, history: getAllUsed() }
  }
}

export async function resetGameHistory(game = 'all') {
  const targets = (game === 'all' ? HISTORY_KEYS : [game].flat()).filter((g) => STORAGE_KEYS[g])
  const marks = targets.map((g) => {
    setUsedLocal(g, [])
    return changed(g)
  })
  const settle = (res, g, i) => { if (res?.cloud && changes[g] === marks[i]) setSynced(g, true) }
  if (game === 'all') {
    const res = await sendJson('/api/history/reset', { game: 'all' })
    targets.forEach((g, i) => settle(res, g, i))
  } else {
    for (const [i, g] of targets.entries()) settle(await sendJson('/api/history/reset', { game: g }), g, i)
  }
}
