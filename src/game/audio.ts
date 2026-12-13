/**
 * NAVADHARA procedural audio engine.
 * All music and sound effects are synthesised in-browser with the Web Audio API,
 * so the game ships with original, licence-free sound.
 */

type SfxName =
  | 'click'
  | 'hover'
  | 'place'
  | 'error'
  | 'notify'
  | 'upgrade'
  | 'festival'
  | 'whoosh'
  | 'save'
  | 'demolish'

class AudioEngine {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  musicGain: GainNode | null = null
  sfxGain: GainNode | null = null
  ambienceGain: GainNode | null = null
  rainGain: GainNode | null = null
  padFilter: BiquadFilterNode | null = null
  melodyBus: GainNode | null = null
  started = false
  timers: number[] = []
  padNodes: OscillatorNode[] = []
  musicVolume = 0.38
  sfxVolume = 0.62
  rainOn = false
  noiseBuffer: AudioBuffer | null = null

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0.9
    this.master.connect(ctx.destination)

    this.musicGain = ctx.createGain()
    this.musicGain.gain.value = this.musicVolume
    this.musicGain.connect(this.master)

    this.sfxGain = ctx.createGain()
    this.sfxGain.gain.value = this.sfxVolume
    this.sfxGain.connect(this.master)

    this.ambienceGain = ctx.createGain()
    this.ambienceGain.gain.value = 0.7
    this.ambienceGain.connect(this.master)

