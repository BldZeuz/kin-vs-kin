// Prize-ladder presets, auto-scaling math, and formatting for Top of the Block.
export const MIN_RUNGS = 5
export const MAX_RUNGS = 15
export const DEFAULT_RUNGS = 15

export const CURRENCIES = [
  { symbol: '₱', label: 'Peso (₱)' },
  { symbol: '$', label: 'Dollar ($)' },
  { symbol: '€', label: 'Euro (€)' },
  { symbol: '£', label: 'Pound (£)' },
  { symbol: '', label: 'Points (no symbol)' },
]

export const PRESETS = {
  family: {
    id: 'family',
    name: 'Family night, 10',
    currency: '₱',
    low: 50,
    high: 1000,
    count: 10,
    amounts: [50, 100, 150, 200, 300, 400, 500, 650, 800, 1000],
    safeHavens: [3, 6],
  },
  classic: {
    id: 'classic',
    name: 'Classic, 15',
    currency: '$',
    low: 100,
    high: 1000000,
    count: 15,
    amounts: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000],
    safeHavens: [4, 9],
  },
  quick: {
    id: 'quick',
    name: 'Quick, 8',
    currency: '₱',
    low: 20,
    high: 500,
    count: 8,
    amounts: [20, 40, 60, 100, 150, 200, 350, 500],
    safeHavens: [2, 5],
  },
  stakes: {
    id: 'stakes',
    name: 'Big stakes, 12',
    currency: '$',
    low: 10,
    high: 10000,
    count: 12,
    amounts: [10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 7500, 10000],
    safeHavens: [3, 7],
  },
}

export function niceRound(n) {
  if (n < 20) return Math.round(n)
  if (n < 100) return Math.round(n / 5) * 5
  if (n < 500) return Math.round(n / 10) * 10
  if (n < 2000) return Math.round(n / 50) * 50
  if (n < 10000) return Math.round(n / 100) * 100
  if (n < 50000) return Math.round(n / 500) * 500
  if (n < 200000) return Math.round(n / 1000) * 1000
  if (n < 1000000) return Math.round(n / 5000) * 5000
  return Math.round(n / 25000) * 25000
}

export function defaultSafeHavens(count) {
  if (count === 15) return [4, 9]
  const raw = count >= 8
    ? [Math.round(count / 3) - 1, Math.round((count * 2) / 3) - 1]
    : [Math.floor(count / 2) - 1]
  return [...new Set(raw)].filter((i) => i >= 0 && i < count - 1)
}

export function buildLadder({ low, high, count = DEFAULT_RUNGS, safeHavens } = {}) {
  const n = Math.min(MAX_RUNGS, Math.max(MIN_RUNGS, Math.round(Number(count) || DEFAULT_RUNGS)))
  const lo = Math.max(1, Math.round(Number(low) || 1))
  const hi = Math.max(lo, Math.round(Number(high) || lo))
  const havens = new Set(
    (safeHavens ?? defaultSafeHavens(n)).filter((i) => Number.isInteger(i) && i >= 0 && i < n - 1),
  )

  const amounts = new Array(n)
  amounts[0] = lo
  amounts[n - 1] = hi
  for (let i = 1; i < n - 1; i++) {
    const raw = lo * Math.pow(hi / lo, i / (n - 1))
    const prev = amounts[i - 1]
    const remaining = n - 1 - i
    let val = niceRound(raw)
    if (hi - prev >= remaining) {
      if (val <= prev) val = prev + 1
      const maxAllowed = hi - remaining
      if (val > maxAllowed) val = maxAllowed
    } else {
      val = Math.min(hi, Math.max(prev, val))
    }
    amounts[i] = val
  }

  return amounts.map((amount, i) => ({ amount, label: '', safe: havens.has(i) }))
}

export function ladderFromPreset(preset) {
  return preset.amounts.map((amount, i) => ({
    amount,
    label: '',
    safe: preset.safeHavens.includes(i),
  }))
}

export function formatMoney(amount, currency = '$') {
  const text = Number(amount || 0).toLocaleString('en-US')
  return currency ? `${currency}${text}` : `${text} pts`
}

export function formatRung(rung, currency = '$') {
  const label = rung?.label?.trim()
  return label || formatMoney(rung?.amount ?? 0, currency)
}

// Question difficulty runs from 1 to 15. Any ladder starts at 1 and ends at 15.
export const LEVELS = 15
export const levelForRung = (index, total) => 1 + Math.round((index * (LEVELS - 1)) / Math.max(1, total - 1))
