import type { FingerState, Point } from '../../types/game'

export const TAU = Math.PI * 2
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
export const angleDiff = (a: number, b: number): number => {
  let d = a - b
  while (d > Math.PI) d -= TAU
  while (d < -Math.PI) d += TAU
  return d
}
export const approach = (current: number, target: number, rate: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-rate * dt))

/** Deterministic PRNG so tests and replays behave identically. */
export class RNG {
  private seed: number
  constructor(seed = 1) { this.seed = seed >>> 0 }
  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0
    let t = this.seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(a: number, b: number): number { return a + this.next() * (b - a) }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)) }
  pick<T>(items: T[]): T { return items[Math.min(items.length - 1, Math.floor(this.next() * items.length))] }
  chance(p: number): boolean { return this.next() < p }
}

/** Rising-edge detector so handlers can react to raw finger frames. */
export class Edge {
  private prev = false
  constructor(private readonly selector: (f: FingerState) => boolean) {}
  update(f: FingerState): boolean {
    const current = this.selector(f)
    const fired = current && !this.prev
    this.prev = current
    return fired
  }
  reset(): void { this.prev = false }
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

export class ParticleField {
  items: Particle[] = []
  constructor(private rng: RNG) {}

  spawn(x: number, y: number, color: string, count = 8, speed = 130, size = 3): void {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng.range(0, TAU)
      const v = this.rng.range(speed * 0.3, speed)
      const life = this.rng.range(0.35, 0.9)
      this.items.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, size: this.rng.range(size * 0.6, size * 1.4), color })
    }
    if (this.items.length > 260) this.items.splice(0, this.items.length - 260)
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const p = this.items[i]
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= Math.max(0, 1 - dt * 1.8)
      p.vy *= Math.max(0, 1 - dt * 1.8)
      if (p.life <= 0) this.items.splice(i, 1)
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    for (const p of this.items) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  clear(): void { this.items = [] }
}

// ── Canvas drawing primitives ──────────────────────────────────────────────

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.5): void {
  if (!Number.isFinite(x) || !Number.isFinite(y) || r <= 0) return
  ctx.save()
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function circle(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, r: number,
  stroke: string, fill?: string, width = 2,
): void {
  ctx.beginPath()
  ctx.arc(x, y, Math.max(0.5, r), 0, TAU)
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke() }
}

