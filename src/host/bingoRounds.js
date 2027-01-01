// Finished and running bingo rounds, kept in the host's browser for the statistics page.
const KEY = 'kvk-bingo-rounds'

export function loadRounds() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list.filter((r) => r?.id && [r.called, r.players, r.winners].every(Array.isArray)) : []
  } catch { return [] }
}

export function saveRounds(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* private mode or full: the game goes on */ }
}