    this.noiseBuffer = this.makeNoise(ctx, 2.5)
    this.startAmbience()
    this.startMusic()
    this.started = true
    if (ctx.state === 'suspended') void ctx.resume()
  }

  private makeNoise(ctx: AudioContext, seconds: number) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.2
    }
    return buffer
  }

  private startAmbience() {
    const ctx = this.ctx
    if (!ctx || !this.ambienceGain || !this.noiseBuffer) return
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 420
    lp.Q.value = 0.4
    const g = ctx.createGain()
    g.gain.value = 0.035
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.06
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.014
    lfo.connect(lfoGain)
    lfoGain.connect(g.gain)
    src.connect(lp)
    lp.connect(g)
    g.connect(this.ambienceGain)
    src.start()
    lfo.start()

    // rain layer (silent until weather turns)
    const rain = ctx.createBufferSource()
    rain.buffer = this.noiseBuffer
    rain.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 900
    const rainLp = ctx.createBiquadFilter()
    rainLp.type = 'lowpass'
    rainLp.frequency.value = 4200
    const rg = ctx.createGain()
    rg.gain.value = 0
    rain.connect(hp)
    hp.connect(rainLp)
    rainLp.connect(rg)
    rg.connect(this.ambienceGain)
    rain.start()
    this.rainGain = rg

    const honk = () => {
      if (!this.ctx) return
      if (Math.random() < 0.55) this.horn()
    }
    this.timers.push(window.setInterval(honk, 11000))
  }

  private horn() {
    const ctx = this.ctx
    if (!ctx || !this.ambienceGain) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(250 + Math.random() * 80, t)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 650
    bp.Q.value = 2.4
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.012, t + 0.04)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    osc.connect(bp)
    bp.connect(g)
    g.connect(this.ambienceGain)
    osc.start(t)
    osc.stop(t + 0.55)
  }

  private startMusic() {
    const ctx = this.ctx
    if (!ctx || !this.musicGain) return
    const padGain = ctx.createGain()
    padGain.gain.value = 0.6
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 620
    filter.Q.value = 0.6
    padGain.connect(filter)
    filter.connect(this.musicGain)
    this.padFilter = filter

    // tanpura-like drone + slow chord
    const voices = [
      { f: 73.42, type: 'sine' as OscillatorType, g: 0.05 },
      { f: 110, type: 'sine' as OscillatorType, g: 0.035 },
      { f: 146.83, type: 'triangle' as OscillatorType, g: 0.024 },
      { f: 174.61, type: 'sine' as OscillatorType, g: 0.02 },
      { f: 220, type: 'triangle' as OscillatorType, g: 0.017 },
      { f: 261.63, type: 'sine' as OscillatorType, g: 0.012 },
    ]
    for (const v of voices) {
      const osc = ctx.createOscillator()
      osc.type = v.type
      osc.frequency.value = v.f
      osc.detune.value = (Math.random() - 0.5) * 8
      const g = ctx.createGain()
      g.gain.value = v.g
      osc.connect(g)
      g.connect(padGain)
      osc.start()
      this.padNodes.push(osc)
    }

    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.045
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 260
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    lfo.start()
    this.padNodes.push(lfo)

    // melodic bus with echo
    const bus = ctx.createGain()
    bus.gain.value = 0.55
    bus.connect(this.musicGain)
    const delay = ctx.createDelay(1.2)
    delay.delayTime.value = 0.46
    const fb = ctx.createGain()
    fb.gain.value = 0.3
    const wet = ctx.createGain()
    wet.gain.value = 0.32
    bus.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(wet)
    wet.connect(this.musicGain)
    this.melodyBus = bus

    const scale = [293.66, 329.63, 349.23, 392, 440, 523.25, 587.33, 659.25]
    const pluck = () => {
      if (!this.ctx || !this.melodyBus) return
      if (Math.random() < 0.28) return
      const t = this.ctx.currentTime
      const freq = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.2 ? 0.5 : 1)
      const osc = this.ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.035, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.setValueAtTime(2600, t)
      lp.frequency.exponentialRampToValueAtTime(700, t + 1.8)
      osc.connect(lp)
      lp.connect(g)
      g.connect(this.melodyBus)
      osc.start(t)
      osc.stop(t + 2)
    }
    this.timers.push(window.setInterval(pluck, 3100))

    const bell = () => {
      if (!this.ctx || !this.melodyBus) return
      if (Math.random() < 0.5) return
      const t = this.ctx.currentTime
      const freq = [880, 1046.5, 1174.66][Math.floor(Math.random() * 3)]
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.012, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
      osc.connect(g)
      g.connect(this.melodyBus)
      osc.start(t)
      osc.stop(t + 3.3)
    }
    this.timers.push(window.setInterval(bell, 9000))
  }

  setMusicVolume(v: number) {
    this.musicVolume = v
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15)
    }
  }

  setSfxVolume(v: number) {
    this.sfxVolume = v
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1)
    }
  }

  setRain(on: boolean) {
    if (this.rainOn === on) return
    this.rainOn = on
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(on ? 0.11 : 0, this.ctx.currentTime, 1.2)
    }
  }

  setNight(night: boolean) {
    if (this.padFilter && this.ctx) {
      this.padFilter.frequency.setTargetAtTime(night ? 460 : 720, this.ctx.currentTime, 2)
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    when = 0,
    endFreq?: number,
  ) {
    const ctx = this.ctx
    if (!ctx || !this.sfxGain) return
    const t = ctx.currentTime + when
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g)
    g.connect(this.sfxGain)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  private noiseBurst(dur: number, vol: number, filterFreq: number, when = 0, type: BiquadFilterType = 'lowpass') {
    const ctx = this.ctx
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return
    const t = ctx.currentTime + when
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = filterFreq
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f)
    f.connect(g)
    g.connect(this.sfxGain)
    src.start(t)
    src.stop(t + dur + 0.05)
  }

  play(name: SfxName) {
    if (!this.ctx) return
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    const sfxVol = this.sfxVolume
    if (sfxVol <= 0) return
    switch (name) {
      case 'click':
        this.tone(880, 0.07, 'sine', 0.05, 0, 660)
        break
      case 'hover':
        this.tone(1320, 0.04, 'sine', 0.012)
        break
      case 'place':
        this.tone(110, 0.4, 'sine', 0.16, 0, 55)
        this.noiseBurst(0.18, 0.09, 700)
        this.tone(880, 0.35, 'triangle', 0.035, 0.03, 1320)
        break
      case 'demolish':
        this.tone(90, 0.35, 'sawtooth', 0.09, 0, 40)
        this.noiseBurst(0.32, 0.13, 900)
        break
      case 'error':
        this.tone(150, 0.14, 'square', 0.05)
        this.tone(120, 0.18, 'square', 0.04, 0.08)
        break
      case 'notify':
        this.tone(660, 0.32, 'sine', 0.06)
        this.tone(990, 0.5, 'sine', 0.05, 0.11)
        break
      case 'upgrade':
        this.tone(440, 0.3, 'triangle', 0.06)
        this.tone(587.33, 0.32, 'triangle', 0.06, 0.09)
        this.tone(880, 0.6, 'sine', 0.05, 0.18)
        break
      case 'festival':
        ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          this.tone(f, 0.7 - i * 0.05, 'triangle', 0.055, i * 0.08),
        )
        this.noiseBurst(0.6, 0.05, 5200, 0.2, 'highpass')
        break
      case 'whoosh':
        this.noiseBurst(0.5, 0.04, 1800, 0, 'bandpass')
        break
      case 'save':
        this.tone(880, 0.14, 'sine', 0.035)
        this.tone(1320, 0.2, 'sine', 0.025, 0.06)
        break
    }
  }

  dispose() {
    this.timers.forEach((t) => window.clearInterval(t))
    this.timers = []
    this.padNodes.forEach((n) => {
      try {
        n.stop()
      } catch {
        /* noop */
      }
    })
    this.padNodes = []
    if (this.ctx) void this.ctx.close()
    this.ctx = null
  }
}

export const audio = new AudioEngine()
