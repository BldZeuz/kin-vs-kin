// Broadcast-grade Web Audio game-show synthesizer with drop-in custom audio support.
// Any .mp3/.wav/.ogg/.m4a/.webm placed in public/sounds/ overrides its matching slot.
let ctx = null
let mixBus = null
let bedBus = null
let master = null
let masterGain = null
let wetSend = null
let whiteNoiseBuffer = null
let pinkNoiseBuffer = null

const customUrls = new Map() // lower-case slot name -> URL
const customBuffers = new Map() // lower-case slot name -> AudioBuffer
const loadingBuffers = new Set()
const activeCustomSources = new Map() // lower-case slot name -> { src, gain }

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
  ['crowdAww', 'Crowd Aww'],
  ['gasp', 'Crowd Gasp'],
  ['start1', 'faceoff'],
  ['tension1', 'tension'],
]

export const SOUND_SLOTS = [
  'flop', 'round', 'steal', 'start', 'buzz', 'reveal', 'points', 'miss', 'dup', 'strike', 'timeup', 'tick', 'award', 'stealWin', 'stealFail', 'win',
  'lights', 'option', 'right', 'lock', 'lifeline', 'safe', 'wrong', 'walk',
  'ring', 'offer', 'caseLow', 'caseHigh', 'deal', 'nodeal',
  'clue', 'dailyDouble', 'boardFill', 'bid', 'bidLock', 'ball',
  'applause', 'drumroll', 'airhorn', 'sad', 'rimshot', 'tension', 'crowdAww', 'gasp',
  'bgm_tension',
]

const DUCK_DURATIONS = {
  round: 1.5,
  steal: 1.2,
  strike: 1.1,
  award: 2.6,
  stealWin: 2.8,
  stealFail: 3.0,
  win: 2.9,
  lights: 1.7,
  right: 2.0,
  safe: 2.6,
  wrong: 1.8,
  offer: 2.0,
  caseHigh: 1.6,
  deal: 2.5,
  dailyDouble: 2.2,
  applause: 2.4,
  drumroll: 2.3,
  airhorn: 1.2,
  sad: 1.8,
  tension: 1.1,
  crowdAww: 1.3,
  gasp: 0.9,
  start1: 1.5,
  tension1: 1.1,
}

const clampPos = (v) => Math.max(0.0001, v)
const clampFreq = (f) => Math.max(20, Math.min(20000, f))

function createNoiseBuffers(audioCtx) {
  const len = Math.ceil(audioCtx.sampleRate * 2.5)
  const white = audioCtx.createBuffer(1, len, audioCtx.sampleRate)
  const wData = white.getChannelData(0)
  for (let i = 0; i < len; i++) wData[i] = Math.random() * 2 - 1

  const pink = audioCtx.createBuffer(1, len, audioCtx.sampleRate)
  const pData = pink.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.96900 * b2 + w * 0.1538520
    b3 = 0.86650 * b3 + w * 0.3104856
    b4 = 0.55000 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.0168980
    pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11))
    b6 = w * 0.115926
  }
  whiteNoiseBuffer = white
  pinkNoiseBuffer = pink
}

function ensureGraph() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  ctx = new AudioCtx()

  // Studio mastering chain: mixBus -> warmth -> presence -> glue compressor -> brickwall limiter -> output
  mixBus = ctx.createGain()
  mixBus.gain.value = 1

  bedBus = ctx.createGain()
  bedBus.gain.value = 1
  bedBus.connect(mixBus)

  const warmShelf = ctx.createBiquadFilter()
  warmShelf.type = 'lowshelf'
  warmShelf.frequency.value = 120
  warmShelf.gain.value = 2.5

  const presenceShelf = ctx.createBiquadFilter()
  presenceShelf.type = 'highshelf'
  presenceShelf.frequency.value = 3500
  presenceShelf.gain.value = 1.8

  master = ctx.createDynamicsCompressor()
  master.threshold.value = -14
  master.knee.value = 18
  master.ratio.value = 4.5
  master.attack.value = 0.004
  master.release.value = 0.16

  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -1.5
  limiter.knee.value = 4
  limiter.ratio.value = 20
  limiter.attack.value = 0.002
  limiter.release.value = 0.06

  masterGain = ctx.createGain()
  masterGain.gain.value = 0.88

  mixBus.connect(warmShelf).connect(presenceShelf).connect(master).connect(limiter).connect(masterGain).connect(ctx.destination)

  // Shared zero-GC noise buffers
  createNoiseBuffers(ctx)

  // Stereo studio hall: tight early reflections + smooth 1.7s tail, band-limited so bass stays clean
  const tail = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.7), ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const data = tail.getChannelData(side)
    for (let i = 0; i < data.length; i++) {
      const env = (1 - i / data.length) ** 2.9
      const fadeIn = Math.min(1, i / (ctx.sampleRate * 0.012))
      data[i] = (Math.random() * 2 - 1) * env * fadeIn * 0.55
    }
    const taps = [[11, 0.72], [19, 0.58], [31, 0.44], [47, 0.34], [67, 0.22]]
    for (const [ms, amp] of taps) {
      const idx = Math.floor(((ms + side * 6) / 1000) * ctx.sampleRate)
      if (idx < data.length) data[idx] += amp * 2.2
    }
  }
  const hall = ctx.createConvolver()
  hall.buffer = tail
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 220
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 5600
  const wet = ctx.createGain()
  wet.gain.value = 0.85

  wetSend = ctx.createGain()
  wetSend.connect(hp).connect(hall).connect(lp).connect(wet).connect(mixBus)
  return ctx
}

