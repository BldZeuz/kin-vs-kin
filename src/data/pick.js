// Random picks that avoid recently used questions until the pool runs dry.
export function pick(pool, count, usedIds, random = Math.random) {
  const used = new Set(usedIds)
  let fresh = pool.filter((q) => !used.has(q.id))
  const recycled = fresh.length < count
  if (recycled) fresh = pool
  const bag = [...fresh]
  const chosen = Array.from({ length: count }, () => bag.splice(Math.floor(random() * bag.length), 1)[0])
  const ids = chosen.map((q) => q.id)
  return { chosen, used: recycled ? ids : [...usedIds, ...ids] }
}
