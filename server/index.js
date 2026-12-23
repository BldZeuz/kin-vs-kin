import express from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, lanAddresses } from './app.js'
import { parseFirebaseCredentials } from './historyStore.js'
import { parseR2Config } from './r2Store.js'
import { resolveHostCode } from './hostCode.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT) || 5050
const hosted = Boolean(process.env.RENDER) // Render always sets this
const publicUrl = process.env.RENDER_EXTERNAL_URL
let hostCode
try {
  hostCode = resolveHostCode(process.env.HOST_CODE, hosted)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}

const firebaseCredentials = parseFirebaseCredentials(process.env)
const r2Config = parseR2Config(process.env)

// Backup for when Groq's free limit is reached. R2 may already have the account ID.
const cloudflareAccount = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || process.env.R2_ACCOUNT_ID?.trim()
const cloudflareToken = process.env.CLOUDFLARE_AI_TOKEN?.trim()
const cloudflare = cloudflareAccount && cloudflareToken ? { accountId: cloudflareAccount, token: cloudflareToken } : null
const aiNames = [process.env.GROQ_API_KEY?.trim() && 'Groq', cloudflare && 'Cloudflare'].filter(Boolean)
const aiStatus = aiNames.length ? `on (${aiNames.join(', then ')})` : 'off (add GROQ_API_KEY)'

const { app, server } = createServer({
  hostCode,
  hosted,
  publicUrl,
  apiKey: process.env.GROQ_API_KEY?.trim(),
  model: process.env.GROQ_MODEL?.trim() || undefined,
  cloudflare,
  soundsDir: path.join(root, 'public', 'sounds'),
  songsDir: path.join(root, 'public', 'songs'),
  firebaseCredentials,
  r2Config,
})

if (dev) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({ root, server: { middlewareMode: true, hmr: { server } } })
  app.use(vite.middlewares)
} else {
  const dist = path.join(root, 'dist')
  if (!existsSync(dist)) {
    console.error('No build found. Run "npm start" instead.')
    process.exit(1)
  }
  app.use(express.static(dist))
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is busy. Set another PORT in .env.` : err.message)
  process.exit(1)
})
server.listen(port, () => {
  console.log(`\n  Block Party is running`)
  if (hosted) {
    console.log(`  AI judging: ${aiStatus}`)
    console.log(`  Host: ${publicUrl}/host\n  TV:   ${publicUrl}/board`)
    console.log(`  Cloud history: ${firebaseCredentials ? `on (Firebase ${firebaseCredentials.projectId})` : 'off (local browser only)'}`)
    console.log(`  Cloud audio (R2): ${r2Config ? `on (${r2Config.bucket})` : 'off (uploads stay in memory until restart)'}`)
    // A code the owner chose stays out of the logs.
    if (!process.env.HOST_CODE?.trim()) console.log(`  Temporary host code: ${hostCode} (set HOST_CODE to keep one)`)
    return
  }
  console.log(`  Host (you):  http://localhost:${port}/host`)
  console.log(`  TV board:    http://localhost:${port}/board`)
  lanAddresses().forEach((ip) => console.log(`  TV on Wi-Fi: http://${ip}:${port}/board`))
  console.log(`  Host code for another device: ${hostCode}`)
  console.log(`  AI judging:    ${aiStatus}`)
  console.log(`  Cloud history: ${firebaseCredentials ? `on (Firebase ${firebaseCredentials.projectId})` : 'off (local browser only)'}`)
  console.log(`  Cloud audio (R2): ${r2Config ? `on (${r2Config.bucket})` : 'off (uploads stay in memory until restart)'}\n`)
})
