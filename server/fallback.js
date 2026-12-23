// Tries free AI models in order. One that hits its limit rests until the time
// its provider gave, so the next question goes straight to a model that works.
const reasonFor = (status) => (status === 429 ? 'limit' : status === 401 || status === 403 ? 'bad-key' : 'error')

export const cloudflareUrl = ({ accountId }) => `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai`

// Each model is { name, provider, call(signal) -> Response, read(body) -> result }.
export function createFallback({ timeoutMs, totalMs = timeoutMs * 2, restMs = 60000, now = Date.now, warn = console.warn }) {
  const resting = new Map() // model name -> time it may be asked again

  return async function ask(models) {
    if (!models.length) return { ok: false, reason: 'no-key' }
    const deadline = now() + totalMs
    const refused = new Set()
    let first = null
    for (const m of models) {
      if (refused.has(m.provider)) continue
      if ((resting.get(m.name) ?? 0) > now()) {
        first ??= 'limit'
        continue
      }
      const left = Math.min(timeoutMs, deadline - now())
      if (left <= 0) break
      let reason
      try {
        const res = await m.call(AbortSignal.timeout(left))
        if (res.ok) return { ok: true, value: m.read(await res.json()) }
        reason = reasonFor(res.status)
        if (reason === 'bad-key') refused.add(m.provider)
        if (reason === 'limit') {
          const seconds = Number(res.headers?.get('retry-after'))
          resting.set(m.name, now() + (seconds > 0 ? Math.min(seconds * 1000, 3600000) : restMs))
        }
      } catch (err) {
        reason = err.name === 'TimeoutError' || err.name === 'AbortError' ? 'timeout' : 'error'
      }
      warn(`AI: ${m.name} did not answer (${reason}).`)
      first ??= reason
    }
    return { ok: false, reason: first ?? 'error' }
  }
}
