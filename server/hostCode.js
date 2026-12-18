import { createHash, randomInt, timingSafeEqual } from 'node:crypto'

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const HOSTED_MIN = 10

// On the internet the code is the only lock on the host screen, so it must be long.
export function resolveHostCode(value, hosted) {
  const code = (value ?? '').trim().toUpperCase()
  const min = hosted ? HOSTED_MIN : 4
  if (!code) return Array.from({ length: hosted ? 12 : 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  if (!/^[A-Z0-9-]+$/.test(code) || code.length < min || code.length > 40) {
    throw new Error(`HOST_CODE must be ${min} to 40 letters, numbers or hyphens.`)
  }
  return code
}

const hash = (v) => createHash('sha256').update(String(v ?? '')).digest()
export const sameCode = (a, b) => timingSafeEqual(hash(a), hash(b))
