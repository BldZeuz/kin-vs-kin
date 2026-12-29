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
  'flop', 'round', 'steal', 'start', 'buzz', 'reveal', 'points', 'miss', 'dup', 'strike', 'timeup', 'tick', 'award', 'stealWin', 'stealFail', 'win',
  'lights', 'option', 'right', 'lock', 'lifeline', 'safe', 'wrong', 'walk',
  'ring', 'offer', 'caseLow', 'caseHigh', 'deal', 'nodeal',
  'clue', 'dailyDouble', 'boardFill', 'bid', 'bidLock', 'ball',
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

  // A made-up studio hall: short early echoes, then a soft stereo tail.
  const tail = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.6), ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const data = tail.getChannelData(side)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2
    for (const [ms, amp] of [[13, 0.9], [23, 0.7], [37, 0.55], [53, 0.4]]) data[Math.floor(((ms + side * 5) / 1000) * ctx.sampleRate)] += amp * 3
  }
  const hall = ctx.createConvolver()
  hall.buffer = tail
  const warm = ctx.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 5200
  const wet = ctx.createGain()
  wet.gain.value = 0.9
  wetSend = ctx.createGain()
  wetSend.connect(hall).connect(warm).connect(wet).connect(master)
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

// A struck metal bell: one tone bends another, which gives the bright 'ding'.
function ding(freq, at, len = 1.1, vol = 0.24) {
  const t = ctx.currentTime + at
  const tone = ctx.createOscillator()
  const bend = ctx.createOscillator()
  const depth = ctx.createGain()
  const gain = ctx.createGain()
  tone.frequency.value = freq
  bend.frequency.value = freq * 3.5
  depth.gain.setValueAtTime(freq * 2.2, t)
  depth.gain.exponentialRampToValueAtTime(freq * 0.05, t + len * 0.5)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  bend.connect(depth).connect(tone.frequency)
  tone.connect(gain)
  connectOut(gain, 0.4)
  for (const o of [tone, bend]) { o.start(t); o.stop(t + len + 0.05) }
}

// The whole brass section on one chord.
const chord = (notes, at, len, vol = 0.1) => notes.forEach((f) => brass(f, at, len, vol, { wet: 0.32 }))

// Air rushing past, for banners and big moves.
function whoosh(at, len = 0.5, vol = 0.3, from = 300, to = 3600) {
  const t = ctx.currentTime + at
  const src = ctx.createBufferSource()
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.1
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + len)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + len * 0.6)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(filter).connect(gain)
  connectOut(gain, 0.25)
  src.start(t)
}

// A crowd shouting 'yeah': many slightly different voices through vowel filters.
function cheer(at, len = 1.4, vol = 0.05) {
  const t = ctx.currentTime + at
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(1, t + len * 0.22)
  out.gain.exponentialRampToValueAtTime(0.0001, t + len)
  for (const [freq, q, amp] of [[720, 5, 1], [1250, 7, 0.7], [2600, 8, 0.35]]) {
    const vowel = ctx.createBiquadFilter()
    vowel.type = 'bandpass'
    vowel.frequency.value = freq
    vowel.Q.value = q
    const g = ctx.createGain()
    g.gain.value = amp
    out.connect(vowel).connect(g)
    connectOut(g, 0.35)
  }
  for (let i = 0; i < 14; i++) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const base = 150 + Math.random() * 260
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(base * 0.86, t)
    o.frequency.linearRampToValueAtTime(base * (1.05 + Math.random() * 0.2), t + len * 0.3)
    o.frequency.linearRampToValueAtTime(base * 0.8, t + len)
    g.gain.value = vol
    o.connect(g).connect(out)
    o.start(t + Math.random() * 0.12)
    o.stop(t + len)
  }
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