function connectOut(node, wet = 0.15, pan = 0) {
  let out = node
  if (pan !== 0 && ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    node.connect(panner)
    out = panner
  }
  out.connect(mixBus)
  if (wet > 0 && wetSend) {
    const send = ctx.createGain()
    send.gain.value = wet
    out.connect(send).connect(wetSend)
  }
}

function duckBed(durationSec = 1.2) {
  if (!ctx || !bedBus || bedMode === 'off') return
  const now = ctx.currentTime
  const dur = Math.max(0.25, Math.min(4.5, durationSec))
  bedBus.gain.cancelScheduledValues(now)
  bedBus.gain.setValueAtTime(clampPos(bedBus.gain.value), now)
  bedBus.gain.linearRampToValueAtTime(0.24, now + 0.04)
  bedBus.gain.setValueAtTime(0.24, now + Math.max(0.08, dur * 0.65))
  bedBus.gain.exponentialRampToValueAtTime(1, now + dur + 0.35)
}

function playNoiseSource(buffer, at, len, freq, vol, { filterType = 'lowpass', q = 1, wet = 0.12, pan = 0, toFreq = null, envMode = 'decay' } = {}) {
  const safeLen = Math.max(0.015, len)
  const t = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const maxStart = Math.max(0, buffer.duration - safeLen - 0.02)
  const offset = maxStart > 0 ? Math.random() * maxStart : 0

  const filter = ctx.createBiquadFilter()
  filter.type = filterType
  filter.Q.value = q
  filter.frequency.setValueAtTime(clampFreq(freq), t)
  if (toFreq !== null && toFreq !== freq) {
    filter.frequency.exponentialRampToValueAtTime(clampFreq(toFreq), t + safeLen)
  }

  const gain = ctx.createGain()
  const peak = clampPos(vol)
  if (envMode === 'whoosh') {
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + safeLen * 0.6)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)
  } else if (envMode === 'swell') {
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + safeLen * 0.25)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)
  } else {
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.006, safeLen * 0.25))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)
  }

  src.connect(filter).connect(gain)
  connectOut(gain, wet, pan)
  src.start(t, offset, safeLen + 0.03)
  src.stop(t + safeLen + 0.04)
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
function note(freq, at, len, { type = 'triangle', vol = 0.25, to = freq, wet = 0.15, attack = 0.01, pan = 0, dest = null } = {}) {
  const safeLen = Math.max(0.02, len)
  const safeAtk = Math.min(attack, safeLen * 0.45)
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(clampFreq(freq), t)
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(clampFreq(to), t + safeLen)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(clampPos(vol), t + safeAtk)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)
  osc.connect(gain)
  if (dest) gain.connect(dest)
  else connectOut(gain, wet, pan)
  osc.start(t)
  osc.stop(t + safeLen + 0.04)
}

function bell(freq, at, len = 0.45, vol = 0.22, pan = 0) {
  note(freq, at, len, { type: 'sine', vol, wet: 0.36, attack: 0.005, pan })
  note(freq * 2, at, len * 0.65, { type: 'triangle', vol: vol * 0.42, wet: 0.32, attack: 0.004, pan: pan * 0.8 })
  note(freq * 3, at, len * 0.35, { type: 'sine', vol: vol * 0.18, wet: 0.42, attack: 0.003, pan: -pan * 0.6 })
}

function timpani(freq, at, len = 0.55, vol = 0.36, pan = 0) {
  note(freq * 1.45, at, len, { type: 'sine', to: freq * 0.88, vol, wet: 0.28, attack: 0.004, pan })
  note(freq * 2.15, at, len * 0.35, { type: 'triangle', to: freq * 1.8, vol: vol * 0.28, wet: 0.24, attack: 0.003, pan })
  playNoiseSource(whiteNoiseBuffer, at, 0.06, 620, vol * 0.42, { filterType: 'bandpass', q: 1.4, wet: 0.22, pan })
}

function brass(freq, at, len = 0.32, vol = 0.18, { to = freq, wet = 0.28, pan = 0, scoop = true, vibrato = 0 } = {}) {
  const safeLen = Math.max(0.05, len)
  const t = ctx.currentTime + at
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 2.4
  filter.frequency.setValueAtTime(480, t)
  filter.frequency.exponentialRampToValueAtTime(3000, t + Math.min(0.055, safeLen * 0.25))
  filter.frequency.exponentialRampToValueAtTime(980, t + safeLen)

  const gain = ctx.createGain()
  const peak = clampPos(vol)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.018)
  gain.gain.setValueAtTime(clampPos(peak * 0.86), t + Math.max(0.025, safeLen * 0.68))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)

  let lfoGain = null
  if (vibrato > 0) {
    const lfo = ctx.createOscillator()
    lfoGain = ctx.createGain()
    lfo.frequency.value = 5.4
    lfoGain.gain.setValueAtTime(0.0001, t)
    lfoGain.gain.exponentialRampToValueAtTime(vibrato, t + Math.min(0.25, safeLen * 0.35))
    lfo.connect(lfoGain)
    lfo.start(t)
    lfo.stop(t + safeLen + 0.04)
  }

  for (const detune of [1, 1.0055, 0.9948]) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    const base = clampFreq(freq * detune)
    if (scoop) {
      osc.frequency.setValueAtTime(clampFreq(base * 0.987), t)
      osc.frequency.exponentialRampToValueAtTime(base, t + Math.min(0.022, safeLen * 0.25))
    } else {
      osc.frequency.setValueAtTime(base, t)
    }
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(clampFreq(to * detune), t + safeLen)
    if (lfoGain) lfoGain.connect(osc.frequency)
    osc.connect(filter)
    osc.start(t)
    osc.stop(t + safeLen + 0.04)
  }

  // Soft sub-octave weight for warm studio brass
  const sub = ctx.createOscillator()
  const subGain = ctx.createGain()
  sub.type = 'triangle'
  sub.frequency.setValueAtTime(clampFreq(freq * 0.5), t)
  if (to !== freq) sub.frequency.exponentialRampToValueAtTime(clampFreq(to * 0.5), t + safeLen)
  subGain.gain.value = 0.28
  sub.connect(subGain).connect(filter)
  sub.start(t)
  sub.stop(t + safeLen + 0.04)

  filter.connect(gain)
  connectOut(gain, wet, pan)
}

