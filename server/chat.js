// The free AI chat models, in the order they are asked. Each Groq model has its own limit.
import { cloudflareUrl } from './fallback.js'

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const CLOUDFLARE_MODEL = '@cf/openai/gpt-oss-20b'

export function readJson(body) {
  const content = String(body.choices[0].message.content)
  return JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
}

// Returns models for createFallback(). `shape` describes the JSON to a model without schemas.
export function chatModels({ apiKey, groqModels, cloudflare, fetchImpl, system, user, name, schema, shape, read, temperature = 0, maxTokens = 1000 }) {
  const chat = (url, key, body) => (signal) => fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    signal,
    body: JSON.stringify(body),
  })
  const models = []
  if (apiKey) {
    for (const id of new Set(groqModels)) {
      models.push({
        name: `Groq ${id}`,
        provider: 'groq',
        read,
        call: chat(GROQ_URL, apiKey, {
          model: id,
          temperature,
          max_completion_tokens: maxTokens,
          ...(id.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
          response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      })
    }
  }
  if (cloudflare) {
    models.push({
      name: `Cloudflare ${CLOUDFLARE_MODEL}`,
      provider: 'cloudflare',
      read,
      call: chat(`${cloudflareUrl(cloudflare)}/v1/chat/completions`, cloudflare.token, {
        model: CLOUDFLARE_MODEL,
        temperature,
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: `${system}\n${shape}` }, { role: 'user', content: user }],
      }),
    })
  }
  return models
}
