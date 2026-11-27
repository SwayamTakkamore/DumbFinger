/**
 * Zero-dependency tactile Web Audio synthesizer.
 * Every sound is generated on the fly — no assets, no network, no libraries.
 * The context is created lazily and resumed on the first pointer event.
 */

type Wave = OscillatorType

class SoundEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private muted = false
  private lastScrub = 0

  setMuted(value: boolean): void {
    this.muted = value
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.7, this.ctx.currentTime, 0.02)
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  /** Call from a pointerdown/pointermove handler to satisfy autoplay policy. */
  unlock(): void {
    if (typeof window === 'undefined') return
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        this.ctx = new Ctor()
        this.master = this.ctx.createGain()
        this.master.gain.value = this.muted ? 0 : 0.7
        this.master.connect(this.ctx.destination)
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      this.ctx = null
    }
  }

  private get context(): AudioContext | null {
    if (!this.ctx || this.muted) return null
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  private tone(freq: number, duration: number, gain: number, wave: Wave = 'sine', delay = 0, slideTo?: number): void {
    const ctx = this.context
    if (!ctx || !this.master) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(Math.max(20, freq), t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(env)
    env.connect(this.master)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }

  private noise(duration: number, gain: number, highpass = 300, delay = 0): void {
    const ctx = this.context
    if (!ctx || !this.master) return
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.6)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1
      this.noiseBuffer = buf
    }
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = highpass
    const env = ctx.createGain()
    env.gain.setValueAtTime(Math.max(0.0002, gain), t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(filter)
    filter.connect(env)
    env.connect(this.master)
    src.start(t)
    src.stop(t + duration + 0.02)
  }

  playPoke(): void {
    this.tone(420 + Math.random() * 80, 0.09, 0.18, 'sine', 0, 210)
    this.noise(0.035, 0.045, 900)
  }

  playPressStart(): void {
    this.tone(220, 0.12, 0.14, 'triangle', 0, 350)
    this.tone(440, 0.16, 0.08, 'sine', 0.05)
  }

  /** Crisp two-blade click for a clean nail trim. */
  playSnip(): void {
    this.noise(0.035, 0.13, 3200)
    this.tone(1750, 0.045, 0.075, 'square', 0, 920)
    this.noise(0.03, 0.1, 4200, 0.055)
    this.tone(1250, 0.05, 0.055, 'triangle', 0.055, 700)
  }

  /** Soft soapy bubble pop. */
  playBubble(): void {
    this.tone(620 + Math.random() * 180, 0.11, 0.1, 'sine', 0, 1180)
    this.noise(0.025, 0.028, 1800)
  }

  /** Dry knuckle crack: a low knock with a bright snap on top. */
  playKnuckleCrack(): void {
    this.tone(130, 0.075, 0.16, 'triangle', 0, 72)
    this.noise(0.055, 0.12, 1100)
    this.tone(980, 0.035, 0.06, 'square', 0.012, 380)
  }

  playZap(): void {
    this.tone(1400, 0.14, 0.09, 'sawtooth', 0, 180)
    this.noise(0.09, 0.08, 2200)
    this.tone(210, 0.18, 0.06, 'square', 0.02, 90)
  }

  playBrush(): void {
    this.noise(0.14, 0.045, 700)
    this.noise(0.1, 0.025, 1900, 0.05)
  }

  playSquish(): void {
    this.tone(260, 0.13, 0.11, 'triangle', 0, 95)
    this.noise(0.09, 0.05, 380)
  }

  playFlick(power = 1): void {
    const p = Math.max(0.3, Math.min(1.6, power))
    this.noise(0.09 * p, 0.09 * p, 620)
    this.tone(760 * p, 0.12, 0.09, 'sawtooth', 0, 180)
  }

  playScrubTick(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastScrub < 55) return
    this.lastScrub = now
    this.noise(0.035, 0.035, 1600 + Math.random() * 900)
  }

  playChime(pitch = 0): void {
    const base = 660 * Math.pow(2, pitch / 12)
    this.tone(base, 0.34, 0.12, 'sine')
    this.tone(base * 1.5, 0.28, 0.07, 'sine', 0.02)
  }

  playHarmonic(root = 261.63): void {
    ;[1, 1.25, 1.5, 2].forEach((mul, i) => this.tone(root * mul, 0.7, 0.055, 'sine', i * 0.035))
  }

  playHit(): void {
    this.tone(160, 0.18, 0.22, 'square', 0, 60)
    this.noise(0.12, 0.1, 240)
  }

  playWin(): void {
    ;[0, 4, 7, 12, 16].forEach((semi, i) => this.tone(523.25 * Math.pow(2, semi / 12), 0.42, 0.09, 'sine', i * 0.085))
    this.tone(1046.5, 0.9, 0.06, 'triangle', 0.36)
  }

  playFail(): void {
    ;[0, -2, -5].forEach((semi, i) => this.tone(330 * Math.pow(2, semi / 12), 0.28, 0.09, 'triangle', i * 0.09))
  }

  playSnap(): void {
    this.noise(0.05, 0.1, 2600)
    this.tone(1200, 0.05, 0.07, 'square', 0, 600)
  }
}

export const sound = new SoundEngine()
