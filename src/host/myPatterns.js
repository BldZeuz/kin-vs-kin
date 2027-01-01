import { isCustom } from '../game/bingo.js'

// Bingo patterns the host drew, kept in this browser for the next party.
const KEY = 'kvk-bingo-patterns'

export function myPatterns() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? [...new Set(list.filter(isCustom))] : []
  } catch { return [] }
}

export function saveMyPatterns(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* private mode: still works for this game */ }
}
