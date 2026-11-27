import { BaseLevel, type DrawContext, type TickContext } from '../context'
import {
  Body, circle, clamp, dist, Edge, glow, HoldRing, label, NodeField, ParticleField,
  polygon, roundRect, star, TAU, whorl,
} from './kit'
import type { Point } from '../../types/game'

const box = (w: number, h: number) => ({ left: 42, right: w - 42, top: 78, bottom: h - 46 })

/** Common layout guard for handlers that need stage dimensions. */
export abstract class LaidOutLevel extends BaseLevel {
  protected ready = false
  protected W = 800
  protected H = 500
  /** Level geometry is created lazily by layout() once stage dimensions are known. */
  protected setup(): void { /* intentionally empty */ }
  protected ensure(ctx: { width: number; height: number }): boolean {
    if (!Number.isFinite(ctx.width) || !Number.isFinite(ctx.height)) return false
    if (!this.ready || Math.abs(ctx.width - this.W) > 1 || Math.abs(ctx.height - this.H) > 1) {
      this.W = ctx.width
      this.H = ctx.height
      this.ready = true
      this.layout()
    }
    return true
  }
  protected abstract layout(): void
  protected get cx(): number { return this.W / 2 }
  protected get cy(): number { return this.H / 2 }
}

// 1 ── First Poke ──────────────────────────────────────────────────────────
export class FirstPokeLevel extends LaidOutLevel {
  private nodes!: NodeField
  private particles!: ParticleField
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 240)
  private spawnTimer = 0
  protected layout(): void {
    this.nodes = new NodeField(this.rng)
    this.particles = new ParticleField(this.rng)
    this.spawnTimer = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const total = this.num('nodeCount', 12)
    this.spawnTimer -= ctx.dt
    // Count only lights still on the board: nodes that faded out un-poked still
    // owe the player a replacement, or the level goes dark after 12 spawns.
    const remaining = total - this.nodes.popped - this.nodes.nodes.length
    if (remaining > 0 && this.nodes.nodes.length < 4 && (this.nodes.nodes.length === 0 || this.spawnTimer <= 0)) {
      this.nodes.spawn(this.W, this.H, this.num('life', 2.4), 92)
      this.spawnTimer = this.num('spawnGap', 0.34)
    }
    this.nodes.update(ctx.dt)
    this.particles.update(ctx.dt)
    if (this.pokeEdge.update(ctx.finger)) {
      const hit = this.nodes.poke(ctx.finger, 6)
      if (hit) {
        this.award(10, 'POK!', hit.x, hit.y)
        this.particles.spawn(hit.x, hit.y, this.config.accent, 12, 180)
        ctx.renderer.poke(hit.x, hit.y, this.config.accent)
        this.emit('poke')
      }
    }
    this.progress = this.nodes.popped / total
    this.message = `${this.nodes.popped} / ${total} nodes awake`
    if (this.nodes.popped >= total) this.win('Every node awakened!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    ctx.ctx.save()
    this.particles.draw(ctx.ctx)
    this.nodes.draw(ctx.ctx, this.config.accent)
    label(ctx.ctx, 'POKE THE LIGHTS', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
    ctx.ctx.restore()
  }
}

// 2 ── Wax Seal Sovereign ──────────────────────────────────────────────────
export class WaxSealLevel extends LaidOutLevel {
  private rings: HoldRing[] = []
  private particles!: ParticleField
  private releaseEdge = new Edge((f) => !f.isDown)
  private stamped = 0
  protected layout(): void {
    const count = this.num('seals', 5)
    this.rings = Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (i / count) * TAU
      return new HoldRing(this.cx + Math.cos(a) * Math.min(this.W * 0.3, 250), this.cy + Math.sin(a) * Math.min(this.H * 0.28, 150), 38)
    })
    this.particles = new ParticleField(this.rng)
    this.stamped = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    const need = this.num('meltMs', 620) / 1000
    for (const r of this.rings) {
      if (r.done) continue
      if (r.update(ctx.dt, ctx.finger, ctx.finger.isDown, need)) {
        this.emit('harmonic')
        this.particles.spawn(r.x, r.y, '#ffb15e', 16, 150)
        ctx.renderer.burst(r.x, r.y, '#ffcf86')
      }
    }
    if (this.releaseEdge.update(ctx.finger)) {
      for (const r of this.rings) {
        if (r.done) continue
        if (dist(ctx.finger, r) < r.r && r.fill > 0.35) {
          const beat = Math.abs(Math.sin(ctx.time * Math.PI / this.num('timingWindow', 0.28) / 2))
          const perfect = beat > 0.7
          r.done = true
          this.stamped += 1
          this.award(perfect ? 24 : 16, perfect ? 'PERFECT SEAL' : 'SEALED', r.x, r.y)
          this.particles.spawn(r.x, r.y, '#ffd98b', 18, 190)
          ctx.renderer.poke(r.x, r.y, '#ffd98b')
          this.emit('chime')
        }
      }
    }
    this.progress = this.stamped / this.rings.length
    this.message = `${this.stamped} of ${this.rings.length} seals stamped`
    if (this.stamped >= this.rings.length) this.win('Royal wax perfected!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    glow(c, this.cx, this.cy, Math.min(this.W, this.H) * 0.42, 'rgba(255,170,80,0.10)', 1)
    c.save()
    c.setLineDash([4, 10])
    c.strokeStyle = 'rgba(255,210,130,0.22)'
    c.lineWidth = 2
    c.beginPath()
    c.ellipse(this.cx, this.cy, Math.min(this.W * 0.3, 250), Math.min(this.H * 0.28, 150), 0, 0, TAU)
    c.stroke()
    c.restore()
    for (const r of this.rings) r.draw(c, '#ffb15e')
    this.particles.draw(c)
    const beat = Math.abs(Math.sin(ctx.time * Math.PI / this.num('timingWindow', 0.28) / 2))
    circle(c, this.cx, this.cy, 26 + beat * 8, 'rgba(255,215,130,0.7)', `rgba(255,190,90,${0.12 + beat * 0.2})`, 2)
    whorl(c, this.cx, this.cy, 18, '#ffd98b', 0.6)
    label(c, 'HOLD TO MELT · RELEASE ON THE BEAT', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 3 ── Domino Flick ────────────────────────────────────────────────────────
export class DominoFlickLevel extends LaidOutLevel {
  private dominoes: { x: number; y: number; fall: number }[] = []
  private striker!: Body
  private flicksLeft = 0
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private particles!: ParticleField
  protected layout(): void {
    const n = this.num('dominoes', 14)
    this.flicksLeft = this.num('flicks', 5)
    const y = this.cy + 40
    this.dominoes = Array.from({ length: n }, (_, i) => ({
      x: this.cx - 60 + i * Math.min(46, (this.W - 180) / n), y, fall: 0,
    }))
    this.striker = new Body(this.cx - 170, y - 12, 0, 0, 18)
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    this.striker.step(ctx.dt, 0, 0.42)
    const b = box(this.W, this.H)
    this.striker.bounce(b, 0.86)
    if (this.flickEdge.update(ctx.finger) && this.flicksLeft > 0) {
      if (dist(ctx.finger, this.striker) < 110 || Math.abs(ctx.finger.x - this.striker.x) < 130) {
        const power = clamp(ctx.finger.flickImpulse / 900, 0.5, 2.2)
        this.striker.vx = Math.cos(ctx.finger.flickAngle) * 520 * power
        this.striker.vy = Math.sin(ctx.finger.flickAngle) * 520 * power
        this.flicksLeft -= 1
        this.emit('flick')
        ctx.renderer.flick(this.striker.x, this.striker.y, ctx.finger.flickAngle, this.config.accent)
      }
    }
    for (let i = 0; i < this.dominoes.length; i += 1) {
      const d = this.dominoes[i]
      if (d.fall >= 1) continue
      // Contact only starts the tip; once falling, the domino keeps going even
      // if the striker has already moved past.
      if (Math.abs(this.striker.x - d.x) < 24 && Math.abs(this.striker.y - d.y) < 45) {
        d.fall = Math.max(d.fall, 0.1)
        this.striker.vx *= 0.86
      }
      if (d.fall <= 0) continue
      const before = d.fall
      d.fall = Math.min(1, d.fall + ctx.dt * this.num('chainSpeed', 3.2))
      // A domino far enough into its fall topples upright neighbours.
      if (before < 0.35 && d.fall >= 0.35) {
        for (const j of [i - 1, i + 1]) {
          const neighbour = this.dominoes[j]
          if (neighbour && neighbour.fall === 0 && Math.abs(neighbour.x - d.x) < 60) {
            neighbour.fall = 0.1
          }
        }
      }
      if (before < 1 && d.fall >= 1) {
        this.award(10, 'CLACK', d.x, d.y)
        this.particles.spawn(d.x, d.y, '#ffd28b', 7, 120)
        this.emit('snap')
      }
    }
    const fallen = this.dominoes.filter((d) => d.fall >= 1).length
    this.progress = fallen / this.dominoes.length
    this.message = `${fallen}/${this.dominoes.length} toppled · ${this.flicksLeft} flicks`
    if (this.progress >= 1) this.win('The chain falls perfectly!')
    else if (this.flicksLeft <= 0 && Math.abs(this.striker.vx) < 20) this.lose('Out of flicks')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.particles.draw(c)
    for (const d of this.dominoes) {
      c.save()
      c.translate(d.x, d.y)
      c.rotate(d.fall * 1.35)
      c.fillStyle = d.fall >= 1 ? '#ffc46b' : 'rgba(255,196,107,0.28)'
      c.shadowColor = '#ff9b3d'
      c.shadowBlur = d.fall >= 1 ? 14 : 4
      roundRect(c, -6, -34, 12, 34, 3)
      c.fill()
      c.restore()
    }
    glow(c, this.striker.x, this.striker.y, 42, this.config.accent, 0.45)
    circle(c, this.striker.x, this.striker.y, this.striker.r, '#ffe1a8', '#7a4418', 3)
    label(c, `FLICKS ${this.flicksLeft}`, this.cx, 42, 13, 'rgba(247,242,233,0.6)')
  }
}

// 4 ── Scale Counterweight ─────────────────────────────────────────────────
export class ScaleBalanceLevel extends LaidOutLevel {
  private angle = 0
  private omega = 0
  private falling: Body[] = []
  private caught = 0
  private tiltTime = 0
  private spawnTimer = 0
  protected layout(): void {
    this.angle = 0
    this.omega = 0
    this.falling = []
    this.caught = 0
    this.tiltTime = 0
    this.spawnTimer = 0.6
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const total = this.num('weights', 16)
    const limit = this.num('tiltLimit', 0.72)
    this.spawnTimer -= ctx.dt
    if (this.caught + this.falling.length < total && this.spawnTimer <= 0) {
      const side = this.rng.chance(0.5) ? -1 : 1
      this.falling.push(new Body(this.cx + side * this.rng.range(90, Math.min(this.W * 0.35, 250)), 100, 0, this.rng.range(40, 90), 13))
      this.spawnTimer = this.rng.range(0.8, 1.4)
    }
    const beamY = this.cy + 60
    for (let i = this.falling.length - 1; i >= 0; i -= 1) {
      const w = this.falling[i]
      w.step(ctx.dt, 180, 0)
      if (w.y > beamY + Math.sin(this.angle) * w.x * 0.5 - 18) {
        const side = Math.sign(w.x - this.cx) || 1
        this.omega += side * 1.05
        this.caught += 1
        this.falling.splice(i, 1)
        this.award(10, 'CAUGHT', w.x, beamY)
        this.emit('hit')
        ctx.renderer.poke(w.x, beamY, this.config.accent)
      }
    }
    // Presses on either side apply counter-torque.
    if (ctx.finger.isDown && ctx.finger.y > this.cy - 40) {
      const side = ctx.finger.x < this.cx ? -1 : 1
      this.omega -= side * ctx.dt * 2.5
    }
    this.omega += -this.angle * this.num('damping', 2.4) * ctx.dt
    this.omega *= Math.max(0, 1 - ctx.dt * 0.7)
    this.angle = clamp(this.angle + this.omega * ctx.dt, -1.2, 1.2)
    if (Math.abs(this.angle) > limit) this.tiltTime += ctx.dt
    else this.tiltTime = Math.max(0, this.tiltTime - ctx.dt * 2)
    this.progress = this.caught / total
    this.message = `${this.caught}/${total} weights · keep it level`
    if (this.caught >= total) this.win('Perfectly balanced!')
    if (this.tiltTime > 1.4) this.lose('The beam tipped!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const beamY = this.cy + 60
    c.save()
    c.translate(this.cx, beamY)
    c.rotate(this.angle)
    c.strokeStyle = '#ffcf95'
    c.lineWidth = 7
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(-Math.min(this.W * 0.36, 280), 0)
    c.lineTo(Math.min(this.W * 0.36, 280), 0)
    c.stroke()
    for (const side of [-1, 1]) {
      const x = side * Math.min(this.W * 0.3, 230)
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, 34)
      c.stroke()
      c.beginPath()
      c.ellipse(x, 38, 48, 9, 0, 0, TAU)
      c.stroke()
    }
    c.restore()
    circle(c, this.cx, beamY, 10, '#ffd7a0', '#4a2a18', 2)
    for (const w of this.falling) {
      glow(c, w.x, w.y, 25, this.config.accent, 0.35)
      circle(c, w.x, w.y, w.r, '#ffe0ad', '#8b5a23', 2)
    }
    const danger = Math.abs(this.angle) > this.num('tiltLimit', 0.72)
    label(c, danger ? 'TILTING! PRESS THE HIGH SIDE' : 'PRESS A PAN TO COUNTERBALANCE', this.cx, 42, 13, danger ? '#ff8f8f' : 'rgba(247,242,233,0.55)')
    label(c, `${this.caught}/${this.num('weights', 16)}`, this.cx, this.H - 26, 13, 'rgba(247,242,233,0.55)')
  }
}

// 5 ── Bubble Wrap Zen ─────────────────────────────────────────────────────
export class BubbleZenLevel extends LaidOutLevel {
  private bubbles: { x: number; y: number; r: number; spike: boolean; phase: number; vx: number; vy: number }[] = []
  private readonly boardSize = 9
  /** Keep a few poppable slots reserved so spikes cannot block progress. */
  private readonly pastelReserve = 3
  private particles!: ParticleField
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 240)
  private popped = 0
  private combo = 0
  private lastPop = -10
  protected layout(): void {
    this.bubbles = []
    this.particles = new ParticleField(this.rng)
    this.popped = 0
    this.combo = 0
  }
  private makeBubble(spike: boolean) {
    return {
      x: this.rng.range(70, this.W - 70), y: this.rng.range(110, this.H - 70),
      r: this.rng.range(19, 29), spike, phase: this.rng.range(0, TAU),
      vx: spike ? this.rng.range(-26, 26) : 0,
      vy: spike ? this.rng.range(-20, 20) : 0,
    }
  }
  private fill(): void {
    const target = this.num('bubbles', 25)
    // Concurrent spikes are capped below the board size, so pastels always fit.
    const spikeCap = Math.min(this.num('spikes', 7), this.boardSize - this.pastelReserve)
    const pastelCount = () => this.bubbles.reduce((n, b) => n + (b.spike ? 0 : 1), 0)
    // Safety net: recycle spikes if the board ever contains nothing poppable.
    if (this.popped < target && pastelCount() === 0) {
      while (this.bubbles.length > this.boardSize - this.pastelReserve) this.bubbles.shift()
    }
    while (this.bubbles.length < this.boardSize) {
      const pastels = pastelCount()
      const spikes = this.bubbles.length - pastels
      if (this.popped + pastels < target && pastels < this.pastelReserve) {
        this.bubbles.push(this.makeBubble(false))
      } else if (spikes < spikeCap && this.rng.chance(0.22)) {
        this.bubbles.push(this.makeBubble(true))
      } else break
    }
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.fill()
    this.particles.update(ctx.dt)
    for (const b of this.bubbles) {
      b.phase += ctx.dt * 2.2
      if (!b.spike) continue
      // Spikes drift slowly, keeping the board lively without eating pop slots.
      b.x += b.vx * ctx.dt
      b.y += b.vy * ctx.dt
      if (b.x < 70 || b.x > this.W - 70) { b.vx *= -1; b.x = clamp(b.x, 70, this.W - 70) }
      if (b.y < 110 || b.y > this.H - 70) { b.vy *= -1; b.y = clamp(b.y, 110, this.H - 70) }
    }
    if (this.pokeEdge.update(ctx.finger)) {
      const p = ctx.finger
      for (let i = this.bubbles.length - 1; i >= 0; i -= 1) {
        const b = this.bubbles[i]
        if (dist(p, b) > b.r + 5) continue
        this.bubbles.splice(i, 1)
        if (b.spike) {
          this.combo = 0
          this.penalty(18, 'OUCH!')
          ctx.renderer.sparks(p.x, p.y, '#ff5f6d', 14)
          this.emit('hit')
        } else {
          this.combo = ctx.time - this.lastPop < this.num('comboWindow', 0.9) ? this.combo + 1 : 1
          this.lastPop = ctx.time
          this.popped += 1
          this.award(8 + Math.min(10, this.combo * 2), `x${this.combo}`, b.x, b.y)
          this.particles.spawn(b.x, b.y, '#ffb7dd', 10, 150)
          ctx.renderer.poke(b.x, b.y, '#ffb7dd')
          this.emit('poke')
        }
        break
      }
    }
    this.progress = this.popped / this.num('bubbles', 25)
    this.message = `${this.popped} popped · combo x${this.combo}`
    if (this.popped >= this.num('bubbles', 25)) this.win('Zen achieved!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.particles.draw(c)
    for (const b of this.bubbles) {
      const pulse = 1 + Math.sin(b.phase) * 0.07
      if (b.spike) {
        c.save()
        c.translate(b.x, b.y)
        c.strokeStyle = '#ff5f6d'
        c.lineWidth = 3
        for (let i = 0; i < 9; i += 1) {
          const a = (i / 9) * TAU + b.phase * 0.1
          c.beginPath()
          c.moveTo(Math.cos(a) * b.r, Math.sin(a) * b.r)
          c.lineTo(Math.cos(a) * b.r * 1.6, Math.sin(a) * b.r * 1.6)
          c.stroke()
        }
        c.restore()
        circle(c, b.x, b.y, b.r * pulse, '#ff5f6d', 'rgba(120,10,30,0.6)', 2)
      } else {
        glow(c, b.x, b.y, b.r * 2.2, 'rgba(255,150,210,0.35)', 0.8)
        circle(c, b.x, b.y, b.r * pulse, 'rgba(255,230,250,0.85)', 'rgba(255,175,220,0.14)', 2)
        circle(c, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0.5)', 1)
      }
    }
    label(c, 'POP PASTEL · AVOID RED SPIKES', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 6 ── Pinball Phalanx ─────────────────────────────────────────────────────
export class PinballLevel extends LaidOutLevel {
  private orb!: Body
  private bricks: { x: number; y: number; w: number; h: number; alive: boolean }[] = []
  private particles!: ParticleField
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private broken = 0
  private padX = 0
  protected layout(): void {
    this.orb = new Body(this.cx, this.cy + 120, 230, -330, 12)
    this.padX = this.cx
    this.bricks = []
    const cols = 9
    const rows = 2
    for (let r = 0; r < rows; r += 1) {
      for (let i = 0; i < cols; i += 1) {
        this.bricks.push({
          x: this.cx - 240 + i * 54, y: 130 + r * 34,
          w: 46, h: 25, alive: true,
        })
      }
    }
    this.particles = new ParticleField(this.rng)
    this.broken = 0
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const b = box(this.W, this.H)
    this.padX = this.padX + (ctx.finger.x - this.padX) * Math.min(1, ctx.dt * 12)
    if (this.flickEdge.update(ctx.finger) && dist(ctx.finger, this.orb) < 90) {
      const power = clamp(ctx.finger.flickImpulse / 700, 0.5, 2)
      this.orb.vx = Math.cos(ctx.finger.flickAngle) * 460 * power
      this.orb.vy = Math.sin(ctx.finger.flickAngle) * 460 * power
      this.emit('flick')
      ctx.renderer.flick(this.orb.x, this.orb.y, ctx.finger.flickAngle, this.config.accent)
    }
    this.orb.step(ctx.dt, 190, 0.02)
    this.orb.bounce({ ...b, left: b.left + 6, right: b.right - 6, top: b.top - 34 }, 0.96)
    const padY = this.H - 74
    if (this.orb.vy > 0 && Math.abs(this.orb.x - this.padX) < this.num('paddleWidth', 150) / 2 && this.orb.y + this.orb.r > padY && this.orb.y < padY + 22) {
      this.orb.y = padY - this.orb.r
      const offset = clamp((this.orb.x - this.padX) / 75, -1, 1)
      this.orb.vy = -420 - Math.abs(this.orb.vx) * 0.25
      this.orb.vx = offset * 320 + ctx.finger.vx * 0.12
      this.emit('snap')
      ctx.renderer.poke(this.orb.x, padY, this.config.accent)
    }
    if (this.orb.y > this.H + 40) {
      this.orb.x = this.padX
      this.orb.y = this.cy
      this.orb.vx = this.rng.range(-140, 140)
      this.orb.vy = -260
    }
    for (const brick of this.bricks) {
      if (!brick.alive) continue
      if (Math.abs(this.orb.x - (brick.x + brick.w / 2)) < brick.w / 2 + this.orb.r &&
          Math.abs(this.orb.y - (brick.y + brick.h / 2)) < brick.h / 2 + this.orb.r) {
        brick.alive = false
        this.broken += 1
        this.orb.vy = Math.abs(this.orb.vy) + 60
        this.award(11, 'SHATTER', brick.x, brick.y)
        this.particles.spawn(brick.x + brick.w / 2, brick.y + brick.h / 2, '#b8eaff', 12, 190)
        this.emit('snap')
      }
    }
    this.particles.update(ctx.dt)
    this.progress = this.broken / this.bricks.length
    this.message = `${this.broken}/${this.bricks.length} crystals broken`
    if (this.progress >= 1) this.win('Every crystal shattered!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const brick of this.bricks) {
      if (!brick.alive) continue
      c.save()
      c.shadowColor = '#8fd8ff'
      c.shadowBlur = 10
      c.fillStyle = 'rgba(150,220,255,0.26)'
      c.strokeStyle = '#b8eaff'
      c.lineWidth = 1.5
      roundRect(c, brick.x, brick.y, brick.w, brick.h, 4)
      c.fill()
      c.stroke()
      c.restore()
    }
    const padY = this.H - 74
    c.save()
    c.shadowColor = this.config.accent
    c.shadowBlur = 18
    c.strokeStyle = '#ffd39a'
    c.lineWidth = 9
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(this.padX - this.num('paddleWidth', 150) / 2, padY)
    c.lineTo(this.padX + this.num('paddleWidth', 150) / 2, padY)
    c.stroke()
    c.restore()
    glow(c, this.orb.x, this.orb.y, 40, '#ffe0a3', 0.5)
    circle(c, this.orb.x, this.orb.y, this.orb.r, '#fff7dc', '#ff9f43', 2)
    this.particles.draw(c)
    label(c, 'MOVE TO STEER · FLICK THE ORB', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 7 ── Hydraulic Hold ──────────────────────────────────────────────────────
export class HydraulicLevel extends LaidOutLevel {
  private leaks: HoldRing[] = []
  private pressure = 0
  private gauge = 0
  private particles!: ParticleField
  protected layout(): void {
    const n = this.num('leaks', 9)
    this.leaks = Array.from({ length: n }, (_, i) => new HoldRing(
      this.cx + ((i % 3) - 1) * Math.min(this.W * 0.24, 190),
      this.cy + (Math.floor(i / 3) - 1) * Math.min(this.H * 0.22, 120),
      32,
    ))
    this.pressure = 0
    this.gauge = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    for (const leak of this.leaks) {
      if (leak.done) continue
      leak.update(ctx.dt, ctx.finger, ctx.finger.isDown, this.num('sealMs', 700) / 1000)
      if (this.rng.chance(ctx.dt * 7)) this.particles.spawn(leak.x, leak.y + leak.r, '#d9e8ff', 2, 40, 2)
    }
    const open = this.leaks.filter((l) => !l.done).length
    this.gauge += open * this.num('pressureRate', 5.4) * ctx.dt * 0.01
    this.pressure = clamp(this.gauge, 0, 100)
    this.progress = (this.leaks.length - open) / this.leaks.length
    this.message = `BOILER ${Math.round(this.pressure)}% · ${open} leaks`
    if (open === 0) this.win('All leaks plugged!')
    if (this.pressure >= 100) this.lose('Boiler overpressure!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    for (const leak of this.leaks) {
      c.save()
      c.strokeStyle = 'rgba(180,205,230,0.35)'
      c.lineWidth = 13
      c.beginPath()
      c.moveTo(leak.x, leak.y - 90)
      c.lineTo(leak.x, leak.y - leak.r)
      c.stroke()
      c.restore()
      leak.draw(c, '#9fd8ff')
    }
    this.particles.draw(c)
    const gx = this.W - 46
    c.save()
    c.strokeStyle = 'rgba(255,255,255,0.16)'
    c.lineWidth = 9
    c.beginPath()
    c.arc(gx, this.cy, 28, 0, TAU)
    c.stroke()
    c.strokeStyle = this.pressure > 75 ? '#ff6b6b' : '#ffcf8b'
    c.beginPath()
    c.arc(gx, this.cy, 28, -Math.PI / 2, -Math.PI / 2 + TAU * (this.pressure / 100))
    c.stroke()
    c.restore()
    label(c, `${Math.round(this.pressure)}%`, gx, this.cy, 12, '#fff')
    label(c, 'HOLD EACH LEAK SHUT', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 8 ── Thumb Wrestling Arena ───────────────────────────────────────────────
export class WrestlingLevel extends LaidOutLevel {
  private rival: Point = { x: 0, y: 0 }
  private phase = 0
  private timer = 0
  private stunned = 0
  private health = 3
  private pins = 0
  private pinFill = 0
  private particles!: ParticleField
  protected layout(): void {
    this.rival = { x: this.cx + 120, y: this.cy }
    this.phase = 0
    this.timer = this.num('slamInterval', 2.2)
    this.stunned = 0
    this.health = 3
    this.pins = 0
    this.pinFill = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    this.timer -= ctx.dt
    if (this.stunned > 0) {
      this.stunned -= ctx.dt
      if (ctx.finger.isDown && dist(ctx.finger, this.rival) < 80) {
        this.pinFill += ctx.dt / 0.65
        if (this.pinFill >= 1) {
          this.pins += 1
          this.award(30, 'PIN!', this.rival.x, this.rival.y)
          this.particles.spawn(this.rival.x, this.rival.y, '#ffc07a', 24, 220)
          ctx.renderer.burst(this.rival.x, this.rival.y, '#ffd6a0')
          this.emit('chime')
          this.stunned = 0
          this.pinFill = 0
          this.rival = { x: this.cx + 120, y: this.cy }
          this.timer = this.num('slamInterval', 2.2)
        }
      } else this.pinFill = Math.max(0, this.pinFill - ctx.dt)
    } else if (this.timer <= 0) {
      this.phase = 1
      if (this.timer <= -0.45) {
        this.phase = 0
        if (dist(ctx.finger, this.rival) < 105) {
          this.health -= 1
          this.penalty(12, 'SLAMMED!')
          ctx.renderer.sparks(ctx.finger.x, ctx.finger.y, '#ff6b6b', 14)
          this.emit('hit')
        }
        this.stunned = this.num('stunWindow', 1.5)
        this.timer = this.num('slamInterval', 2.2)
      }
    } else {
      this.rival.x += (this.cx + 120 + Math.sin(ctx.time * 1.3) * 100 - this.rival.x) * ctx.dt * 1.6
      this.rival.y += (this.cy + Math.sin(ctx.time * 2.1) * 70 - this.rival.y) * ctx.dt * 1.6
    }
    this.progress = this.pins / this.num('pins', 3)
    this.message = `${this.pins} pins · ${this.health} stamina`
    if (this.pins >= this.num('pins', 3)) this.win('Champion of the arena!')
    if (this.health <= 0) this.lose('Pinned out!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    c.save()
    c.strokeStyle = 'rgba(255,171,94,0.22)'
    c.lineWidth = 3
    c.beginPath()
    c.ellipse(this.cx, this.cy + 60, Math.min(this.W * 0.34, 260), 80, 0, 0, TAU)
    c.stroke()
    c.restore()
    if (this.phase === 1) {
      glow(c, this.rival.x, this.rival.y, 150, 'rgba(255,80,80,0.4)', 0.8)
      circle(c, this.rival.x, this.rival.y, 105, 'rgba(255,90,90,0.65)', 'rgba(255,60,60,0.08)', 3)
    }
    c.save()
    c.translate(this.rival.x, this.rival.y)
    c.rotate(this.stunned > 0 ? 0.6 : -0.3)
    c.fillStyle = this.stunned > 0 ? '#ffe0a8' : '#a96033'
    c.shadowColor = '#000'
    c.shadowBlur = 18
    roundRect(c, -26, -62, 52, 118, 24)
    c.fill()
    circle(c, 0, -30, 26, 'rgba(255,255,255,0.25)', undefined, 1)
    c.restore()
    if (this.stunned > 0) {
      star(c, this.rival.x, this.rival.y - 78, 15, 5)
      c.fillStyle = '#ffd76b'
      c.fill()
      c.save()
      c.strokeStyle = '#8effc4'
      c.lineWidth = 5
      c.beginPath()
      c.arc(this.rival.x, this.rival.y, 80, -Math.PI / 2, -Math.PI / 2 + TAU * this.pinFill)
      c.stroke()
      c.restore()
    }
    this.particles.draw(c)
    label(c, 'DODGE THE RED SLAM · PIN WHEN STUNNED', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
    label(c, '♥'.repeat(Math.max(0, this.health)), this.cx, this.H - 28, 16, '#ff9a9a')
  }
}

// 9 ── Meteor Flick Defense ────────────────────────────────────────────────
export class MeteorFlickLevel extends LaidOutLevel {
  private rocks: Body[] = []
  private health = 5
  private spawnTimer = 0
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private particles!: ParticleField
  private defended = 0
  protected layout(): void {
    this.rocks = []
    this.health = 5
    this.spawnTimer = 0.2
    this.defended = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    const duration = this.num('duration', 20)
    this.spawnTimer -= ctx.dt
    if (this.spawnTimer <= 0 && this.rocks.length < 7) {
      const a = this.rng.range(0, TAU)
      const r = Math.min(this.W, this.H) * 0.46
      const speed = this.rng.range(85, 150)
      this.rocks.push(new Body(this.cx + Math.cos(a) * r, this.cy + Math.sin(a) * r, -Math.cos(a) * speed, -Math.sin(a) * speed, this.rng.range(13, 22)))
      this.spawnTimer = this.rng.range(0.45, 0.95)
    }
    if (this.flickEdge.update(ctx.finger) && ctx.finger.flickImpulse > 240) {
      ctx.renderer.flick(ctx.finger.x, ctx.finger.y, ctx.finger.flickAngle, this.config.accent)
      this.emit('flick')
      for (let i = this.rocks.length - 1; i >= 0; i -= 1) {
        const rock = this.rocks[i]
        const toRock = Math.atan2(rock.y - ctx.finger.y, rock.x - ctx.finger.x)
        const delta = Math.abs(Math.atan2(Math.sin(toRock - ctx.finger.flickAngle), Math.cos(toRock - ctx.finger.flickAngle)))
        if (dist(rock, ctx.finger) < 250 && delta < 0.85) {
          rock.vx = Math.cos(ctx.finger.flickAngle) * 420
          rock.vy = Math.sin(ctx.finger.flickAngle) * 420
          this.defended += 1
          this.award(12, 'DEFLECT', rock.x, rock.y)
          this.particles.spawn(rock.x, rock.y, '#ffc58b', 10, 170)
        }
      }
    }
    const coreR = this.num('coreRadius', 58)
    for (let i = this.rocks.length - 1; i >= 0; i -= 1) {
      const rock = this.rocks[i]
      rock.step(ctx.dt, 0, 0.03)
      if (dist(rock, { x: this.cx, y: this.cy }) < coreR + rock.r) {
        this.rocks.splice(i, 1)
        this.health -= 1
        this.penalty(14, 'IMPACT!')
        ctx.renderer.sparks(this.cx, this.cy, '#ff6b6b', 16)
        this.emit('hit')
      } else if (rock.x < -60 || rock.x > this.W + 60 || rock.y < -60 || rock.y > this.H + 60) {
        this.rocks.splice(i, 1)
      }
    }
    this.particles.update(ctx.dt)
    this.progress = Math.min(1, ctx.time / duration)
    this.message = `${Math.max(0, Math.ceil(duration - ctx.time))}s · core integrity ${this.health}/5`
    if (this.health <= 0) this.lose('The core shattered!')
    else if (ctx.time >= duration) this.win('Core defended!')
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const coreR = this.num('coreRadius', 58)
    glow(c, this.cx, this.cy, coreR * 2.4, 'rgba(120,210,255,0.35)', 0.9)
    circle(c, this.cx, this.cy, coreR, 'rgba(190,235,255,0.85)', 'rgba(120,200,255,0.12)', 3)
    whorl(c, this.cx, this.cy, coreR * 0.75, '#cfefff', 0.65)
    for (const rock of this.rocks) {
      glow(c, rock.x, rock.y, 38, 'rgba(255,130,80,0.4)', 0.7)
      polygon(c, Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * TAU
        const rr = rock.r * (0.75 + ((i * 37) % 10) / 20)
        return { x: rock.x + Math.cos(a) * rr, y: rock.y + Math.sin(a) * rr }
      }))
      c.fillStyle = '#8b5a4a'
      c.strokeStyle = '#ffb47f'
      c.lineWidth = 2
      c.fill()
      c.stroke()
    }
    this.particles.draw(c)
    label(c, 'FLICK ROCKS AWAY FROM THE CORE', this.cx, 42, 13, 'rgba(247,242,233,0.55)')
  }
}

// 10 ── The Iron Fist (BOSS) ───────────────────────────────────────────────
export class IronFistLevel extends LaidOutLevel {
  private phase = 0
  private armour = 0
  private vents: HoldRing[] = []
  private corePokes = 0
  private flickEdge = new Edge((f) => f.flickWindow > 0)
  private pokeEdge = new Edge((f) => f.isDown && f.holdMs < 230)
  private particles!: ParticleField
  protected layout(): void {
    this.phase = 0
    this.armour = 0
    this.vents = Array.from({ length: this.num('vents', 3) }, (_, i) => new HoldRing(
      this.cx + (i - 1) * 95, this.cy - 70, 30,
    ))
    this.corePokes = 0
    this.particles = new ParticleField(this.rng)
  }
  update(ctx: TickContext): void {
    if (!this.ensure(ctx)) return
    this.particles.update(ctx.dt)
    const fist = { x: this.cx, y: this.cy }
    if (this.phase === 0) {
      if (this.flickEdge.update(ctx.finger) && dist(ctx.finger, fist) < 210 && ctx.finger.flickImpulse > 260) {
        this.armour += 1
        this.award(22, 'CRACK!', ctx.finger.x, ctx.finger.y)
        ctx.renderer.flick(ctx.finger.x, ctx.finger.y, ctx.finger.flickAngle, '#ffcf8b')
        this.particles.spawn(ctx.finger.x, ctx.finger.y, '#ffd08b', 14, 200)
        this.emit('hit')
        if (this.armour >= this.num('armourHits', 4)) { this.phase = 1; this.message = 'Armour broken — vent the steam!' }
      }
    } else if (this.phase === 1) {
      let sealed = 0
      for (const v of this.vents) {
        if (v.done) { sealed += 1; continue }
        if (v.update(ctx.dt, ctx.finger, ctx.finger.isDown, 0.55)) {
          this.award(20, 'VENTED', v.x, v.y)
          this.emit('harmonic')
          this.particles.spawn(v.x, v.y, '#dff4ff', 18, 190)
        }
      }
      if (sealed >= this.vents.length) { this.phase = 2; this.message = 'Core exposed — poke it!' }
    } else {
      if (this.pokeEdge.update(ctx.finger) && dist(ctx.finger, fist) < 62) {
        this.corePokes += 1
        this.award(18, 'CORE HIT', fist.x, fist.y)
        ctx.renderer.burst(fist.x, fist.y, '#ffd39a')
        this.particles.spawn(fist.x, fist.y, '#ffd39a', 16, 220)
        this.emit('chime')
        if (this.corePokes >= this.num('corePokes', 6)) this.win('The Iron Fist falls!')
      }
    }
    this.progress = this.phase === 0
      ? this.armour / this.num('armourHits', 4) * 0.34
      : this.phase === 1
        ? 0.34 + this.vents.filter((v) => v.done).length / this.vents.length * 0.33
        : 0.67 + this.corePokes / this.num('corePokes', 6) * 0.33
  }
  draw(ctx: DrawContext): void {
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    const fist = { x: this.cx, y: this.cy }
    glow(c, fist.x, fist.y, 170, 'rgba(255,140,60,0.18)', 1)
    c.save()
    c.translate(fist.x, fist.y)
    c.rotate(Math.sin(ctx.time * 1.2) * 0.04)
    c.fillStyle = this.phase === 0 ? '#4b4640' : '#6b5a4b'
    c.strokeStyle = '#ffb26b'
    c.lineWidth = 3
    c.shadowColor = '#000'
    c.shadowBlur = 24
    roundRect(c, -95, -80, 190, 160, 34)
    c.fill()
    c.stroke()
    for (let i = 0; i < 4; i += 1) {
      roundRect(c, -78 + i * 42, -62, 34, 46, 9)
      c.fillStyle = this.phase === 0 ? (i < this.armour ? '#8b7f70' : '#3b3733') : '#594d43'
      c.fill()
      c.stroke()
    }
    c.restore()
    if (this.phase === 1) for (const v of this.vents) v.draw(c, '#a8e5ff')
    if (this.phase === 2) {
      const pulse = 1 + Math.sin(ctx.time * 6) * 0.12
      glow(c, fist.x, fist.y, 80, 'rgba(255,220,130,0.6)', 0.9)
      circle(c, fist.x, fist.y, 46 * pulse, '#ffe0a0', '#c15a1f', 4)
      whorl(c, fist.x, fist.y, 34, '#fff6d8', 0.9)
    }
    this.particles.draw(c)
    label(c, ['FLICK THE ARMOUR', 'HOLD THE STEAM VENTS', 'POKE THE EXPOSED CORE'][this.phase], this.cx, 42, 14, '#ffcf9a')
    label(c, `PHASE ${this.phase + 1} / 3`, this.cx, this.H - 28, 12, 'rgba(247,242,233,0.5)')
  }
}

export const thumbLevels = [
  FirstPokeLevel, WaxSealLevel, DominoFlickLevel, ScaleBalanceLevel, BubbleZenLevel,
  PinballLevel, HydraulicLevel, WrestlingLevel, MeteorFlickLevel, IronFistLevel,
]
