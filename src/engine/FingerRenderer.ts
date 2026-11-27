import type { FingerState, Point, SkinDef } from '../types/game'

type EffectKind = 'whorl' | 'spark' | 'cone' | 'arc' | 'ring'

interface Effect {
  kind: EffectKind
  x: number
  y: number
  age: number
  life: number
  size: number
  angle: number
  color: string
  count?: number
}

const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/**
 * Procedural HiDPI Canvas 2D renderer for the living, articulated finger.
 * It draws three bending phalanges, expressive nail, contact effects and
 * gesture ribbons. No sprites, no images — every pixel is generated.
 */
export class FingerRenderer {
  private effects: Effect[] = []
  private lean = 0
  private squash = 0

  poke(x: number, y: number, color = '#ffd9be'): void {
    this.effects.push({ kind: 'whorl', x, y, age: 0, life: 0.62, size: 52, angle: 0, color })
    this.trim()
  }

  hold(x: number, y: number, color = '#ffd9be'): void {
    this.effects.push({ kind: 'ring', x, y, age: 0, life: 0.5, size: 38, angle: 0, color })
    this.trim()
  }

  sparks(x: number, y: number, color = '#fff0a8', count = 9): void {
    this.effects.push({ kind: 'spark', x, y, age: 0, life: 0.4, size: 28, angle: 0, color, count })
    this.trim()
  }

  flick(x: number, y: number, angle: number, color = '#ffb36b'): void {
    this.effects.push({ kind: 'cone', x, y, age: 0, life: 0.42, size: 86, angle, color })
    this.trim()
  }

  arc(x: number, y: number, color = '#8effc4'): void {
    this.effects.push({ kind: 'arc', x, y, age: 0, life: 0.62, size: 58, angle: 0, color })
    this.trim()
  }

  burst(x: number, y: number, color = '#ffffff'): void {
    this.sparks(x, y, color, 18)
    this.effects.push({ kind: 'ring', x, y, age: 0, life: 0.7, size: 90, angle: 0, color })
    this.trim()
  }

  private trim(): void {
    if (this.effects.length > 90) this.effects.splice(0, this.effects.length - 90)
  }

  clear(): void {
    this.effects = []
  }

  update(dt: number, finger: FingerState): void {
    const d = clamp(dt, 0, 0.05)
    for (let i = this.effects.length - 1; i >= 0; i -= 1) {
      const e = this.effects[i]
      e.age += d
      if (e.age >= e.life) this.effects.splice(i, 1)
    }
    const targetLean = clamp(finger.vx / 1900, -0.5, 0.5)
    this.lean += (targetLean - this.lean) * Math.min(1, d * 9)
    const targetSquash = finger.isDown ? 1 : 0
    this.squash += (targetSquash - this.squash) * Math.min(1, d * 13)
  }

