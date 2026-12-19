// Instant, offline answer matching. Returns { index, how } where how is
// 'exact' (sure), 'close' (spelling guess) or null.
const FILLER = new Set([
  'a', 'an', 'the', 'my', 'your', 'their', 'his', 'her', 'our', 'some', 'to', 'of', 'i', 'it', 'is',
  'ang', 'ng', 'mga', 'sa', 'si', 'ni', 'yung', 'ung', 'ug', 'og', 'nga',
])

const singular = (w) => {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1)
  return w
}

export function normalize(text) {
  const words = String(text ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
  return words.filter((w) => w && !FILLER.has(w)).map(singular).join(' ')
}

// Edit distance that counts a swapped pair of letters as one mistake.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

export function matchAnswer(guess, answers) {
  const g = normalize(guess)
  const miss = { index: null, how: null }
  if (!g) return miss
  const options = answers.flatMap((a, index) => [a.text, ...(a.also ?? [])].map((t) => ({ index, t: normalize(t) })))

  const same = options.find((o) => o.t === g || o.t.replaceAll(' ', '') === g.replaceAll(' ', ''))
  if (same) return { index: same.index, how: 'exact' }

  // Every word of a two-word-or-longer answer appears in the guess.
  const words = new Set(g.split(' '))
  const inside = options.filter((o) => o.t.includes(' ') && o.t.split(' ').every((w) => words.has(w)))
  if (inside.length) {
    const longest = inside.reduce((a, b) => (b.t.length > a.t.length ? b : a))
    return { index: longest.index, how: 'exact' }
  }

  const ranked = options
    .filter((o) => o.t.length >= 5 && g.length >= 5 && o.t[0] === g[0])
    .map((o) => ({ ...o, d: distance(g, o.t), max: o.t.length >= 9 ? 2 : 1 }))
    .filter((o) => o.d <= o.max)
    .sort((a, b) => a.d - b.d)
  if (!ranked.length) return miss
  const tied = ranked.some((o) => o.d === ranked[0].d && o.index !== ranked[0].index)
  return tied ? miss : { index: ranked[0].index, how: 'close' }
}