export function label(
  ctx: CanvasRenderingContext2D,
  text: string, x: number, y: number,
  size = 14, color = '#f7f2e9', align: CanvasTextAlign = 'center', weight = '600',
): void {
  ctx.save()
  ctx.font = `${weight} ${size}px "DM Sans", "Segoe UI", system-ui, sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y)
  ctx.restore()
}

export function roundRect(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, points = 5, rotation = -Math.PI / 2): void {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i += 1) {
    const a = rotation + (i * Math.PI) / points
    const rad = i % 2 === 0 ? r : r * 0.44
    const px = x + Math.cos(a) * rad
    const py = y + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

export function polygon(ctx: CanvasRenderingContext2D, points: Point[], close = true): void {
  if (!points.length) return
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y)
  if (close) ctx.closePath()
}

export function guideLine(ctx: CanvasRenderingContext2D, a: Point, b: Point, color: string, width = 2, dash: number[] = []): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
  ctx.restore()
}

/** Soft fingerprint whorl used for seals and targets. */
export function whorl(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.6): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = 1.2
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath()
    ctx.arc(x, y, (r * ring) / 4, 0.2 * ring, TAU * (0.75 + ring * 0.03))
    ctx.stroke()
  }
  ctx.restore()
}

export interface TargetNode {
  x: number
  y: number
  r: number
  life: number
  maxLife: number
  alive: boolean
  phase: number
}

/** Generic fading / poking node field used by many thumb & middle levels. */
export class NodeField {
  nodes: TargetNode[] = []
  spawned = 0
  popped = 0

  constructor(private rng: RNG) {}

  spawn(w: number, h: number, life: number, margin = 90): TargetNode {
    const node: TargetNode = {
      x: this.rng.range(margin, Math.max(margin + 1, w - margin)),
      y: this.rng.range(margin + 40, Math.max(margin + 41, h - margin)),
      r: this.rng.range(20, 29),
      life,
      maxLife: life,
      alive: true,
      phase: this.rng.range(0, TAU),
    }
    this.nodes.push(node)
    this.spawned += 1
    return node
  }

  update(dt: number): void {
    for (const n of this.nodes) {
      n.life -= dt
      n.phase += dt * 2
      if (n.life <= 0) n.alive = false
    }
    this.nodes = this.nodes.filter((n) => n.alive)
  }

  poke(p: Point, radiusBonus = 0): TargetNode | null {
    for (let i = this.nodes.length - 1; i >= 0; i -= 1) {
      const n = this.nodes[i]
      if (n.alive && dist(p, n) <= n.r + radiusBonus) {
        n.alive = false
        this.nodes.splice(i, 1)
        this.popped += 1
        return n
      }
    }
    return null
  }

  draw(ctx: CanvasRenderingContext2D, accent: string): void {
    for (const n of this.nodes) {
      const pulse = 0.75 + Math.sin(n.phase) * 0.2
      glow(ctx, n.x, n.y, n.r * 2.6, accent, 0.28 * pulse)
      circle(ctx, n.x, n.y, n.r * pulse, accent, 'rgba(255,255,255,0.07)', 2)
      circle(ctx, n.x, n.y, n.r * 0.42, 'rgba(255,255,255,0.75)', accent, 2)
    }
  }
}

/** Hold-to-fill ring used by seals, vents, stabilizers. */
export class HoldRing {
  constructor(
    public x: number,
    public y: number,
    public r: number,
    public fill = 0,
    public done = false,
    public phase = 0,
  ) {}
  update(dt: number, p: Point, isDown: boolean, needed: number): boolean {
    this.phase += dt * 2
    if (this.done) return false
    const inside = dist(p, this) <= this.r
    if (inside && isDown) this.fill = clamp(this.fill + dt / needed, 0, 1)
    else this.fill = Math.max(0, this.fill - dt * 0.5)
    if (this.fill >= 1) { this.done = true; return true }
    return false
  }
  draw(ctx: CanvasRenderingContext2D, accent: string): void {
    glow(ctx, this.x, this.y, this.r * 2, accent, this.done ? 0.4 : 0.2)
    circle(ctx, this.x, this.y, this.r, this.done ? '#8effc4' : accent, 'rgba(255,255,255,0.04)', 2)
    if (!this.done) {
      ctx.save()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(this.x, this.y, this.r - 7, -Math.PI / 2, -Math.PI / 2 + TAU * this.fill)
      ctx.stroke()
      ctx.restore()
    } else {
      star(ctx, this.x, this.y, this.r * 0.5, 5)
      ctx.fillStyle = '#8effc4'
      ctx.fill()
    }
  }
}

/** Small orb with gravity/bounce used by juggling & pinball mechanics. */
export class Body {
  constructor(
    public x: number, public y: number,
    public vx = 0, public vy = 0,
    public r = 14, public alive = true,
  ) {}
  step(dt: number, gravity = 0, damping = 0): void {
    this.vy += gravity * dt
    this.x += this.vx * dt
    this.y += this.vy * dt
    if (damping) {
      this.vx *= Math.max(0, 1 - damping * dt)
      this.vy *= Math.max(0, 1 - damping * dt)
    }
  }
  bounce(box: { left: number; right: number; top: number; bottom: number }, restitution = 0.82): void {
    if (this.x - this.r < box.left) { this.x = box.left + this.r; this.vx = Math.abs(this.vx) * restitution }
    if (this.x + this.r > box.right) { this.x = box.right - this.r; this.vx = -Math.abs(this.vx) * restitution }
    if (this.y - this.r < box.top) { this.y = box.top + this.r; this.vy = Math.abs(this.vy) * restitution }
    if (this.y + this.r > box.bottom) { this.y = box.bottom - this.r; this.vy = -Math.abs(this.vy) * restitution }
  }
}
