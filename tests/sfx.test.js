// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function makeParam(initial = 1) {
  return {
    value: initial,
    setValueAtTime(v) {
      if (!Number.isFinite(v)) throw new RangeError(`setValueAtTime got ${v}`)
      this.value = v
    },
    linearRampToValueAtTime(v) {
      if (!Number.isFinite(v)) throw new RangeError(`linearRampToValueAtTime got ${v}`)
      this.value = v
    },
    exponentialRampToValueAtTime(v) {
      if (!Number.isFinite(v) || v <= 0) throw new RangeError(`exponentialRampToValueAtTime got ${v}`)
      this.value = v
    },
    cancelScheduledValues() {},
  }
}

function makeNode(extra = {}) {
  return {
    connect(target) { return target },
    disconnect() {},
    start() {},
    stop() {},
    ...extra,
  }
}

class MockAudioContext {
  constructor() {
    this.sampleRate = 44100
    this.currentTime = 0
    this.state = 'running'
    this.destination = makeNode()
    this.buffersCreated = 0
  }
  async resume() { this.state = 'running' }
  createBuffer(channels, length, sampleRate = this.sampleRate) {
    this.buffersCreated++
    const data = Array.from({ length: channels }, () => new Float32Array(length))
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (ch) => data[ch],
    }
  }
  createGain() { return makeNode({ gain: makeParam(1) }) }
  createOscillator() { return makeNode({ type: 'sine', frequency: makeParam(440) }) }
  createBiquadFilter() { return makeNode({ type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1), gain: makeParam(0) }) }
  createDynamicsCompressor() {
    return makeNode({
      threshold: makeParam(-24),
      knee: makeParam(30),
      ratio: makeParam(12),
      attack: makeParam(0.003),
      release: makeParam(0.25),
    })
  }
  createConvolver() { return makeNode({ buffer: null }) }
  createBufferSource() { return makeNode({ buffer: null, loop: false, onended: null }) }
  createStereoPanner() { return makeNode({ pan: makeParam(0) }) }
}

describe('studio SFX engine', () => {
  let mockCtx

  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    mockCtx = null
    class TrackingAudioContext extends MockAudioContext {
      constructor() {
        super()
        mockCtx = this
      }
    }
    vi.stubGlobal('window', { AudioContext: TrackingAudioContext })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('plays every built-in slot and soundboard cue cleanly with shared noise buffers', async () => {
    const sfx = await import('../src/audio/sfx.js')
    expect(sfx.SOUNDBOARD_CUES).toContainEqual(['start1', 'faceoff'])
    expect(sfx.SOUNDBOARD_CUES).toContainEqual(['tension1', 'tension'])
    expect(sfx.SOUNDBOARD_CUES).toContainEqual(['crowdAww', 'Crowd Aww'])
    expect(sfx.SOUNDBOARD_CUES).toContainEqual(['gasp', 'Crowd Gasp'])

    await sfx.unlockAudio()
    const afterInitBuffers = mockCtx.buffersCreated
    expect(afterInitBuffers).toBe(3) // white noise + pink noise + stereo hall IR

    const slots = new Set([
      ...sfx.SOUND_SLOTS.filter((s) => s !== 'bgm_tension'),
      ...sfx.SOUNDBOARD_CUES.map(([key]) => key),
    ])
    for (const slot of slots) {
      expect(() => sfx.play(slot), `slot "${slot}"`).not.toThrow()
    }
    // No extra AudioBuffers allocated during cue playback
    expect(mockCtx.buffersCreated).toBe(afterInitBuffers)
  })

  it('supports pitch-escalating countdown ticks', async () => {
    const sfx = await import('../src/audio/sfx.js')
    await sfx.unlockAudio()
    for (const pitch of [1, 1.08, 1.16, 1.24, 1.32, 0.5, 2.5]) {
      expect(() => sfx.play('tick', { pitch })).not.toThrow()
    }
  })

  it('transitions tension bed mild -> high -> off, ducks cleanly, and stops timers', async () => {
    const sfx = await import('../src/audio/sfx.js')
    await sfx.unlockAudio()

    expect(() => sfx.setTensionBed('mild')).not.toThrow()
    expect(() => sfx.play('award')).not.toThrow() // triggers duckBed
    vi.advanceTimersByTime(1000)

    expect(() => sfx.setTensionBed('high')).not.toThrow()
    expect(() => sfx.play('gasp')).not.toThrow()
    vi.advanceTimersByTime(1000)

    expect(() => sfx.setTensionBed('off')).not.toThrow()
    expect(vi.getTimerCount()).toBe(0)
  })
})
