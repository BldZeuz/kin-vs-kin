const asked = new Map()

// Resolves to { ok, results } and never throws: the game carries on without AI.
export function askJudge(items, code) {
  const key = JSON.stringify(items)
  if (!asked.has(key)) {
    asked.set(key, fetch('/api/judge', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-host-code': code },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(3500),
    }).then((r) => r.json()).catch(() => ({ ok: false, reason: 'error' })).then((r) => {
      if (!r.ok) asked.delete(key)
      return r
    }))
  }
  return asked.get(key)
}

export const WHY = {
  'no-key': 'AI judging is off.',
  limit: 'Groq limit reached, so this used offline matching.',
  timeout: 'AI took too long, so this used offline matching.',
  'bad-key': 'Groq rejected the key. Check .env.',
  error: 'AI is unavailable, so this used offline matching.',
}

export const toItem = (survey, guess) => ({
  question: survey.question, guess: guess.trim().slice(0, 80), answers: survey.answers.map((a) => a.text),
})
