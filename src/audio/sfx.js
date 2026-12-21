// Studio-grade Web Audio game-show synthesizer with drop-in custom audio support.
// Any .mp3/.wav/.ogg/.m4a/.webm placed in public/sounds/ overrides its matching slot.
let ctx = null
let master = null
let masterGain = null
let wetSend = null

const customUrls = new Map() // lower-case slot name -> URL
const customBuffers = new Map() // lower-case slot name -> AudioBuffer
const loadingBuffers = new Set()

let bedMode = 'off'
let bedTimer = null
let bedSource = null
let bedGain = null

export const SOUNDBOARD_CUES = [
  ['applause', 'Applause'],
  ['drumroll', 'Drumroll'],
  ['airhorn', 'Airhorn'],
  ['sad', 'Sad horn'],
  ['rimshot', 'Rimshot'],
  ['tension', 'Suspense'],
  ['start1', 'faceoff'],
  ['tension1', 'tension'],
]

export const SOUND_SLOTS = [
  'flop', 'start', 'buzz', 'reveal', 'points', 'miss', 'dup', 'strike', 'timeup', 'tick', 'award', 'stealWin', 'stealFail', 'win',
  'lock', 'lifeline', 'safe', 'wrong', 'walk',
  'ring', 'caseLow', 'caseHigh', 'deal', 'nodeal',
  'dailyDouble', 'boardFill', 'bidLock',
  'applause', 'drumroll', 'airhorn', 'sad', 'rimshot', 'tension',
  'bgm_tension',
]

function ensureGraph() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  ctx = new AudioCtx()

  master = ctx.createDynamicsCompressor()
  master.threshold.value = -14
  master.knee.value = 18
  master.ratio.value = 6
  master.attack.value = 0.004
  master.release.value = 0.18

  masterGain = ctx.createGain()
  masterGain.gain.value = 0.85
  master.connect(masterGain).connect(ctx.destination)

  // Warm subtle room echo bus so chimes and brass sound like a live TV stage.
  const delay = ctx.createDelay(0.5)
  delay.delayTime.value = 0.11
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2200
  const fb = ctx.createGain()
  fb.gain.value = 0.16
  const wet = ctx.createGain()
  wet.gain.value = 0.18

  wetSend = ctx.createGain()
  wetSend.gain.value = 1
  wetSend.connect(delay)
  delay.connect(filter)
  filter.connect(fb).connect(delay)
  filter.connect(wet).connect(master)
  return ctx
}

function connectOut(node, wet = 0.15) {
  node.connect(master)
  if (wet > 0 && wetSend) {
    const send = ctx.createGain()
    send.gain.value = wet
    node.connect(send).connect(wetSend)
  }
}

async function decodeSlot(key) {
  const url = customUrls.get(key)
  if (!url || !ctx || customBuffers.has(key) || loadingBuffers.has(key)) return
  loadingBuffers.add(key)
  try {
    const res = await fetch(url)
    if (!res.ok) return
    const arr = await res.arrayBuffer()
    const buf = await ctx.decodeAudioData(arr)
    customBuffers.set(key, buf)
  } catch { /* fall back to synth */ } finally {
    loadingBuffers.delete(key)
  }
}

export async function loadCustomSounds() {
  try {
    const res = await fetch('/api/sounds')
    if (!res.ok) return []
    const data = await res.json()
    const files = data?.files ?? {}
    customUrls.clear()
    for (const [k, url] of Object.entries(files)) {
      customUrls.set(k.toLowerCase(), url)
    }
    if (ctx) {
      await Promise.all([...customUrls.keys()].map((k) => decodeSlot(k)))
    }
    return [...customUrls.keys()]
  } catch {
    return []
  }
}

export async function unlockAudio() {
  if (!ensureGraph()) return
  if (ctx.state === 'suspended') await ctx.resume()
  if (customUrls.size) {
    Promise.all([...customUrls.keys()].map((k) => decodeSlot(k))).then(() => {
      if (bedMode !== 'off' && customBuffers.has('bgm_tension') && !bedSource) {
        const mode = bedMode
        stopBed()
        startBed(mode)
      }
    })
  }
}

