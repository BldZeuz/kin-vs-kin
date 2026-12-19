// Every sound is synthesized here; there are no audio files.
let ctx = null

export async function unlockAudio() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') await ctx.resume()
}

function note(freq, at, len, { type = 'triangle', vol = 0.25, to = freq } = {}) {
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + len)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + len + 0.02)
}

function noise(at, len, freq, vol = 0.4) {
  const t = ctx.currentTime + at
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const src = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  src.buffer = buffer
  filter.type = 'lowpass'
  filter.frequency.value = freq
  gain.gain.value = vol
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(t)
}

const knock = (at = 0) => { noise(at, 0.07, 900, 0.5); note(190, at, 0.09, { to: 110, vol: 0.3 }) }
const pluck = (notes, gap) => notes.forEach((f, i) => note(f, i * gap, 0.35))

const SOUNDS = {
  flop: () => knock(),
  start: () => { knock(); knock(0.14); note(440, 0.3, 0.3) },
  buzz: () => { note(370, 0, 0.16, { type: 'square', vol: 0.12 }); note(294, 0.14, 0.3, { type: 'square', vol: 0.12 }) },
  reveal: () => { knock(); pluck([494, 740], 0.09) },
  points: () => pluck([587, 880], 0.08),
  miss: () => note(220, 0, 0.4, { to: 120, vol: 0.3 }),
  dup: () => { note(150, 0, 0.14, { type: 'square', vol: 0.15 }); note(150, 0.2, 0.2, { type: 'square', vol: 0.15 }) },
  strike: () => { noise(0, 0.35, 700, 0.9); note(130, 0, 0.35, { to: 45, vol: 0.5 }); noise(0.16, 0.25, 350, 0.5) },
  timeup: () => [0, 0.18, 0.36].forEach((t) => note(262, t, 0.15, { type: 'square', vol: 0.14 })),
  tick: () => noise(0, 0.03, 2600, 0.3),
  award: () => { pluck([392, 587, 494, 784], 0.1); knock(0.45) },
  win: () => { pluck([392, 494, 440, 587, 523, 784, 988], 0.13); [0.9, 1.05, 1.2].forEach(knock) },
  lock: () => {
    note(110, 0, 0.55, { type: 'sawtooth', vol: 0.08, to: 104 })
    note(165, 0.05, 0.5, { type: 'triangle', vol: 0.18 })
    knock(0)
  },
  lifeline: () => pluck([523, 659, 784, 1047], 0.07),
  safe: () => { pluck([392, 494, 587, 784, 988], 0.09); knock(0.5) },
  wrong: () => {
    note(196, 0, 0.45, { type: 'sawtooth', vol: 0.12, to: 110 })
    note(131, 0.18, 0.55, { type: 'triangle', vol: 0.3, to: 82 })
    noise(0, 0.25, 600, 0.5)
  },
  walk: () => { pluck([330, 392, 494, 523], 0.12) },
  ring: () => {
    for (const start of [0, 0.55]) {
      for (let i = 0; i < 6; i++) {
        const at = start + i * 0.06
        note(440, at, 0.05, { type: 'square', vol: 0.07 })
        note(480, at, 0.05, { type: 'triangle', vol: 0.09 })
      }
    }
  },
  caseLow: () => pluck([587, 784, 1047], 0.06),
  caseHigh: () => {
    note(180, 0, 0.5, { type: 'sawtooth', vol: 0.14, to: 65 })
    noise(0, 0.28, 500, 0.45)
  },
  deal: () => { pluck([392, 523, 659, 784, 1047], 0.08); knock(0.42) },
  nodeal: () => {
    note(294, 0, 0.14, { type: 'square', vol: 0.12 })
    note(440, 0.13, 0.25, { type: 'triangle', vol: 0.26 })
  },
}

export function play(type) {
  if (ctx?.state === 'running') SOUNDS[type]?.()
}