// Bright FM struck bell with crisp metallic strike click and harmonic shimmer.
function ding(freq, at, len = 1.1, vol = 0.24, pan = 0) {
  const safeLen = Math.max(0.08, len)
  const t = ctx.currentTime + at
  const tone = ctx.createOscillator()
  const bend = ctx.createOscillator()
  const depth = ctx.createGain()
  const gain = ctx.createGain()
  tone.frequency.value = clampFreq(freq)
  bend.frequency.value = clampFreq(freq * 3.5)
  depth.gain.setValueAtTime(clampPos(freq * 2.4), t)
  depth.gain.exponentialRampToValueAtTime(clampPos(freq * 0.04), t + safeLen * 0.45)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(clampPos(vol), t + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)
  bend.connect(depth).connect(tone.frequency)
  tone.connect(gain)
  connectOut(gain, 0.42, pan)
  for (const o of [tone, bend]) { o.start(t); o.stop(t + safeLen + 0.05) }

  // Crisp metallic hammer click
  playNoiseSource(whiteNoiseBuffer, at, 0.014, Math.min(9000, freq * 3.2), vol * 0.22, { filterType: 'highpass', q: 1.2, wet: 0.2, pan })
}

// Sparkling left-to-right harp / celesta glissando.
function harpGliss(notes, at = 0, step = 0.045, vol = 0.14) {
  const n = Math.max(1, notes.length - 1)
  notes.forEach((f, i) => {
    const pan = -0.65 + (i / n) * 1.3
    ding(f, at + i * step, 0.72, vol, pan)
  })
}

// Wide stereo brass section chord.
function chord(notes, at, len, vol = 0.1, opts = {}) {
  const n = Math.max(1, notes.length - 1)
  notes.forEach((f, i) => {
    const pan = notes.length === 1 ? 0 : -0.35 + (i / n) * 0.7
    brass(f, at, len, vol, { wet: 0.34, pan, ...opts })
  })
}

// Air rushing past, for banners and big moves.
function whoosh(at, len = 0.5, vol = 0.3, from = 300, to = 3600, pan = 0) {
  playNoiseSource(pinkNoiseBuffer, at, len, from, vol, { filterType: 'bandpass', q: 1.2, wet: 0.26, pan, toFreq: to, envMode: 'whoosh' })
}

// Warm studio crowd cheer: pink-noise vowel roar blended with stereo-spread voices.
function cheer(at, len = 1.4, vol = 0.045) {
  const safeLen = Math.max(0.2, len)
  const t = ctx.currentTime + at
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(1, t + safeLen * 0.2)
  out.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)

  for (const [freq, q, amp, pan] of [[720, 4.2, 0.95, -0.4], [1280, 5.5, 0.72, 0.35], [2500, 6.2, 0.38, 0]]) {
    const vowel = ctx.createBiquadFilter()
    vowel.type = 'bandpass'
    vowel.frequency.value = freq
    vowel.Q.value = q
    const g = ctx.createGain()
    g.gain.value = amp
    out.connect(vowel).connect(g)
    connectOut(g, 0.36, pan)
  }

  for (let i = 0; i < 12; i++) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const base = 155 + Math.random() * 255
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(base * 0.88, t)
    o.frequency.linearRampToValueAtTime(base * (1.06 + Math.random() * 0.16), t + safeLen * 0.32)
    o.frequency.linearRampToValueAtTime(base * 0.82, t + safeLen)
    g.gain.value = vol * 0.7
    o.connect(g).connect(out)
    o.start(t + Math.random() * 0.1)
    o.stop(t + safeLen + 0.02)
  }

  playNoiseSource(pinkNoiseBuffer, at, safeLen, 900, vol * 4.5, { filterType: 'bandpass', q: 1.6, wet: 0.38, pan: -0.3, toFreq: 1450, envMode: 'swell' })
  playNoiseSource(pinkNoiseBuffer, at + 0.05, safeLen * 0.9, 1300, vol * 3.8, { filterType: 'bandpass', q: 1.9, wet: 0.38, pan: 0.3, toFreq: 1850, envMode: 'swell' })
}

// Studio crowd reaction: descending "awwww!" formant groan.
function crowdGroan(at, len = 1.05, vol = 0.18) {
  const safeLen = Math.max(0.3, len)
  const t = ctx.currentTime + at
  const out = ctx.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(1, t + safeLen * 0.18)
  out.gain.setValueAtTime(0.88, t + safeLen * 0.55)
  out.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)

  for (const [fStart, fEnd, q, amp, pan] of [[780, 420, 4.5, 0.9, -0.35], [1120, 680, 5.2, 0.6, 0.35]]) {
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(fStart, t)
    f.frequency.exponentialRampToValueAtTime(fEnd, t + safeLen)
    const g = ctx.createGain()
    g.gain.value = amp
    out.connect(f).connect(g)
    connectOut(g, 0.4, pan)
  }

  for (let i = 0; i < 9; i++) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const base = 180 + Math.random() * 140
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(base * 1.06, t)
    o.frequency.exponentialRampToValueAtTime(base * 0.72, t + safeLen)
    g.gain.value = vol * 0.16
    o.connect(g).connect(out)
    o.start(t + Math.random() * 0.05)
    o.stop(t + safeLen + 0.02)
  }

  playNoiseSource(pinkNoiseBuffer, at, safeLen, 950, vol * 1.15, { filterType: 'bandpass', q: 2.2, wet: 0.35, toFreq: 480, envMode: 'swell' })
}

