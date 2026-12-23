// Listens to a short clip with Whisper, then matches the words it heard to the
// song's lyrics to find where to stop in Continue the Lyrics. Order: Groq's two
// Whisper models (each has its own limit), then Cloudflare's if it is set up.
import { syncClip } from '../src/game/lyricSync.js'
import { cloudflareUrl, createFallback } from './fallback.js'

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions'
const GROQ_MODELS = ['whisper-large-v3', 'whisper-large-v3-turbo']
const CLOUDFLARE_MODEL = '@cf/openai/whisper-large-v3-turbo'

export function createClipSync({ apiKey, cloudflare, fetchImpl = fetch, timeoutMs = 25000, warn }) {
  const ask = createFallback({ timeoutMs, warn })

  return async function sync({ audio, title, artist, lines }) {
    if (!apiKey && !cloudflare) return { ok: false, reason: 'no-key' }
    if (!audio) return { ok: false, reason: 'no-audio' }
    if (!lines?.length) return { ok: false, reason: 'no-lyrics' }
    const prompt = `Song lyrics: ${title} by ${artist}`.slice(0, 200)

    const models = apiKey ? GROQ_MODELS.map((model) => ({
      name: `Groq ${model}`,
      provider: 'groq',
      call: (signal) => {
        const form = new FormData()
        form.append('file', new Blob([audio], { type: 'audio/mp4' }), 'clip.m4a')
        form.append('model', model)
        form.append('response_format', 'verbose_json')
        form.append('timestamp_granularities[]', 'word')
        form.append('temperature', '0')
        form.append('prompt', prompt)
        return fetchImpl(GROQ_URL, { method: 'POST', headers: { authorization: `Bearer ${apiKey}` }, body: form, signal })
      },
      read: (body) => ({ words: body.words, duration: body.duration }),
    })) : []
    if (cloudflare) {
      models.push({
        name: `Cloudflare ${CLOUDFLARE_MODEL}`,
        provider: 'cloudflare',
        call: (signal) => fetchImpl(`${cloudflareUrl(cloudflare)}/run/${CLOUDFLARE_MODEL}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${cloudflare.token}` },
          body: JSON.stringify({ audio: Buffer.from(audio).toString('base64'), task: 'transcribe', initial_prompt: prompt }),
          signal,
        }),
        read: ({ result }) => ({
          words: result.segments.flatMap((s) => s.words ?? []),
          duration: result.transcription_info?.duration,
        }),
      })
    }

    const res = await ask(models)
    if (!res.ok) return res
    const cut = syncClip(res.value.words, lines, title, Number(res.value.duration) || 30)
    return cut ? { ok: true, ...cut } : { ok: false, reason: 'no-match' }
  }
}
