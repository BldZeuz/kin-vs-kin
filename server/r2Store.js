// Zero-dependency Cloudflare R2 object storage client using AWS SigV4 (node:crypto + fetch).
// Stores uploaded MP3/M4A/WAV/OGG/WEBM files permanently so Render restarts never wipe them,
// while streaming them through /api/song-audio/:id so TVs never see filenames or bucket URLs.
import { createHash, createHmac } from 'node:crypto'

const REGION = 'auto'
const SERVICE = 's3'
const DEFAULT_BUCKET = 'block-party-songs'
const R2_ID_RE = /^r2-([a-z0-9]{6,24})-(mp3|m4a|wav|ogg|webm)$/
const SAFE_KEY_RE = /^[a-z0-9]{6,24}\.(mp3|m4a|wav|ogg|webm)$/
const EMPTY_HASH = createHash('sha256').update('').digest('hex')

export const r2KeyFromId = (id) => {
  const m = R2_ID_RE.exec(String(id ?? ''))
  return m ? `${m[1]}.${m[2]}` : null
}

export function parseR2Config(env = process.env) {
  const accountId = env.R2_ACCOUNT_ID?.trim()
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim()
  const bucket = env.R2_BUCKET?.trim() || DEFAULT_BUCKET
  if (!accountId || !accessKeyId || !secretAccessKey) return null
  return { accountId, accessKeyId, secretAccessKey, bucket }
}

export const sha256Hex = (data) => createHash('sha256').update(data).digest('hex')

const hmac = (key, data) => createHmac('sha256', key).update(data).digest()

const rfc3986 = (str) => encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

function formatAmzDate(date) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '')
  return { amzDate: iso, dateStamp: iso.slice(0, 8) }
}

export function signR2Request({ method, url, headers = {}, payloadHash = EMPTY_HASH, accessKeyId, secretAccessKey, now = new Date() }) {
  const parsed = new URL(url)
  const { amzDate, dateStamp } = formatAmzDate(now)

  const canonHeadersMap = new Map()
  canonHeadersMap.set('host', parsed.host)
  canonHeadersMap.set('x-amz-content-sha256', payloadHash)
  canonHeadersMap.set('x-amz-date', amzDate)

  const outHeaders = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  }
  for (const [rawKey, rawVal] of Object.entries(headers)) {
    if (rawVal === undefined || rawVal === null || rawVal === '') continue
    const key = rawKey.toLowerCase()
    const val = String(rawVal).trim().replace(/\s+/g, ' ')
    canonHeadersMap.set(key, val)
    outHeaders[key] = val
  }

  const sortedKeys = [...canonHeadersMap.keys()].sort()
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${canonHeadersMap.get(k)}\n`).join('')
  const signedHeaders = sortedKeys.join(';')

  const queryParams = [...parsed.searchParams.entries()]
    .sort(([ka, va], [kb, vb]) => (ka === kb ? va.localeCompare(vb) : ka.localeCompare(kb)))
    .map(([k, v]) => `${rfc3986(k)}=${rfc3986(v)}`)
    .join('&')

  const canonicalRequest = [
    String(method).toUpperCase(),
    parsed.pathname,
    queryParams,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')

  const credentialScope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n')

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp)
  const kRegion = hmac(kDate, REGION)
  const kService = hmac(kRegion, SERVICE)
  const kSigning = hmac(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  outHeaders.authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  return outHeaders
}

export function createR2Store({ config = null, fetchImpl = fetch, now = () => new Date() } = {}) {
  const enabled = Boolean(config?.accountId && config?.accessKeyId && config?.secretAccessKey && config?.bucket)
  const bucket = config?.bucket ?? DEFAULT_BUCKET
  const objectUrl = (key) => `https://${config.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(bucket)}/${encodeURIComponent(key)}`

  async function put(key, buffer, mimeType = 'audio/mpeg') {
    if (!enabled || !SAFE_KEY_RE.test(key) || !Buffer.isBuffer(buffer) || buffer.length === 0) {
      return { ok: false, status: 400, key }
    }
    const url = objectUrl(key)
    const headers = signR2Request({
      method: 'PUT',
      url,
      headers: { 'content-type': mimeType },
      payloadHash: sha256Hex(buffer),
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      now: now(),
    })
    try {
      const res = await fetchImpl(url, { method: 'PUT', headers, body: buffer })
      return { ok: Boolean(res.ok), status: res.status, key }
    } catch {
      return { ok: false, status: 502, key }
    }
  }

  async function get(key, { range } = {}) {
    if (!enabled || !SAFE_KEY_RE.test(key)) return { ok: false, status: 404 }
    const url = objectUrl(key)
    const extra = range ? { range } : {}
    const headers = signR2Request({
      method: 'GET',
      url,
      headers: extra,
      payloadHash: EMPTY_HASH,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      now: now(),
    })
    try {
      const res = await fetchImpl(url, { method: 'GET', headers })
      if (!res.ok) return { ok: false, status: res.status }
      return {
        ok: true,
        status: res.status,
        contentType: res.headers?.get?.('content-type') || 'audio/mpeg',
        contentRange: res.headers?.get?.('content-range') || null,
        buffer: Buffer.from(await res.arrayBuffer()),
      }
    } catch {
      return { ok: false, status: 502 }
    }
  }

  async function remove(key) {
    if (!enabled || !SAFE_KEY_RE.test(key)) return false
    const url = objectUrl(key)
    const headers = signR2Request({
      method: 'DELETE',
      url,
      payloadHash: EMPTY_HASH,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      now: now(),
    })
    try {
      const res = await fetchImpl(url, { method: 'DELETE', headers })
      return Boolean(res.ok || res.status === 404)
    } catch {
      return false
    }
  }

  return { enabled, bucket, put, get, remove }
}
