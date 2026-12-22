// Listens to a short clip with Groq's Whisper, then matches the words it heard
// to the song's lyrics to find where to stop in Continue the Lyrics.
import { syncClip } from '../src/game/lyricSync.js'

const URL = 'https://api.groq.com/openai/v1/audio/transcriptions'

export function createClipSync({ apiKey, fetchImpl = fetch, model = 'whisper-large-v3', timeoutMs = 25000 }) {
  return async function sync({ audio, title, artist, lines }) {
    if (!apiKey) return { ok: false, reason: 'no-key' }
    if (!audio) return { ok: false, reason: 'no-audio' }
    if (!lines?.length) return { ok: false, reason: 'no-lyrics' }
    try {
      const form = new FormData()
      form.append('file', new Blob([audio], { type: 'audio/mp4' }), 'clip.m4a')
      form.append('model', model)
      form.append('response_format', 'verbose_json')
      form.append('timestamp_granularities[]', 'word')
      form.append('temperature', '0')
      form.append('prompt', `Song lyrics: ${title} by ${artist}`.slice(0, 200))
      const res = await fetchImpl(URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!res.ok) return { ok: false, reason: res.status === 429 ? 'limit' : res.status === 401 || res.status === 403 ? 'bad-key' : 'error' }
      const heard = await res.json()
      const cut = syncClip(heard.words, lines, title, Number(heard.duration) || 30)
      return cut ? { ok: true, ...cut } : { ok: false, reason: 'no-match' }
    } catch {
      return { ok: false, reason: 'error' }
    }
  }
}
