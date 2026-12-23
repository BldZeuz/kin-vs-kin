const asked = new Map()

// Resolves to { ok, results } and never throws: the game carries on without AI.
export function askJudge(items, code) {
  const key = JSON.stringify(items)
  if (!asked.has(key)) {
    asked.set(key, fetch('/api/judge', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-host-code': code },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(6000),
    }).then((r) => r.json()).catch(() => ({ ok: false, reason: 'error' })).then((r) => {
      if (!r.ok) asked.delete(key)
      return r
    }))
  }
  return asked.get(key)
}

export const WHY = {
  'no-key': 'AI judging is off.',
  limit: 'The free AI limit was reached, so this used offline matching.',
  timeout: 'AI took too long, so this used offline matching.',
  'bad-key': 'The AI key was refused. Check GROQ_API_KEY on the server.',
  error: 'AI is unavailable, so this used offline matching.',
}

export const toItem = (survey, guess) => ({
  question: survey.question, guess: guess.trim().slice(0, 80), answers: survey.answers.map((a) => a.text),
})