// Sudden studio breathy intake gasp + subtle sub thump.
function crowdGasp(at = 0, len = 0.45, vol = 0.28) {
  subHit(110, 46, at, 0.22, vol * 0.7)
  playNoiseSource(pinkNoiseBuffer, at, len, 650, vol * 1.2, { filterType: 'bandpass', q: 2.0, wet: 0.36, pan: -0.35, toFreq: 2100, envMode: 'whoosh' })
  playNoiseSource(whiteNoiseBuffer, at + 0.02, len * 0.85, 1100, vol * 0.7, { filterType: 'bandpass', q: 2.6, wet: 0.38, pan: 0.35, toFreq: 2600, envMode: 'whoosh' })
}

function subHit(from, to, at, len = 0.45, vol = 0.42) {
  note(from, at, len, { type: 'sine', to, vol, wet: 0.06, attack: 0.004 })
  note(from * 0.5 + 30, at, len * 0.7, { type: 'triangle', to: Math.max(28, to * 0.8), vol: vol * 0.4, wet: 0.04, attack: 0.004 })
}

function buzzerVoice(freq, at, len = 0.22, vol = 0.17, pan = 0) {
  const safeLen = Math.max(0.05, len)
  const t = ctx.currentTime + at
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = Math.min(2200, freq * 2.9)
  filter.Q.value = 1.0
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(clampPos(vol), t + 0.007)
  gain.gain.setValueAtTime(clampPos(vol * 0.92), t + Math.max(0.015, safeLen - 0.03))
  gain.gain.exponentialRampToValueAtTime(0.0001, t + safeLen)

  for (const [type, mult] of [['sawtooth', 1], ['square', 1.009], ['sawtooth', 0.5]]) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(clampFreq(freq * mult), t)
    osc.connect(filter)
    osc.start(t)
    osc.stop(t + safeLen + 0.03)
  }
  filter.connect(gain)
  connectOut(gain, 0.08, pan)
}

function noise(at, len, freq, vol = 0.4, opts = {}) {
  playNoiseSource(whiteNoiseBuffer, at, len, freq, vol, opts)
}

function snareHit(at, vol = 0.24, pan = 0) {
  noise(at, 0.11, 2300, vol, { filterType: 'bandpass', q: 0.75, wet: 0.2, pan })
  note(198, at, 0.06, { type: 'triangle', to: 92, vol: vol * 0.65, wet: 0.08, attack: 0.003, pan })
}

function cymbal(at, len = 1.0, vol = 0.2) {
  playNoiseSource(whiteNoiseBuffer, at, len, 6200, vol * 0.85, { filterType: 'highpass', q: 0.6, wet: 0.4, pan: -0.35 })
  playNoiseSource(whiteNoiseBuffer, at + 0.01, len * 0.92, 7400, vol * 0.75, { filterType: 'highpass', q: 0.7, wet: 0.4, pan: 0.35 })
}

function clapBurst(at, len = 1.4, vol = 0.28) {
  const hits = Math.max(10, Math.floor(len * 28))
  for (let i = 0; i < hits; i++) {
    const pos = at + (i / hits) * len * 0.86 + Math.random() * 0.055
    const progress = Math.max(0, Math.min(1, (pos - at) / len))
    const env = Math.sin(progress * Math.PI)
    const freq = 850 + Math.random() * 1750
    const dur = 0.055 + Math.random() * 0.06
    const pan = (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.6)
    playNoiseSource(whiteNoiseBuffer, pos, dur, freq, vol * (0.35 + env * 0.72), { filterType: 'bandpass', q: 1.4, wet: 0.34, pan })
  }
}

const knock = (at = 0, pan = 0) => {
  noise(at, 0.065, 980, 0.42, { pan })
  note(205, at, 0.085, { to: 102, vol: 0.26, wet: 0.08, attack: 0.003, pan })
}

