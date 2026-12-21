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
  tune: 'kvk-used-tune',
}

export const HISTORY_KEYS = Object.keys(STORAGE_KEYS)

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
  sendJson('/api/history', { game, ids: clean, replace }).then((res) => {
    if (res?.history?.[game]) setUsedLocal(game, res.history[game])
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
    const cloudHistory = data?.history ?? {}
    const localHistory = getAllUsed()

    let localHasExtras = false
    const merged = {}
    for (const g of HISTORY_KEYS) {
      const cloudArr = dedupeOrder(cloudHistory[g] ?? [])
      const localArr = dedupeOrder(localHistory[g] ?? [])
      const cloudSet = new Set(cloudArr)
      if (localArr.some((id) => !cloudSet.has(id))) localHasExtras = true
      merged[g] = mergeOrdered(cloudArr, localArr)
      setUsedLocal(g, merged[g])
    }

    if (localHasExtras) {
      const pushed = await sendJson('/api/history', { merge: merged })
      if (pushed) {
        if (pushed.history) {
          for (const g of HISTORY_KEYS) {
            if (Array.isArray(pushed.history[g])) setUsedLocal(g, pushed.history[g])
          }
        }
        return { cloud: Boolean(pushed.cloud), projectId: pushed.projectId ?? null, history: getAllUsed() }
      }
    }
    return { cloud: Boolean(data.cloud), projectId: data.projectId ?? null, history: getAllUsed() }
  } catch {
    return { cloud: false, projectId: null, history: getAllUsed() }
  }
}

export async function resetGameHistory(game = 'all') {
  const targets = game === 'all' ? HISTORY_KEYS : (Array.isArray(game) ? game : [game])
  targets.forEach((g) => {
    if (STORAGE_KEYS[g]) setUsedLocal(g, [])
  })
  if (game === 'all') {
    await sendJson('/api/history/reset', { game: 'all' })
  } else {
    for (const g of targets) {
      if (STORAGE_KEYS[g]) await sendJson('/api/history/reset', { game: g })
    }
  }
}
