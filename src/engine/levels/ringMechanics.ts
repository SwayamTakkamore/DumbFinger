import type { DrawContext, TickContext } from '../context'
import { LaidOutLevel } from './thumbMechanics'
import {
  angleDiff, clamp, circle, dist, Edge, glow, label, ParticleField, polygon,
  roundRect, star, TAU, whorl,
} from './kit'

// 31 ── Potion Stirrer ─────────────────────────────────────────────────────
export class PotionStirrerLevel extends LaidOutLevel {
  private rotation = 0
  private lastAngle = 0
  private stirred = 0
  private ingredients = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private swirl: { a: number; r: number; size: number }[] = []
  protected layout(): void {
    this.rotation = 0
    this.lastAngle = 0
    this.stirred = 0
    this.ingredients = 0
    this.swirl = Array.from({ length: 18 }, () => ({ a: this.rng.range(0, TAU), r: this.rng.range(20, 90), size: this.rng.range(2, 6) }))
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    this.focus = { x: this.cx, y: this.cy, r: 110 }
    const radius = Math.min(this.W, this.H) * 0.23
    if (f.isDown && dist(f, { x: this.cx, y: this.cy }) < radius + 24) {
      const a = Math.atan2(f.y - this.cy, f.x - this.cx)
      if (this.lastAngle !== 0) {
        const d = angleDiff(a, this.lastAngle)
        this.rotation += d
        this.stirred += Math.abs(d)
      }
      this.lastAngle = a
      if (Math.abs(f.orbitSpeed) > 0.7 && this.rng.chance(ctx.dt * 9)) this.emit('scrub')
    } else this.lastAngle = 0
    if (this.pokeEdge.update(f) && this.stirred > this.num('firstStir', 2.2) && dist(f, { x: this.cx, y: this.cy }) < radius + 30) {
      this.ingredients += 1
      this.award(16, 'INGREDIENT', f.x, f.y)
      ctx.renderer.poke(f.x, f.y, '#c8a4ff')
      this.emit('chime')
    }
    const need = this.num('rotations', 20)
    this.progress = clamp((this.stirred / need + this.ingredients / 3) / 2, 0, 1)
    this.message = `stir ${Math.round(this.stirred)}/${need} · ${this.ingredients}/3 ingredients`
    if (this.stirred >= need && this.ingredients >= 3) this.win('A perfectly swirling potion!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const radius = Math.min(this.W, this.H) * 0.23
    c.save()
    c.strokeStyle = 'rgba(185,149,255,0.4)'
    c.lineWidth = 9
    c.beginPath()
    c.arc(this.cx, this.cy + radius * 0.2, radius + 18, 0.12, Math.PI - 0.12)
    c.stroke()
    c.restore()
    const g = c.createRadialGradient(this.cx, this.cy, 4, this.cx, this.cy, radius)
    g.addColorStop(0, '#6d4bb5')
    g.addColorStop(1, '#1c1231')
    c.fillStyle = g
    c.beginPath()
    c.ellipse(this.cx, this.cy, radius, radius * 0.78, 0, 0, TAU)
    c.fill()
    for (const s of this.swirl) {
      s.a += ctx.dt * (0.8 + this.stirred * 0.02)
      const x = this.cx + Math.cos(s.a) * s.r
      const y = this.cy + Math.sin(s.a) * s.r * 0.78
      circle(c, x, y, s.size, 'rgba(220,195,255,0.6)', 'rgba(210,180,255,0.4)', 1)
    }
    glow(c, this.cx, this.cy, radius, 'rgba(185,149,255,0.18)', 0.8)
    if (this.stirred > this.num('firstStir', 2.2)) {
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + (i / 3) * TAU
        circle(c, this.cx + Math.cos(a) * (radius + 30), this.cy + Math.sin(a) * (radius + 30), 12, '#d9c1ff', i < this.ingredients ? '#8effc4' : 'rgba(255,255,255,0.06)', 2)
      }
    }
    label(c, 'STIR IN CIRCLES · POKE IN GREEN RUNES WHEN READY', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 32 ── Sleepy Dragon ──────────────────────────────────────────────────────
export class SleepyDragonLevel extends LaidOutLevel {
  private calm = 0
  private awake = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.calm = 0
    this.awake = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    const need = this.num('holdSeconds', 9)
    if (this.pokeEdge.update(f)) {
      this.awake = 1.6
      this.calm = Math.max(0, this.calm - 0.18)
      this.penalty(6, 'SHH!')
      this.emit('fail')
    }
    this.awake = Math.max(0, this.awake - ctx.dt)
    if (f.isDown && f.speed < this.num('maxSpeed', 95) && this.awake <= 0) {
      this.calm = clamp(this.calm + ctx.dt / need, 0, 1)
      this.award(ctx.dt * 7)
      if (this.rng.chance(ctx.dt * 2)) this.emit('harmonic')
    } else this.calm = Math.max(0, this.calm - ctx.dt * 0.08)
    this.progress = this.calm
    this.message = this.awake > 0 ? 'THE DRAGON STIRRED!' : `soothe ${Math.round(this.calm * 100)}%`
    if (this.calm >= 1) this.win('Sweet dreams, dragon.')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const cx = this.cx
    const cy = this.cy
    const breathe = 1 + Math.sin(ctx.time * (this.awake > 0 ? 9 : 1.5)) * (this.awake > 0 ? 0.08 : 0.025)
    c.save()
    c.translate(cx, cy)
    c.scale(breathe, breathe)
    c.fillStyle = '#3a2a52'
    c.strokeStyle = '#b995ff'
    c.lineWidth = 3
    c.shadowColor = '#b995ff'
    c.shadowBlur = 20
    c.beginPath()
    c.ellipse(0, 20, 150, 72, -0.1, 0, TAU)
    c.fill()
    c.stroke()
    circle(c, 105, -18, 46, '#b995ff', '#2a1e3d', 3)
    c.fillStyle = '#c8a4ff'
    polygon(c, [{ x: 60, y: -40 }, { x: 30, y: -110 }, { x: 98, y: -62 }])
    c.fill()
    c.strokeStyle = '#0b0d14'
    c.lineWidth = 4
    c.beginPath()
    if (this.awake > 0) {
      c.moveTo(94, -26); c.lineTo(108, -18); c.moveTo(108, -26); c.lineTo(94, -18)
    } else {
      c.arc(96, -20, 12, 0.2, Math.PI - 0.2)
    }
    c.stroke()
    c.restore()
    for (let i = 0; i < 4; i += 1) {
      const t = (ctx.time * 0.35 + i / 4) % 1
      const x = cx + 120 - t * 300
      const y = cy - 90 - Math.sin(t * Math.PI) * 40
      c.save()
      c.globalAlpha = Math.sin(t * Math.PI) * 0.5
      label(c, 'Z', x, y, 18 + i * 4, '#d9c1ff')
      c.restore()
    }
    label(c, 'REST A STILL FINGER · DO NOT POKE THE DRAGON', cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 33 ── Frost Melt ─────────────────────────────────────────────────────────
export class FrostMeltLevel extends LaidOutLevel {
  private crystals: { x: number; y: number; r: number; melt: number }[] = []
  private particles!: ParticleField
  protected layout(): void {
    this.crystals = Array.from({ length: this.num('crystals', 5) }, (_, i) => ({
      x: this.W ? this.cx + (i - 2) * Math.min(this.W * 0.16, 100) : 0.5,
      y: this.H ? this.cy + (i % 2 ? 1 : -1) * Math.min(this.H * 0.13, 70) : 0.5,
      r: 34,
      melt: 0,
    }))
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    for (const crystal of this.crystals) {
      if (!crystal.x) {
        const i = this.crystals.indexOf(crystal)
        crystal.x = this.cx + (i - 2) * Math.min(this.W * 0.16, 100)
        crystal.y = this.cy + (i % 2 ? 1 : -1) * Math.min(this.H * 0.13, 70)
      }
    }
    this.particles.update(ctx.dt)
    const f = ctx.finger
    let melted = 0
    for (const crystal of this.crystals) {
      if (f.isDown && dist(f, crystal) < crystal.r + 26 && f.speed < this.num('maxSpeed', 260)) {
        crystal.melt = clamp(crystal.melt + ctx.dt / this.num('meltSeconds', 2.4), 0, 1)
        this.award(ctx.dt * 8)
        if (this.rng.chance(ctx.dt * 10)) {
          this.particles.spawn(f.x, f.y, '#b9e8ff', 2, 60)
          this.emit('scrub')
        }
      }
      if (crystal.melt >= 1) melted += 1
    }
    this.progress = melted / this.crystals.length
    this.message = `${melted}/${this.crystals.length} crystals thawed`
    if (melted === this.crystals.length) this.win('Winter yields to warmth!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.particles.draw(c)
    for (const crystal of this.crystals) {
      const s = 1 - crystal.melt * 0.9
      c.save()
      c.translate(crystal.x, crystal.y)
      c.globalAlpha = 0.25 + s * 0.75
      c.fillStyle = crystal.melt >= 1 ? '#8effc4' : '#a8d8ff'
      c.strokeStyle = 'rgba(255,255,255,0.8)'
      c.lineWidth = 2
      c.shadowColor = '#8ad2ff'
      c.shadowBlur = 16
      polygon(c, [{ x: 0, y: -38 * s }, { x: 24 * s, y: -8 * s }, { x: 15 * s, y: 32 * s }, { x: -15 * s, y: 32 * s }, { x: -24 * s, y: -8 * s }])
      c.fill()
      c.stroke()
      c.restore()
      if (crystal.melt < 1) {
        c.save()
        c.strokeStyle = '#fff'
        c.lineWidth = 4
        c.beginPath()
        c.arc(crystal.x, crystal.y, crystal.r, -Math.PI / 2, -Math.PI / 2 + TAU * crystal.melt)
        c.stroke()
        c.restore()
      } else {
        star(c, crystal.x, crystal.y, 16, 6)
        c.fillStyle = '#8effc4'
        c.fill()
      }
    }
    label(c, 'WARM EACH CRYSTAL WITH A PATIENT, SLOW TOUCH', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 34 ── Sand Mandala ───────────────────────────────────────────────────────
export class SandMandalaLevel extends LaidOutLevel {
  private sectors = 12
  private filled = new Set<number>()
  private lastSector = -1
  private grain: { x: number; y: number; life: number }[] = []
  protected layout(): void {
    this.sectors = Math.max(6, Math.round(this.num('sectors', 12)))
    this.filled = new Set()
    this.lastSector = -1
    this.grain = []
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    for (let i = this.grain.length - 1; i >= 0; i -= 1) {
      this.grain[i].life -= ctx.dt * 1.4
      if (this.grain[i].life <= 0) this.grain.splice(i, 1)
    }
    const f = ctx.finger
    this.focus = { x: this.cx, y: this.cy, r: 210 }
    if (f.isDown) {
      const radius = Math.min(this.W, this.H) * 0.25
      const d = dist(f, { x: this.cx, y: this.cy })
      if (Math.abs(d - radius) < 34) {
        const a = (Math.atan2(f.y - this.cy, f.x - this.cx) + TAU) % TAU
        const sector = Math.floor((a / TAU) * this.sectors) % this.sectors
        if (sector !== this.lastSector) {
          this.lastSector = sector
          if (!this.filled.has(sector)) {
            this.filled.add(sector)
            this.award(9, 'PETAL', f.x, f.y)
            ctx.renderer.poke(f.x, f.y, '#d9c1ff')
            this.emit('snap')
          }
        }
        if (this.rng.chance(ctx.dt * 22)) this.grain.push({ x: f.x + this.rng.range(-6, 6), y: f.y + this.rng.range(-6, 6), life: 1 })
      }
    } else this.lastSector = -1
    this.progress = this.filled.size / this.sectors
    this.message = `${this.filled.size}/${this.sectors} petals traced`
    if (this.filled.size >= this.sectors) this.win('The mandala is complete!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const radius = Math.min(this.W, this.H) * 0.25
    circle(c, this.cx, this.cy, radius, 'rgba(185,149,255,0.28)', undefined, 28)
    circle(c, this.cx, this.cy, radius, 'rgba(255,255,255,0.14)', undefined, 2)
    for (let i = 0; i < this.sectors; i += 1) {
      const a0 = (i / this.sectors) * TAU
      const a1 = ((i + 1) / this.sectors) * TAU
      c.save()
      c.strokeStyle = this.filled.has(i) ? '#d9b0ff' : 'rgba(185,149,255,0.18)'
      c.lineWidth = this.filled.has(i) ? 15 : 3
      c.shadowColor = '#b995ff'
      c.shadowBlur = this.filled.has(i) ? 14 : 0
      c.beginPath()
      c.arc(this.cx, this.cy, radius, a0 + 0.04, a1 - 0.04)
      c.stroke()
      c.restore()
      if (this.filled.has(i)) {
        const am = (a0 + a1) / 2
        star(c, this.cx + Math.cos(am) * (radius - 42), this.cy + Math.sin(am) * (radius - 42), 11, 5)
        c.fillStyle = '#e1c9ff'
        c.fill()
      }
    }
    for (const g of this.grain) {
      c.globalAlpha = clamp(g.life, 0, 1)
      circle(c, g.x, g.y, 2.4, '#f0dcff', '#f0dcff', 1)
    }
    c.globalAlpha = 1
    whorl(c, this.cx, this.cy, 34, '#b995ff', 0.6)
    label(c, 'TRACE THE FULL RING OF SAND', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 35 ── Firefly Herder ─────────────────────────────────────────────────────
export class FireflyHerderLevel extends LaidOutLevel {
  private flies: { x: number; y: number; vx: number; vy: number; phase: number }[] = []
  private captured = 0
  private particles!: ParticleField
  protected layout(): void {
    this.flies = Array.from({ length: this.num('fireflies', 7) }, () => ({
      x: this.W ? this.rng.range(90, this.W - 90) : 0.5,
      y: this.H ? this.rng.range(140, this.H - 90) : 0.5,
      vx: this.rng.range(-70, 70), vy: this.rng.range(-70, 70),
      phase: this.rng.range(0, TAU),
    }))
    this.captured = 0
    this.particles = new ParticleField(this.rng)
  }
  private pen(): { x: number; y: number; r: number } {
    return { x: this.W - 90, y: this.H - 95, r: 62 }
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    for (const fly of this.flies) {
      if (!fly.x || !fly.y) {
        fly.x = this.rng.range(90, this.W - 90)
        fly.y = this.rng.range(140, this.H - 90)
      }
      fly.phase += ctx.dt * 4
      if (this.rng.chance(ctx.dt * 2)) { fly.vx += this.rng.range(-60, 60); fly.vy += this.rng.range(-60, 60) }
      const f = ctx.finger
      if (f.isDown) {
        const d = dist(f, fly)
        if (d < 130 && d > 1) {
          const push = (1 - d / 130) * this.num('push', 520) * ctx.dt
          fly.vx += ((fly.x - f.x) / d) * push
          fly.vy += ((fly.y - f.y) / d) * push
        }
      }
      fly.vx *= Math.max(0, 1 - ctx.dt * 1.3)
      fly.vy *= Math.max(0, 1 - ctx.dt * 1.3)
      fly.x = clamp(fly.x + fly.vx * ctx.dt, 50, this.W - 50)
      fly.y = clamp(fly.y + fly.vy * ctx.dt, 105, this.H - 50)
    }
    this.particles.update(ctx.dt)
    const pen = this.pen()
    for (let i = this.flies.length - 1; i >= 0; i -= 1) {
      const fly = this.flies[i]
      if (dist(fly, pen) < pen.r - 8) {
        this.flies.splice(i, 1)
        this.captured += 1
        this.award(19, 'CAPTURED', fly.x, fly.y)
        this.particles.spawn(pen.x, pen.y, '#d9ffb0', 12, 140)
        ctx.renderer.poke(pen.x, pen.y, '#b9ff9c')
        this.emit('chime')
      }
    }
    this.progress = this.captured / this.num('fireflies', 7)
    this.message = `${this.captured}/${this.num('fireflies', 7)} fireflies in the jar`
    if (this.captured >= this.num('fireflies', 7)) this.win('The whole swarm glows in the jar!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const pen = this.pen()
    glow(c, pen.x, pen.y, pen.r * 1.6, 'rgba(150,255,170,0.2)', 0.8)
    circle(c, pen.x, pen.y, pen.r, '#8effc4', 'rgba(140,255,180,0.07)', 3)
    c.save()
    c.strokeStyle = 'rgba(200,255,210,0.4)'
    c.lineWidth = 5
    c.beginPath()
    c.arc(pen.x, pen.y - pen.r, 16, 0, Math.PI)
    c.stroke()
    c.restore()
    this.particles.draw(c)
    for (const fly of this.flies) {
      const blink = 0.4 + Math.abs(Math.sin(fly.phase)) * 0.6
      glow(c, fly.x, fly.y, 42, '#d9ff9c', blink * 0.7)
      circle(c, fly.x, fly.y, 4 + blink * 2, '#faffd0', '#c6ff8a', 1)
      c.save()
      c.strokeStyle = 'rgba(210,255,170,0.35)'
      c.lineWidth = 1
      c.beginPath()
      c.ellipse(fly.x - 10, fly.y - 5, 8, 3, -0.5, 0, TAU)
      c.ellipse(fly.x + 10, fly.y - 5, 8, 3, 0.5, 0, TAU)
      c.stroke()
      c.restore()
    }
    label(c, 'HERD THE FLICKERING LIGHTS INTO THE JAR', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 36 ── Glass Harp ─────────────────────────────────────────────────────────
export class GlassHarpLevel extends LaidOutLevel {
  private melody = [0, 2, 4, 1, 3]
  private step = 0
  private lastRim = -10
  private rings: { x: number; y: number; r: number; life: number; i: number }[] = []
  protected layout(): void {
    this.melody = this.num('melodySeed', 0) === 1 ? [4, 3, 2, 1, 0] : [0, 2, 4, 1, 3]
    this.step = 0
    this.lastRim = -10
    this.rings = []
  }
  private glasses(): { x: number; y: number; h: number }[] {
    return Array.from({ length: 5 }, (_, i) => ({
      x: this.cx + (i - 2) * Math.min(this.W * 0.14, 84),
      y: this.cy - 10 + [28, 12, 0, 14, 34][i],
      h: [80, 100, 120, 98, 76][i],
    }))
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      this.rings[i].life -= ctx.dt * 1.7
      this.rings[i].r += ctx.dt * 40
      if (this.rings[i].life <= 0) this.rings.splice(i, 1)
    }
    const f = ctx.finger
    if (f.isDown && f.speed > this.num('rimSpeed', 150) && ctx.time - this.lastRim > 0.18) {
      for (const g of this.glasses()) {
        if (Math.abs(f.x - g.x) < 36 && f.y < g.y + 10 && f.y > g.y - 55) {
          this.lastRim = ctx.time
          this.rings.push({ x: g.x, y: g.y, r: 12, life: 1, i: g.x === this.glasses()[0].x ? 0 : Math.round((f.x - this.cx) / Math.min(this.W * 0.14, 84) + 2) })
          const expected = this.melody[this.step % this.melody.length]
          const played = clamp(Math.round((f.x - this.cx) / Math.min(this.W * 0.14, 84) + 2), 0, 4)
          if (played === expected) {
            this.step += 1
            this.award(20, 'NOTE', g.x, g.y)
            this.emit('harmonic')
            ctx.renderer.poke(g.x, g.y, '#a8e8ff')
          } else {
            this.step = 0
            this.penalty(8, 'WRONG NOTE')
            this.emit('fail')
          }
          break
        }
      }
    }
    this.progress = (this.step % this.melody.length) / this.melody.length
    this.message = `play: ${this.melody.map((n) => ['DO', 'RE', 'MI', 'FA', 'SO'][n]).join(' · ')}`
    if (this.step >= this.num('rounds', 2) * this.melody.length) this.win('The harp sings!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const glasses = this.glasses()
    for (const ring of this.rings) {
      c.save()
      c.globalAlpha = clamp(ring.life, 0, 1) * 0.7
      circle(c, ring.x, ring.y, ring.r, '#b9e8ff', undefined, 3)
      c.restore()
    }
    for (let i = 0; i < glasses.length; i += 1) {
      const g = glasses[i]
      const active = i === this.melody[this.step % this.melody.length]
      const wobble = ctx.finger.isDown && Math.abs(ctx.finger.x - g.x) < 20 ? Math.sin(ctx.time * 26) * 3 : 0
      c.save()
      c.translate(g.x, g.y)
      c.fillStyle = 'rgba(150,205,255,0.09)'
      c.strokeStyle = active ? '#d9f0ff' : 'rgba(175,220,255,0.55)'
      c.lineWidth = active ? 4 : 2
      c.shadowColor = '#9ad4ff'
      c.shadowBlur = active ? 18 : 4
      c.beginPath()
      c.moveTo(-30 + wobble, 0)
      c.lineTo(-22 + wobble, g.h)
      c.quadraticCurveTo(0 + wobble, g.h + 12, 22 + wobble, g.h)
      c.lineTo(30 + wobble, 0)
      c.closePath()
      c.fill()
      c.stroke()
      circle(c, wobble, 0, 30, active ? '#fff' : 'rgba(255,255,255,0.45)', undefined, 3)
      c.restore()
      label(c, ['DO', 'RE', 'MI', 'FA', 'SO'][i], g.x, g.y + g.h + 24, 12, active ? '#d9f0ff' : 'rgba(247,242,233,0.35)')
    }
    label(c, 'RUB ACROSS THE GLASS RIMS IN ORDER', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 37 ── Magnet Sculptor ────────────────────────────────────────────────────
export class MagnetSculptorLevel extends LaidOutLevel {
  private filings: { x: number; y: number; vx: number; vy: number; held: boolean }[] = []
  private deposited = 0
  protected layout(): void {
    this.filings = Array.from({ length: 26 }, () => ({
      x: this.W ? this.rng.range(80, this.W - 80) : 0.5,
      y: this.H ? this.rng.range(140, this.H - 110) : 0.5,
      vx: 0, vy: 0, held: false,
    }))
    this.deposited = 0
  }
  private goal(): { x: number; y: number; r: number } {
    return { x: 105, y: this.H - 105, r: 66 }
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    const goal = this.goal()
    for (const filing of this.filings) {
      if (!filing.x || !filing.y) { filing.x = this.rng.range(80, this.W - 80); filing.y = this.rng.range(140, this.H - 110) }
      const d = f.isDown ? dist(f, filing) : Infinity
      filing.held = d < 90
      if (filing.held && d > 1) {
        const pull = (1 - d / 90) * this.num('magnet', 1500) * ctx.dt
        filing.vx += ((f.x - filing.x) / d) * pull
        filing.vy += ((f.y - filing.y) / d) * pull
      }
      filing.vx *= Math.max(0, 1 - ctx.dt * 3.4)
      filing.vy *= Math.max(0, 1 - ctx.dt * 3.4)
      filing.x = clamp(filing.x + filing.vx * ctx.dt, 40, this.W - 40)
      filing.y = clamp(filing.y + filing.vy * ctx.dt, 100, this.H - 40)
      if (dist(filing, goal) < goal.r - 6 && filing.vx * filing.vx + filing.vy * filing.vy < 70000) {
        filing.x = goal.x + this.rng.range(-22, 22)
        filing.y = goal.y + this.rng.range(-18, 18)
        filing.vx = 0
        filing.vy = 0
        filing.held = false
        this.deposited += 1
        this.award(8, '', goal.x, goal.y)
        ctx.renderer.poke(goal.x, goal.y, '#b995ff')
        this.emit('snap')
      }
    }
    this.progress = clamp(this.deposited / 18, 0, 1)
    this.message = `${this.deposited}/18 filings sculpted`
    if (this.deposited >= 18) this.win('A magnified masterpiece!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const goal = this.goal()
    glow(c, goal.x, goal.y, goal.r * 1.8, 'rgba(185,149,255,0.25)', 0.8)
    circle(c, goal.x, goal.y, goal.r, '#b995ff', 'rgba(185,149,255,0.08)', 3)
    circle(c, goal.x, goal.y, goal.r, 'rgba(255,255,255,0.18)', undefined, 1)
    label(c, 'SCULPT HERE', goal.x, goal.y - goal.r - 18, 12, '#d9c1ff')
    for (const filing of this.filings) {
      c.save()
      c.translate(filing.x, filing.y)
      c.rotate(Math.atan2(filing.vy, filing.vx))
      c.strokeStyle = filing.held ? '#e0ccff' : 'rgba(185,149,255,0.65)'
      c.lineWidth = filing.held ? 3 : 2
      c.beginPath()
      c.moveTo(-7, 0)
      c.lineTo(7, 0)
      c.stroke()
      c.restore()
    }
    if (ctx.finger.isDown) {
      c.save()
      c.strokeStyle = 'rgba(200,165,255,0.35)'
      c.lineWidth = 2
      c.setLineDash([4, 6])
      circle(c, ctx.finger.x, ctx.finger.y, 90, 'rgba(200,165,255,0.35)', undefined, 2)
      c.restore()
    }
    label(c, 'DRAG FILINGS INTO THE VIOLET CIRCLE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 38 ── Heartbeat CPR ──────────────────────────────────────────────────────
export class HeartbeatCPRLevel extends LaidOutLevel {
  private beats = 0
  private compression = 0
  private holding = false
  private phase = 0
  private windowAt = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private releaseEdge = new Edge((f) => !f.isDown)
  protected layout(): void {
    this.beats = 0
    this.compression = 0
    this.holding = false
    this.phase = 0
    this.windowAt = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    const near = dist(f, { x: this.cx, y: this.cy }) < 100
    if (this.pokeEdge.update(f) && near && this.phase === 0) {
      this.holding = true
      this.phase = 1
      this.windowAt = ctx.time
    }
    if (this.holding && f.isDown) {
      this.compression = clamp(this.compression + ctx.dt * 3.4, 0, 1)
      if (this.compression >= 1) {
        this.holding = false
        this.phase = 2
      }
    }
    if (this.releaseEdge.update(f) && this.phase === 2) {
      const held = ctx.time - this.windowAt
      if (held >= this.num('minHold', 0.24) && held <= this.num('maxHold', 0.62)) {
        this.beats += 1
        this.award(16, 'BEAT', this.cx, this.cy)
        ctx.renderer.poke(this.cx, this.cy, '#ff8fa8')
        this.emit('harmonic')
      } else {
        this.penalty(6, 'OFF BEAT')
        this.emit('fail')
      }
      this.compression = 0
      this.phase = 0
    }
    this.progress = this.beats / this.num('beats', 12)
    this.message = `${this.beats}/${this.num('beats', 12)} compressions · ${this.phase === 0 ? 'PRESS' : this.phase === 1 ? 'PUSH' : 'RELEASE'}`
    if (this.beats >= this.num('beats', 12)) this.win('A steady heartbeat restored!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const pulse = 1 + Math.sin(ctx.time * (3 + this.beats * 0.25)) * 0.06
    glow(c, this.cx, this.cy, 120, 'rgba(255,100,145,0.25)', 0.8)
    c.save()
    c.translate(this.cx, this.cy)
    c.scale(pulse, pulse)
    c.fillStyle = '#ff7ba0'
    c.shadowColor = '#ff4d7d'
    c.shadowBlur = 26
    c.beginPath()
    c.moveTo(0, 48)
    c.bezierCurveTo(-95, -8, -62, -84, 0, -36)
    c.bezierCurveTo(62, -84, 95, -8, 0, 48)
    c.fill()
    c.restore()
    c.save()
    c.strokeStyle = 'rgba(255,190,210,0.55)'
    c.lineWidth = 3
    c.beginPath()
    for (let i = 0; i <= 80; i += 1) {
      const x = 60 + (i / 80) * (this.W - 120)
      const y = 70 + Math.sin(i * 0.7 - this.beats * 2) * 12 + (i % 13 < 2 ? -22 : 0)
      if (i === 0) c.moveTo(x, y)
      else c.lineTo(x, y)
    }
    c.stroke()
    c.restore()
    circle(c, this.cx, this.cy, 100 + this.compression * 12, 'rgba(255,180,200,0.45)', undefined, 3)
    label(c, this.phase === 0 ? 'PRESS & HOLD ON THE HEART' : this.phase === 1 ? 'PUSH DOWN' : 'RELEASE NOW', this.cx, 42, 13, '#ffb7cd')
  }
}

// 39 ── Static Balloon ─────────────────────────────────────────────────────
export class StaticBalloonLevel extends LaidOutLevel {
  private charge = 0
  private zaps = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private sparks: { x: number; y: number; life: number }[] = []
  protected layout(): void {
    this.charge = 0
    this.zaps = 0
    this.sparks = []
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (f.isDown && f.scrubHeat > 0.06) {
      this.charge = clamp(this.charge + f.scrubHeat * ctx.dt * this.num('chargeRate', 0.9), 0, 1.2)
      if (this.rng.chance(ctx.dt * 15)) {
        this.sparks.push({ x: this.cx + this.rng.range(-120, 120), y: this.cy + this.rng.range(-90, 90), life: 0.5 })
        this.emit('scrub')
      }
    } else this.charge = Math.max(0, this.charge - ctx.dt * 0.12)
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      this.sparks[i].life -= ctx.dt * 2
      if (this.sparks[i].life <= 0) this.sparks.splice(i, 1)
    }
    const target = { x: this.W - 110, y: this.H - 110 }
    if (this.pokeEdge.update(f) && dist(f, target) < 70) {
      if (this.charge >= this.num('zapCharge', 0.42)) {
        this.charge -= this.num('zapCharge', 0.42)
        this.zaps += 1
        this.award(22, 'ZAP!', target.x, target.y)
        ctx.renderer.sparks(target.x, target.y, '#b9e8ff', 18)
        ctx.renderer.flick(target.x, target.y, Math.atan2(f.y - target.y, f.x - target.x), '#b9e8ff')
        this.emit('snap')
      } else {
        this.penalty(7, 'TOO WEAK')
        this.emit('fail')
      }
    }
    if (this.charge > 1.1) {
      this.charge = 0.4
      this.penalty(18, 'SHOCKED!')
      ctx.renderer.sparks(this.cx, this.cy, '#ff7fa8', 24)
      this.emit('hit')
    }
    this.progress = this.zaps / this.num('zaps', 5)
    this.message = `${this.zaps}/${this.num('zaps', 5)} zaps · charge ${Math.round(this.charge * 100)}%`
    if (this.zaps >= this.num('zaps', 5)) this.win('Electrifying!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const s of this.sparks) {
      c.save()
      c.globalAlpha = clamp(s.life, 0, 1)
      c.strokeStyle = '#d9f0ff'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(s.x, s.y)
      c.lineTo(s.x + this.rng.range(-9, 9), s.y + this.rng.range(-9, 9))
      c.stroke()
      c.restore()
    }
    const inflate = 1 + this.charge * 0.12
    c.save()
    c.translate(this.cx, this.cy)
    c.scale(inflate, inflate)
    c.fillStyle = '#b995ff'
    c.strokeStyle = '#e0ccff'
    c.lineWidth = 3
    c.shadowColor = '#b995ff'
    c.shadowBlur = 20 + this.charge * 30
    c.beginPath()
    c.ellipse(0, -10, 92, 108, 0, 0, TAU)
    c.fill()
    c.stroke()
    c.fillStyle = 'rgba(255,255,255,0.22)'
    c.beginPath()
    c.ellipse(-32, -44, 22, 34, -0.5, 0, TAU)
    c.fill()
    c.restore()
    c.fillStyle = '#b995ff'
    polygon(c, [{ x: this.cx - 12, y: this.cy + 94 }, { x: this.cx + 12, y: this.cy + 94 }, { x: this.cx, y: this.cy + 112 }])
    c.fill()
    const target = { x: this.W - 110, y: this.H - 110 }
    glow(c, target.x, target.y, 75, 'rgba(185,235,255,0.3)', 0.8)
    circle(c, target.x, target.y, 54, '#b9e8ff', 'rgba(185,232,255,0.08)', 3)
    star(c, target.x, target.y, 24, 6)
    c.fillStyle = '#d9f0ff'
    c.fill()
    label(c, 'SCRUB TO CHARGE · POKE THE CONDUCTOR TO DISCHARGE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 40 ── The Heart of Glass (BOSS) ──────────────────────────────────────────
export class HeartOfGlassLevel extends LaidOutLevel {
  private phase = 0
  private orbit = 0
  private lastAngle = 0
  private traced = new Set<number>()
  private stable = 0
  private particles!: ParticleField
  protected layout(): void {
    this.phase = 0
    this.orbit = 0
    this.lastAngle = 0
    this.traced = new Set()
    this.stable = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    this.particles.update(ctx.dt)
    if (this.phase === 0) {
      this.focus = { x: this.cx, y: this.cy, r: 165 }
      if (f.isDown && dist(f, { x: this.cx, y: this.cy }) < 190) {
        const a = Math.atan2(f.y - this.cy, f.x - this.cx)
        if (this.lastAngle !== 0) this.orbit += Math.abs(angleDiff(a, this.lastAngle))
        this.lastAngle = a
        if (this.rng.chance(ctx.dt * 8)) this.emit('scrub')
      } else this.lastAngle = 0
      if (this.orbit >= this.num('orbitNeed', 18)) {
        this.phase = 1
        this.award(40, 'SHIELD CRACKED', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#b995ff')
        this.emit('chime')
      }
    } else if (this.phase === 1) {
      if (f.isDown) {
        const d = dist(f, { x: this.cx, y: this.cy })
        const a = (Math.atan2(f.y - this.cy, f.x - this.cx) + TAU) % TAU
        const r = 78 + 22 * Math.sin(a * 2)
        if (Math.abs(d - r) < 40) {
          const sector = Math.floor((a / TAU) * 10) % 10
          if (!this.traced.has(sector)) {
            this.traced.add(sector)
            this.award(8, 'SEAL', f.x, f.y)
            this.particles.spawn(f.x, f.y, '#d9c1ff', 6, 90)
            this.emit('snap')
          }
        }
      }
      if (this.traced.size >= 10) {
        this.phase = 2
        this.award(45, 'HEART EXPOSED', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#ff9fc9')
        this.emit('chime')
      }
    } else {
      if (f.isDown && dist(f, { x: this.cx, y: this.cy }) < 78 && f.speed < this.num('maxSpeed', 85)) {
        this.stable += ctx.dt
        this.award(ctx.dt * 12)
        if (this.rng.chance(ctx.dt * 4)) this.emit('harmonic')
      } else this.stable = Math.max(0, this.stable - ctx.dt * 0.5)
      if (this.stable >= this.num('holdNeed', 6)) this.win('The Heart of Glass rests in your hands.')
    }
    this.progress = this.phase === 0 ? this.orbit / this.num('orbitNeed', 18) * 0.34
      : this.phase === 1 ? 0.34 + this.traced.size / 10 * 0.33
        : 0.67 + this.stable / this.num('holdNeed', 6) * 0.33
    this.message = ['ORBIT TO CRACK THE SHIELD', 'TRACE THE HEART SEAL', 'HOLD STILL TO HEAL'][this.phase]
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const cx = this.cx
    const cy = this.cy
    this.particles.draw(c)
    glow(c, cx, cy, 165, this.phase === 2 ? 'rgba(255,150,200,0.3)' : 'rgba(185,149,255,0.25)', 0.9)
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i < 80; i += 1) {
      const t = (i / 80) * TAU
      const r = 78 + 22 * Math.sin(t * 2)
      pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r })
    }
    c.save()
    c.strokeStyle = 'rgba(217,193,255,0.35)'
    c.lineWidth = 3
    polygon(c, pts)
    c.stroke()
    c.restore()
    for (let i = 0; i < 10; i += 1) {
      const a0 = (i / 10) * TAU
      const a1 = ((i + 1) / 10) * TAU
      c.save()
      c.strokeStyle = this.traced.has(i) || this.phase > 1 ? '#d9b0ff' : 'rgba(185,149,255,0.22)'
      c.lineWidth = this.traced.has(i) || this.phase > 1 ? 9 : 3
      c.beginPath()
      for (let k = 0; k <= 8; k += 1) {
        const a = a0 + ((a1 - a0) * k) / 8
        const r = 78 + 22 * Math.sin(a * 2)
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r
        if (k === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.stroke()
      c.restore()
    }
    c.save()
    c.translate(cx, cy)
    const beat = 1 + Math.sin(ctx.time * (this.phase === 2 ? 5 : 2)) * 0.05
    c.scale(beat, beat)
    c.fillStyle = this.phase === 2 ? 'rgba(255,140,185,0.85)' : 'rgba(185,149,255,0.25)'
    c.strokeStyle = '#e0ccff'
    c.lineWidth = 3
    c.shadowColor = this.phase === 2 ? '#ff6fa8' : '#b995ff'
    c.shadowBlur = 25
    c.beginPath()
    c.moveTo(0, 55)
    c.bezierCurveTo(-82, -2, -54, -75, 0, -32)
    c.bezierCurveTo(54, -75, 82, -2, 0, 55)
    c.fill()
    c.stroke()
    c.restore()
    whorl(c, cx, cy, 40, '#ffffff', 0.35)
    label(c, `HEART OF GLASS · ${this.message}`, cx, 42, 13, '#d9c1ff')
    label(c, `PHASE ${this.phase + 1}/3`, cx, this.H - 26, 12, 'rgba(247,242,233,0.5)')
  }
}

export const ringLevels = [
  PotionStirrerLevel, SleepyDragonLevel, FrostMeltLevel, SandMandalaLevel,
  FireflyHerderLevel, GlassHarpLevel, MagnetSculptorLevel, HeartbeatCPRLevel,
  StaticBalloonLevel, HeartOfGlassLevel,
]
