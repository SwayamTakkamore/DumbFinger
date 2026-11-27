import type { DrawContext, TickContext } from '../context'
import type { Point } from '../../types/game'
import { LaidOutLevel } from './thumbMechanics'
import {
  angleDiff, circle, clamp, dist, Edge, glow, guideLine, label, ParticleField,
  polygon, roundRect, star, TAU, whorl,
} from './kit'

const segDist = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 > 0 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1) : 0
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

// 11 ── Laser Pointer ──────────────────────────────────────────────────────
export class LaserPointerLevel extends LaidOutLevel {
  private emitter!: Point
  private mirrors: { x: number; y: number; angle: number; speed: number }[] = []
  private prisms: { x: number; y: number; charge: number; done?: boolean }[] = []
  private path: Point[] = []
  protected layout(): void {
    this.emitter = { x: this.cx, y: this.H - 70 }
    this.mirrors = Array.from({ length: this.num('mirrors', 3) }, (_, i) => ({
      x: this.cx + (i - 1) * Math.min(this.W * 0.24, 190),
      y: this.cy + (i % 2 ? -40 : 70),
      angle: -0.5 + i * 0.45,
      speed: this.num('rotateSpeed', 0.9) * (i % 2 ? -1 : 1),
    }))
    this.prisms = Array.from({ length: this.num('prisms', 3) }, (_, i) => ({
      x: this.cx + (i - 1) * Math.min(this.W * 0.26, 210), y: 120, charge: 0,
    }))
    this.path = []
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    for (const m of this.mirrors) m.angle += m.speed * ctx.dt
    const f = ctx.finger
    let dir = Math.atan2(f.y - this.emitter.y, f.x - this.emitter.x)
    if (!Number.isFinite(dir)) dir = -Math.PI / 2
    let p: Point = { ...this.emitter }
    this.path = [p]
    let bounces = 0
    for (let step = 0; step < 900; step += 1) {
      p = { x: p.x + Math.cos(dir) * 5, y: p.y + Math.sin(dir) * 5 }
      if (p.x < 24 || p.x > this.W - 24 || p.y < 24 || p.y > this.H - 24) break
      for (const m of this.mirrors) {
        if (bounces < 3 && dist(p, m) < 17) {
          dir = 2 * (m.angle + Math.PI / 2) - dir
          bounces += 1
          this.path.push({ x: p.x, y: p.y })
          this.emit('snap')
          break
        }
      }
      for (const prism of this.prisms) {
        if (dist(p, prism) < 20) {
          if (f.isDown) {
            prism.charge = clamp(prism.charge + ctx.dt / 1.1, 0, 1)
            if (prism.charge >= 1 && !prism.done) {
              prism.done = true
              this.award(30, 'PRISM LIT', prism.x, prism.y)
              this.emit('harmonic')
              ctx.renderer.burst(prism.x, prism.y, '#b9f0ff')
            }
          }
        }
      }
      if (step % 9 === 0) this.path.push({ x: p.x, y: p.y })
    }
    const charged = this.prisms.filter((p) => (p as { done?: boolean }).done).length
    this.progress = charged / this.prisms.length
    this.message = `${charged}/${this.prisms.length} prisms charged`
    if (charged >= this.prisms.length) this.win('All prisms blaze!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    if (this.path.length > 1) {
      c.save()
      c.strokeStyle = 'rgba(130,225,255,0.75)'
      c.shadowColor = '#66e0ff'
      c.shadowBlur = 16
      c.lineWidth = 2.5
      c.beginPath()
      c.moveTo(this.path[0].x, this.path[0].y)
      for (const p of this.path) c.lineTo(p.x, p.y)
      c.stroke()
      c.restore()
    }
    for (const m of this.mirrors) {
      c.save()
      c.translate(m.x, m.y)
      c.rotate(m.angle)
      c.shadowColor = '#66e0ff'
      c.shadowBlur = 10
      c.strokeStyle = '#cdefff'
      c.lineWidth = 7
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(-26, 0)
      c.lineTo(26, 0)
      c.stroke()
      c.restore()
    }
    for (const prism of this.prisms) {
      const done = (prism as { done?: boolean }).done
      glow(c, prism.x, prism.y, 48, '#66e0ff', done ? 0.8 : 0.25 + prism.charge * 0.4)
      polygon(c, Array.from({ length: 6 }, (_, i) => ({
        x: prism.x + Math.cos((i / 6) * TAU) * 22,
        y: prism.y + Math.sin((i / 6) * TAU) * 22,
      })))
      c.fillStyle = done ? 'rgba(180,245,255,0.9)' : 'rgba(120,200,240,0.24)'
      c.strokeStyle = '#b9f0ff'
      c.lineWidth = 2
      c.fill()
      c.stroke()
      if (!done && prism.charge > 0) {
        c.save()
        c.strokeStyle = '#fff'
        c.lineWidth = 4
        c.beginPath()
        c.arc(prism.x, prism.y, 28, -Math.PI / 2, -Math.PI / 2 + TAU * prism.charge)
        c.stroke()
        c.restore()
      }
    }
    circle(c, this.emitter.x, this.emitter.y, 13, '#d8f7ff', '#2a6a8a', 2)
    label(c, 'AIM THE BEAM · MIRRORS REDIRECT IT', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 12 ── Thread the Needle ──────────────────────────────────────────────────
export class ThreadNeedleLevel extends LaidOutLevel {
  private eyes: { x: number; y: number; vx: number; vy: number; passed: boolean }[] = []
  private thread: Point[] = []
  private index = 0
  private missFlash = 0
  protected layout(): void {
    const n = this.num('needles', 6)
    this.eyes = Array.from({ length: n }, (_, i) => ({
      x: this.cx + (i % 2 ? 1 : -1) * Math.min(this.W * 0.2, 160) + this.rng.range(-40, 40),
      y: 130 + i * ((this.H - 230) / Math.max(1, n - 1)),
      vx: this.rng.range(-0.5, 0.5) * this.num('drift', 0.7) * 120,
      vy: this.rng.range(-0.25, 0.25) * this.num('drift', 0.7) * 100,
      passed: false,
    }))
    this.thread = []
    this.index = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.missFlash = Math.max(0, this.missFlash - ctx.dt)
    const r = this.num('eyeRadius', 27)
    for (const eye of this.eyes) {
      if (eye.passed) continue
      eye.x += eye.vx * ctx.dt
      eye.y += eye.vy * ctx.dt
      if (eye.x < 70 || eye.x > this.W - 70) eye.vx *= -1
      if (eye.y < 112 || eye.y > this.H - 90) eye.vy *= -1
    }
    const f = ctx.finger
    if (f.isDown) {
      const last = this.thread[this.thread.length - 1]
      if (!last || dist(last, f) > 4) {
        this.thread.push({ x: f.x, y: f.y })
        if (this.thread.length > 130) this.thread.shift()
      }
      const eye = this.eyes[this.index]
      if (eye && !eye.passed && f.speed < 520) {
        if (dist(f, eye) < r) {
          eye.passed = true
          this.index += 1
          this.award(22, 'THREADED', eye.x, eye.y)
          this.emit('chime')
          ctx.renderer.poke(eye.x, eye.y, '#b9f0ff')
        } else if (f.y > eye.y + r && f.x > eye.x + r * 2.4) {
          this.missFlash = 0.4
          this.penalty(8, 'MISSED')
        }
      }
    }
    this.progress = this.index / this.eyes.length
    this.message = `${this.index}/${this.eyes.length} eyes threaded`
    if (this.index >= this.eyes.length) this.win('A perfect line!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    if (this.thread.length > 1) {
      c.save()
      c.strokeStyle = '#ffe7b0'
      c.shadowColor = '#ffcf7a'
      c.shadowBlur = 12
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(this.thread[0].x, this.thread[0].y)
      for (const p of this.thread) c.lineTo(p.x, p.y)
      c.stroke()
      c.restore()
    }
    const r = this.num('eyeRadius', 27)
    for (const eye of this.eyes) {
      c.save()
      c.translate(eye.x, eye.y)
      c.rotate(Math.sin(ctx.time + eye.y) * 0.2)
      c.strokeStyle = eye.passed ? '#8effc4' : '#ffd98b'
      c.lineWidth = 4
      c.shadowColor = eye.passed ? '#8effc4' : '#ffc45e'
      c.shadowBlur = 12
      c.beginPath()
      c.ellipse(0, 0, r * 1.5, r * 0.7, 0, 0, TAU)
      c.stroke()
      c.beginPath()
      c.ellipse(0, 0, r * 0.65, r * 0.3, 0, 0, TAU)
      c.stroke()
      c.restore()
      if (!eye.passed) glow(c, eye.x, eye.y, r * 2, 'rgba(255,210,130,0.3)', 0.7)
    }
    if (this.missFlash > 0) glow(c, this.cx, this.cy, 160, 'rgba(255,80,80,0.3)', this.missFlash)
    label(c, 'DRAG SLOWLY THROUGH EVERY EYE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 13 ── Constellation Sketch ───────────────────────────────────────────────
export class ConstellationLevel extends LaidOutLevel {
  private stars: Point[] = []
  private links: Point[] = []
  private index = 0
  protected layout(): void {
    const n = this.num('stars', 10)
    this.stars = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU - Math.PI / 2
      const rr = Math.min(this.W, this.H) * (0.24 + (i % 3) * 0.045)
      return { x: this.cx + Math.cos(a) * rr, y: this.cy + Math.sin(a) * rr }
    })
    this.links = []
    this.index = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    if (ctx.time > this.num('skyFade', 16)) this.lose('The sky faded')
    const f = ctx.finger
    const target = this.stars[this.index]
    if (target) {
      if (!f.isDown) this.links = this.links.slice(0, Math.max(0, this.links.length - 2))
      else {
        const last = this.links[this.links.length - 1]
        if (!last || dist(last, f) > 6) {
          this.links.push({ x: f.x, y: f.y })
          if (this.links.length > 240) this.links.shift()
        }
        if (dist(f, target) < this.num('tolerance', 34)) {
          this.index += 1
          this.award(14, 'LINK', target.x, target.y)
          this.emit('chime')
          ctx.renderer.poke(target.x, target.y, '#b9f0ff')
        }
      }
    }
    this.progress = this.index / this.stars.length
    this.message = `${this.index}/${this.stars.length} stars linked`
    if (this.index >= this.stars.length) this.win('Constellation complete!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const fade = clamp(1 - ctx.time / this.num('skyFade', 16), 0.15, 1)
    c.save()
    c.globalAlpha = fade
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 137) % Math.floor(this.W)) + 6
      const y = ((i * 79) % Math.floor(this.H)) + 6
      c.fillStyle = `rgba(255,255,255,${0.1 + ((i * 13) % 7) / 22})`
      c.beginPath()
      c.arc(x, y, 1 + (i % 3) * 0.4, 0, TAU)
      c.fill()
    }
    c.restore()
    if (this.links.length > 1) {
      c.save()
      c.strokeStyle = 'rgba(180,230,255,0.8)'
      c.shadowColor = '#66e0ff'
      c.shadowBlur = 12
      c.lineWidth = 2.5
      c.beginPath()
      c.moveTo(this.links[0].x, this.links[0].y)
      for (const p of this.links) c.lineTo(p.x, p.y)
      c.stroke()
      c.restore()
    }
    this.stars.forEach((s, i) => {
      const active = i === this.index
      glow(c, s.x, s.y, active ? 48 : 26, '#b9f0ff', i < this.index ? 0.7 : 0.35)
      star(c, s.x, s.y, active ? 13 : 9, 4)
      c.fillStyle = i < this.index ? '#8effc4' : active ? '#ffffff' : 'rgba(185,240,255,0.65)'
      c.fill()
    })
    label(c, 'ONE UNBROKEN STROKE · CONNECT IN ORDER', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 14 ── Fingerprint Vault ──────────────────────────────────────────────────
export class FingerprintVaultLevel extends LaidOutLevel {
  private rings: { offset: number; ratio: number; r: number }[] = []
  private aligned = 0
  protected layout(): void {
    const n = this.num('rings', 3)
    this.rings = Array.from({ length: n }, (_, i) => ({
      offset: this.rng.range(-Math.PI, Math.PI),
      ratio: (i % 2 ? -1 : 1) * (0.6 + i * 0.35),
      r: 62 + i * 52,
    }))
    this.aligned = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.focus = { x: this.cx, y: this.cy, r: 185 }
    const delta = ctx.finger.isDown ? ctx.finger.orbitStep : 0
    for (const ring of this.rings) {
      ring.offset += delta * ring.ratio * this.num('orbitGain', 1.5)
      if (Math.abs(angleDiff(ring.offset, 0)) > Math.PI) ring.offset -= Math.sign(ring.offset) * TAU
    }
    const aligned = this.rings.filter((r) => Math.abs(angleDiff(r.offset, 0)) < this.num('tolerance', 0.14)).length
    if (aligned === this.rings.length) {
      this.aligned += ctx.dt
      if (this.aligned > 0.35) {
        this.award(60, 'VAULT OPEN', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#b9f0ff')
        this.emit('harmonic')
        this.win('The rings sing in unison!')
      }
    } else this.aligned = Math.max(0, this.aligned - ctx.dt)

    // Flick to nudge a stubborn ring when the orbit stalls.
    if (ctx.finger.flickWindow > 0 && aligned < this.rings.length) {
      const ring = this.rings.find((r) => Math.abs(angleDiff(r.offset, 0)) > this.num('tolerance', 0.14))
      if (ring) ring.offset += Math.sign(ctx.finger.orbitDelta || 1) * 0.12
    }
    this.progress = aligned / this.rings.length
    this.message = `${aligned}/${this.rings.length} rings aligned · orbit your finger`
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.rings.forEach((ring, i) => {
      c.save()
      c.translate(this.cx, this.cy)
      c.rotate(ring.offset)
      c.strokeStyle = Math.abs(angleDiff(ring.offset, 0)) < this.num('tolerance', 0.14) ? '#8effc4' : '#66e0ff'
      c.lineWidth = 5 - i
      c.shadowColor = c.strokeStyle
      c.shadowBlur = 12
      c.beginPath()
      c.arc(0, 0, ring.r, 0.1, TAU * 0.82)
      c.stroke()
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * TAU
        circle(c, Math.cos(a) * ring.r, Math.sin(a) * ring.r, 6, c.strokeStyle, '#0b0d14', 2)
      }
      c.restore()
    })
    circle(c, this.cx, this.cy, 28, '#b9f0ff', 'rgba(100,200,255,0.12)', 2)
    whorl(c, this.cx, this.cy, 21, '#d8f7ff', 0.8)
    label(c, 'ORBIT CLOCKWISE / COUNTER TO ALIGN', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 15 ── Fogged Mirror ──────────────────────────────────────────────────────
export class FogMirrorLevel extends LaidOutLevel {
  private fog: { x: number; y: number; r: number; alpha: number }[] = []
  private runes: { x: number; y: number; found: boolean; glyph: string }[] = []
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private particles!: ParticleField
  protected layout(): void {
    const glyphs = ['✦', '✧', '✺', '✷', '✹', '✵']
    this.runes = Array.from({ length: this.num('runes', 6) }, (_, i) => ({
      x: this.cx + Math.cos((i / 6) * TAU) * Math.min(this.W * 0.28, 230),
      y: this.cy + Math.sin((i / 6) * TAU) * Math.min(this.H * 0.28, 150),
      found: false,
      glyph: glyphs[i % glyphs.length],
    }))
    this.fog = Array.from({ length: 130 }, () => ({
      x: this.rng.range(30, this.W - 30), y: this.rng.range(70, this.H - 30),
      r: this.rng.range(28, 58), alpha: 1,
    }))
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (f.isDown && f.activeGesture === 'SCRUB' || (f.isDown && f.scrubHeat > 0.25)) {
      for (const blob of this.fog) {
        const d = dist(blob, f)
        if (d < this.num('fogRadius', 46)) blob.alpha = Math.max(0, blob.alpha - ctx.dt * 1.9 * (1 - d / this.num('fogRadius', 46)))
      }
      if (this.rng.chance(ctx.dt * 8)) this.emit('scrub')
    }
    const revealed = (r: Point): boolean => this.fog.every((b) => dist(b, r) > b.r * 0.55 || b.alpha < 0.22)
    if (this.pokeEdge.update(f)) {
      for (const rune of this.runes) {
        if (!rune.found && dist(rune, f) < 30 && revealed(rune)) {
          rune.found = true
          this.award(22, 'RUNE', rune.x, rune.y)
          this.particles.spawn(rune.x, rune.y, '#b9f0ff', 14, 160)
          ctx.renderer.poke(rune.x, rune.y, '#b9f0ff')
          this.emit('chime')
        }
      }
    }
    this.particles.update(ctx.dt)
    this.progress = this.runes.filter((r) => r.found).length / this.runes.length
    this.message = `${this.runes.filter((r) => r.found).length}/${this.runes.length} runes revealed`
    if (this.progress >= 1) this.win('The mirror remembers!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const dim = Math.min(this.W, this.H) * 0.4
    glow(c, this.cx, this.cy, dim * 1.4, 'rgba(120,190,230,0.12)', 1)
    circle(c, this.cx, this.cy, dim, 'rgba(150,215,255,0.35)', 'rgba(180,220,255,0.05)', 4)
    for (const rune of this.runes) {
      c.save()
      c.font = '600 30px system-ui'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = rune.found ? '#8effc4' : 'rgba(200,235,255,0.55)'
      c.shadowColor = rune.found ? '#8effc4' : '#66e0ff'
      c.shadowBlur = rune.found ? 18 : 8
      c.fillText(rune.glyph, rune.x, rune.y)
      c.restore()
    }
    c.save()
    for (const blob of this.fog) {
      if (blob.alpha <= 0.01) continue
      glow(c, blob.x, blob.y, blob.r, `rgba(220,235,245,${0.5 * blob.alpha})`, blob.alpha * 0.55)
    }
    c.restore()
    this.particles.draw(c)
    label(c, 'SCRUB AWAY FOG · POKE THE HIDDEN RUNES', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 16 ── Lightning Conductor ────────────────────────────────────────────────
export class PlasmaBridgeLevel extends LaidOutLevel {
  private clouds: { x: number; y: number }[] = []
  private pylons: { x: number; y: number; charge: number; link: boolean }[] = []
  private start: Point | null = null
  private drawing = false
  protected layout(): void {
    const n = this.num('pylons', 4)
    this.clouds = Array.from({ length: n }, (_, i) => ({ x: this.cx + (i - (n - 1) / 2) * Math.min(this.W / (n + 0.6), 120), y: 120 }))
    this.pylons = this.clouds.map((c) => ({ x: c.x + this.rng.range(-30, 30), y: this.H - 110, charge: 0, link: false }))
    this.start = null
    this.drawing = false
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (f.isDown && !this.drawing) {
      this.drawing = true
      this.start = { x: f.x, y: f.y }
    }
    if (!f.isDown && this.drawing) {
      this.drawing = false
      const cloud = this.clouds.find((c) => this.start && dist(this.start, c) < 46)
      const pylon = this.pylons.find((p) => dist(f, p) < 44)
      if (cloud && pylon) {
        pylon.link = true
        this.award(18, 'CONNECTED', pylon.x, pylon.y)
        this.emit('snap')
        ctx.renderer.sparks(pylon.x, pylon.y, '#b9f0ff', 12)
      }
      this.start = null
    }
    for (const pylon of this.pylons) {
      if (pylon.link) {
        pylon.charge = clamp(pylon.charge + ctx.dt / this.num('chargeTime', 0.6), 0, 1)
        if (pylon.charge >= 1 && !(pylon as { done?: boolean }).done) {
          (pylon as { done?: boolean }).done = true
          this.award(25, 'PYLON LIVE', pylon.x, pylon.y)
          this.emit('harmonic')
        }
      } else pylon.charge = Math.max(0, pylon.charge - ctx.dt * this.num('decay', 0.12))
    }
    this.progress = this.pylons.filter((p) => (p as { done?: boolean }).done).length / this.pylons.length
    this.message = `${this.pylons.filter((p) => (p as { done?: boolean }).done).length}/${this.pylons.length} pylons charged`
    if (this.progress >= 1) this.win('The storm is tamed!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.clouds.forEach((cloud, i) => {
      glow(c, cloud.x, cloud.y, 60, 'rgba(170,200,255,0.3)', 0.8)
      c.save()
      c.fillStyle = 'rgba(200,220,255,0.25)'
      c.strokeStyle = '#b9cfff'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(cloud.x, cloud.y, 42, 20, 0, 0, TAU)
      c.ellipse(cloud.x + 26, cloud.y + 6, 28, 15, 0, 0, TAU)
      c.fill()
      c.stroke()
      c.restore()
      if (this.pylons[i]?.link) {
        c.save()
        c.strokeStyle = '#9fe8ff'
        c.shadowColor = '#66e0ff'
        c.shadowBlur = 14
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(cloud.x, cloud.y + 18)
        let x = cloud.x
        let y = cloud.y + 18
        const end = this.pylons[i]
        while (y < end.y - 10) {
          x += this.rng.range(-14, 14)
          y += 16
          c.lineTo(x, y)
        }
        c.stroke()
        c.restore()
      }
    })
    for (const pylon of this.pylons) {
      const done = (pylon as { done?: boolean }).done
      glow(c, pylon.x, pylon.y, 50, '#66e0ff', done ? 0.7 : 0.2 + pylon.charge * 0.4)
      polygon(c, [
        { x: pylon.x - 18, y: pylon.y + 28 }, { x: pylon.x - 12, y: pylon.y - 30 },
        { x: pylon.x + 12, y: pylon.y - 30 }, { x: pylon.x + 18, y: pylon.y + 28 },
      ])
      c.fillStyle = done ? 'rgba(150,255,220,0.65)' : 'rgba(120,200,240,0.2)'
      c.strokeStyle = done ? '#8effc4' : '#b9f0ff'
      c.lineWidth = 2
      c.fill()
      c.stroke()
      star(c, pylon.x, pylon.y - 38, 11, 4)
      c.fillStyle = done ? '#8effc4' : '#b9f0ff'
      c.fill()
    }
    if (this.drawing && this.start) {
      guideLine(ctx.ctx, this.start, ctx.finger, 'rgba(255,255,255,0.5)', 2, [6, 6])
    }
    label(c, 'DRAG FROM A CLOUD TO ITS PYLON', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 17 ── Sniper Flick ───────────────────────────────────────────────────────
export class SniperFlickLevel extends LaidOutLevel {
  private targets: { x: number; y: number; vx: number; r: number; hit?: boolean }[] = []
  private darts: { x: number; y: number; vx: number; vy: number }[] = []
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private hits = 0
  private wind = 0
  protected layout(): void {
    const n = this.num('targets', 6)
    this.targets = Array.from({ length: n }, (_, i) => ({
      x: this.W - 90 - (i % 2) * 90, y: 130 + i * ((this.H - 240) / Math.max(1, n - 1)),
      vx: this.rng.range(-0.6, 0.6) * this.num('wind', 90), r: 30,
    }))
    this.darts = []
    this.hits = 0
    this.wind = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.wind = Math.sin(ctx.time * 0.7) * this.num('wind', 90)
    for (const t of this.targets) {
      t.x += t.vx * ctx.dt
      if (t.x > this.W - 70 || t.x < this.W * 0.45) t.vx *= -1
    }
    if (this.flickEdge.update(ctx.finger) && ctx.finger.flickImpulse > 210) {
      const angle = ctx.finger.flickAngle
      const speed = clamp(ctx.finger.flickImpulse, 360, 1250)
      this.darts.push({ x: ctx.finger.x, y: ctx.finger.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed })
      this.emit('flick')
      ctx.renderer.flick(ctx.finger.x, ctx.finger.y, angle, '#b9f0ff')
    }
    for (let i = this.darts.length - 1; i >= 0; i -= 1) {
      const d = this.darts[i]
      d.vx += this.wind * ctx.dt * 0.4
      d.x += d.vx * ctx.dt
      d.y += d.vy * ctx.dt
      let consumed = false
      for (const t of this.targets) {
        if (dist(d, t) < t.r && !t.hit) {
          t.hit = true
          this.hits += 1
          this.award(24, 'BULLSEYE', t.x, t.y)
          ctx.renderer.burst(t.x, t.y, '#b9f0ff')
          this.emit('chime')
          consumed = true
          break
        }
      }
      if (consumed || d.x > this.W + 40 || d.x < -40 || d.y < -40 || d.y > this.H + 40) this.darts.splice(i, 1)
    }
    this.progress = this.hits / this.targets.length
    this.message = `${this.hits}/${this.targets.length} bullseyes · wind ${Math.round(this.wind)}`
    if (this.progress >= 1) this.win('Sharpshooter!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const t of this.targets) {
      const done = (t as { hit?: boolean }).hit
      glow(c, t.x, t.y, t.r * 2, '#66e0ff', done ? 0.7 : 0.3)
      circle(c, t.x, t.y, t.r, done ? '#8effc4' : '#b9f0ff', 'rgba(100,200,255,0.08)', 2)
      circle(c, t.x, t.y, t.r * 0.6, done ? '#8effc4' : '#b9f0ff', undefined, 1.5)
      circle(c, t.x, t.y, t.r * 0.18, '#fff', '#ff7f8f', 1)
    }
    for (const d of this.darts) {
      const a = Math.atan2(d.vy, d.vx)
      c.save()
      c.translate(d.x, d.y)
      c.rotate(a)
      c.strokeStyle = '#fff'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(-16, 0)
      c.lineTo(8, 0)
      c.stroke()
      c.restore()
    }
    const wy = this.cy
    c.save()
    c.setLineDash([5, 9])
    c.strokeStyle = 'rgba(150,220,255,0.25)'
    c.beginPath()
    c.moveTo(30, wy + this.wind * 0.4)
    c.lineTo(this.W - 30, wy + this.wind * 0.4)
    c.stroke()
    c.restore()
    label(c, 'PULL BACK & FLICK AGAINST THE WIND', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 18 ── Maze of Nerves ─────────────────────────────────────────────────────
export class MazeNervesLevel extends LaidOutLevel {
  private gates: { y: number; gx: number; width: number; passed: boolean; phase: number }[] = []
  private health = 5
  private hitCooldown = 0
  protected layout(): void {
    const n = this.num('corridors', 7)
    this.gates = Array.from({ length: n }, (_, i) => ({
      y: 120 + i * ((this.H - 220) / Math.max(1, n - 1)),
      gx: this.rng.range(110, this.W - 110),
      width: this.num('width', 88),
      passed: false,
      phase: this.rng.range(0, TAU),
    }))
    this.health = 5
    this.hitCooldown = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.hitCooldown = Math.max(0, this.hitCooldown - ctx.dt)
    const f = ctx.finger
    for (const gate of this.gates) {
      gate.phase += ctx.dt * 1.6
      if (gate.passed) continue
      if (f.y > gate.y - 14 && f.y < gate.y + 14) {
        if (Math.abs(f.x - gate.gx) < gate.width / 2 - 12) {
          gate.passed = true
          this.award(18, 'CLEAR', gate.gx, gate.y)
          this.emit('chime')
          ctx.renderer.poke(gate.gx, gate.y, '#b9f0ff')
        } else if (this.hitCooldown <= 0 && f.isDown) {
          this.hitCooldown = 0.7
          this.health -= 1
          this.penalty(15, 'ZAP!')
          ctx.renderer.sparks(f.x, f.y, '#ff6b6b', 12)
          this.emit('hit')
        }
      }
    }
    this.progress = this.gates.filter((g) => g.passed).length / this.gates.length
    this.message = `${this.gates.filter((g) => g.passed).length}/${this.gates.length} gates · nerves ${this.health}/5`
    if (this.progress >= 1) this.win('Nerves of steel!')
    if (this.health <= 0) this.lose('Shocked out!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    c.save()
    c.strokeStyle = 'rgba(120,200,255,0.12)'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(60, 90)
    c.lineTo(60, this.H - 40)
    c.moveTo(this.W - 60, 90)
    c.lineTo(this.W - 60, this.H - 40)
    c.stroke()
    c.restore()
    for (const gate of this.gates) {
      const gap = gate.width / 2
      const color = gate.passed ? 'rgba(142,255,196,0.6)' : 'rgba(255,110,140,0.65)'
      c.save()
      c.strokeStyle = color
      c.lineWidth = 7 + Math.sin(gate.phase) * 2
      c.shadowColor = color
      c.shadowBlur = 12
      c.beginPath()
      c.moveTo(60, gate.y)
      c.lineTo(gate.gx - gap, gate.y)
      c.moveTo(gate.gx + gap, gate.y)
      c.lineTo(this.W - 60, gate.y)
      c.stroke()
      c.restore()
      if (!gate.passed) glow(c, gate.gx, gate.y, gap * 1.6, 'rgba(120,230,255,0.25)', 0.7)
    }
    label(c, 'GLIDE THROUGH THE GAPS · TOUCH NO WALLS', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 19 ── Calligraphy Master ─────────────────────────────────────────────────
export class CalligraphyLevel extends LaidOutLevel {
  private glyphs: Point[][] = []
  private index = 0
  private progressOnGlyph = 0
  private accuracyHits = 0
  private accuracyTotal = 0
  private stroke: Point[] = []
  protected layout(): void {
    const cx = this.cx
    const cy = this.cy
    const s = Math.min(this.W, this.H) * 0.19
    const spiral = Array.from({ length: 90 }, (_, i) => {
      const t = i / 89
      const a = t * TAU * 2.1
      const r = s * (0.12 + t * 0.85)
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }
    })
    const wave = Array.from({ length: 70 }, (_, i) => {
      const t = i / 69
      return { x: cx - s + t * s * 2, y: cy + Math.sin(t * TAU * 2) * s * 0.55 }
    })
    const infinity = Array.from({ length: 100 }, (_, i) => {
      const t = (i / 99) * TAU
      return { x: cx + Math.sin(t) * s * 1.1, y: cy + Math.sin(t * 2) * s * 0.6 }
    })
    this.glyphs = [spiral, wave, infinity].slice(0, Math.max(1, this.num('glyphs', 3)))
    this.index = 0
    this.progressOnGlyph = 0
    this.accuracyHits = 0
    this.accuracyTotal = 0
    this.stroke = []
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const guide = this.glyphs[this.index]
    if (!guide) return
    const f = ctx.finger
    if (f.isDown) {
      const last = this.stroke[this.stroke.length - 1]
      if (!last || dist(last, f) > 4) {
        this.stroke.push({ x: f.x, y: f.y })
        if (this.stroke.length > 150) this.stroke.shift()
        this.accuracyTotal += 1
        const d = segDist(f, guide[Math.max(0, this.progressOnGlyph - 5)], guide[Math.min(guide.length - 1, this.progressOnGlyph + 5)])
        if (d < this.num('tolerance', 30)) this.accuracyHits += 1
        while (this.progressOnGlyph < guide.length - 1 && dist(f, guide[this.progressOnGlyph]) < this.num('tolerance', 30)) {
          this.progressOnGlyph += 1
        }
      }
    }
    if (this.progressOnGlyph >= guide.length - 1) {
      const acc = this.accuracyTotal ? this.accuracyHits / this.accuracyTotal : 0
      this.award(Math.round(18 + acc * 18), acc > 0.7 ? 'BEAUTIFUL' : 'DRAWN', guide[guide.length - 1].x, guide[guide.length - 1].y)
      this.emit('chime')
      ctx.renderer.burst(guide[guide.length - 1].x, guide[guide.length - 1].y, '#b9f0ff')
      this.index += 1
      this.progressOnGlyph = 0
      this.stroke = []
      this.accuracyHits = 0
      this.accuracyTotal = 0
    }
    this.progress = (this.index + this.progressOnGlyph / guide.length) / this.glyphs.length
    this.message = `Glyph ${Math.min(this.index + 1, this.glyphs.length)}/${this.glyphs.length}`
    if (this.index >= this.glyphs.length) this.win('Calligraphy master!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const guide = this.glyphs[this.index]
    if (guide) {
      c.save()
      c.strokeStyle = 'rgba(160,225,255,0.22)'
      c.lineWidth = 28
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(guide[0].x, guide[0].y)
      for (const p of guide) c.lineTo(p.x, p.y)
      c.stroke()
      c.strokeStyle = 'rgba(190,235,255,0.5)'
      c.lineWidth = 2
      c.setLineDash([4, 8])
      c.stroke()
      c.restore()
      circle(c, guide[0].x, guide[0].y, 12, '#b9f0ff', '#0b0d14', 2)
      const head = guide[Math.min(guide.length - 1, this.progressOnGlyph)]
      glow(c, head.x, head.y, 34, '#b9f0ff', 0.8)
      circle(c, head.x, head.y, 8, '#fff', '#66e0ff', 2)
    }
    if (this.stroke.length > 1) {
      c.save()
      c.strokeStyle = '#f7f2e9'
      c.lineWidth = 4
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(this.stroke[0].x, this.stroke[0].y)
      for (const p of this.stroke) c.lineTo(p.x, p.y)
      c.stroke()
      c.restore()
    }
    label(c, 'TRACE THE LUMINOUS GLYPHS', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 20 ── The Sentinel Lock (BOSS) ───────────────────────────────────────────
export class SentinelLockLevel extends LaidOutLevel {
  private stage = 0
  private fog: { x: number; y: number; a: number }[] = []
  private rings: { offset: number; ratio: number }[] = []
  private circuit: Point[] = []
  private circuitProgress = 0
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  protected layout(): void {
    this.stage = 0
    this.fog = Array.from({ length: 110 }, () => ({ x: this.rng.range(40, this.W - 40), y: this.rng.range(80, this.H - 40), a: 1 }))
    this.rings = Array.from({ length: this.num('rings', 3) }, (_, i) => ({ offset: this.rng.range(-1, 1), ratio: (i % 2 ? -1 : 1) * (0.7 + i * 0.4) }))
    const n = this.num('circuitNodes', 5)
    this.circuit = Array.from({ length: n }, (_, i) => ({
      x: this.cx + Math.cos((i / n) * TAU - Math.PI / 2) * 150,
      y: this.cy + Math.sin((i / n) * TAU - Math.PI / 2) * 110,
    }))
    this.circuitProgress = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const f = ctx.finger
    if (this.stage === 0) {
      if (f.isDown && f.scrubHeat > 0.2) {
        for (const b of this.fog) {
          const d = dist(b, f)
          if (d < 60) b.a = Math.max(0, b.a - ctx.dt * 2.2 * (1 - d / 60))
        }
      }
      const cleared = this.fog.filter((b) => b.a < 0.1).length / this.fog.length
      if (cleared > 0.42) { this.stage = 1; this.award(25, 'FOG CLEARED'); this.emit('chime') }
      this.progress = cleared * 0.25
    } else if (this.stage === 1) {
      this.focus = { x: this.cx, y: this.cy, r: 190 }
      const delta = f.isDown ? f.orbitStep : 0
      for (const r of this.rings) r.offset += delta * r.ratio * 1.3
      const aligned = this.rings.filter((r) => Math.abs(angleDiff(r.offset, 0)) < 0.16).length
      if (aligned === this.rings.length) { this.stage = 2; this.award(30, 'RINGS ALIGNED'); this.emit('harmonic') }
      this.progress = 0.25 + aligned / this.rings.length * 0.25
    } else if (this.stage === 2) {
      const node = this.circuit[this.circuitProgress]
      if (node && f.isDown && f.speed > 40 && dist(f, node) < 28) {
        this.circuitProgress += 1
        this.award(12, 'CIRCUIT', node.x, node.y)
        this.emit('snap')
        ctx.renderer.poke(node.x, node.y, '#b9f0ff')
        if (this.circuitProgress >= this.circuit.length) { this.stage = 3; this.award(25, 'CIRCUIT LIVE') }
      }
      this.progress = 0.5 + this.circuitProgress / this.circuit.length * 0.25
    } else {
      if (this.pokeEdge.update(f) && dist(f, { x: this.cx, y: this.cy }) < 55) {
        this.award(30, 'SENTINEL OPEN', this.cx, this.cy)
        ctx.renderer.burst(this.cx, this.cy, '#b9f0ff')
        this.win('The sentinel yields!')
      }
      this.progress = 0.75
    }
    this.message = ['WIPE THE FOG', 'ALIGN THE RINGS', 'TRACE THE CIRCUIT', 'POKE THE CORE'][this.stage]
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    glow(c, this.cx, this.cy, 180, 'rgba(120,200,255,0.12)', 1)
    if (this.stage === 0) {
      for (const b of this.fog) if (b.a > 0.01) glow(c, b.x, b.y, 42, `rgba(210,230,245,${0.45 * b.a})`, b.a * 0.5)
    } else if (this.stage === 1) {
      this.rings.forEach((r, i) => {
        c.save()
        c.translate(this.cx, this.cy)
        c.rotate(r.offset)
        c.strokeStyle = Math.abs(angleDiff(r.offset, 0)) < 0.16 ? '#8effc4' : '#66e0ff'
        c.lineWidth = 5 - i
        c.beginPath()
        c.arc(0, 0, 60 + i * 48, 0.2, TAU * 0.8)
        c.stroke()
        c.restore()
      })
    } else if (this.stage === 2) {
      c.save()
      c.strokeStyle = 'rgba(160,225,255,0.25)'
      c.lineWidth = 2
      polygon(c, this.circuit, true)
      c.stroke()
      c.restore()
      this.circuit.forEach((p, i) => {
        glow(c, p.x, p.y, 28, '#b9f0ff', i < this.circuitProgress ? 0.9 : 0.3)
        circle(c, p.x, p.y, 12, '#b9f0ff', i < this.circuitProgress ? '#8effc4' : '#0b0d14', 2)
      })
    } else {
      glow(c, this.cx, this.cy, 90, 'rgba(150,240,255,0.5)', 0.9)
      circle(c, this.cx, this.cy, 50, '#b9f0ff', 'rgba(120,200,255,0.2)', 4)
      whorl(c, this.cx, this.cy, 38, '#fff', 0.8)
    }
    label(c, `SENTINEL · ${this.message}`, this.cx, 42, 13, '#b9f0ff')
  }
}

export const indexLevels = [
  LaserPointerLevel, ThreadNeedleLevel, ConstellationLevel, FingerprintVaultLevel,
  FogMirrorLevel, PlasmaBridgeLevel, SniperFlickLevel, MazeNervesLevel,
  CalligraphyLevel, SentinelLockLevel,
]