// ---- broadcast cue library -------------------------------------------------
const SOUNDS = {
  flop: () => {
    whoosh(0, 0.16, 0.17, 500, 2600)
    knock(0.09)
  },
  round: () => {
    whoosh(0, 0.42, 0.26)
    timpani(110, 0.34, 0.35, 0.26, -0.25)
    chord([262, 330, 392], 0.36, 0.13)
    chord([262, 330, 392], 0.52, 0.13)
    chord([349, 440, 523], 0.68, 0.2)
    chord([392, 494, 587, 784], 0.92, 0.85, 0.12)
    timpani(98, 0.92, 0.65, 0.42)
    cymbal(0.92, 1.15, 0.18)
  },
  steal: () => {
    [0, 0.2, 0.4, 0.6].forEach((t, i) => timpani(92 + i * 11, t, 0.28, 0.34, i % 2 ? 0.2 : -0.2))
    ;[220, 262, 311, 370].forEach((f, i) => brass(f, i * 0.2, i === 3 ? 0.82 : 0.17, 0.15, { pan: -0.25 + i * 0.16 }))
    whoosh(0.18, 0.72, 0.18)
  },
  start: () => {
    whoosh(0, 0.19, 0.17)
    ding(784, 0.15, 0.72, 0.18, -0.2)
    ding(1175, 0.27, 0.92, 0.2, 0.2)
  },
  buzz: () => {
    buzzerVoice(440, 0, 0.28, 0.22)
    ding(880, 0, 0.52, 0.18, -0.15)
    ding(1319, 0.02, 0.42, 0.11, 0.15)
    subHit(155, 68, 0, 0.22, 0.28)
  },
  reveal: () => {
    whoosh(0, 0.2, 0.2)
    ding(1319, 0.18, 1.5, 0.3, -0.12)
    ding(1976, 0.19, 1.15, 0.15, 0.16)
    subHit(140, 58, 0.18, 0.18, 0.22)
    clapBurst(0.38, 0.95, 0.15)
  },
  points: () => {
    ding(988, 0, 0.52, 0.21, -0.18)
    ding(1319, 0.08, 1.0, 0.24, 0.18)
    ding(1976, 0.14, 0.75, 0.1, 0.35)
  },
  miss: () => {
    buzzerVoice(104, 0, 0.62, 0.34, -0.12)
    buzzerVoice(110, 0, 0.62, 0.28, 0.12)
    subHit(90, 42, 0, 0.52, 0.32)
  },
  dup: () => {
    buzzerVoice(168, 0, 0.14, 0.19, -0.15)
    buzzerVoice(152, 0.18, 0.24, 0.2, 0.15)
  },
  // Gritty double-pulse classic game-show X buzzer.
  strike: () => {
    buzzerVoice(98, 0, 0.14, 0.42, -0.1)
    buzzerVoice(104, 0, 0.14, 0.36, 0.1)
    buzzerVoice(98, 0.15, 0.72, 0.42, -0.12)
    buzzerVoice(104, 0.15, 0.72, 0.36, 0.12)
    buzzerVoice(196, 0.15, 0.72, 0.16, 0)
    timpani(88, 0, 0.65, 0.46)
    noise(0, 0.12, 950, 0.52)
  },
  timeup: () => [0, 0.2, 0.4].forEach((t, i) => buzzerVoice(i === 2 ? 233 : 262, t, i === 2 ? 0.36 : 0.16, 0.19, i === 1 ? 0.15 : -0.15)),
  tick: (opts) => {
    const pitch = Math.max(0.85, Math.min(1.5, Number(opts?.pitch) || 1))
    noise(0, 0.024, 2900 * pitch, 0.28, { filterType: 'bandpass', q: 3.6, wet: 0.08 })
    note(920 * pitch, 0, 0.032, { type: 'sine', vol: 0.1, wet: 0.06, attack: 0.002 })
  },
  award: () => {
    ding(1319, 0, 1.25, 0.26, -0.15)
    harpGliss([784, 988, 1175, 1568], 0.12, 0.05, 0.1)
    whoosh(0.5, 0.4, 0.24)
    chord([392, 494, 587], 0.85, 0.13)
    chord([392, 494, 587], 1.0, 0.13)
    chord([523, 659, 784], 1.15, 0.24)
    chord([587, 740, 880, 1175], 1.43, 1.0, 0.12)
    timpani(110, 1.43, 0.65, 0.42)
    cymbal(1.43, 1.25, 0.18)
    cheer(1.25, 1.9, 0.055)
    clapBurst(1.25, 2.0, 0.27)
  },
  stealWin: () => {
    ding(1319, 0, 1.2, 0.28, -0.25)
    ding(1760, 0.11, 1.05, 0.22, 0.25)
    harpGliss([587, 740, 880, 1175, 1480, 1760], 0.22, 0.042, 0.11)
    whoosh(0.5, 0.4, 0.24)
    chord([392, 494, 587], 0.85, 0.13)
    chord([392, 494, 587], 1.0, 0.13)
    chord([523, 659, 784], 1.15, 0.24)
    chord([587, 740, 880, 1175], 1.43, 1.0, 0.12)
    timpani(110, 1.43, 0.65, 0.44)
    cymbal(1.43, 1.25, 0.2)
    cheer(1.25, 1.95, 0.06)
    clapBurst(1.25, 2.05, 0.28)
  },
  stealFail: () => {
    buzzerVoice(98, 0, 0.78, 0.4, -0.1)
    buzzerVoice(104, 0, 0.78, 0.34, 0.1)
    timpani(88, 0, 0.6, 0.46)
    whoosh(0.9, 0.4, 0.24)
    chord([392, 494, 587], 1.25, 0.13)
    chord([392, 494, 587], 1.4, 0.13)
    chord([523, 659, 784], 1.55, 0.24)
    chord([587, 740, 880, 1175], 1.83, 0.98, 0.12)
    timpani(110, 1.83, 0.65, 0.42)
    cymbal(1.83, 1.25, 0.18)
    cheer(1.65, 1.85, 0.055)
    clapBurst(1.65, 1.95, 0.26)
  },
  win: () => {
    const line = [[392, 0], [523, 0.12], [494, 0.24], [659, 0.36], [587, 0.48], [784, 0.6], [1047, 0.76]]
    line.forEach(([f, at], i) => {
      const pan = -0.35 + (i / (line.length - 1)) * 0.7
      brass(f, at, i === line.length - 1 ? 0.95 : 0.16, 0.16, { pan })
      bell(f, at, 0.58, 0.16, -pan * 0.5)
    })
    harpGliss([523, 659, 784, 1047, 1319, 1568, 2093], 0.68, 0.04, 0.1)
    timpani(131, 0.76, 0.6, 0.4)
    chord([523, 659, 784, 1047], 0.76, 1.25, 0.085)
    cymbal(0.76, 1.45, 0.2)
    cheer(0.7, 2.4, 0.065)
    clapBurst(0.55, 2.65, 0.29)
  },
  lights: () => {
    whoosh(0, 0.95, 0.24, 3600, 180)
    for (let i = 0; i < 6; i++) timpani(78 + i * 4, i * 0.11, 0.24, 0.12 + i * 0.025, i % 2 ? 0.25 : -0.25)
    ;[784, 659, 523, 392, 330, 262].forEach((f, i) => note(f, i * 0.1, 0.52, { type: 'triangle', vol: 0.11, wet: 0.52, attack: 0.004, pan: 0.5 - i * 0.2 }))
    timpani(65, 0.72, 1.35, 0.46)
    chord([98, 147, 196, 233], 0.72, 1.35, 0.085, { wet: 0.48, scoop: false })
  },
  option: () => {
    whoosh(0, 0.12, 0.13, 700, 2600)
    ding(1047, 0.07, 0.34, 0.14)
  },
  lock: () => {
    knock(0)
    timpani(73, 0, 1.15, 0.52)
    chord([147, 175, 208, 247], 0.02, 0.22, 0.12, { wet: 0.44, scoop: false })
    ;[294, 349, 415].forEach((f, i) => note(f, 0.2, 1.75, { type: 'sine', vol: 0.055, wet: 0.62, attack: 0.28, pan: -0.3 + i * 0.3 }))
    ding(587, 0.02, 1.55, 0.14)
  },
  right: () => {
    ;[784, 988, 1175].forEach((f, i) => ding(f, i * 0.09, 0.92, 0.2, -0.25 + i * 0.25))
    chord([392, 494, 587], 0.3, 0.14)
    chord([440, 554, 659], 0.47, 0.14)
    chord([523, 659, 784, 1047], 0.64, 0.95, 0.12)
    timpani(131, 0.64, 0.62, 0.42)
    cymbal(0.64, 1.15, 0.17)
    cheer(0.6, 1.55, 0.05)
    clapBurst(0.55, 1.85, 0.26)
  },
  lifeline: () => {
    whoosh(0, 0.4, 0.22)
    harpGliss([523, 659, 784, 1047, 1319, 1568], 0.08, 0.055, 0.16)
    timpani(110, 0.42, 0.35, 0.26)
  },
  safe: () => {
    ;[784, 988, 1175].forEach((f, i) => ding(f, i * 0.09, 0.9, 0.2, -0.25 + i * 0.25))
    for (let i = 0; i < 8; i++) snareHit(0.28 + i * 0.055, 0.09 + i * 0.022, i % 2 ? 0.2 : -0.2)
    harpGliss([523, 659, 784, 1047, 1319, 1568, 2093], 0.62, 0.042, 0.1)
    chord([392, 494, 587], 0.34, 0.2)
    chord([440, 554, 659], 0.56, 0.2)
    chord([494, 622, 740], 0.78, 0.2)
    chord([523, 659, 784, 1047, 1319], 1.0, 1.35, 0.12)
    timpani(131, 1.0, 0.85, 0.48)
    cymbal(1.0, 1.55, 0.22)
    cheer(0.9, 2.1, 0.065)
    clapBurst(0.85, 2.35, 0.29)
  },
  wrong: () => {
    timpani(82, 0, 1.25, 0.54)
    ;[311, 294, 277, 233].forEach((f, i) => brass(f, i * 0.2, i === 3 ? 1.15 : 0.2, 0.17, { to: f * (i === 3 ? 0.78 : 0.98), wet: 0.42, pan: -0.2 + i * 0.13 }))
    chord([117, 139, 165], 0.6, 1.15, 0.11, { to: 105, wet: 0.42, scoop: false })
    whoosh(0, 0.72, 0.22, 2400, 150)
  },
  walk: () => {
    harpGliss([392, 494, 587, 784, 988], 0, 0.09, 0.15)
    chord([262, 330, 392], 0.5, 0.35, 0.095)
    chord([349, 440, 523], 0.88, 0.95, 0.095)
    clapBurst(0.6, 1.9, 0.26)
  },
  ring: () => {
    for (const start of [0, 0.75]) {
      for (let i = 0; i < 11; i++) {
        const at = start + i * 0.045
        ding(i % 2 ? 1480 : 1245, at, 0.16, 0.24, i % 2 ? 0.18 : -0.18)
        noise(at, 0.012, 3400, 0.12)
      }
    }
    subHit(82, 46, 0, 1.2, 0.22)
  },
  caseLow: () => {
    knock(0, -0.2); knock(0.12, 0.2)
    whoosh(0.2, 0.3, 0.2)
    chord([523, 659, 784], 0.55, 0.22, 0.095)
    chord([587, 740, 880, 1175], 0.75, 0.78, 0.095)
    harpGliss([880, 1175, 1480, 1760], 0.75, 0.04, 0.1)
    clapBurst(0.8, 1.15, 0.19)
  },
  caseHigh: () => {
    knock(0, -0.2); knock(0.12, 0.2)
    whoosh(0.2, 0.3, 0.2)
    timpani(98, 0.55, 0.9, 0.5)
    chord([233, 277, 330, 392], 0.55, 0.32, 0.105, { scoop: false })
    chord([208, 247, 294, 349], 0.85, 1.15, 0.105, { scoop: false })
    crowdGroan(0.68, 1.0, 0.16)
  },
  offer: () => {
    whoosh(0, 0.42, 0.32)
    timpani(82, 0.44, 1.1, 0.55)
    cymbal(0.44, 1.1, 0.13)
    chord([110, 165, 220, 262], 0.44, 1.35, 0.12, { scoop: false })
    for (let i = 0; i < 4; i++) subHit(76, 42, 1.1 + i * 0.32 + (i % 2) * 0.08, 0.2, 0.32)
  },
  deal: () => {
    timpani(120, 0, 0.38, 0.42)
    chord([392, 494, 587], 0.04, 0.16, 0.11)
    chord([440, 554, 659], 0.22, 0.16, 0.11)
    chord([523, 659, 784, 1047], 0.4, 1.45, 0.12)
    harpGliss([523, 659, 784, 1047, 1319, 1568], 0.4, 0.045, 0.1)
    cymbal(0.4, 1.45, 0.16)
    cheer(0.45, 2.2, 0.065)
    clapBurst(0.5, 2.2, 0.27)
  },
  nodeal: () => {
    noise(0, 0.09, 1900, 0.52)
    timpani(110, 0, 0.52, 0.5)
    chord([196, 294, 392], 0.12, 0.16, 0.12, { scoop: false })
    chord([233, 349, 466, 587], 0.32, 0.85, 0.12, { scoop: false })
    clapBurst(0.4, 1.35, 0.21)
  },
  clue: () => {
    whoosh(0, 0.25, 0.24)
    ding(659, 0.18, 0.62, 0.2, -0.18)
    ding(988, 0.18, 0.92, 0.18, 0.18)
    subHit(110, 58, 0.18, 0.25, 0.24)
  },
  // Iconic laser-chime sweep into brass hit!
  dailyDouble: () => {
    const arp = [784, 988, 1175, 1568]
    for (let i = 0; i < 12; i++) {
      const f = arp[i % 4] * (i > 7 ? 2 : 1)
      ding(f, i * 0.052, 0.32, 0.13, -0.65 + (i / 11) * 1.3)
    }
    whoosh(0, 0.68, 0.26, 400, 5200)
    timpani(110, 0.68, 0.82, 0.48)
    chord([523, 659, 784, 988], 0.68, 0.2)
    chord([587, 740, 880, 1175], 0.92, 1.3, 0.12)
    harpGliss([587, 880, 1175, 1480, 1760], 0.92, 0.04, 0.09)
    cymbal(0.68, 1.45, 0.16)
    clapBurst(0.95, 1.55, 0.22)
  },
  boardFill: () => {
    const steps = [523, 784, 659, 1047, 880, 1319, 1175, 1568]
    for (let i = 0; i < 16; i++) {
      const pan = -0.7 + ((i % 5) / 4) * 1.4
      ding(steps[i % 8] * (i > 7 ? 1.5 : 1), i * 0.068, 0.24, 0.24, pan)
    }
    ding(2093, 1.14, 1.05, 0.18, 0)
  },
  bid: () => {
    ding(1175, 0, 0.3, 0.21, -0.2)
    ding(880, 0.09, 0.5, 0.21, 0.2)
    snareHit(0.09, 0.17)
  },
  bidLock: () => {
    snareHit(0, 0.2, -0.2)
    snareHit(0.12, 0.24, 0.2)
    timpani(110, 0.24, 0.62, 0.46)
    chord([294, 440, 587], 0.24, 0.18, 0.12)
    chord([330, 494, 659, 988], 0.46, 0.85, 0.12)
    cymbal(0.46, 0.85, 0.14)
  },
  // Woody tumbling cage clicks + chute drop + bright landing chime.
  ball: () => {
    for (let i = 0; i < 6; i++) knock(i * 0.072 + i * i * 0.006, i % 2 ? 0.35 : -0.35)
    whoosh(0.46, 0.22, 0.14, 1400, 380)
    subHit(125, 58, 0.68, 0.25, 0.32)
    ding(1047, 0.68, 0.72, 0.22, -0.15)
    ding(1568, 0.78, 1.1, 0.21, 0.15)
  },

  // ---- Party Soundboard Cues ----
  applause: () => {
    clapBurst(0, 2.4, 0.33)
    cheer(0.05, 2.25, 0.065)
    playNoiseSource(pinkNoiseBuffer, 0.1, 1.35, 1300, 0.09, { filterType: 'bandpass', q: 3.5, wet: 0.4, envMode: 'swell' })
  },
  drumroll: () => {
    let t = 0
    for (let i = 0; i < 24; i++) {
      const gap = Math.max(0.034, 0.082 - i * 0.0022)
      snareHit(t, 0.1 + (i / 24) * 0.24, i % 2 ? 0.28 : -0.28)
      t += gap
    }
    cymbal(t, 1.2, 0.25)
    timpani(105, t, 0.5, 0.4)
  },
  // Iconic pitched reggae/party airhorn blast!
  airhorn: () => {
    const blast = (at, len) => {
      for (const [i, f] of [392, 494, 587, 784].entries()) {
        brass(f, at, len, 0.135, { wet: 0.24, pan: -0.3 + i * 0.2, scoop: true })
      }
    }
    blast(0, 0.12)
    blast(0.16, 0.12)
    blast(0.32, 0.12)
    blast(0.48, 0.58)
  },
  // Expressive wah-wah-wah-waaaah trombone with gentle vibrato on the final note.
  sad: () => {
    brass(311, 0, 0.26, 0.19, { to: 302, pan: -0.1 })
    brass(294, 0.29, 0.26, 0.19, { to: 285, pan: -0.05 })
    brass(277, 0.58, 0.26, 0.19, { to: 268, pan: 0.05 })
    brass(262, 0.87, 0.95, 0.21, { to: 214, pan: 0.1, vibrato: 6.5 })
  },
  rimshot: () => {
    timpani(135, 0, 0.12, 0.34, -0.2)
    snareHit(0.16, 0.29, 0.15)
    cymbal(0.34, 0.9, 0.23)
  },
  tension: () => {
    timpani(82, 0, 0.88, 0.46)
    brass(131, 0.02, 0.88, 0.16, { pan: -0.25, scoop: false })
    brass(156, 0.02, 0.88, 0.13, { pan: 0.25, scoop: false })
    brass(196, 0.02, 0.88, 0.11, { scoop: false })
    bell(622, 0.06, 0.95, 0.1, 0.15)
  },
  crowdAww: () => crowdGroan(0, 1.15, 0.22),
  gasp: () => crowdGasp(0, 0.48, 0.3),
  // Synth fallbacks for custom host soundboard slots (public/sounds/ files still override).
  start1: () => SOUNDS.round(),
  tension1: () => SOUNDS.tension(),
}

