import type { DrawContext, TickContext } from '../context'
import { LaidOutLevel } from './thumbMechanics'
import {
  angleDiff, clamp, circle, dist, Edge, glow, guideLine, label, lerp,
  ParticleField, polygon, roundRect, star, TAU, whorl,
} from './kit'

// 41 ── Gravity Finger ─────────────────────────────────────────────────────
export class GravityFingerLevel extends LaidOutLevel {
  private avatar = { x: 0, y: 0, vy: 0 }
  private obstacles: { x: number; y: number; h: number; passed: boolean; born?: number }[] = []
  private stars: { x: number; y: number; got: boolean }[] = []
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private collected = 0
  private hits = 0
  private particles!: ParticleField
  protected layout(): void {
    this.avatar = { x: 0, y: 0, vy: 0 }
    this.obstacles = []
    this.stars = []
    this.collected = 0
    this.hits = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const floor = this.H - 88
    if (!this.avatar.x) this.avatar = { x: 100, y: floor - 22, vy: 0 }
    const f = ctx.finger
    if (f.isDown && this.pokeEdge.update(f)) {
      this.avatar.vy = -this.num('jump', 430)
      ctx.renderer.poke(this.avatar.x, this.avatar.y, '#8effc4')
      this.emit('snap')
    }
    this.avatar.vy += this.num('gravity', 1150) * ctx.dt
    this.avatar.y += this.avatar.vy * ctx.dt
    this.avatar.x += this.num('scroll', 165) * ctx.dt
    if (this.avatar.y > floor - 22) { this.avatar.y = floor - 22; this.avatar.vy = 0 }
    if (this.avatar.x > this.W - 80) this.avatar.x = 100
    const iv = this.num('obstacleGap', 2.4)
    if (ctx.time - (this.obstacles[this.obstacles.length - 1]?.born ?? -1) >= iv && this.hits < 12) {
      this.obstacles.push({ x: this.W + 30, y: floor, h: this.rng.range(38, 78), passed: false, born: ctx.time })
      this.stars.push({ x: this.W + 70, y: floor - this.rng.range(110, 190), got: false })
    }
    for (const o of this.obstacles) {
      o.x -= this.num('scroll', 165) * ctx.dt
      if (!o.passed && o.x < this.avatar.x - 26) { o.passed = true; this.award(6) }
      if (Math.abs(o.x - this.avatar.x) < 24 && this.avatar.y > o.y - o.h - 16) {
        o.passed = true
        this.hits += 1
        this.penalty(12, 'BUMP!')
        ctx.renderer.sparks(this.avatar.x, this.avatar.y, '#8effc4', 12)
        this.emit('hit')
      }
    }
    for (const s of this.stars) {
      s.x -= this.num('scroll', 165) * ctx.dt
      if (!s.got && dist(s, this.avatar) < 40) {
        s.got = true
        this.collected += 1
        this.award(12, 'STAR', s.x, s.y)
        this.particles.spawn(s.x, s.y, '#d9ffb0', 8, 110)
        this.emit('chime')
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x > -50)
    this.stars = this.stars.filter((s) => s.x > -50)
    this.particles.update(ctx.dt)
    this.progress = clamp((this.collected + this.hits) / 18, 0, 1)
    this.message = `${this.collected} stars · ${this.hits} bumps`
    if (this.collected >= 12) this.win('Gravity tamed!')
    if (this.hits >= 12) this.lose('Too many bumps')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const floor = this.H - 88
    c.save()
    c.strokeStyle = 'rgba(140,255,196,0.25)'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(30, floor)
    c.lineTo(this.W - 30, floor)
    c.stroke()
    c.restore()
    for (const o of this.obstacles) {
      c.fillStyle = '#254436'
      c.strokeStyle = '#8effc4'
      c.lineWidth = 3
      roundRect(c, o.x - 16, o.y - o.h, 32, o.h, 6)
      c.fill()
      c.stroke()
    }
    for (const s of this.stars) {
      if (s.got) continue
      glow(c, s.x, s.y, 36, '#d9ffb0', 0.6)
      star(c, s.x, s.y, 15, 5)
      c.fillStyle = '#f0ffcf'
      c.fill()
    }
    this.particles.draw(c)
    glow(c, this.avatar.x, this.avatar.y, 44, '#8effc4', 0.6)
    circle(c, this.avatar.x, this.avatar.y, 22, '#d9ffe9', '#2d6b4c', 3)
    whorl(c, this.avatar.x, this.avatar.y, 12, '#2d6b4c', 0.8)
    label(c, 'POKE TO JUMP · COLLECT THE STARS', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 42 ── Time Dial ──────────────────────────────────────────────────────────
export class TimeDialLevel extends LaidOutLevel {
  private targets = [0.25, 0.5, 0.75, 0.125]
  private index = 0
  private minute = 0
  private hour = 0
  private lastAngle = 0
  private settled = 0
  protected layout(): void {
    this.targets = this.num('reverse', 0) === 1 ? [0.875, 0.625, 0.375, 0.125] : [0.25, 0.5, 0.75, 0.125]
    this.index = 0
    this.minute = 0
    this.hour = 0
    this.lastAngle = 0
    this.settled = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    this.focus = { x: this.cx, y: this.cy, r: 180 }
    if (f.isDown && dist(f, { x: this.cx, y: this.cy }) < 190) {
      const a = Math.atan2(f.y - this.cy, f.x - this.cx)
      if (this.lastAngle !== 0) {
        const d = angleDiff(a, this.lastAngle)
        this.minute += d / TAU
        this.hour += d / (TAU * 12)
      }
      this.lastAngle = a
    } else this.lastAngle = 0
    const target = this.targets[this.index % this.targets.length]
    const error = Math.abs(angleDiff((this.minute % 1 + 1) % 1 * TAU, target * TAU))
    const hourOk = Math.abs(angleDiff((this.hour % 1 + 1) % 1 * TAU, ((target * 12) % 1) * TAU)) < this.num('hourTol', 0.3)
    if (error < this.num('minuteTol', 0.14) && hourOk && !f.isDown) {
      this.settled += ctx.dt
      this.award(ctx.dt * 9)
      if (this.settled >= 0.45) {
        this.index += 1
        this.settled = 0
        this.award(30, 'TIME SET', this.cx, this.cy)
        ctx.renderer.poke(this.cx, this.cy, '#8effc4')
        this.emit('chime')
      }
    } else this.settled = Math.max(0, this.settled - ctx.dt)
    this.progress = this.index / this.targets.length
    this.message = `set the dial to ${Math.round(target * 12)}:${String(Math.round((target * 60) % 60)).padStart(2, '0')}`
    if (this.index >= this.targets.length) this.win('All times aligned!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const r = Math.min(this.W, this.H) * 0.31
    glow(c, this.cx, this.cy, r * 1.2, 'rgba(140,255,196,0.16)', 0.8)
    circle(c, this.cx, this.cy, r, '#8effc4', 'rgba(20,50,38,0.5)', 4)
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU - Math.PI / 2
      const x1 = this.cx + Math.cos(a) * (r - 14)
      const y1 = this.cy + Math.sin(a) * (r - 14)
      const x2 = this.cx + Math.cos(a) * (r - (i % 3 === 0 ? 38 : 26))
      const y2 = this.cy + Math.sin(a) * (r - (i % 3 === 0 ? 38 : 26))
      guideLine(c, { x: x1, y: y1 }, { x: x2, y: y2 }, i % 3 === 0 ? '#d9ffe9' : 'rgba(217,255,233,0.4)', i % 3 === 0 ? 5 : 2)
    }
    const target = this.targets[this.index % this.targets.length]
    const ta = target * TAU - Math.PI / 2
    guideLine(c, { x: this.cx, y: this.cy }, { x: this.cx + Math.cos(ta) * (r - 46), y: this.cy + Math.sin(ta) * (r - 46) }, 'rgba(255,220,140,0.55)', 6, [8, 8])
    const ma = (this.minute % 1) * TAU - Math.PI / 2
    const ha = (this.hour % 1) * TAU - Math.PI / 2
    guideLine(c, { x: this.cx, y: this.cy }, { x: this.cx + Math.cos(ha) * r * 0.5, y: this.cy + Math.sin(ha) * r * 0.5 }, '#d9ffe9', 9)
    guideLine(c, { x: this.cx, y: this.cy }, { x: this.cx + Math.cos(ma) * r * 0.76, y: this.cy + Math.sin(ma) * r * 0.76 }, '#ffffff', 5)
    circle(c, this.cx, this.cy, 12, '#fff', '#2d6b4c', 3)
    label(c, this.message, this.cx, 42, 13, '#b6ffd5')
  }
}

// 43 ── Micro Surgery ──────────────────────────────────────────────────────
export class MicroSurgeryLevel extends LaidOutLevel {
  private path: { x: number; y: number }[] = []
  private node = 0
  private steady = 0
  protected layout(): void {
    this.path = []
    this.node = 0
    this.steady = 0
  }
  private build(): void {
    const steps = 16
    this.path = Array.from({ length: steps }, (_, i) => {
      const t = i / (steps - 1)
      return {
        x: this.cx + Math.sin(t * Math.PI * 2.4) * Math.min(this.W * 0.25, 200),
        y: this.H * 0.24 + t * this.H * 0.52 + Math.cos(t * Math.PI * 3) * 24,
      }
    })
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    if (!this.path.length) this.build()
    const f = ctx.finger
    if (f.isDown && this.node < this.path.length) {
      const target = this.path[this.node]
      if (dist(f, target) < this.num('tolerance', 42) && f.speed < this.num('maxSpeed', 200)) {
        this.node += 1
        this.steady += ctx.dt
        this.award(11, 'SUTURE', target.x, target.y)
        ctx.renderer.poke(target.x, target.y, '#8effc4')
        this.emit('snap')
      } else if (f.speed > this.num('maxSpeed', 200) * 1.8 && this.rng.chance(ctx.dt * 3)) {
        this.penalty(5, 'SLIP')
        this.emit('fail')
      }
    }
    this.progress = this.node / this.path.length
    this.message = `suture ${this.node}/${this.path.length} · keep it steady`
    if (this.node >= this.path.length) this.win('A flawless procedure!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    if (!this.path.length) this.build()
    const c = ctx.ctx
    glow(c, this.cx, this.cy, Math.min(this.W, this.H) * 0.4, 'rgba(140,255,196,0.1)', 0.7)
    c.save()
    c.strokeStyle = 'rgba(140,255,196,0.16)'
    c.lineWidth = 16
    c.lineCap = 'round'
    c.lineJoin = 'round'
    polygon(c, this.path, false)
    c.stroke()
    c.restore()
    for (let i = 0; i < this.path.length - 1; i += 1) {
      if (i >= this.node) break
      guideLine(c, this.path[i], this.path[i + 1], '#8effc4', 4)
    }
    if (this.node < this.path.length) {
      const p = this.path[this.node]
      glow(c, p.x, p.y, 58, 'rgba(180,255,210,0.5)', 0.8)
      circle(c, p.x, p.y, 20, '#d9ffe9', 'rgba(140,255,196,0.12)', 3)
      circle(c, p.x, p.y, 6, '#fff', '#8effc4', 2)
    }
    label(c, 'FOLLOW THE VEIN SLOWLY · NO SUDDEN MOVES', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 44 ── Portal Pinch ───────────────────────────────────────────────────────
export class PortalPinchLevel extends LaidOutLevel {
  private portals: { x: number; y: number; born: number; done: boolean; r: number }[] = []
  private closed = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.portals = []
    this.closed = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const period = this.num('period', 2.2)
    if (this.portals.length < 2 && this.closed < this.num('portals', 8)) {
      this.portals.push({
        x: this.rng.range(90, this.W - 90), y: this.rng.range(140, this.H - 90),
        born: ctx.time, done: false, r: 70,
      })
    }
    const f = ctx.finger
    const fired = this.pokeEdge.update(f)
    for (let i = this.portals.length - 1; i >= 0; i -= 1) {
      const p = this.portals[i]
      const age = ctx.time - p.born
      p.r = Math.max(10, 70 - age * 32)
      if (fired && dist(f, p) < p.r && p.r < 40) {
        p.done = true
        this.closed += 1
        this.award(20, 'PINCH!', p.x, p.y)
        ctx.renderer.poke(p.x, p.y, '#d9ffe9')
        ctx.renderer.burst(p.x, p.y, '#8effc4')
        this.emit('snap')
      }
      if (age > period || p.done) this.portals.splice(i, 1)
    }
    this.progress = this.closed / this.num('portals', 8)
    this.message = `${this.closed}/${this.num('portals', 8)} portals pinched`
    if (this.closed >= this.num('portals', 8)) this.win('Every rift is sealed!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const p of this.portals) {
      const hot = p.r < 40
      glow(c, p.x, p.y, p.r * 2, hot ? 'rgba(140,255,196,0.4)' : 'rgba(185,149,255,0.2)', 0.8)
      circle(c, p.x, p.y, p.r, hot ? '#d9ffe9' : '#b995ff', 'rgba(255,255,255,0.04)', hot ? 5 : 2)
      whorl(c, p.x, p.y, p.r * 0.7, hot ? '#ffffff' : '#b995ff', 0.7)
      if (hot) star(c, p.x, p.y, 14, 6)
      if (hot) { c.fillStyle = '#fff'; c.fill() }
    }
    label(c, 'POKE WHEN THE PORTAL SHRINKS INTO THE PINCH ZONE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 45 ── Fingerprint Echoes ─────────────────────────────────────────────────
export class FingerprintEchoesLevel extends LaidOutLevel {
  private sequence: { x: number; y: number }[] = []
  private step = 0
  private round = 0
  private echo = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.sequence = []
    this.step = 0
    this.round = 0
    this.echo = 0
  }
  private build(): void {
    const n = 3 + Math.min(3, this.round)
    this.sequence = Array.from({ length: n }, () => ({
      x: this.rng.range(100, this.W - 100),
      y: this.rng.range(140, this.H - 100),
    }))
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    if (!this.sequence.length) this.build()
    if (this.pokeEdge.update(ctx.finger)) {
      const target = this.sequence[this.step]
      if (target && dist(ctx.finger, target) < 46) {
        this.step += 1
        this.award(15, 'ECHO', target.x, target.y)
        ctx.renderer.poke(target.x, target.y, '#d9ffe9')
        this.emit('harmonic')
        if (this.step >= this.sequence.length) {
          this.round += 1
          this.step = 0
          this.sequence = []
          this.echo = 1.4
          this.award(35, 'PATTERN MATCHED')
          ctx.renderer.burst(this.cx, this.cy, '#8effc4')
          this.emit('chime')
        }
      } else {
        this.step = 0
        this.penalty(6, 'WRONG SPOT')
        this.emit('fail')
      }
    }
    this.echo = Math.max(0, this.echo - ctx.dt)
    this.progress = clamp((this.round + this.step / Math.max(1, this.sequence.length)) / this.num('rounds', 4), 0, 1)
    this.message = `echo ${this.round + 1}/${this.num('rounds', 4)} · ${this.step}/${this.sequence.length}`
    if (this.round >= this.num('rounds', 4)) this.win('You remembered every echo!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    if (!this.sequence.length) this.build()
    const c = ctx.ctx
    for (let i = 0; i < this.sequence.length; i += 1) {
      const p = this.sequence[i]
      const done = i < this.step
      const pulse = 1 + Math.sin(ctx.time * 3 + i) * 0.08
      c.save()
      c.globalAlpha = this.echo > 0 ? 0.25 + (1 - this.echo / 1.4) * 0.7 : 1
      glow(c, p.x, p.y, 60, done ? '#8effc4' : '#b995ff', 0.35)
      circle(c, p.x, p.y, 28 * pulse, done ? '#8effc4' : '#d9c1ff', 'rgba(255,255,255,0.06)', 2)
      whorl(c, p.x, p.y, 18, done ? '#ffffff' : '#d9c1ff', 0.8)
      c.restore()
      label(c, `${i + 1}`, p.x, p.y - 42, 12, done ? '#8effc4' : 'rgba(247,242,233,0.5)')
    }
    label(c, 'REMEMBER THE ORDER · POKE THE ECHOES IN SEQUENCE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 46 ── Origami Fold ───────────────────────────────────────────────────────
export class OrigamiFoldLevel extends LaidOutLevel {
  private folds = 0
  private stroke = 0
  private last = { x: 0, y: 0 }
  private lines = 5
  protected layout(): void {
    this.folds = 0
    this.stroke = 0
    this.lines = 5
  }
  private foldY(i: number): number { return this.H * (0.28 + i * 0.12) }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    const y = this.foldY(this.folds)
    if (f.isDown) {
      if (this.stroke === 0) this.last = { x: f.x, y: f.y }
      const crossed = (this.last.y - y) * (f.y - y) < 0
      if (crossed && Math.abs(f.x - this.cx) < Math.min(this.W * 0.3, 210)) {
        this.folds += 1
        this.stroke = 0
        this.award(24, 'FOLD!', this.cx, y)
        ctx.renderer.poke(this.cx, y, '#d9ffe9')
        this.emit('snap')
      } else this.stroke = 1
      this.last = { x: f.x, y: f.y }
    } else this.stroke = 0
    this.progress = this.folds / this.lines
    this.message = `${this.folds}/${this.lines} folds creased`
    if (this.folds >= this.lines) this.win('A perfect paper crane!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const w = Math.min(this.W * 0.56, 380)
    const top = this.H * 0.2
    const bottom = this.H * 0.82
    const scale = 1 - this.folds * 0.085
    c.save()
    c.translate(this.cx, this.cy)
    c.scale(1, scale)
    c.fillStyle = 'rgba(240,255,240,0.07)'
    c.strokeStyle = '#d9ffe9'
    c.lineWidth = 3
    c.shadowColor = '#8effc4'
    c.shadowBlur = 10
    polygon(c, [{ x: -w / 2, y: top - this.cy }, { x: w / 2, y: top - this.cy }, { x: w / 2, y: bottom - this.cy }, { x: -w / 2, y: bottom - this.cy }])
    c.fill()
    c.stroke()
    c.restore()
    for (let i = 0; i < this.lines; i += 1) {
      const y = this.foldY(i) - this.cy
      guideLine(c, { x: this.cx - w / 2, y: this.cy + y * scale }, { x: this.cx + w / 2, y: this.cy + y * scale }, i < this.folds ? '#8effc4' : 'rgba(217,255,233,0.35)', i < this.folds ? 4 : 2, i < this.folds ? [] : [9, 7])
    }
    if (this.folds < this.lines) {
      const y = this.foldY(this.folds)
      glow(c, this.cx, y, 70, 'rgba(140,255,196,0.35)', 0.6)
      label(c, '↓ DRAG ACROSS ↓', this.cx, y - 24, 12, '#b6ffd5')
    }
    label(c, 'DRAG ACROSS EACH CREASE, TOP TO BOTTOM', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 47 ── Solar Eclipse ──────────────────────────────────────────────────────
export class SolarEclipseLevel extends LaidOutLevel {
  private moon = { x: 0, y: 0 }
  private totality = 0
  private dragging = false
  private corona: number[] = []
  protected layout(): void {
    this.moon = { x: 0, y: 0 }
    this.totality = 0
    this.dragging = false
    this.corona = Array.from({ length: 48 }, (_, i) => this.rng.range(0.7, 1.5) + Math.sin(i * 1.7) * 0.2)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    if (!this.moon.x) this.moon = { x: this.cx - 220, y: this.cy + 60 }
    const f = ctx.finger
    if (f.isDown && dist(f, this.moon) < 80) this.dragging = true
    if (!f.isDown) this.dragging = false
    if (this.dragging) {
      this.moon.x = clamp(f.x, 70, this.W - 70)
      this.moon.y = clamp(f.y, 120, this.H - 70)
    }
    const d = dist(this.moon, { x: this.cx, y: this.cy })
    const aligned = d < this.num('alignment', 18)
    const held = f.isDown && f.holdMs > 200
    if (aligned && held && f.speed < 90) {
      this.totality = clamp(this.totality + ctx.dt / this.num('totalityNeed', 6), 0, 1)
      this.award(ctx.dt * 10)
      if (this.rng.chance(ctx.dt * 5)) this.emit('harmonic')
    } else this.totality = Math.max(0, this.totality - ctx.dt * 0.15)
    this.progress = this.totality
    this.message = `align the moon · totality ${Math.round(this.totality * 100)}%`
    if (this.totality >= 1) this.win('Totality! The corona blazes.')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    if (!this.moon.x) this.moon = { x: this.cx - 220, y: this.cy + 60 }
    const c = ctx.ctx
    c.save()
    c.globalAlpha = 0.07 + this.totality * 0.05
    c.fillStyle = '#0b0d14'
    c.fillRect(0, 0, this.W, this.H)
    c.restore()
    const sunR = 116
    glow(c, this.cx, this.cy, sunR * 2.2, `rgba(255,190,110,${0.2 + this.totality * 0.28})`, 0.9)
    c.save()
    c.strokeStyle = `rgba(255,215,150,${0.5 + this.totality * 0.5})`
    c.lineWidth = 2
    for (let i = 0; i < this.corona.length; i += 1) {
      const a = (i / this.corona.length) * TAU + ctx.time * 0.1
      const r1 = sunR + 8
      const r2 = sunR + 26 * this.corona[i] * (0.6 + this.totality * 0.9)
      guideLine(c, { x: this.cx + Math.cos(a) * r1, y: this.cy + Math.sin(a) * r1 }, { x: this.cx + Math.cos(a) * r2, y: this.cy + Math.sin(a) * r2 }, `rgba(255,220,160,${0.3 + this.totality * 0.6})`, 2)
    }
    c.restore()
    circle(c, this.cx, this.cy, sunR, '#ffd08a', '#fff2c8', 4)
    glow(c, this.moon.x, this.moon.y, 90, 'rgba(180,200,255,0.2)', 0.6)
    circle(c, this.moon.x, this.moon.y, sunR + 2, '#0b0d14', '#141726', 3)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU
      circle(c, this.moon.x + Math.cos(a) * 88, this.moon.y + Math.sin(a) * 88, 8, 'rgba(190,205,255,0.22)', '#0d1019', 1)
    }
    const d = dist(this.moon, { x: this.cx, y: this.cy })
    if (d < 60) {
      c.save()
      c.strokeStyle = '#8effc4'
      c.lineWidth = 3
      c.setLineDash([6, 6])
      circle(c, this.cx, this.cy, this.num('alignment', 18), '#8effc4', undefined, 2)
      c.restore()
    }
    label(c, 'DRAG THE MOON OVER THE SUN · THEN HOLD STILL', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 48 ── Everything Gauntlet ────────────────────────────────────────────────
export class EverythingGauntletLevel extends LaidOutLevel {
  private tasks: ('poke' | 'hold' | 'flick' | 'scrub' | 'orbit')[] = ['poke', 'hold', 'flick', 'scrub', 'orbit', 'poke', 'flick', 'hold', 'orbit', 'scrub', 'poke', 'flick']
  private index = 0
  private taskProgress = 0
  private target = { x: 0, y: 0 }
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  protected layout(): void {
    this.index = 0
    this.taskProgress = 0
    this.target = { x: 0, y: 0 }
  }
  private kind(): string { return this.tasks[this.index % this.tasks.length] }
  private newTask(): void {
    this.taskProgress = 0
    this.target = { x: this.rng.range(100, this.W - 100), y: this.rng.range(140, this.H - 100) }
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    if (!this.target.x) this.newTask()
    const f = ctx.finger
    const near = dist(f, this.target) < 90
    switch (this.kind()) {
      case 'poke':
        if (this.pokeEdge.update(f) && near) this.complete(ctx)
        break
      case 'hold':
        if (f.isDown && near) this.taskProgress = clamp(this.taskProgress + ctx.dt / this.num('holdNeed', 1.2), 0, 1)
        else this.taskProgress = Math.max(0, this.taskProgress - ctx.dt * 0.4)
        if (this.taskProgress >= 1) this.complete(ctx)
        break
      case 'flick':
        if (this.flickEdge.update(f) && near) this.complete(ctx)
        break
      case 'scrub':
        if (f.isDown && near && f.scrubHeat > 0.25) this.taskProgress = clamp(this.taskProgress + ctx.dt * f.scrubHeat * 1.6, 0, 1)
        if (this.taskProgress >= 1) this.complete(ctx)
        break
      case 'orbit':
        this.focus = { ...this.target, r: 100 }
        if (f.isDown && near) this.taskProgress = clamp(this.taskProgress + Math.abs(f.orbitStep) * 0.06, 0, 1)
        if (this.taskProgress >= 1) this.complete(ctx)
        break
    }
    this.progress = clamp((this.index + this.taskProgress) / this.tasks.length, 0, 1)
    this.message = `${this.kind().toUpperCase()} · challenge ${this.index + 1}/${this.tasks.length}`
    if (this.index >= this.tasks.length) this.win('You conquered every gesture!')
  }
  private complete(ctx: TickContext): void {
    this.index += 1
    this.award(25, 'CLEARED', this.target.x, this.target.y)
    ctx.renderer.burst(this.target.x, this.target.y, '#8effc4')
    this.emit('chime')
    this.newTask()
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    if (!this.target.x) this.newTask()
    const c = ctx.ctx
    const kind = this.kind()
    glow(c, this.target.x, this.target.y, 90, 'rgba(140,255,196,0.25)', 0.8)
    circle(c, this.target.x, this.target.y, 58, '#8effc4', 'rgba(140,255,196,0.07)', 3)
    if (kind === 'poke') circle(c, this.target.x, this.target.y, 24, '#d9ffe9', '#1d4534', 3)
    if (kind === 'hold') {
      c.save()
      c.strokeStyle = '#fff'
      c.lineWidth = 7
      c.beginPath()
      c.arc(this.target.x, this.target.y, 48, -Math.PI / 2, -Math.PI / 2 + TAU * this.taskProgress)
      c.stroke()
      c.restore()
    }
    if (kind === 'flick') {
      for (let i = 0; i < 3; i += 1) guideLine(c, { x: this.target.x - 40, y: this.target.y + i * 16 - 16 }, { x: this.target.x + 40, y: this.target.y + i * 16 - 16 }, 'rgba(217,255,233,0.6)', 3)
    }
    if (kind === 'scrub') {
      for (let i = 0; i < 4; i += 1) circle(c, this.target.x - 30 + i * 20, this.target.y, 6 + this.taskProgress * 4, '#b6ffd5', undefined, 2)
    }
    if (kind === 'orbit') {
      c.save()
      c.setLineDash([8, 8])
      circle(c, this.target.x, this.target.y, 74, 'rgba(140,255,196,0.55)', undefined, 3)
      c.restore()
    }
    label(c, this.message, this.cx, 42, 14, '#b6ffd5')
  }
}

// 49 ── Infinite Finger Toybox ─────────────────────────────────────────────
export class ToyboxLevel extends LaidOutLevel {
  private bubbles: { x: number; y: number; r: number; vy: number; alive: boolean }[] = []
  private spinner = 0
  private ripples: { x: number; y: number; r: number; life: number }[] = []
  private plucks = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.bubbles = []
    this.spinner = 0
    this.ripples = []
    this.plucks = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    const toyZones = this.zones()
    if (f.isDown && dist(f, toyZones[0]) < 100) {
      this.spinner += Math.abs(f.orbitStep) * 1.4 + f.speed * ctx.dt * 0.004
      this.award(ctx.dt * 5)
      this.emit('scrub')
    }
    if (this.pokeEdge.update(f)) {
      for (const b of this.bubbles) {
        if (b.alive && dist(f, b) < b.r + 10) {
          b.alive = false
          this.award(10, 'POP', b.x, b.y)
          ctx.renderer.poke(b.x, b.y, '#8effc4')
          this.emit('snap')
        }
      }
      if (dist(f, toyZones[2]) < 90) {
        this.ripples.push({ x: f.x, y: f.y, r: 8, life: 1 })
        this.plucks += 1
        this.award(7, 'PLUCK', f.x, f.y)
        this.emit('harmonic')
      }
    }
    if (f.isDown && f.speed > 220 && Math.abs(f.y - toyZones[3].y) < 40) {
      this.plucks += 1
      this.award(ctx.dt * 9)
      if (this.rng.chance(ctx.dt * 12)) this.emit('harmonic')
    }
    if (this.bubbles.length < 9 && this.rng.chance(ctx.dt * 2.2)) {
      this.bubbles.push({ x: this.rng.range(80, this.W - 80), y: this.H + 30, r: this.rng.range(18, 38), vy: this.rng.range(-60, -35), alive: true })
    }
    for (const b of this.bubbles) { b.y += b.vy * ctx.dt; if (b.y < 90) { b.vy *= -1; b.y = 90 } }
    this.bubbles = this.bubbles.filter((b) => b.alive)
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      this.ripples[i].r += ctx.dt * 150
      this.ripples[i].life -= ctx.dt * 1.2
      if (this.ripples[i].life <= 0) this.ripples.splice(i, 1)
    }
    this.progress = clamp(this.score / 420, 0, 1)
    this.message = `score ${this.score} · play with every toy!`
    if (this.score >= 420) this.win('The toybox never closes!')
  }
  private zones(): { x: number; y: number }[] {
    return [
      { x: this.W * 0.24, y: this.H * 0.42 },
      { x: this.W * 0.5, y: this.H * 0.42 },
      { x: this.W * 0.76, y: this.H * 0.42 },
      { x: this.W * 0.5, y: this.H * 0.78 },
    ]
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const zones = this.zones()
    c.save()
    c.translate(zones[0].x, zones[0].y)
    c.rotate(this.spinner)
    c.strokeStyle = 'rgba(140,255,196,0.7)'
    c.lineWidth = 5
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU
      guideLine(c, { x: 0, y: 0 }, { x: Math.cos(a) * 70, y: Math.sin(a) * 70 }, '#8effc4', 5)
    }
    c.restore()
    circle(c, zones[0].x, zones[0].y, 82, 'rgba(140,255,196,0.25)', undefined, 2)
    label(c, 'SPIN', zones[0].x, zones[0].y + 104, 12, 'rgba(247,242,233,0.4)')
    for (const b of this.bubbles) {
      glow(c, b.x, b.y, b.r * 1.8, 'rgba(140,255,196,0.25)', 0.6)
      circle(c, b.x, b.y, b.r, 'rgba(217,255,233,0.7)', 'rgba(140,255,196,0.08)', 2)
      circle(c, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.2, 'rgba(255,255,255,0.6)', undefined, 1)
    }
    glow(c, zones[2].x, zones[2].y, 80, 'rgba(185,149,255,0.25)', 0.7)
    circle(c, zones[2].x, zones[2].y, 64, '#b995ff', 'rgba(185,149,255,0.07)', 3)
    label(c, 'TAP THE DRUM', zones[2].x, zones[2].y + 88, 12, 'rgba(247,242,233,0.4)')
    for (const r of this.ripples) {
      c.save()
      c.globalAlpha = clamp(r.life, 0, 1) * 0.7
      circle(c, r.x, r.y, r.r, '#d9c1ff', undefined, 3)
      c.restore()
    }
    for (let i = 0; i < 5; i += 1) {
      const x = zones[3].x - 120 + i * 60
      const pluck = ctx.finger.isDown && Math.abs(ctx.finger.x - x) < 16 ? Math.sin(ctx.time * 30 + i) * 5 : 0
      guideLine(c, { x: x + pluck, y: zones[3].y - 70 }, { x, y: zones[3].y + 70 }, 'rgba(217,255,233,0.4)', 3)
    }
    label(c, 'STRUM', zones[3].x, zones[3].y + 96, 12, 'rgba(247,242,233,0.4)')
    label(c, 'AN INFINITE TOYBOX · SCORE 420 TO WIN', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 50 ── THE GOD FINGER FINALE ──────────────────────────────────────────────
export class GodFingerLevel extends LaidOutLevel {
  private phase = 0
  private seals = 5
  private rings = 3
  private comets = 4
  private spiral = 0
  private lastAngle = 0
  private sealPositions: { x: number; y: number }[] = []
  private ringPositions: { x: number; y: number; fill: number }[] = []
  private cometPositions: { x: number; y: number; done: boolean }[] = []
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  protected layout(): void {
    this.phase = 0
    this.spiral = 0
    this.lastAngle = 0
    const r = Math.min(this.W, this.H) * 0.29
    this.sealPositions = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * TAU - Math.PI / 2
      return { x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r }
    })
    this.ringPositions = Array.from({ length: 3 }, (_, i) => ({
      x: this.cx + (i - 1) * Math.min(this.W * 0.22, 145), y: this.cy + 110, fill: 0,
    }))
    this.cometPositions = Array.from({ length: 4 }, (_, i) => ({
      x: this.cx + (i - 1.5) * Math.min(this.W * 0.18, 120), y: this.cy - 110, done: false,
    }))
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (this.phase === 0) {
      if (this.pokeEdge.update(f)) {
        for (let i = 0; i < this.seals; i += 1) {
          const p = this.sealPositions[i]
          if (p && dist(f, p) < 48) {
            this.seals -= 1
            this.sealPositions.splice(i, 1)
            this.award(22, 'SEAL BROKEN', p.x, p.y)
            ctx.renderer.burst(p.x, p.y, '#d9ffe9')
            this.emit('chime')
            break
          }
        }
      }
      if (this.seals <= 0) { this.phase = 1; this.award(40, 'THE GOD FINGER AWAKENS', this.cx, this.cy) }
    } else if (this.phase === 1) {
      for (const ring of this.ringPositions) {
        if (f.isDown && dist(f, ring) < 56) ring.fill = clamp(ring.fill + ctx.dt / this.num('ringNeed', 1.4), 0, 1)
        else ring.fill = Math.max(0, ring.fill - ctx.dt * 0.35)
      }
      if (this.ringPositions.every((r) => r.fill >= 1)) {
        this.phase = 2
        this.award(45, 'TRINITY HELD', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#8effc4')
        this.emit('chime')
      }
    } else if (this.phase === 2) {
      if (this.flickEdge.update(f)) {
        for (const comet of this.cometPositions) {
          if (!comet.done && dist(f, comet) < 90) {
            comet.done = true
            this.comets -= 1
            this.award(26, 'COMET FLICK', comet.x, comet.y)
            ctx.renderer.flick(f.x, f.y, f.flickAngle, '#d9ffe9')
            ctx.renderer.burst(comet.x, comet.y, '#d9ffe9')
            this.emit('snap')
            break
          }
        }
      }
      if (this.comets <= 0) { this.phase = 3; this.award(50, 'THE SKY CLEARS', this.cx, this.cy) }
    } else {
      this.focus = { x: this.cx, y: this.cy, r: 210 }
      if (f.isDown) {
        const a = Math.atan2(f.y - this.cy, f.x - this.cx)
        const d = dist(f, { x: this.cx, y: this.cy })
        if (this.lastAngle !== 0) this.spiral += Math.abs(angleDiff(a, this.lastAngle))
        this.lastAngle = a
        if (d > 40 && d < 220 && this.rng.chance(ctx.dt * 14)) this.emit('harmonic')
      } else this.lastAngle = 0
      if (this.spiral >= this.num('spiralNeed', 28)) {
        this.award(120, 'FINGER GOD', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#ffffff')
        this.win('THE GOD FINGER HAS ARRIVEN.')
      }
    }
    const phaseProgress = this.phase === 0 ? (5 - this.seals) / 5 * 0.25
      : this.phase === 1 ? 0.25 + this.ringPositions.reduce((s, r) => s + r.fill, 0) / 3 * 0.25
        : this.phase === 2 ? 0.5 + (4 - this.comets) / 4 * 0.25
          : 0.75 + clamp(this.spiral / this.num('spiralNeed', 28), 0, 1) * 0.25
    this.progress = clamp(phaseProgress, 0, 1)
    this.message = ['BREAK THE FIVE SEALS', 'HOLD THE TRINITY', 'FLICK FOUR COMETS', 'TRACE THE FINAL SPIRAL'][this.phase]
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const cx = this.cx
    const cy = this.cy
    glow(c, cx, cy, 240, 'rgba(140,255,196,0.22)', 0.9)
    c.save()
    c.strokeStyle = 'rgba(217,255,233,0.2)'
    c.lineWidth = 2
    circle(c, cx, cy, Math.min(this.W, this.H) * 0.4, 'rgba(217,255,233,0.22)', undefined, 2)
    c.restore()
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * TAU + ctx.time * 0.08
      const r = Math.min(this.W, this.H) * 0.4
      star(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, i % 3 === 0 ? 9 : 5, 4)
      c.fillStyle = 'rgba(217,255,233,0.5)'
      c.fill()
    }
    if (this.phase === 0) {
      for (const p of this.sealPositions) {
        glow(c, p.x, p.y, 60, 'rgba(140,255,196,0.4)', 0.7)
        circle(c, p.x, p.y, 32, '#d9ffe9', 'rgba(140,255,196,0.1)', 3)
        whorl(c, p.x, p.y, 22, '#ffffff', 0.9)
        star(c, p.x, p.y, 8, 5)
        c.fillStyle = '#fff'
        c.fill()
      }
    }
    if (this.phase === 1) {
      for (const ring of this.ringPositions) {
        glow(c, ring.x, ring.y, 80, 'rgba(140,255,196,0.25)', 0.7)
        circle(c, ring.x, ring.y, 42, '#8effc4', 'rgba(140,255,196,0.07)', 3)
        c.save()
        c.strokeStyle = '#fff'
        c.lineWidth = 8
        c.lineCap = 'round'
        c.beginPath()
        c.arc(ring.x, ring.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * ring.fill)
        c.stroke()
        c.restore()
      }
    }
    if (this.phase === 2) {
      for (const comet of this.cometPositions) {
        if (comet.done) continue
        const bob = Math.sin(ctx.time * 3 + comet.x) * 8
        glow(c, comet.x, comet.y + bob, 60, 'rgba(217,255,233,0.4)', 0.7)
        star(c, comet.x, comet.y + bob, 20, 5)
        c.fillStyle = '#f0fff4'
        c.fill()
        guideLine(c, { x: comet.x + 20, y: comet.y + bob + 10 }, { x: comet.x + 60, y: comet.y + bob + 26 }, 'rgba(217,255,233,0.4)', 2)
      }
    }
    if (this.phase === 3) {
      c.save()
      c.strokeStyle = 'rgba(217,255,233,0.3)'
      c.lineWidth = 3
      c.beginPath()
      for (let i = 0; i <= 180; i += 1) {
        const t = i / 180
        const a = t * TAU * 4 + ctx.time * 0.4
        const r = 20 + t * 180
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (i === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.stroke()
      c.restore()
      glow(c, cx, cy, 120, 'rgba(255,255,255,0.35)', 0.9)
      circle(c, cx, cy, 46, '#ffffff', '#d9ffe9', 4)
      whorl(c, cx, cy, 34, '#143a28', 0.9)
    }
    label(c, `THE GOD FINGER · ${this.message}`, cx, 42, 14, '#d9ffe9')
    label(c, `PHASE ${this.phase + 1}/4`, cx, this.H - 26, 12, 'rgba(247,242,233,0.5)')
  }
}

export const pinkyLevels = [
  GravityFingerLevel, TimeDialLevel, MicroSurgeryLevel, PortalPinchLevel,
  FingerprintEchoesLevel, OrigamiFoldLevel, SolarEclipseLevel, EverythingGauntletLevel,
  ToyboxLevel, GodFingerLevel,
]