// ---- primitive studio voices -----------------------------------------------
function note(freq, at, len, { type = 'triangle', vol = 0.25, to = freq, wet = 0.15, attack = 0.01 } = {}) {
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(20, freq), t)
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  osc.connect(gain)
  connectOut(gain, wet)
  osc.start(t)
  osc.stop(t + len + 0.04)
}

function bell(freq, at, len = 0.45, vol = 0.22) {
  note(freq, at, len, { type: 'sine', vol, wet: 0.35, attack: 0.006 })
  note(freq * 2, at, len * 0.65, { type: 'triangle', vol: vol * 0.42, wet: 0.32, attack: 0.005 })
  note(freq * 3, at, len * 0.35, { type: 'sine', vol: vol * 0.16, wet: 0.4, attack: 0.004 })
}

function brass(freq, at, len = 0.32, vol = 0.18, { to = freq, wet = 0.24 } = {}) {
  const t = ctx.currentTime + at
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 2.2
  filter.frequency.setValueAtTime(550, t)
  filter.frequency.exponentialRampToValueAtTime(2800, t + Math.min(0.06, len * 0.25))
  filter.frequency.exponentialRampToValueAtTime(1050, t + len)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.018)
  gain.gain.setValueAtTime(vol * 0.85, t + Math.max(0.025, len * 0.7))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)

  for (const detune of [1, 1.0055, 0.995]) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(Math.max(20, freq * detune), t)
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to * detune), t + len)
    osc.connect(filter)
    osc.start(t)
    osc.stop(t + len + 0.04)
  }
  filter.connect(gain)
  connectOut(gain, wet)
}

function subHit(from, to, at, len = 0.45, vol = 0.42) {
  note(from, at, len, { type: 'sine', to, vol, wet: 0.08, attack: 0.005 })
  note(from * 0.5 + 30, at, len * 0.7, { type: 'triangle', to: Math.max(28, to * 0.8), vol: vol * 0.4, wet: 0.04, attack: 0.005 })
}

function buzzerVoice(freq, at, len = 0.22, vol = 0.17) {
  const t = ctx.currentTime + at
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = Math.min(2000, freq * 2.8)
  filter.Q.value = 0.9
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  gain.gain.setValueAtTime(vol * 0.92, t + Math.max(0.015, len - 0.03))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)

  for (const [type, mult] of [['sawtooth', 1], ['square', 1.008], ['sawtooth', 0.5]]) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq * mult, t)
    osc.connect(filter)
    osc.start(t)
    osc.stop(t + len + 0.03)
  }
  filter.connect(gain)
  connectOut(gain, 0.08)
}

function noise(at, len, freq, vol = 0.4, { filterType = 'lowpass', q = 1, wet = 0.12 } = {}) {
  const t = ctx.currentTime + at
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 1.8
  const src = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  src.buffer = buffer
  filter.type = filterType
  filter.frequency.value = freq
  filter.Q.value = q
  gain.gain.value = vol
  src.connect(filter).connect(gain)
  connectOut(gain, wet)
  src.start(t)
}

function snareHit(at, vol = 0.24) {
  noise(at, 0.11, 2200, vol, { filterType: 'bandpass', q: 0.7, wet: 0.18 })
  note(195, at, 0.06, { type: 'triangle', to: 95, vol: vol * 0.65, wet: 0.08, attack: 0.003 })
}

function cymbal(at, len = 0.9, vol = 0.2) {
  noise(at, len, 6500, vol, { filterType: 'highpass', q: 0.6, wet: 0.35 })
}

function clapBurst(at, len = 1.4, vol = 0.28) {
  // Overlapping filtered noise bursts simulate a lively studio crowd clapping.
  const hits = Math.max(8, Math.floor(len * 26))
  for (let i = 0; i < hits; i++) {
    const pos = at + (i / hits) * len * 0.85 + Math.random() * 0.06
    const env = Math.sin(Math.min(1, pos - at >= 0 ? (pos - at) / len : 0) * Math.PI)
    const freq = 950 + Math.random() * 1450
    const dur = 0.06 + Math.random() * 0.06
    noise(pos, dur, freq, vol * (0.35 + env * 0.7), { filterType: 'bandpass', q: 1.4, wet: 0.32 })
  }
}