function stopCustomSlot(key) {
  const prev = activeCustomSources.get(key)
  if (!prev) return
  activeCustomSources.delete(key)
  try {
    const now = ctx.currentTime
    prev.gain.gain.cancelScheduledValues(now)
    prev.gain.gain.setValueAtTime(clampPos(prev.gain.gain.value), now)
    prev.gain.gain.linearRampToValueAtTime(0.0001, now + 0.025)
    prev.src.stop(now + 0.03)
  } catch { /* already ended */ }
}

export function play(type, opts) {
  if (!ctx || ctx.state !== 'running' || !type) return
  const key = String(type).toLowerCase()
  const buf = customBuffers.get(key)
  if (buf) {
    stopCustomSlot(key)
    const src = ctx.createBufferSource()
    const g = ctx.createGain()
    const now = ctx.currentTime
    src.buffer = buf
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.95, now + 0.008)
    src.connect(g).connect(mixBus)
    activeCustomSources.set(key, { src, gain: g })
    src.onended = () => {
      if (activeCustomSources.get(key)?.src === src) activeCustomSources.delete(key)
    }
    duckBed(Math.min(4.5, buf.duration))
    src.start()
    return
  }
  const url = customUrls.get(key)
  if (url) {
    decodeSlot(key)
    try {
      const a = new Audio(url)
      a.volume = 0.85
      a.play().catch(() => SOUNDS[type]?.(opts))
      return
    } catch { /* fall through to synth */ }
  }
  const duck = DUCK_DURATIONS[type]
  if (duck) duckBed(duck)
  SOUNDS[type]?.(opts)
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
        bedGain.gain.setValueAtTime(clampPos(bedGain.gain.value), now)
        bedGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
      }
      bedSource.stop(ctx.currentTime + 0.28)
    } catch { /* ignore */ }
    bedSource = null
    bedGain = null
  }
  if (bedBus && ctx) {
    const now = ctx.currentTime
    bedBus.gain.cancelScheduledValues(now)
    bedBus.gain.setValueAtTime(1, now)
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
    src.connect(g).connect(bedBus)
    src.start()
    bedSource = src
    bedGain = g
    return
  }

  // Classy Rhodes-style mild thinking groove vs cinematic dark high-tension pulse.
  const high = mode === 'high'
  const period = high ? 280 : 440
  const LOOP = high
    ? [[147, 175, 220, 175], [147, 175, 220, 262], [117, 147, 175, 147], [131, 165, 196, 233]]
    : [[131, 196, 262, 196], [110, 165, 220, 165], [175, 220, 262, 220], [196, 247, 294, 247]]
  let step = 0
  const pulse = () => {
    if (!ctx || ctx.state !== 'running') return
    const bar = LOOP[Math.floor(step / 4) % 4]
    const f = bar[step % 4]
    if (high) {
      // Dark heartbeat (lub-dub) + minor bass ostinato + crisp stereo percussive tick + shimmer
      note(f * 2, 0, 0.22, { type: 'triangle', vol: 0.042, attack: 0.005, dest: bedBus })
      if (step % 4 === 0) {
        note(bar[0] * 0.5, 0, 0.19, { type: 'sine', to: 42, vol: 0.17, attack: 0.004, dest: bedBus })
        note(bar[0] * 0.5, 0.14, 0.16, { type: 'sine', to: 38, vol: 0.11, attack: 0.004, dest: bedBus })
        note(bar[2] * 2, 0, 0.9, { type: 'sine', vol: 0.018, attack: 0.18, dest: bedBus })
      }
      if (step % 2 === 1) {
        note(1550, 0, 0.025, { type: 'sine', vol: 0.022, attack: 0.002, dest: bedBus })
      }
    } else {
      // Warm Rhodes-style chord pulse + gentle bass root + subtle brushed hat
      note(f * 2, 0, 0.36, { type: 'triangle', vol: 0.042, attack: 0.006, dest: bedBus })
      note(f * 4, 0, 0.18, { type: 'sine', vol: 0.014, attack: 0.006, dest: bedBus })
      if (step % 4 === 0) {
        note(bar[0] * 0.5, 0, 0.85, { type: 'sine', vol: 0.11, attack: 0.012, dest: bedBus })
      }
      if (step % 2 === 1) {
        const src = ctx.createBufferSource()
        src.buffer = whiteNoiseBuffer
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 6800
        const g = ctx.createGain()
        const t = ctx.currentTime
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.024, t + 0.004)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
        src.connect(hp).connect(g).connect(bedBus)
        src.start(t, Math.random() * 0.8, 0.05)
        src.stop(t + 0.055)
      }
    }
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
