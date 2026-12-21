// Web Audio player for Videoke Showdown on the TV board (/board).
// Supports drop-in MP3/WAV/OGG files (with real-time reverse!) and built-in
// synthesized melodies (with reversed note sequences for Reverse Clip mode).

let ctx = null
let activeSource = null
let activeOscs = []
let playToken = 0
const bufferCache = new Map()

function ensureCtx() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  ctx = new AudioCtx()
  return ctx
}

export function stopTune() {
  playToken++
  if (activeSource) {
    try { activeSource.stop() } catch { /* already stopped */ }
    activeSource = null
  }
  for (const osc of activeOscs) {
    try { osc.stop() } catch { /* already stopped */ }
  }
  activeOscs = []
}

async function fetchBuffer(url) {
  if (bufferCache.has(url)) return bufferCache.get(url)
  const audio = ensureCtx()
  if (!audio) return null
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.arrayBuffer()
  const decoded = await audio.decodeAudioData(data)
  bufferCache.set(url, decoded)
  return decoded
}

function makeSliceBuffer(audio, src, startSec, durationSec, reverse) {
  const sr = src.sampleRate
  const start = Math.max(0, Math.min(src.length - 1, Math.floor(startSec * sr)))
  const len = durationSec ? Math.min(src.length - start, Math.max(1, Math.floor(durationSec * sr))) : (src.length - start)
  const out = audio.createBuffer(src.numberOfChannels, len, sr)
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const from = src.getChannelData(ch).subarray(start, start + len)
    const to = out.getChannelData(ch)
    if (reverse) {
      for (let i = 0; i < len; i++) to[i] = from[len - 1 - i]
    } else {
      to.set(from)
    }
  }
  return out
}

function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12)
}

function playSynth(audio, melody, tempo, durationSec, reverse) {
  const seq = reverse ? [...melody].reverse() : melody
  const beatSec = 60 / Math.max(60, Number(tempo) || 120)
  const startAt = audio.currentTime + 0.04
  let offset = 0
  const maxDur = durationSec || Infinity

  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2400
  const master = audio.createGain()
  master.gain.value = 0.28
  filter.connect(master).connect(audio.destination)

  for (const [note, beats] of seq) {
    const len = beats * beatSec
    if (offset >= maxDur) break
    const playLen = Math.min(len, maxDur - offset)
    if (note > 0 && playLen > 0.02) {
      const t = startAt + offset
      const hz = midiToHz(note)

      const osc1 = audio.createOscillator()
      osc1.type = 'triangle'
      osc1.frequency.setValueAtTime(hz, t)
      const osc2 = audio.createOscillator()
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(hz * 2, t)

      const env = audio.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(0.85, t + 0.015)
      env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, playLen * 0.94))

      osc1.connect(env)
      const hGain = audio.createGain()
      hGain.gain.value = 0.22
      osc2.connect(hGain).connect(env)
      env.connect(filter)

      osc1.start(t)
      osc2.start(t)
      osc1.stop(t + playLen + 0.03)
      osc2.stop(t + playLen + 0.03)
      activeOscs.push(osc1, osc2)
    }
    offset += len
  }
}

export async function playTune(playback) {
  stopTune()
  if (!playback?.playing) return
  const audio = ensureCtx()
  if (!audio) return
  if (audio.state === 'suspended') await audio.resume().catch(() => {})
  const myToken = playToken
  const reverse = playback.mode === 'reverse'

  if (playback.kind === 'file' && playback.audioUrl) {
    try {
      const full = await fetchBuffer(playback.audioUrl)
      if (!full || myToken !== playToken) return
      const slice = makeSliceBuffer(audio, full, playback.startSec || 0, playback.durationSec, reverse)
      const src = audio.createBufferSource()
      src.buffer = slice
      const g = audio.createGain()
      const now = audio.currentTime
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.9, now + 0.04)
      if (slice.duration > 0.2) {
        g.gain.setValueAtTime(0.9, now + slice.duration - 0.12)
        g.gain.linearRampToValueAtTime(0.0001, now + slice.duration)
      }
      src.connect(g).connect(audio.destination)
      src.onended = () => { if (activeSource === src) activeSource = null }
      src.start()
      activeSource = src
    } catch { /* ignore decode errors */ }
  } else if (playback.kind === 'synth' && Array.isArray(playback.melody)) {
    playSynth(audio, playback.melody, playback.tempo, playback.durationSec, reverse)
  }
}