  /** Draws all tactile contact effects. Call before drawFinger. */
  drawEffects(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    for (const e of this.effects) {
      const t = clamp(e.age / e.life, 0, 1)
      const fade = 1 - t
      ctx.globalAlpha = fade
      ctx.strokeStyle = e.color
      ctx.fillStyle = e.color
      ctx.lineWidth = 2.2
      ctx.shadowColor = e.color
      ctx.shadowBlur = 12 * fade

      if (e.kind === 'whorl' || e.kind === 'ring') {
        const r = e.size * (0.16 + t * 0.9)
        ctx.beginPath()
        ctx.arc(e.x, e.y, r, 0, TAU)
        ctx.stroke()
        if (e.kind === 'whorl') {
          ctx.globalAlpha = fade * 0.55
          ctx.lineWidth = 1.4
          ctx.beginPath()
          for (let a = 0; a < TAU * 1.75; a += 0.16) {
            const rr = (r * 0.74 * a) / (TAU * 1.75)
            const px = e.x + Math.cos(a + t * 1.6) * rr
            const py = e.y + Math.sin(a + t * 1.6) * rr
            if (a === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.stroke()
        }
      } else if (e.kind === 'spark') {
        const n = e.count ?? 9
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * TAU + e.age * 2
          const r0 = e.size * (0.2 + t * 0.5)
          const r1 = r0 + e.size * 0.42 * (1 - t)
          ctx.beginPath()
          ctx.moveTo(e.x + Math.cos(a) * r0, e.y + Math.sin(a) * r0)
          ctx.lineTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1)
          ctx.stroke()
        }
      } else if (e.kind === 'cone') {
        const spread = 0.5
        const r = e.size * (0.2 + t)
        ctx.globalAlpha = fade * 0.7
        ctx.beginPath()
        ctx.moveTo(e.x, e.y)
        ctx.arc(e.x, e.y, r, e.angle - spread, e.angle + spread)
        ctx.closePath()
        ctx.fillStyle = e.color
        ctx.globalAlpha = fade * 0.14
        ctx.fill()
        ctx.globalAlpha = fade
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.arc(e.x, e.y, r, e.angle - spread, e.angle + spread)
        ctx.stroke()
      } else if (e.kind === 'arc') {
        const r = e.size * (0.5 + t * 0.8)
        ctx.beginPath()
        ctx.arc(e.x, e.y, r, e.age * 3.2, e.age * 3.2 + Math.PI * 1.35)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(e.x, e.y, r * 0.7, -e.age * 2.6, -e.age * 2.6 + Math.PI)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  /** Draws the articulated finger itself, tip at the pointer position. */
  drawFinger(ctx: CanvasRenderingContext2D, finger: FingerState, skin: SkinDef, accent: string, scale = 1): void {
    const s = finger
    const squash = this.squash
    const press = s.isDown ? 1 : 0
    const speedLean = clamp(s.vx / 2400, -0.34, 0.34) + this.lean * 0.22
    const baseAngle = -Math.PI / 2 + speedLean + clamp(s.vy / 4200, -0.16, 0.16)
    const dir = { x: Math.cos(baseAngle), y: Math.sin(baseAngle) }
    const perp = { x: -dir.y, y: dir.x }
    const bend = clamp(0.08 + s.speed / 5200 + press * 0.17, 0, 0.42)

    const l1 = 40 * scale * (1 - squash * 0.09)
    const l2 = 45 * scale * (1 - squash * 0.07)
    const l3 = 51 * scale * (1 - squash * 0.05)

    const tip = { x: s.x, y: s.y }
    const joint1 = {
      x: tip.x - dir.x * l1 + perp.x * l1 * bend * 0.35,
      y: tip.y - dir.y * l1 + perp.y * l1 * bend * 0.35,
    }
    const joint2 = {
      x: joint1.x - dir.x * l2 + perp.x * l2 * bend * 0.95,
      y: joint1.y - dir.y * l2 + perp.y * l2 * bend * 0.95,
    }
    const wrist = {
      x: joint2.x - dir.x * l3 + perp.x * l3 * bend * 1.35,
      y: joint2.y - dir.y * l3 + perp.y * l3 * bend * 1.35,
    }

    ctx.save()

    // Gesture ribbon trail beneath the body.
    if (s.tracePoints.length > 2) {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.shadowColor = skin.trail
      ctx.shadowBlur = 16
      const pts = s.tracePoints
      for (let pass = 0; pass < 2; pass += 1) {
        ctx.beginPath()
        ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y)
        const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, tip.x, tip.y)
        grad.addColorStop(0, 'rgba(255,255,255,0)')
        grad.addColorStop(pass === 0 ? 0.55 : 1, skin.trail)
        ctx.strokeStyle = grad
        ctx.globalAlpha = pass === 0 ? 0.19 : 0.55
        ctx.lineWidth = pass === 0 ? 22 : 5 + clamp(s.speed / 340, 0, 8)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Contact glow under the tip.
    const contact = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 42 * scale)
    contact.addColorStop(0, press ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.15)')
    contact.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = contact
    ctx.beginPath()
    ctx.arc(tip.x, tip.y, 42 * scale, 0, TAU)
    ctx.fill()

    // Knuckle shadows first, so phalanges sit on top.
    const shadowAlpha = 0.22 + press * 0.26
    for (const joint of [joint1, joint2, wrist]) {
      ctx.save()
      ctx.globalAlpha = shadowAlpha
      ctx.fillStyle = skin.knuckle
      ctx.shadowColor = '#000'
      ctx.shadowBlur = 12 + press * 8
      ctx.beginPath()
      ctx.ellipse(joint.x + 3, joint.y + 5, 25 * scale, 20 * scale, baseAngle, 0, TAU)
      ctx.fill()
      ctx.restore()
    }

    const widths = [23, 29, 34].map((w) => w * scale * (1 + squash * 0.13))
    const segments: Array<[Point, Point, number]> = [
      [tip, joint1, widths[0]],
      [joint1, joint2, widths[1]],
      [joint2, wrist, widths[2]],
    ]

    segments.forEach(([a, b, width], i) => {
      const grad = ctx.createLinearGradient(a.x - perp.x * width, a.y - perp.y * width, b.x + perp.x * width, b.y + perp.y * width)
      grad.addColorStop(0, skin.base[0])
      grad.addColorStop(1, skin.base[1])
      ctx.save()
      ctx.lineCap = 'round'
      ctx.strokeStyle = grad
      ctx.lineWidth = width
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()

      // Top-lit ridge
      ctx.shadowBlur = 0
      ctx.globalAlpha = 0.35
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = width * 0.24
      ctx.beginPath()
      ctx.moveTo(a.x - perp.x * width * 0.24, a.y - perp.y * width * 0.24)
      ctx.lineTo(b.x - perp.x * width * 0.22, b.y - perp.y * width * 0.22)
      ctx.stroke()
      ctx.restore()

      this.drawDetail(ctx, a, b, width, perp, skin, i)
    })

    // Joint creases.
    ctx.save()
    ctx.strokeStyle = skin.knuckle
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    for (const joint of [joint1, joint2]) {
      ctx.beginPath()
      ctx.moveTo(joint.x - perp.x * 10 * scale, joint.y - perp.y * 10 * scale)
      ctx.lineTo(joint.x + perp.x * 10 * scale, joint.y + perp.y * 10 * scale)
      ctx.stroke()
    }
    ctx.restore()

    // Expressive fingernail with specular highlight.
    ctx.save()
    ctx.translate(tip.x, tip.y)
    ctx.rotate(baseAngle + Math.PI / 2)
    const nailGrad = ctx.createLinearGradient(0, -12 * scale, 0, 12 * scale)
    nailGrad.addColorStop(0, skin.nail[0])
    nailGrad.addColorStop(1, skin.nail[1])
    ctx.fillStyle = nailGrad
    ctx.shadowColor = 'rgba(0,0,0,0.3)'
    ctx.shadowBlur = 6
    ctx.beginPath()
    ctx.ellipse(0, -7 * scale, 9.2 * scale, 12 * scale, 0, 0, TAU)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 0.85
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.beginPath()
    ctx.ellipse(-2.6 * scale, -11 * scale, 3 * scale, 5 * scale, -0.5, 0, TAU)
    ctx.fill()
    ctx.restore()

    // Press halo — a fingerprint seal appearing under the tip.
    if (press > 0.05) {
      ctx.save()
      ctx.globalAlpha = press * 0.5
      ctx.strokeStyle = accent
      ctx.lineWidth = 1.5
      ctx.shadowColor = accent
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(tip.x, tip.y, 27 + Math.sin(s.holdMs * 0.02) * 3, 0, TAU)
      ctx.stroke()
      ctx.restore()
    }

    ctx.restore()
  }

  private drawDetail(
    ctx: CanvasRenderingContext2D,
    a: Point,
    b: Point,
    width: number,
    perp: Point,
    skin: SkinDef,
    index: number,
  ): void {
    if (skin.detail === 'porcelain' || skin.detail === 'freckles') {
      ctx.save()
      ctx.globalAlpha = 0.25
      ctx.fillStyle = '#a26452'
      for (let i = 0; i < 3; i += 1) {
        const t = 0.35 + i * 0.2
        const x = a.x + (b.x - a.x) * t - perp.x * width * 0.25
        const y = a.y + (b.y - a.y) * t - perp.y * width * 0.25
        ctx.beginPath()
        ctx.arc(x, y, 1.3, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    } else if (skin.detail === 'circuit') {
      ctx.save()
      ctx.strokeStyle = '#c79bff'
      ctx.globalAlpha = 0.65
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(a.x + perp.x * width * 0.2, a.y + perp.y * width * 0.2)
      ctx.lineTo(b.x + perp.x * width * 0.2, b.y + perp.y * width * 0.2)
      ctx.stroke()
      ctx.restore()
    } else if (skin.detail === 'filigree') {
      ctx.save()
      ctx.strokeStyle = '#fff2b8'
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(a.x - perp.x * width * 0.3, a.y - perp.y * width * 0.3)
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2, b.x + perp.x * width * 0.3, b.y + perp.y * width * 0.3)
      ctx.stroke()
      ctx.restore()
    } else if (skin.detail === 'hatch') {
      ctx.save()
      ctx.strokeStyle = '#2b2b30'
      ctx.globalAlpha = 0.22
      ctx.lineWidth = 0.8
      for (let i = 1; i < 4; i += 1) {
        const t = i / 4
        const cx = a.x + (b.x - a.x) * t
        const cy = a.y + (b.y - a.y) * t
        ctx.beginPath()
        ctx.moveTo(cx - perp.x * width * 0.4, cy - perp.y * width * 0.4)
        ctx.lineTo(cx + perp.x * width * 0.4, cy + perp.y * width * 0.4)
        ctx.stroke()
      }
      ctx.restore()
    } else if (skin.detail === 'sparkle') {
      ctx.save()
      ctx.fillStyle = '#fff'
      ctx.globalAlpha = 0.8
      const t = 0.45
      const x = a.x + (b.x - a.x) * t - perp.x * width * 0.3
      const y = a.y + (b.y - a.y) * t - perp.y * width * 0.3
      ctx.beginPath()
      ctx.arc(x, y, 1.8, 0, TAU)
      ctx.fill()
      ctx.restore()
    } else if (skin.detail === 'panel') {
      ctx.save()
      ctx.strokeStyle = '#b9f4ff'
      ctx.globalAlpha = 0.45
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(a.x - perp.x * width * 0.42, a.y - perp.y * width * 0.42)
      ctx.lineTo(b.x - perp.x * width * 0.42, b.y - perp.y * width * 0.42)
      ctx.stroke()
      ctx.restore()
    } else if (skin.detail === 'facet') {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(a.x - perp.x * width * 0.45, a.y - perp.y * width * 0.45)
      ctx.lineTo(a.x + perp.x * width * 0.2, a.y + perp.y * width * 0.2)
      ctx.lineTo(b.x - perp.x * width * 0.2, b.y - perp.y * width * 0.2)
      ctx.stroke()
      ctx.restore()
    } else if (skin.detail === 'stars') {
      ctx.save()
      ctx.fillStyle = '#ffeab0'
      ctx.globalAlpha = 0.9
      for (let i = 0; i < 3; i += 1) {
        const t = 0.3 + i * 0.22
        const x = a.x + (b.x - a.x) * t - perp.x * width * 0.2
        const y = a.y + (b.y - a.y) * t - perp.y * width * 0.2
        ctx.beginPath()
        ctx.arc(x, y, 1 + (i === index % 3 ? 0.8 : 0), 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }
  }
}

export const fingerRenderer = new FingerRenderer()
