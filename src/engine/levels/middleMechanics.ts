import type { DrawContext, TickContext } from '../context'
import { LaidOutLevel } from './thumbMechanics'
import {
  Body, circle, clamp, dist, Edge, glow, label, ParticleField, roundRect,
  star, TAU, whorl,
} from './kit'

// 21 ── Metronome Strike ───────────────────────────────────────────────────
export class MetronomeLevel extends LaidOutLevel {
  private rings: { born: number; hit: boolean }[] = []
  private hits = 0
  private misses = 0
  private beat = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private particles!: ParticleField
  protected layout(): void {
    this.rings = []
    this.hits = 0
    this.misses = 0
    this.beat = 0
    this.particles = new ParticleField(this.rng)
  }
  private interval(): number { return 60 / (this.num('bpm', 96) + Math.floor(this.beats() / 4) * this.num('bpmStep', 8)) }
  private beats(): number { return this.num('beats', 18) }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    const iv = this.interval()
    // Missed beats still need replacement rings; counting them as progress
    // would stop the spawner and strand the player short of the target.
    if (this.hits < this.beats() && ctx.time - (this.rings[this.rings.length - 1]?.born ?? -iv) >= iv) {
      this.rings.push({ born: ctx.time, hit: false })
    }
    const targetR = 30
    for (const r of this.rings) {
      if (r.hit) continue
      const age = ctx.time - r.born
      // Rings contract from 200 toward the 30px target; past the window they miss.
      if (age > iv * 2 + 0.18) {
        r.hit = true
        this.misses += 1
        this.penalty(6, 'MISS')
        continue
      }
      const radius = 200 - (age / (iv * 2)) * 170
      if (Math.abs(radius - targetR) < 17 && this.pokeEdge.update(ctx.finger)) {
        r.hit = true
        this.hits += 1
        this.award(14, 'ON BEAT', this.cx, this.cy)
        this.particles.spawn(this.cx, this.cy, '#ff9fc9', 10, 160)
        ctx.renderer.poke(this.cx, this.cy, '#ff9fc9')
        this.emit('chime')
      }
    }
    this.rings = this.rings.filter((r) => ctx.time - r.born < iv * 2 + 0.4)
    this.progress = this.hits / this.beats()
    this.message = `${this.hits}/${this.beats()} beats · ${Math.round(60 / iv)} BPM`
    if (this.hits >= this.beats()) this.win('Flawless tempo!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const iv = this.interval()
    glow(c, this.cx, this.cy, 100, 'rgba(255,110,170,0.13)', 1)
    circle(c, this.cx, this.cy, 30, 'rgba(255,190,220,0.8)', 'rgba(255,110,170,0.08)', 3)
    for (const r of this.rings) {
      if (r.hit) continue
      const age = ctx.time - r.born
      const radius = 200 - (age / (iv * 2)) * 170
      const near = Math.abs(radius - 30) < 17
      circle(c, this.cx, this.cy, radius, near ? '#fff' : 'rgba(255,120,175,0.55)', undefined, near ? 4 : 2)
    }
    this.particles.draw(c)
    for (let i = 0; i < 4; i += 1) {
      const x = this.cx - 45 + i * 30
      c.fillStyle = i < this.hits % 4 ? '#ff9fc9' : 'rgba(255,160,200,0.2)'
      c.beginPath()
      c.arc(x, this.H - 30, 5, 0, TAU)
      c.fill()
    }
    label(c, 'TAP WHEN THE RING HITS THE CIRCLE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 22 ── Fly Swatter ────────────────────────────────────────────────────────
export class FlySwatterLevel extends LaidOutLevel {
  private flies: { x: number; y: number; vx: number; vy: number; phase: number }[] = []
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private swatted = 0
  private particles!: ParticleField
  protected layout(): void {
    this.flies = []
    this.swatted = 0
    this.particles = new ParticleField(this.rng)
  }
  private spawn(): void {
    const speed = this.num('speed', 230)
    const a = this.rng.range(0, TAU)
    this.flies.push({
      x: this.rng.range(80, this.W - 80), y: this.rng.range(110, this.H - 70),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      phase: this.rng.range(0, TAU),
    })
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    while (this.flies.length < 5 && this.swatted + this.flies.length < this.num('flies', 14) + 2) this.spawn()
    this.particles.update(ctx.dt)
    for (const fly of this.flies) {
      fly.x += fly.vx * ctx.dt
      fly.y += fly.vy * ctx.dt
      fly.phase += ctx.dt * 3
      if (fly.x < 60 || fly.x > this.W - 60) { fly.vx *= -1; fly.x = clamp(fly.x, 60, this.W - 60) }
      if (fly.y < 100 || fly.y > this.H - 50) { fly.vy *= -1; fly.y = clamp(fly.y, 100, this.H - 50) }
      if (this.rng.chance(ctx.dt * 1.4)) { fly.vx += this.rng.range(-90, 90); fly.vy += this.rng.range(-90, 90) }
    }
    if (this.pokeEdge.update(ctx.finger)) {
      for (let i = this.flies.length - 1; i >= 0; i -= 1) {
        const fly = this.flies[i]
        if (dist(ctx.finger, fly) < 26) {
          this.flies.splice(i, 1)
          this.swatted += 1
          this.award(12, 'SWAT!', fly.x, fly.y)
          this.particles.spawn(fly.x, fly.y, '#ff8fc2', 10, 190)
          ctx.renderer.poke(fly.x, fly.y, '#ff8fc2')
          this.emit('snap')
          break
        }
      }
    }
    this.progress = this.swatted / this.num('flies', 14)
    this.message = `${this.swatted}/${this.num('flies', 14)} flies swatted`
    if (this.swatted >= this.num('flies', 14)) this.win('Not one fly escaped!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.particles.draw(c)
    for (const fly of this.flies) {
      const flap = Math.sin(fly.phase) * 8
      glow(c, fly.x, fly.y, 30, 'rgba(255,120,190,0.35)', 0.7)
      c.save()
      c.strokeStyle = 'rgba(255,190,220,0.7)'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(fly.x - 11, fly.y + flap, 9, 4, -0.4, 0, TAU)
      c.ellipse(fly.x + 11, fly.y - flap, 9, 4, 0.4, 0, TAU)
      c.stroke()
      c.restore()
      circle(c, fly.x, fly.y, 7, '#ffd7ec', '#8a234f', 2)
      circle(c, fly.x, fly.y, 2.5, '#fff', '#fff', 1)
    }
    label(c, 'LEAD THE BLINKS · POKE THEM MID-FLIGHT', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 23 ── Parry Blade ────────────────────────────────────────────────────────
export class ParryBladeLevel extends LaidOutLevel {
  private waves: { angle: number; arrive: number; done: boolean }[] = []
  private parries = 0
  private health = 3
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private cooldown = 0
  protected layout(): void {
    this.waves = []
    this.parries = 0
    this.health = 3
    this.cooldown = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.cooldown = Math.max(0, this.cooldown - ctx.dt)
    const iv = this.num('interval', 1.8)
    // `done` waves include slashes that were missed, so they must not count as
    // progress. Only landed parries and waves still in play fill the target.
    const active = this.waves.filter((w) => !w.done).length
    if (this.health > 0 && this.parries + active < this.num('waves', 12) && ctx.time - (this.waves[this.waves.length - 1]?.arrive ?? 0) >= iv) {
      this.waves.push({ angle: this.rng.range(0, TAU), arrive: ctx.time + iv, done: false })
    }
    let flicked = false
    if (this.flickEdge.update(ctx.finger)) {
      flicked = true
      ctx.renderer.flick(ctx.finger.x, ctx.finger.y, ctx.finger.flickAngle, '#ff7fa8')
      this.emit('flick')
    }
    for (const wave of this.waves) {
      if (wave.done) continue
      const remaining = wave.arrive - ctx.time
      if (flicked && Math.abs(remaining) < this.num('window', 0.26) && this.cooldown <= 0) {
        wave.done = true
        this.parries += 1
        this.cooldown = 0.25
        this.award(18, 'PARRY!', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#ffd0e3')
        this.emit('snap')
      } else if (remaining < -this.num('window', 0.26)) {
        wave.done = true
        this.health -= 1
        this.penalty(14, 'SLASHED')
        ctx.renderer.sparks(this.cx, this.cy, '#ff5d8f', 16)
        this.emit('hit')
      }
    }
    this.waves = this.waves.filter((w) => !w.done || ctx.time - w.arrive < 0.4)
    this.progress = this.parries / this.num('waves', 12)
    this.message = `${this.parries}/${this.num('waves', 12)} parries · guard ${this.health}/3`
    if (this.parries >= this.num('waves', 12)) this.win('Blade master!')
    if (this.health <= 0) this.lose('Guard broken!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const iv = this.num('interval', 1.8)
    glow(c, this.cx, this.cy, 120, 'rgba(255,90,150,0.12)', 1)
    circle(c, this.cx, this.cy, 62, 'rgba(255,150,190,0.8)', 'rgba(255,90,150,0.06)', 3)
    circle(c, this.cx, this.cy, 84, 'rgba(255,150,190,0.18)', undefined, 1)
    for (const wave of this.waves) {
      if (wave.done) continue
      const t = clamp(1 - (wave.arrive - ctx.time) / iv, 0, 1)
      const r = 300 - t * 238
      const near = Math.abs(wave.arrive - ctx.time) < this.num('window', 0.26)
      c.save()
      c.translate(this.cx, this.cy)
      c.rotate(wave.angle)
      c.strokeStyle = near ? '#ffffff' : 'rgba(255,85,130,0.75)'
      c.lineWidth = near ? 8 : 4
      c.shadowColor = '#ff5d8f'
      c.shadowBlur = near ? 22 : 8
      c.beginPath()
      c.arc(0, 0, r, -0.42, 0.42)
      c.stroke()
      c.restore()
    }
    label(c, 'FLICK OUTWARD ON THE CRIMSON FLASH', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 24 ── DJ Turntable Scrub ─────────────────────────────────────────────────
export class DjScrubLevel extends LaidOutLevel {
  private rotation = 0
  private pitch = 0.5
  private charge = 0
  private lastAngle = 0
  private scratch = 0
  protected layout(): void {
    this.rotation = 0
    this.pitch = 0.5
    this.charge = 0
    this.lastAngle = 0
    this.scratch = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.focus = { x: this.cx, y: this.cy, r: 190 }
    const f = ctx.finger
    if (f.isDown) {
      this.rotation += f.orbitStep * 0.9 + f.vx * ctx.dt * 0.002
      this.scratch += Math.abs(f.orbitStep) + f.scrubHeat * ctx.dt * 3
      if (f.scrubCount > 0 && f.scrubHeat > 0.2 && this.rng.chance(ctx.dt * 12)) this.emit('scrub')
    }
    const raw = clamp(0.5 + Math.sin(this.rotation) * 0.45 + f.scrubHeat * 0.12, 0, 1)
    this.pitch += (raw - this.pitch) * Math.min(1, ctx.dt * 5)
    const target = this.num('target', 0.72)
    const tolerance = this.num('tolerance', 0.13)
    const inZone = Math.abs(this.pitch - target) < tolerance && (f.isDown ? f.scrubHeat > 0.1 || Math.abs(f.orbitSpeed) > 0.5 : false)
    if (inZone) {
      this.charge = clamp(this.charge + ctx.dt / this.num('duration', 22), 0, 1)
      this.award(ctx.dt * 9)
      if (this.rng.chance(ctx.dt * 6)) this.emit('harmonic')
    } else this.charge = Math.max(0, this.charge - ctx.dt * 0.02)
    this.progress = Math.max(this.charge, Math.min(1, ctx.time / this.num('duration', 22)))
    this.message = `${inZone ? 'IN THE POCKET' : 'FIND THE PITCH'} · ${Math.round(this.pitch * 100)}%`
    if (ctx.time >= this.num('duration', 22)) {
      if (this.charge > 0.55) this.win('Sweet scratch!')
      else this.lose('The crowd wanted more')
    }
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const cx = this.cx
    const cy = this.cy
    const r = Math.min(this.W, this.H) * 0.29
    c.save()
    c.translate(cx, cy)
    c.rotate(this.rotation)
    c.shadowColor = '#ff6fa8'
    c.shadowBlur = 24
    c.fillStyle = '#17131f'
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.fill()
    c.strokeStyle = 'rgba(255,150,200,0.5)'
    c.lineWidth = 2
    for (let i = 1; i < 7; i += 1) {
      c.beginPath()
      c.arc(0, 0, (r * i) / 7, 0, TAU)
      c.stroke()
    }
    c.strokeStyle = 'rgba(255,200,225,0.2)'
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU
      c.beginPath()
      c.moveTo(Math.cos(a) * 12, Math.sin(a) * 12)
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      c.stroke()
    }
    c.fillStyle = '#ffb8d7'
    c.beginPath()
    c.arc(0, 0, r * 0.22, 0, TAU)
    c.fill()
    c.restore()
    circle(c, cx, cy, 9, '#fff', '#ff6fa8', 2)
    // Pitch meter
    const mw = Math.min(this.W * 0.7, 440)
    const mx = cx - mw / 2
    const my = this.H - 62
    c.fillStyle = 'rgba(255,255,255,0.08)'
    roundRect(c, mx, my, mw, 14, 7)
    c.fill()
    const t = this.num('target', 0.72)
    const tol = this.num('tolerance', 0.13)
    c.fillStyle = 'rgba(255,210,130,0.35)'
    roundRect(c, mx + mw * (t - tol), my - 3, mw * tol * 2, 20, 8)
    c.fill()
    c.fillStyle = Math.abs(this.pitch - t) < tol ? '#8effc4' : '#ff8fbe'
    c.beginPath()
    c.arc(mx + mw * this.pitch, my + 7, 9, 0, TAU)
    c.fill()
    label(c, 'SCRUB / SPIN THE PLATTER INTO THE GOLDEN ZONE', cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 25 ── Morse SOS ──────────────────────────────────────────────────────────
export class MorseSOSLevel extends LaidOutLevel {
  private patterns = ['...', '---', '...', '.-.-', '-...', '..--']
  private index = 0
  private input = ''
  private lastEdge = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 240)
  private releaseEdge = new Edge((f) => !f.isDown)
  private pressedAt = 0
  protected layout(): void {
    this.index = 0
    this.input = ''
    this.lastEdge = 0
    this.pressedAt = 0
  }
  private target(): string { return this.patterns[this.index % this.patterns.length] }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (this.pokeEdge.update(f)) {
      this.pressedAt = ctx.time
      if (this.input && ctx.time - this.lastEdge > this.num('gapMs', 420) / 1000) {
        this.evaluate(ctx)
      }
      this.lastEdge = ctx.time
    }
    if (this.releaseEdge.update(f) && this.pressedAt > 0) {
      const held = (ctx.time - this.pressedAt) * 1000
      this.input += held >= this.num('dashMs', 520) ? '-' : '.'
      this.lastEdge = ctx.time
      this.pressedAt = 0
      this.emit('snap')
    }
    if (this.input && ctx.time - this.lastEdge > this.num('gapMs', 420) / 1000 && ctx.time - this.lastEdge < this.num('gapMs', 420) / 1000 + ctx.dt * 2) {
      this.evaluate(ctx)
    }
    this.progress = this.index / this.num('signals', 4)
    this.message = `SIGNAL ${this.index + 1}/${this.num('signals', 4)} · send ${this.target()}`
    if (this.index >= this.num('signals', 4)) this.win('Message transmitted!')
  }
  private evaluate(ctx: TickContext): void {
    if (this.input === this.target()) {
      this.index += 1
      this.award(28, 'SIGNAL SENT', this.cx, this.cy)
      this.emit('chime')
      ctx.renderer.poke(this.cx, this.cy, '#ff9fc9')
    } else if (this.input) {
      this.penalty(6, 'RETRY')
      this.emit('fail')
    }
    this.input = ''
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const target = this.target()
    const totalW = target.length * 44
    const sx = this.cx - totalW / 2
    target.split('').forEach((ch, i) => {
      const x = sx + i * 44 + 22
      circle(c, x, this.cy, ch === '.' ? 10 : 24, '#ff9fc9', 'rgba(255,130,190,0.12)', 2)
      if (ch === '-') circle(c, x + 12, this.cy, 10, '#ff9fc9', 'rgba(255,130,190,0.12)', 2)
    })
    c.save()
    c.font = '600 34px ui-monospace, monospace'
    c.textAlign = 'center'
    c.fillStyle = '#fff'
    c.fillText(this.input || '· · ·', this.cx, this.cy + 100)
    c.restore()
    label(c, `TAP = DOT · HOLD = DASH · SEND ${target}`, this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 26 ── Plate Spinner ──────────────────────────────────────────────────────
export class PlateSpinnerLevel extends LaidOutLevel {
  private plates: { x: number; y: number; spin: number; angle: number }[] = []
  private stableTime = 0
  protected layout(): void {
    const n = this.num('plates', 4)
    this.plates = Array.from({ length: n }, (_, i) => ({
      x: this.cx + (i % 2 ? 1 : -1) * Math.min(this.W * 0.2, 165),
      y: this.cy + (i < 2 ? -1 : 1) * Math.min(this.H * 0.18, 95),
      spin: 1.4, angle: this.rng.range(0, TAU),
    }))
    this.stableTime = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    let alive = 0
    for (const plate of this.plates) {
      plate.spin = Math.max(0, plate.spin - ctx.dt * this.num('spinDecay', 0.24))
      plate.angle += plate.spin * ctx.dt * 3
      if (f.isDown && Math.abs(f.orbitSpeed) > 0.8 && dist(f, plate) < 95) {
        plate.spin = Math.min(3.2, plate.spin + Math.abs(f.orbitSpeed) * ctx.dt * this.num('orbitGain', 2.6))
      }
      if (plate.spin > 0.45) alive += 1
    }
    if (alive === this.plates.length) this.stableTime += ctx.dt
    else this.stableTime = Math.max(0, this.stableTime - ctx.dt * 2)
    this.progress = clamp(this.stableTime / 12, 0, 1)
    this.message = `${alive}/${this.plates.length} plates spinning · hold ${Math.max(0, 12 - this.stableTime).toFixed(0)}s`
    if (this.progress >= 1) this.win('The plates never fell!')
    if (alive === 0) this.lose('Every plate crashed')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const plate of this.plates) {
      const wobble = (1.4 - clamp(plate.spin, 0, 2)) * 0.22
      c.save()
      c.translate(plate.x, plate.y)
      c.rotate(Math.sin(plate.angle) * wobble)
      c.strokeStyle = plate.spin > 0.45 ? '#ff9fc9' : '#ff5d6b'
      c.lineWidth = 4
      c.shadowColor = c.strokeStyle
      c.shadowBlur = 12
      c.beginPath()
      c.ellipse(0, -34, 52, 12, 0, 0, TAU)
      c.stroke()
      c.fillStyle = 'rgba(255,140,195,0.16)'
      c.beginPath()
      c.ellipse(0, -34, 48, 10, 0, 0, TAU)
      c.fill()
      c.restore()
      c.save()
      c.strokeStyle = 'rgba(255,190,220,0.5)'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(plate.x, plate.y - 32)
      c.lineTo(plate.x, plate.y + 12)
      c.stroke()
      c.restore()
      circle(c, plate.x, plate.y + 16, 10, '#ff9fc9', '#2a1420', 2)
      c.save()
      c.font = '600 12px system-ui'
      c.fillStyle = 'rgba(255,255,255,0.5)'
      c.textAlign = 'center'
      c.fillText(`${Math.round(plate.spin * 100)}%`, plate.x, plate.y + 42)
      c.restore()
    }
    label(c, 'ORBIT BENEATH EACH PEDESTAL TO KEEP PLATES UP', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 27 ── Shockwave Dodge ────────────────────────────────────────────────────
export class ShockwaveDodgeLevel extends LaidOutLevel {
  private waves: { r: number; hit: boolean }[] = []
  private health = 4
  private timer = 0
  private hop = 0
  private releaseEdge = new Edge((f) => !f.isDown)
  protected layout(): void {
    this.waves = []
    this.health = 4
    this.timer = 0.5
    this.hop = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const duration = this.num('duration', 22)
    this.timer -= ctx.dt
    if (this.timer <= 0 && ctx.time < duration - 1) {
      this.waves.push({ r: 12, hit: false })
      this.timer = this.num('waveInterval', 1.5)
      this.emit('hit')
    }
    if (this.releaseEdge.update(ctx.finger) && ctx.finger.speed < 300) this.hop = 0.32
    this.hop = Math.max(0, this.hop - ctx.dt)
    for (const wave of this.waves) {
      wave.r += this.num('waveSpeed', 190) * ctx.dt
      const d = dist(ctx.finger, { x: this.cx, y: this.cy })
      if (!wave.hit && Math.abs(d - wave.r) < 18 && this.hop <= 0) {
        wave.hit = true
        this.health -= 1
        this.penalty(15, 'HIT!')
        ctx.renderer.sparks(ctx.finger.x, ctx.finger.y, '#ff6fa8', 14)
        this.emit('hit')
      }
    }
    this.waves = this.waves.filter((w) => w.r < Math.max(this.W, this.H))
    this.progress = Math.min(1, ctx.time / duration)
    this.message = `${Math.max(0, Math.ceil(duration - ctx.time))}s · shield ${this.health}/4`
    if (this.health <= 0) this.lose('Overwhelmed by the pulse')
    else if (ctx.time >= duration) this.win('You danced the shockwaves!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const duration = this.num('duration', 22)
    c.save()
    c.strokeStyle = 'rgba(255,110,170,0.18)'
    c.lineWidth = 2
    roundRect(c, 46, 76, this.W - 92, this.H - 122, 26)
    c.stroke()
    c.restore()
    circle(c, this.cx, this.cy, 26, 'rgba(255,150,200,0.5)', 'rgba(255,90,150,0.08)', 2)
    for (const wave of this.waves) {
      c.save()
      c.strokeStyle = wave.hit ? 'rgba(255,80,100,0.25)' : 'rgba(255,130,185,0.7)'
      c.lineWidth = 12
      c.shadowColor = '#ff6fa8'
      c.shadowBlur = wave.hit ? 2 : 18
      c.beginPath()
      c.arc(this.cx, this.cy, wave.r, 0, TAU)
      c.stroke()
      c.restore()
    }
    if (this.hop > 0) glow(c, ctx.finger.x, ctx.finger.y, 60, 'rgba(255,255,255,0.5)', this.hop * 2)
    label(c, 'WEAVE INSIDE · RELEASE TO HOP OVER A RING', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
    label(c, `${Math.max(0, Math.ceil(duration - ctx.time))}s`, this.cx, this.H - 28, 12, 'rgba(247,242,233,0.5)')
  }
}

// 28 ── Juggler's Digit ────────────────────────────────────────────────────
export class JugglerLevel extends LaidOutLevel {
  private orbs: Body[] = []
  private bounces = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.orbs = Array.from({ length: this.num('orbs', 3) }, (_, i) => new Body(
      this.cx + (i - 1) * Math.min(this.W * 0.18, 140),
      this.cy - 40 + i * 18, (i - 1) * 40, -100 - i * 40, 17,
    ))
    this.bounces = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const gravity = this.num('gravity', 640)
    const floor = this.H - 60
    for (const orb of this.orbs) {
      orb.step(ctx.dt, gravity, 0)
      if (orb.x < 50 || orb.x > this.W - 50) { orb.vx *= -0.85; orb.x = clamp(orb.x, 50, this.W - 50) }
      if (this.pokeEdge.update(ctx.finger)) {
        if (Math.abs(ctx.finger.x - orb.x) < 48 && ctx.finger.y > orb.y && ctx.finger.y < orb.y + 130 && orb.vy > -120) {
          orb.vy = -this.num('bounce', 470) - Math.abs(orb.vx) * 0.12
          orb.vx += (orb.x - ctx.finger.x) * 2.2
          this.bounces += 1
          this.award(9, 'TOSS', orb.x, orb.y)
          ctx.renderer.poke(orb.x, orb.y, '#ffb7dd')
          this.emit('snap')
        }
      }
      if (orb.y > floor) {
        orb.y = floor
        orb.vy = -this.num('bounce', 470) * 0.8
        this.penalty(8, 'DROPPED')
      }
    }
    this.progress = clamp(this.bounces / 26, 0, 1)
    this.message = `${this.bounces} tosses · keep them airborne`
    if (this.bounces >= 26) this.win('A perfect cascade!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const floor = this.H - 60
    c.save()
    c.strokeStyle = 'rgba(255,150,200,0.2)'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(40, floor)
    c.lineTo(this.W - 40, floor)
    c.stroke()
    c.restore()
    for (const orb of this.orbs) {
      glow(c, orb.x, orb.y, 46, '#ff9fc9', 0.55)
      circle(c, orb.x, orb.y, orb.r, '#ffe1ef', '#b43a72', 2)
      circle(c, orb.x - 5, orb.y - 6, 4, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.8)', 1)
    }
    label(c, 'POKE UP FROM BENEATH EACH ORB', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 29 ── String Strummer ────────────────────────────────────────────────────
export class StringStrummerLevel extends LaidOutLevel {
  private notes: { x: number; y: number; hit: boolean; string: number }[] = []
  private hits = 0
  private spawnTimer = 0
  private lastStrum = 0
  protected layout(): void {
    this.notes = []
    this.hits = 0
    this.spawnTimer = 0.4
    this.lastStrum = -1
  }
  private fretY(): number { return this.H * this.num('fretY', 0.74) }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const strings = this.num('strings', 4)
    this.spawnTimer -= ctx.dt
    if (this.spawnTimer <= 0 && this.hits + this.notes.length < this.num('notes', 20) + 2) {
      const s = this.rng.int(0, strings - 1)
      this.notes.push({ x: this.cx + (s - (strings - 1) / 2) * Math.min(this.W * 0.14, 78), y: 110, hit: false, string: s })
      this.spawnTimer = this.rng.range(0.55, 1.0)
    }
    const f = ctx.finger
    const strumming = f.isDown && f.speed > 190
    for (let i = this.notes.length - 1; i >= 0; i -= 1) {
      const n = this.notes[i]
      n.y += ctx.dt * 175
      if (!n.hit && strumming && Math.abs(n.y - this.fretY()) < 46 && Math.abs(f.x - n.x) < 45 && ctx.time - this.lastStrum > 0.12) {
        n.hit = true
        this.lastStrum = ctx.time
        this.hits += 1
        this.award(12, 'NOTE!', n.x, this.fretY())
        ctx.renderer.sparks(n.x, this.fretY(), '#ffb7dd', 8)
        this.emit('harmonic', {})
      }
      if (n.y > this.H + 30) {
        if (!n.hit) this.penalty(4)
        this.notes.splice(i, 1)
      }
    }
    this.progress = this.hits / this.num('notes', 20)
    this.message = `${this.hits}/${this.num('notes', 20)} notes struck`
    if (this.hits >= this.num('notes', 20)) this.win('Encore!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const strings = this.num('strings', 4)
    for (let i = 0; i < strings; i += 1) {
      const x = this.cx + (i - (strings - 1) / 2) * Math.min(this.W * 0.14, 78)
      const pluck = ctx.finger.isDown && Math.abs(ctx.finger.x - x) < 12 ? Math.sin(ctx.time * 40) * 4 : 0
      c.save()
      c.strokeStyle = `rgba(255,170,210,${0.25 + Math.abs(pluck) / 20})`
      c.lineWidth = 2 + Math.abs(pluck) / 3
      c.beginPath()
      c.moveTo(x + pluck, 90)
      c.lineTo(x, this.H - 40)
      c.stroke()
      c.restore()
    }
    c.save()
    c.strokeStyle = 'rgba(255,220,235,0.6)'
    c.lineWidth = 3
    c.setLineDash([7, 7])
    c.beginPath()
    c.moveTo(40, this.fretY())
    c.lineTo(this.W - 40, this.fretY())
    c.stroke()
    c.restore()
    for (const n of this.notes) {
      glow(c, n.x, n.y, 26, n.hit ? '#8effc4' : '#ff9fc9', 0.7)
      circle(c, n.x, n.y, 11, '#fff', n.hit ? '#8effc4' : '#ff6fa8', 2)
    }
    label(c, 'SWIPE ACROSS THE STRINGS AT THE FRET LINE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 30 ── The Rhythm Titan (BOSS) ────────────────────────────────────────────
export class RhythmTitanLevel extends LaidOutLevel {
  private phase = 0
  private parries = 0
  private chords = 0
  private strikes = 0
  private wave: { angle: number; arrive: number; done: boolean } | null = null
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private chordProgress = new Set<number>()
  private lastChord = -10
  protected layout(): void {
    this.phase = 0
    this.parries = 0
    this.chords = 0
    this.strikes = 0
    this.wave = null
    this.chordProgress = new Set()
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (this.phase === 0) {
      if (!this.wave) this.wave = { angle: this.rng.range(0, TAU), arrive: ctx.time + 1.4, done: false }
      if (this.flickEdge.update(f) && Math.abs(this.wave.arrive - ctx.time) < 0.3 && !this.wave.done) {
        this.wave.done = true
        this.parries += 1
        this.award(20, 'PARRY', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#ff9fc9')
        this.emit('snap')
      }
      if (ctx.time > this.wave.arrive + 0.3) {
        this.wave = null
        this.penalty(6)
      }
      if (this.parries >= this.num('parries', 5)) { this.phase = 1; this.wave = null }
    } else if (this.phase === 1) {
      const strings = 4
      if (f.isDown && f.speed > 200) {
        const s = Math.round((f.x - this.cx) / Math.min(this.W * 0.12, 70) + (strings - 1) / 2)
        if (s >= 0 && s < strings && ctx.time - this.lastChord > 0.1) {
          this.chordProgress.add(s)
          this.lastChord = ctx.time
          this.emit('harmonic')
        }
      }
      if (this.chordProgress.size >= strings) {
        this.chords += 1
        this.chordProgress.clear()
        this.award(26, 'CHORD!', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#ffd0e3')
      }
      if (this.chords >= this.num('chords', 4)) this.phase = 2
    } else {
      if (this.pokeEdge.update(f) && dist(f, { x: this.cx, y: this.cy }) < 66) {
        this.strikes += 1
        this.award(22, 'WEAK POINT', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#fff0a8')
        this.emit('chime')
        if (this.strikes >= this.num('strikes', 7)) this.win('The Titan falls silent!')
      }
    }
    this.progress = this.phase === 0
      ? this.parries / this.num('parries', 5) * 0.34
      : this.phase === 1
        ? 0.34 + this.chords / this.num('chords', 4) * 0.33
        : 0.67 + this.strikes / this.num('strikes', 7) * 0.33
    this.message = ['PARRY THE BEATS', 'STRUM FULL CHORDS', 'STRIKE THE WEAK BEAT'][this.phase]
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    glow(c, this.cx, this.cy, 150, 'rgba(255,90,150,0.16)', 1)
    c.save()
    c.translate(this.cx, this.cy)
    c.rotate(Math.sin(ctx.time * 2) * 0.04)
    c.fillStyle = '#281423'
    c.strokeStyle = '#ff7fa8'
    c.lineWidth = 4
    c.shadowColor = '#ff5d8f'
    c.shadowBlur = 20
    c.beginPath()
    c.arc(0, 0, 76, 0, TAU)
    c.fill()
    c.stroke()
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU
      star(c, Math.cos(a) * 100, Math.sin(a) * 100, 12, 4)
      c.fillStyle = 'rgba(255,150,200,0.55)'
      c.fill()
    }
    c.restore()
    if (this.phase === 0 && this.wave && !this.wave.done) {
      const t = clamp(1 - (this.wave.arrive - ctx.time) / 1.4, 0, 1)
      const r = 300 - t * 220
      c.save()
      c.translate(this.cx, this.cy)
      c.rotate(this.wave.angle)
      c.strokeStyle = Math.abs(this.wave.arrive - ctx.time) < 0.3 ? '#fff' : '#ff6fa8'
      c.lineWidth = 8
      c.beginPath()
      c.arc(0, 0, r, -0.4, 0.4)
      c.stroke()
      c.restore()
    }
    if (this.phase === 1) {
      for (let i = 0; i < 4; i += 1) {
        const x = this.cx + (i - 1.5) * Math.min(this.W * 0.12, 70)
        circle(c, x, this.cy + 120, 15, '#ff9fc9', this.chordProgress.has(i) ? '#8effc4' : '#281423', 2)
      }
    }
    if (this.phase === 2) {
      const pulse = 1 + Math.sin(ctx.time * 8) * 0.12
      glow(c, this.cx, this.cy, 80, 'rgba(255,220,140,0.5)', 0.9)
      circle(c, this.cx, this.cy, 50 * pulse, '#fff0a8', '#a33a62', 4)
      whorl(c, this.cx, this.cy, 36, '#fff', 0.8)
    }
    label(c, `RHYTHM TITAN · ${this.message}`, this.cx, 42, 13, '#ff9fc9')
    label(c, `PHASE ${this.phase + 1}/3`, this.cx, this.H - 26, 12, 'rgba(247,242,233,0.5)')
  }
}

export const middleLevels = [
  MetronomeLevel, FlySwatterLevel, ParryBladeLevel, DjScrubLevel, MorseSOSLevel,
  PlateSpinnerLevel, ShockwaveDodgeLevel, JugglerLevel, StringStrummerLevel, RhythmTitanLevel,
]