const knock = (at = 0) => {
  noise(at, 0.07, 920, 0.42)
  note(195, at, 0.09, { to: 105, vol: 0.26, wet: 0.08, attack: 0.004 })
}
const chimeRun = (notes, gap, len = 0.42, vol = 0.2) => notes.forEach((f, i) => bell(f, i * gap, len, vol))

// ---- upgraded cue library --------------------------------------------------
const SOUNDS = {
  flop: () => knock(),
  start: () => {
    knock(0)
    knock(0.11)
    brass(392, 0.2, 0.16, 0.12)
    bell(587, 0.2, 0.4, 0.18)
  },
  buzz: () => {
    buzzerVoice(370, 0, 0.16, 0.16)
    buzzerVoice(277, 0.12, 0.28, 0.16)
    subHit(150, 70, 0, 0.22, 0.22)
  },
  reveal: () => {
    knock(0)
    chimeRun([523, 659, 784], 0.065, 0.45, 0.2)
  },
  points: () => chimeRun([587, 880, 1175], 0.055, 0.38, 0.19),
  miss: () => {
    brass(220, 0, 0.35, 0.15, { to: 120 })
    subHit(140, 62, 0, 0.32, 0.24)
  },
  dup: () => {
    buzzerVoice(165, 0, 0.14, 0.18)
    buzzerVoice(155, 0.18, 0.22, 0.18)
  },
  strike: () => {
    noise(0, 0.32, 720, 0.72)
    subHit(135, 38, 0, 0.42, 0.48)
    buzzerVoice(118, 0.04, 0.46, 0.22)
    noise(0.16, 0.24, 380, 0.38)
  },
  timeup: () => [0, 0.2, 0.4].forEach((t, i) => buzzerVoice(i === 2 ? 233 : 262, t, i === 2 ? 0.32 : 0.16, 0.17)),
  tick: () => {
    noise(0, 0.025, 2900, 0.26, { filterType: 'bandpass', q: 3.5, wet: 0.08 })
    note(920, 0, 0.03, { type: 'sine', vol: 0.09, wet: 0.05, attack: 0.002 })
  },
  award: () => {
    brass(392, 0, 0.14, 0.14)
    brass(523, 0.12, 0.14, 0.15)
    brass(659, 0.24, 0.16, 0.16)
    brass(784, 0.36, 0.45, 0.18)
    chimeRun([784, 988, 1175, 1319, 1568], 0.055, 0.36, 0.16)
    bell(2093, 0.44, 0.55, 0.15)
    clapBurst(0.26, 1.05, 0.2)
  },
  stealWin: () => {
    subHit(150, 52, 0, 0.32, 0.34)
    brass(392, 0, 0.12, 0.15)
    brass(523, 0.09, 0.12, 0.16)
    brass(659, 0.18, 0.12, 0.17)
    brass(784, 0.27, 0.16, 0.18)
    brass(1047, 0.38, 0.55, 0.2)
    chimeRun([659, 784, 988, 1175, 1319, 1568, 2093], 0.045, 0.34, 0.16)
    cymbal(0.38, 0.9, 0.15)
    clapBurst(0.24, 1.35, 0.26)
  },
  stealFail: () => {
    brass(220, 0, 0.22, 0.14, { to: 120 })
    subHit(140, 62, 0, 0.22, 0.2)
    brass(523, 0.26, 0.14, 0.15)
    brass(659, 0.38, 0.16, 0.16)
    brass(784, 0.5, 0.42, 0.18)
    chimeRun([784, 1047, 1319], 0.06, 0.38, 0.15)
    bell(2093, 0.68, 0.5, 0.14)
    clapBurst(0.45, 0.95, 0.2)
  },
  win: () => {
    const line = [[392, 0], [523, 0.12], [494, 0.24], [659, 0.36], [587, 0.48], [784, 0.6], [1047, 0.76]]
    line.forEach(([f, at], i) => {
      brass(f, at, i === line.length - 1 ? 0.9 : 0.16, 0.16)
      bell(f, at, 0.55, 0.16)
    })
    subHit(130, 52, 0.76, 0.5, 0.32)
    cymbal(0.76, 1.1, 0.16)
    clapBurst(0.55, 1.9, 0.28)
  },
  lock: () => {
    subHit(115, 48, 0, 0.65, 0.42)
    brass(147, 0.04, 0.58, 0.12, { to: 140 })
    note(220, 0.06, 0.65, { type: 'triangle', vol: 0.14, wet: 0.35 })
    knock(0)
  },
  lifeline: () => chimeRun([523, 659, 784, 988, 1047, 1319], 0.055, 0.48, 0.18),
  safe: () => {
    brass(392, 0, 0.14, 0.15)
    brass(494, 0.1, 0.14, 0.15)
    brass(587, 0.2, 0.16, 0.16)
    brass(784, 0.32, 0.55, 0.19)
    chimeRun([784, 988, 1175, 1568], 0.07, 0.5, 0.14)
    clapBurst(0.25, 0.95, 0.18)
  },
  wrong: () => {
    brass(196, 0, 0.42, 0.18, { to: 104 })
    brass(147, 0.16, 0.6, 0.18, { to: 74 })
    subHit(125, 38, 0, 0.68, 0.45)
    noise(0, 0.25, 580, 0.4)
  },
  walk: () => {
    [330, 392, 494, 523].forEach((f, i) => {
      bell(f, i * 0.11, 0.55, 0.16)
      brass(f * 0.5, i * 0.11, 0.28, 0.09)
    })
  },
  ring: () => {
    for (const start of [0, 0.58]) {
      for (let i = 0; i < 6; i++) {
        const at = start + i * 0.062
        bell(1120, at, 0.06, 0.14)
        note(440, at, 0.052, { type: 'square', vol: 0.06, wet: 0.12 })
        note(480, at, 0.052, { type: 'triangle', vol: 0.09, wet: 0.12 })
      }
    }
  },
  caseLow: () => {
    chimeRun([587, 784, 1047], 0.055, 0.42, 0.2)
    brass(587, 0.04, 0.2, 0.08)
  },
  caseHigh: () => {
    subHit(150, 42, 0, 0.58, 0.44)
    brass(185, 0, 0.52, 0.18, { to: 88 })
    brass(138, 0.08, 0.52, 0.15, { to: 65 })
    noise(0, 0.26, 480, 0.36)
  },
  deal: () => {
    bell(1568, 0, 0.55, 0.2)
    bell(2093, 0.05, 0.6, 0.18)
    brass(523, 0.1, 0.16, 0.15)
    brass(659, 0.22, 0.16, 0.16)
    brass(784, 0.34, 0.5, 0.18)
    clapBurst(0.2, 1.3, 0.24)
  },
  nodeal: () => {
    subHit(160, 68, 0, 0.24, 0.3)
    brass(294, 0, 0.16, 0.17)
    brass(440, 0.14, 0.38, 0.19)
    brass(587, 0.14, 0.38, 0.12)
  },
  dailyDouble: () => {
    subHit(140, 52, 0, 0.45, 0.36)
    chimeRun([523, 784, 1047, 1319, 1568, 2093], 0.04, 0.32, 0.16)
    brass(523, 0.16, 0.18, 0.15)
    brass(659, 0.24, 0.18, 0.15)
    brass(784, 0.32, 0.48, 0.19)
    cymbal(0.32, 0.85, 0.14)
  },
  boardFill: () => {
    chimeRun([523, 659, 784, 1047, 1319, 1568], 0.055, 0.28, 0.17)
  },
  bidLock: () => {
    subHit(125, 48, 0, 0.42, 0.36)
    brass(294, 0, 0.16, 0.15)
    brass(440, 0.12, 0.32, 0.18)
    bell(880, 0.14, 0.38, 0.16)
  },

  // ---- Party Soundboard Cues ----
  applause: () => {
    clapBurst(0, 1.75, 0.32)
    // soft crowd cheer vowel formant shimmer
    noise(0.1, 1.25, 1300, 0.08, { filterType: 'bandpass', q: 4, wet: 0.4 })
  },
  drumroll: () => {
    let t = 0
    for (let i = 0; i < 24; i++) {
      const gap = Math.max(0.036, 0.082 - i * 0.0022)
      snareHit(t, 0.1 + (i / 24) * 0.22)
      t += gap
    }
    cymbal(t, 1.1, 0.24)
    subHit(125, 52, t, 0.4, 0.35)
  },
  airhorn: () => {
    // Classic staccato party airhorn blast!
    const blast = (at, len) => {
      for (const f of [392, 494, 587, 784]) {
        brass(f, at, len, 0.13, { wet: 0.22 })
      }
    }
    blast(0, 0.12)
    blast(0.16, 0.12)
    blast(0.32, 0.12)
    blast(0.48, 0.52)
  },
  sad: () => {
    // Classic wah-wah-wah-waaaah trombone
    brass(311, 0, 0.26, 0.18, { to: 302 })
    brass(294, 0.29, 0.26, 0.18, { to: 285 })
    brass(277, 0.58, 0.26, 0.18, { to: 268 })
    brass(262, 0.87, 0.9, 0.2, { to: 220 })
  },
  rimshot: () => {
    note(155, 0, 0.1, { type: 'triangle', to: 90, vol: 0.3, wet: 0.1, attack: 0.003 })
    snareHit(0.16, 0.28)
    cymbal(0.34, 0.85, 0.22)
  },
  tension: () => {
    subHit(98, 42, 0, 0.8, 0.42)
    brass(131, 0.02, 0.85, 0.16)
    brass(156, 0.02, 0.85, 0.13)
    brass(196, 0.02, 0.85, 0.11)
    bell(622, 0.06, 0.9, 0.09)
  },
}

