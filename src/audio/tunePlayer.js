// Web Audio + YouTube IFrame player for Videoke Showdown on the TV board (/board).
// Supports:
// - Drop-in files, uploads & iTunes proxied clips (with real-time Reverse Clip!)
// - Built-in synthesized melodies (with reversed note sequences!)
// - Hidden off-screen YouTube IFrame audio player (exact startSec + durationSec auto-stop)

let ctx = null
let activeSource = null
let activeOscs = []
let playToken = 0
const bufferCache = new Map()

// Hidden YouTube IFrame state
let ytApiPromise = null
let ytPlayer = null
let ytReady = false
let ytStopTimer = null

function ensureCtx() {
  if (ctx) return ctx
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  ctx = new AudioCtx()
  return ctx
}

function loadYouTubeApi() {
  if (ytApiPromise) return ytApiPromise
  ytApiPromise = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    document.head.appendChild(s)
  })
  return ytApiPromise
}

async function ensureYouTubePlayer(videoId, startSec) {
  const YT = await loadYouTubeApi()
  if (ytPlayer && ytReady) return ytPlayer
  return new Promise((resolve) => {
    let el = document.getElementById('kvk-yt-audio')
    if (!el) {
      el = document.createElement('div')
      el.id = 'kvk-yt-audio'
      el.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;'
      document.body.appendChild(el)
    }
    ytPlayer = new YT.Player(el, {
      height: '1',
      width: '1',
      videoId,
      playerVars: { autoplay: 1, controls: 0, start: Math.max(0, Math.floor(startSec || 0)), playsinline: 1 },
      events: {
        onReady: () => { ytReady = true; resolve(ytPlayer) },
      },
    })
  })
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
  if (ytStopTimer) {
    clearTimeout(ytStopTimer)
    ytStopTimer = null
  }
  if (ytPlayer && ytReady) {
    try { ytPlayer.pauseVideo() } catch { /* ignore */ }
  }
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
  const safeStart = startSec >= src.duration - 0.1 ? 0 : Math.max(0, Number(startSec) || 0)
  const start = Math.max(0, Math.min(src.length - 1, Math.floor(safeStart * sr)))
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
  const myToken = playToken

  if (playback.kind === 'youtube' && playback.youtubeId) {
    try {
      const player = await ensureYouTubePlayer(playback.youtubeId, playback.startSec || 0)
      if (myToken !== playToken) return
      player.loadVideoById({ videoId: playback.youtubeId, startSeconds: Math.max(0, Number(playback.startSec) || 0) })
      player.setVolume?.(100)
      player.playVideo?.()
      if (playback.durationSec) {
        ytStopTimer = setTimeout(() => {
          if (myToken === playToken) {
            try { player.pauseVideo?.() } catch { /* ignore */ }
          }
        }, Math.round(playback.durationSec * 1000))
      }
    } catch { /* ignore YT embed failures */ }
    return
  }

  const audio = ensureCtx()
  if (!audio) return
  if (audio.state === 'suspended') await audio.resume().catch(() => {})
  if (myToken !== playToken) return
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