// ---- upgraded cue library --------------------------------------------------
const SOUNDS = {
  flop: () => {
    whoosh(0, 0.16, 0.16, 500, 2400)
    knock(0.1)
  },
  round: () => {
    whoosh(0, 0.42, 0.26)
    chord([262, 330, 392], 0.36, 0.13)
    chord([262, 330, 392], 0.52, 0.13)
    chord([349, 440, 523], 0.68, 0.2)
    chord([392, 494, 587, 784], 0.92, 0.8, 0.12)
    subHit(130, 50, 0.92, 0.6, 0.4)
    cymbal(0.92, 1.1, 0.16)
  },
  // The other family's chance: a drum pulse under a rising line.
  steal: () => {
    [0, 0.2, 0.4, 0.6].forEach((t, i) => subHit(100 + i * 12, 44, t, 0.24, 0.34))
    ;[220, 262, 311, 370].forEach((f, i) => brass(f, i * 0.2, i === 3 ? 0.8 : 0.16, 0.14))
    whoosh(0.2, 0.7, 0.16)
  },
  start: () => {
    whoosh(0, 0.2, 0.16)
    ding(784, 0.16, 0.7, 0.18)
    ding(1175, 0.28, 0.9, 0.18)
  },
  buzz: () => {
    buzzerVoice(440, 0, 0.3, 0.2)
    ding(880, 0, 0.5, 0.16)
    subHit(150, 70, 0, 0.22, 0.26)
  },
  reveal: () => {
    whoosh(0, 0.22, 0.2)
    ding(1319, 0.2, 1.5, 0.3)
    ding(1976, 0.2, 1.1, 0.12)
    subHit(140, 60, 0.2, 0.18, 0.2)
    clapBurst(0.4, 0.9, 0.14)
  },
  points: () => {
    ding(988, 0, 0.5, 0.2)
    ding(1319, 0.08, 1, 0.24)
  },
  miss: () => {
    buzzerVoice(104, 0, 0.62, 0.34)
    buzzerVoice(110, 0, 0.62, 0.26)
    subHit(90, 44, 0, 0.5, 0.3)
  },
  dup: () => {
    buzzerVoice(165, 0, 0.14, 0.18)
    buzzerVoice(155, 0.18, 0.22, 0.18)
  },
  strike: () => {
    buzzerVoice(98, 0, 0.85, 0.42)
    buzzerVoice(104, 0, 0.85, 0.34)
    buzzerVoice(196, 0, 0.85, 0.14)
    subHit(120, 36, 0, 0.6, 0.5)
    noise(0, 0.12, 900, 0.5)
  },
  timeup: () => [0, 0.2, 0.4].forEach((t, i) => buzzerVoice(i === 2 ? 233 : 262, t, i === 2 ? 0.32 : 0.16, 0.17)),
  tick: () => {
    noise(0, 0.025, 2900, 0.26, { filterType: 'bandpass', q: 3.5, wet: 0.08 })
    note(920, 0, 0.03, { type: 'sine', vol: 0.09, wet: 0.05, attack: 0.002 })
  },
  award: () => {
    ding(1319, 0, 1.2, 0.26)
    whoosh(0.5, 0.4, 0.24)
    chord([392, 494, 587], 0.85, 0.13)
    chord([392, 494, 587], 1.0, 0.13)
    chord([523, 659, 784], 1.15, 0.24)
    chord([587, 740, 880, 1175], 1.43, 0.95, 0.12)
    subHit(140, 48, 1.43, 0.6, 0.42)
    cymbal(1.43, 1.2, 0.18)
    cheer(1.25, 1.8, 0.06)
    clapBurst(1.25, 1.9, 0.26)
  },
  stealWin: () => {
    ding(1319, 0, 1.2, 0.28)
    ding(1760, 0.12, 1, 0.2)
    whoosh(0.5, 0.4, 0.24)
    chord([392, 494, 587], 0.85, 0.13)
    chord([392, 494, 587], 1.0, 0.13)
    chord([523, 659, 784], 1.15, 0.24)
    chord([587, 740, 880, 1175], 1.43, 0.95, 0.12)
    subHit(140, 48, 1.43, 0.6, 0.42)
    cymbal(1.43, 1.2, 0.18)
    cheer(1.25, 1.8, 0.06)
    clapBurst(1.25, 1.9, 0.26)
  },
  stealFail: () => {
    buzzerVoice(98, 0, 0.8, 0.4)
    buzzerVoice(104, 0, 0.8, 0.32)
    subHit(120, 36, 0, 0.6, 0.46)
    whoosh(0.9, 0.4, 0.24)
    chord([392, 494, 587], 1.25, 0.13)
    chord([392, 494, 587], 1.4, 0.13)
    chord([523, 659, 784], 1.55, 0.24)
    chord([587, 740, 880, 1175], 1.83, 0.95, 0.12)
    subHit(140, 48, 1.83, 0.6, 0.42)
    cymbal(1.83, 1.2, 0.18)
    cheer(1.65, 1.8, 0.06)
    clapBurst(1.65, 1.9, 0.26)
  },
  win: () => {
    const line = [[392, 0], [523, 0.12], [494, 0.24], [659, 0.36], [587, 0.48], [784, 0.6], [1047, 0.76]]
    line.forEach(([f, at], i) => {
      brass(f, at, i === line.length - 1 ? 0.9 : 0.16, 0.16)
      bell(f, at, 0.55, 0.16)
    })
    subHit(130, 52, 0.76, 0.5, 0.32)
    chord([523, 659, 784], 0.76, 1.2, 0.08)
    cymbal(0.76, 1.4, 0.18)
    cheer(0.7, 2.4, 0.07)
    clapBurst(0.55, 2.6, 0.28)
  },
  // The studio goes dark: a long fall onto a low, open chord.
  lights: () => {
    whoosh(0, 0.95, 0.24, 3400, 180)
    ;[784, 659, 523, 392, 330, 262].forEach((f, i) => note(f, i * 0.1, 0.5, { type: 'triangle', vol: 0.1, wet: 0.5, attack: 0.004 }))
    subHit(110, 34, 0.72, 1.3, 0.46)
    ;[98, 147, 196, 233].forEach((f) => brass(f, 0.72, 1.3, 0.08, { wet: 0.45 }))
  },
  option: () => {
    whoosh(0, 0.12, 0.12, 700, 2600)
    ding(1047, 0.07, 0.3, 0.12)
  },
  // Final answer: a hard stop, then a tone that hangs there.
  lock: () => {
    knock(0)
    subHit(120, 34, 0, 1.1, 0.5)
    ;[147, 175, 208, 247].forEach((f) => brass(f, 0.02, 0.2, 0.12, { wet: 0.4 }))
    ;[294, 349, 415].forEach((f) => note(f, 0.2, 1.7, { type: 'sine', vol: 0.05, wet: 0.6, attack: 0.3 }))
    ding(587, 0.02, 1.5, 0.12)
  },
  right: () => {
    ;[784, 988, 1175].forEach((f, i) => ding(f, i * 0.09, 0.9, 0.2))
    chord([392, 494, 587], 0.3, 0.14)
    chord([440, 554, 659], 0.47, 0.14)
    chord([523, 659, 784, 1047], 0.64, 0.9, 0.12)
    subHit(140, 50, 0.64, 0.6, 0.4)
    cymbal(0.64, 1.1, 0.15)
    cheer(0.6, 1.5, 0.05)
    clapBurst(0.55, 1.8, 0.26)
  },
  lifeline: () => {
    whoosh(0, 0.4, 0.2)
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => ding(f, 0.1 + i * 0.07, 0.6, 0.16))
    subHit(130, 60, 0.42, 0.3, 0.22)
  },
  // A guaranteed amount: a bigger win, with a drum run into it.
  safe: () => {
    ;[784, 988, 1175].forEach((f, i) => ding(f, i * 0.09, 0.9, 0.2))
    for (let i = 0; i < 8; i++) snareHit(0.28 + i * 0.055, 0.08 + i * 0.022)
    chord([392, 494, 587], 0.34, 0.2)
    chord([440, 554, 659], 0.56, 0.2)
    chord([494, 622, 740], 0.78, 0.2)
    chord([523, 659, 784, 1047, 1319], 1, 1.3, 0.12)
    subHit(140, 44, 1, 0.8, 0.46)
    cymbal(1, 1.5, 0.2)
    cheer(0.9, 2.1, 0.07)
    clapBurst(0.85, 2.3, 0.28)
  },
  wrong: () => {
    subHit(120, 32, 0, 1.2, 0.52)
    ;[311, 294, 277, 233].forEach((f, i) => brass(f, i * 0.2, i === 3 ? 1.1 : 0.2, 0.16, { to: f * (i === 3 ? 0.8 : 0.98), wet: 0.4 }))
    ;[117, 139, 165].forEach((f) => brass(f, 0.6, 1.1, 0.1, { to: f * 0.9, wet: 0.4 }))
    whoosh(0, 0.7, 0.2, 2400, 160)
  },
  walk: () => {
    ;[392, 494, 587, 784].forEach((f, i) => ding(f, i * 0.12, 0.8, 0.16))
    chord([262, 330, 392], 0.5, 0.35, 0.09)
    chord([349, 440, 523], 0.88, 0.9, 0.09)
    clapBurst(0.6, 1.9, 0.26)
  },
  // An old desk telephone: two bells hammered in quick turns.
  ring: () => {
    for (const start of [0, 0.75]) {
      for (let i = 0; i < 11; i++) {
        const at = start + i * 0.045
        ding(i % 2 ? 1480 : 1245, at, 0.16, 0.24)
        noise(at, 0.012, 3200, 0.1)
      }
    }
    subHit(80, 46, 0, 1.2, 0.2)
  },
  // The latches click, then relief...
  caseLow: () => {
    knock(0); knock(0.12)
    whoosh(0.2, 0.3, 0.2)
    chord([523, 659, 784], 0.55, 0.22, 0.09)
    chord([587, 740, 880, 1175], 0.75, 0.75, 0.09)
    ding(1760, 0.75, 1.1, 0.14)
    clapBurst(0.8, 1.1, 0.18)
  },
  // ...or a groan as a big prize goes.
  caseHigh: () => {
    knock(0); knock(0.12)
    whoosh(0.2, 0.3, 0.2)
    subHit(150, 36, 0.55, 0.9, 0.5)
    chord([233, 277, 330, 392], 0.55, 0.3, 0.1)
    chord([208, 247, 294, 349], 0.85, 1.1, 0.1)
  },
  // The number slams onto the screen.
  offer: () => {
    whoosh(0, 0.42, 0.32)
    subHit(120, 34, 0.44, 1.1, 0.55)
    cymbal(0.44, 1.1, 0.12)
    chord([110, 165, 220, 262], 0.44, 1.3, 0.12)
    for (let i = 0; i < 4; i++) subHit(74, 44, 1.1 + i * 0.32 + (i % 2) * 0.08, 0.2, 0.32)
  },
  deal: () => {
    subHit(140, 50, 0, 0.35, 0.4)
    chord([392, 494, 587], 0.04, 0.16, 0.11)
    chord([440, 554, 659], 0.22, 0.16, 0.11)
    chord([523, 659, 784, 1047], 0.4, 1.4, 0.12)
    cymbal(0.4, 1.4, 0.14)
    cheer(0.45, 2.2, 0.07)
    clapBurst(0.5, 2.2, 0.26)
  },
  // The glass lid slams shut.
  nodeal: () => {
    noise(0, 0.09, 1900, 0.5)
    subHit(170, 44, 0, 0.5, 0.52)
    chord([196, 294, 392], 0.12, 0.16, 0.12)
    chord([233, 349, 466, 587], 0.32, 0.8, 0.12)
    clapBurst(0.4, 1.3, 0.2)
  },
  // A clue fills the screen.
  clue: () => {
    whoosh(0, 0.26, 0.24)
    ding(659, 0.18, 0.6, 0.2)
    ding(988, 0.18, 0.9, 0.16)
    subHit(110, 58, 0.18, 0.25, 0.24)
  },
  dailyDouble: () => {
    for (let i = 0; i < 12; i++) ding([784, 988, 1175, 1568][i % 4] * (i > 7 ? 2 : 1), i * 0.055, 0.3, 0.12)
    whoosh(0, 0.7, 0.26)
    subHit(130, 40, 0.7, 0.8, 0.48)
    chord([523, 659, 784, 988], 0.7, 0.2, 0.11)
    chord([587, 740, 880, 1175], 0.94, 1.3, 0.12)
    cymbal(0.7, 1.4, 0.14)
    clapBurst(0.95, 1.5, 0.2)
  },
  // The values pop onto the wall in a quick ripple.
  boardFill: () => {
    const steps = [523, 784, 659, 1047, 880, 1319, 1175, 1568]
    for (let i = 0; i < 16; i++) ding(steps[i % 8] * (i > 7 ? 1.5 : 1), i * 0.07, 0.22, 0.26)
    ding(2093, 1.16, 1, 0.16)
  },
  // One step down the bidding ladder.
  bid: () => {
    ding(1175, 0, 0.3, 0.2)
    ding(880, 0.09, 0.5, 0.2)
    snareHit(0.09, 0.16)
  },
  bidLock: () => {
    snareHit(0, 0.2); snareHit(0.12, 0.24)
    subHit(130, 42, 0.24, 0.6, 0.46)
    chord([294, 440, 587], 0.24, 0.18, 0.12)
    chord([330, 494, 659, 988], 0.46, 0.8, 0.12)
    cymbal(0.46, 0.8, 0.12)
  },
  // A ball rattles down the chute and lands.
  ball: () => {
    for (let i = 0; i < 6; i++) knock(i * 0.075 + i * i * 0.006)
    subHit(120, 60, 0.68, 0.25, 0.3)
    ding(1047, 0.68, 0.7, 0.22)
    ding(1568, 0.78, 1.1, 0.2)
  },

  // ---- Party Soundboard Cues ----
  applause: () => {
    clapBurst(0, 2.4, 0.32)
    cheer(0.05, 2.2, 0.07)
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

  // Quiet thinking music: a plucked four-chord loop, with a heartbeat when it is tense.
  const high = mode === 'high'
  const period = high ? 300 : 420
  const LOOP = high
    ? [[147, 175, 220, 175], [147, 175, 220, 262], [117, 147, 175, 147], [131, 165, 196, 233]]
    : [[131, 196, 262, 196], [110, 165, 220, 165], [175, 220, 262, 220], [196, 247, 294, 247]]
  let step = 0
  const pulse = () => {
    if (!ctx || ctx.state !== 'running') return
    const bar = LOOP[Math.floor(step / 4) % 4]
    const f = bar[step % 4]
    note(f * 2, 0, 0.32, { type: 'triangle', vol: 0.045, wet: 0.35, attack: 0.004 })
    if (step % 4 === 0) note(bar[0] / 2, 0, 0.7, { type: 'sine', vol: 0.12, wet: 0.1 })
    if (step % 2) noise(0, 0.03, 7000, 0.03, { filterType: 'highpass', wet: 0.1 })
    if (high && step % 4 < 2) subHit(76, 40, 0, 0.18, step % 4 ? 0.1 : 0.18)
    step++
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