export function play(type) {
  if (!ctx || ctx.state !== 'running' || !type) return
  const key = String(type).toLowerCase()
  const buf = customBuffers.get(key)
  if (buf) {
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(master)
    src.start()
    return
  }
  const url = customUrls.get(key)
  if (url) {
    decodeSlot(key)
    try {
      const a = new Audio(url)
      a.volume = 0.85
      a.play().catch(() => SOUNDS[type]?.())
      return
    } catch { /* fall through to synth */ }
  }
  SOUNDS[type]?.()
}

// ---- ambient tension bed ---------------------------------------------------
function stopBed() {
  if (bedTimer) {
    clearInterval(bedTimer)
    bedTimer = null
  }
  if (bedSource) {
    try {
      if (bedGain && ctx) {
        const now = ctx.currentTime
        bedGain.gain.cancelScheduledValues(now)
        bedGain.gain.setValueAtTime(bedGain.gain.value, now)
        bedGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
      }
      bedSource.stop(ctx.currentTime + 0.28)
    } catch { /* ignore */ }
    bedSource = null
    bedGain = null
  }
}

function startBed(mode) {
  if (!ctx || ctx.state !== 'running') return
  const buf = customBuffers.get('bgm_tension')
  if (buf) {
    const src = ctx.createBufferSource()
    const g = ctx.createGain()
    src.buffer = buf
    src.loop = true
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(mode === 'high' ? 0.34 : 0.2, ctx.currentTime + 0.5)
    src.connect(g).connect(master)
    src.start()
    bedSource = src
    bedGain = g
    return
  }

  const period = mode === 'high' ? 620 : 950
  const pulse = () => {
    if (!ctx || ctx.state !== 'running') return
    subHit(mode === 'high' ? 76 : 64, 38, 0, 0.22, mode === 'high' ? 0.16 : 0.1)
    if (mode === 'high') {
      subHit(76, 40, 0.18, 0.16, 0.08)
      note(147, 0.02, 0.4, { type: 'triangle', vol: 0.032, wet: 0.35 })
      note(220, 0.02, 0.4, { type: 'sine', vol: 0.022, wet: 0.35 })
    }
  }
  pulse()
  bedTimer = setInterval(pulse, period)
}

export function setTensionBed(mode = 'off') {
  if (mode === bedMode) return
  bedMode = mode
  stopBed()
  if (mode !== 'off') startBed(mode)
}
