// Number keys stand for the first nine players. Later players use their phone or button.
export const playerForKey = (key, count) => (/^[1-9]$/.test(key) && Number(key) <= count ? Number(key) - 1 : null)
export const keyLabel = (i) => (i < 9 ? `Key ${i + 1}` : '')
export const keyRange = (count) => `1–${Math.min(9, count)}`
