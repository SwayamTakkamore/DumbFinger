import { TOOL_LABELS } from '../data/tools'
import type { FingerState, SkinDef, ToolKind } from '../types/game'
import { clamp, lerp, TAU } from './levels/kit'

/**
 * Draws whatever the player is currently holding at the pointer.
 * The Hero Finger lives in the stage; this cursor is only the active tool.
 */
export class ToolCursorRenderer {
  tool: ToolKind = 'hand'
  private lean = 0
  private press = 1
  private bob = 0

  setTool(tool: ToolKind): void {
    this.tool = tool
  }

  update(dt: number, finger: FingerState): void {
    const step = clamp(dt, 0, 0.05)
    const targetLean = clamp(finger.vx / 950 - finger.vy / 2400, -0.5, 0.5)
    this.lean = lerp(this.lean, targetLean, 1 - Math.exp(-12 * step))
    this.press = lerp(this.press, finger.isDown ? 0.86 : 1, 1 - Math.exp(-18 * step))
    this.bob += step * (finger.isDown ? 2 : 5)
  }

  draw(
    ctx: CanvasRenderingContext2D,
    finger: FingerState,
    skin: SkinDef,
    accent = '#ffe8a3',
    tool: ToolKind = this.tool,
  ): void {
    if (!Number.isFinite(finger.x) || !Number.isFinite(finger.y)) return
    ctx.save()
    ctx.globalAlpha = finger.isDown ? 0.8 : 0.55
    ctx.strokeStyle = accent
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(finger.x, finger.y, (finger.isDown ? 17 : 22) + Math.sin(this.bob) * 1.5, 0, TAU)
    ctx.stroke()
    ctx.restore()

    const speed = Math.hypot(finger.vx, finger.vy)
    const angle = speed > 55 ? Math.atan2(finger.vy, finger.vx) + Math.PI / 2 : -0.16
    ctx.save()
    ctx.translate(finger.x, finger.y)
    ctx.rotate(angle + this.lean * 0.35)
    ctx.scale(this.press, this.press)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    this.drawGrip(ctx, skin, accent)
    switch (tool) {
      case 'clipper': this.drawClipper(ctx); break
      case 'file': this.drawFile(ctx); break
      case 'brush': this.drawBrush(ctx, accent); break
      case 'tweezers': this.drawTweezers(ctx); break
      case 'scalpel': this.drawScalpel(ctx); break
      case 'hammer': this.drawHammer(ctx); break
      case 'freeze': this.drawFreeze(ctx); break
      case 'zap': this.drawZap(ctx); break
      case 'needle': this.drawNeedle(ctx); break
      case 'stethoscope': this.drawStethoscope(ctx); break
      case 'spray': this.drawSpray(ctx); break
      case 'drill': this.drawDrill(ctx); break
      case 'moss': this.drawMoss(ctx); break
      case 'ring': this.drawRing(ctx); break
      case 'googly': this.drawGoogly(ctx); break
      case 'mustache': this.drawMustache(ctx); break
      case 'crown': this.drawCrown(ctx); break
      case 'gold': this.drawGold(ctx); break
      case 'muscle': this.drawMuscle(ctx); break
      case 'wand': this.drawWand(ctx, accent); break
      case 'belt': this.drawBelt(ctx, accent); break
      case 'hand':
      default: this.drawHand(ctx, skin); break
    }
    ctx.restore()

    ctx.save()
    ctx.globalAlpha = 0.9
    ctx.fillStyle = '#7e7d86'
    ctx.font = '500 9px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(TOOL_LABELS[tool], finger.x, finger.y + 40)
    ctx.restore()
  }

  private drawGrip(ctx: CanvasRenderingContext2D, skin: SkinDef, accent: string): void {
    ctx.save()
    ctx.globalAlpha = 0.62
    ctx.fillStyle = skin.base[0]
    ctx.strokeStyle = skin.knuckle
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-12, 28)
    ctx.quadraticCurveTo(-19, 48, -8, 58)
    ctx.lineTo(10, 58)
    ctx.quadraticCurveTo(20, 45, 12, 28)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-9, 27)
    ctx.lineTo(-12, 52)
    ctx.moveTo(8, 27)
    ctx.lineTo(11, 52)
    ctx.stroke()
    ctx.restore()
  }

  private drawHand(ctx: CanvasRenderingContext2D, skin: SkinDef): void {
    ctx.fillStyle = skin.base[0]
    ctx.strokeStyle = skin.knuckle
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.bezierCurveTo(8, -4, 10, 9, 7, 19)
    ctx.quadraticCurveTo(13, 20, 16, 30)
    ctx.lineTo(-16, 30)
    ctx.quadraticCurveTo(-13, 20, -7, 19)
    ctx.bezierCurveTo(-10, 9, -8, -4, 0, -6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = skin.nail[0]
    ctx.beginPath()
    ctx.ellipse(0, -4, 6, 8, 0, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = skin.detail
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-5, 12)
    ctx.lineTo(5, 12)
    ctx.stroke()
  }

  private drawClipper(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#d8e4f2'
    ctx.fillStyle = '#f4f9ff'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-2, 18)
    ctx.lineTo(-14, -7)
    ctx.moveTo(2, 18)
    ctx.lineTo(14, -7)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 19, 5, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = '#b9d1ea'
    ctx.beginPath()
    ctx.moveTo(-14, -7)
    ctx.quadraticCurveTo(-9, -15, -2, -16)
    ctx.lineTo(-4, -8)
    ctx.closePath()
    ctx.moveTo(14, -7)
    ctx.quadraticCurveTo(9, -15, 2, -16)
    ctx.lineTo(4, -8)
    ctx.closePath()
    ctx.fill()
  }

  private drawFile(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#c9d3df'
    ctx.strokeStyle = '#7c8ea3'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-7, 40)
    ctx.lineTo(-5, -13)
    ctx.lineTo(5, -13)
    ctx.lineTo(7, 40)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#66788c'
    ctx.lineWidth = 1
    for (let y = -8; y < 32; y += 5) {
      ctx.beginPath()
      ctx.moveTo(-4, y)
      ctx.lineTo(4, y + 2)
      ctx.stroke()
    }
  }

  private drawBrush(ctx: CanvasRenderingContext2D, accent: string): void {
    ctx.fillStyle = '#6b4b32'
    ctx.strokeStyle = '#3c2a1b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-5, 42)
    ctx.lineTo(-4, 6)
    ctx.lineTo(4, 6)
    ctx.lineTo(5, 42)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#b6c4d2'
    ctx.fillRect(-7, -4, 14, 12)
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    for (let i = -6; i <= 6; i += 3) {
      ctx.beginPath()
      ctx.moveTo(i, -4)
      ctx.lineTo(i * 1.15, -14)
      ctx.stroke()
    }
  }

  private drawTweezers(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#dbe6f0'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(-10, 36)
    ctx.quadraticCurveTo(-7, 12, -2, -12)
    ctx.moveTo(10, 36)
    ctx.quadraticCurveTo(7, 12, 2, -12)
    ctx.stroke()
    ctx.fillStyle = '#9fb3c8'
    ctx.beginPath()
    ctx.arc(0, 36, 5, 0, TAU)
    ctx.fill()
  }

  private drawScalpel(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#596a7b'
    ctx.fillRect(-4, 2, 8, 38)
    ctx.fillStyle = '#eaf4ff'
    ctx.strokeStyle = '#8fa7bd'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-5, 3)
    ctx.lineTo(-3, -17)
    ctx.lineTo(5, -10)
    ctx.lineTo(4, 3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  private drawHammer(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#9a6a3e'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, 42)
    ctx.lineTo(0, -1)
    ctx.stroke()
    ctx.fillStyle = '#aebccc'
    ctx.strokeStyle = '#6f7f91'
    ctx.lineWidth = 2
    this.path(ctx, [
      [-18, -12], [-18, 0], [-6, 0], [-6, -5], [6, -5], [6, 0], [18, 0], [18, -12], [6, -12], [6, -7], [-6, -7], [-6, -12],
    ])
    ctx.fill()
    ctx.stroke()
  }

  private drawFreeze(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#b8f3ff'
    ctx.lineWidth = 2.4
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      const x = Math.cos(a) * 17
      const y = Math.sin(a) * 17
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(x, y)
      ctx.moveTo(x * 0.65, y * 0.65)
      ctx.lineTo(x * 0.72 - y * 0.18, y * 0.72 + x * 0.18)
      ctx.moveTo(x * 0.65, y * 0.65)
      ctx.lineTo(x * 0.72 + y * 0.18, y * 0.72 - x * 0.18)
      ctx.stroke()
    }
    ctx.fillStyle = '#e6fbff'
    ctx.beginPath()
    ctx.arc(0, 0, 4, 0, TAU)
    ctx.fill()
  }

  private drawZap(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#ffe66d'
    ctx.strokeStyle = '#f2a83b'
    ctx.lineWidth = 2
    this.path(ctx, [[4, 12], [-9, -3], [-1, -3], [-5, -17], [10, 2], [2, 2]])
    ctx.fill()
    ctx.stroke()
  }

  private drawNeedle(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#e7f0fb'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 24)
    ctx.lineTo(0, -18)
    ctx.stroke()
    ctx.strokeStyle = '#e8657f'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, 20)
    ctx.bezierCurveTo(14, 16, 15, 33, 3, 34)
    ctx.stroke()
    ctx.fillStyle = '#9fb1c4'
    ctx.beginPath()
    ctx.ellipse(0, 21, 3, 6, 0, 0, TAU)
    ctx.fill()
  }

  private drawStethoscope(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#5e7185'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-10, -10)
    ctx.lineTo(-10, 9)
    ctx.quadraticCurveTo(-10, 24, 0, 24)
    ctx.quadraticCurveTo(10, 24, 10, 9)
    ctx.lineTo(10, -10)
    ctx.stroke()
    ctx.fillStyle = '#d8e7f5'
    ctx.beginPath()
    ctx.arc(-10, -12, 4, 0, TAU)
    ctx.arc(10, -12, 4, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, -2, 6, 0, TAU)
    ctx.fill()
  }

  private drawSpray(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#81d8f0'
    ctx.strokeStyle = '#3d91a9'
    ctx.lineWidth = 2
    this.path(ctx, [[-10, 38], [-10, 8], [-4, 2], [-4, -10], [4, -10], [4, 2], [10, 8], [10, 38]])
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#eefaff'
    ctx.fillRect(-11, 14, 22, 8)
    ctx.strokeStyle = '#bff2ff'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(-12 - i * 3, -14 - i * 4, 1.8, 0, TAU)
      ctx.stroke()
    }
  }

  private drawDrill(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#f0a23c'
    ctx.strokeStyle = '#9b5c18'
    ctx.lineWidth = 2
    this.path(ctx, [[-10, 40], [-10, 8], [-6, 2], [6, 2], [10, 8], [10, 40]])
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#d7e2ed'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 2)
    ctx.lineTo(0, -18)
    ctx.stroke()
    ctx.lineWidth = 1.2
    for (let y = 0; y > -16; y -= 4) {
      ctx.beginPath()
      ctx.moveTo(-3, y)
      ctx.lineTo(3, y - 2)
      ctx.stroke()
    }
  }

  private drawMoss(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#84d66d'
    ctx.strokeStyle = '#397b36'
    ctx.lineWidth = 1.5
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath()
      ctx.ellipse(i * 5, -4 - Math.abs(i) * 3, 4, 8, i * 0.3, 0, TAU)
      ctx.fill()
      ctx.stroke()
    }
    ctx.strokeStyle = '#5ba347'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 40)
    ctx.lineTo(0, 4)
    ctx.stroke()
  }

  private drawRing(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#ffd76b'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0, 4, 12, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = '#8ff0ff'
    ctx.beginPath()
    ctx.moveTo(0, -14)
    ctx.lineTo(5, -7)
    ctx.lineTo(0, 0)
    ctx.lineTo(-5, -7)
    ctx.closePath()
    ctx.fill()
  }

  private drawGoogly(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#9a7a55'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 38)
    ctx.lineTo(0, 5)
    ctx.stroke()
    ctx.fillStyle = '#fffdf4'
    ctx.strokeStyle = '#5d6b7a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -4, 13, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#20293a'
    ctx.beginPath()
    ctx.arc(3, -5, 5, 0, TAU)
    ctx.fill()
  }

  private drawMustache(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#3a2a22'
    ctx.strokeStyle = '#1f1713'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-8, -12, -20, -8, -19, 1)
    ctx.bezierCurveTo(-18, 8, -9, 8, 0, 0)
    ctx.bezierCurveTo(9, 8, 18, 8, 19, 1)
    ctx.bezierCurveTo(20, -8, 8, -12, 0, 0)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#8a6a4d'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 38)
    ctx.lineTo(0, 6)
    ctx.stroke()
  }

  private drawCrown(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#ffcf59'
    ctx.strokeStyle = '#ad751c'
    ctx.lineWidth = 2
    this.path(ctx, [[-18, 8], [-14, -13], [-6, -3], [0, -17], [6, -3], [14, -13], [18, 8]])
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ff7aa2'
    ctx.beginPath()
    ctx.arc(0, 2, 3, 0, TAU)
    ctx.fill()
  }

  private drawGold(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#f6c445'
    ctx.strokeStyle = '#a97017'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -2, 13, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff0a8'
    ctx.font = 'bold 13px ui-sans-serif, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('★', 0, -2)
    ctx.strokeStyle = '#b98a2d'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, 42)
    ctx.lineTo(0, 10)
    ctx.stroke()
  }

  private drawMuscle(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = '#b8c6d4'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(-15, -2)
    ctx.lineTo(15, -2)
    ctx.moveTo(-11, -10)
    ctx.lineTo(-11, 6)
    ctx.moveTo(11, -10)
    ctx.lineTo(11, 6)
    ctx.stroke()
    ctx.strokeStyle = '#6d7d8e'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 6)
    ctx.lineTo(0, 40)
    ctx.stroke()
  }

  private drawWand(ctx: CanvasRenderingContext2D, accent: string): void {
    ctx.strokeStyle = '#6c4ca0'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, 42)
    ctx.lineTo(0, -9)
    ctx.stroke()
    ctx.fillStyle = accent
    ctx.strokeStyle = '#fff4c8'
    ctx.lineWidth = 1.5
    this.path(ctx, [[0, -24], [4, -14], [14, -12], [6, -5], [8, 5], [0, -1], [-8, 5], [-6, -5], [-14, -12], [-4, -14]])
    ctx.fill()
    ctx.stroke()
  }

  private drawBelt(ctx: CanvasRenderingContext2D, accent: string): void {
    ctx.fillStyle = '#26304a'
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    this.path(ctx, [[-21, 4], [-21, -8], [21, -8], [21, 4]])
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = accent
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath()
      ctx.arc(i * 12, -2, 4, 0, TAU)
      ctx.fill()
    }
    ctx.strokeStyle = '#9ba9c9'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 6)
    ctx.lineTo(0, 40)
    ctx.stroke()
  }

  private path(ctx: CanvasRenderingContext2D, points: Array<[number, number]>): void {
    ctx.beginPath()
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    ctx.closePath()
  }
}

export const toolCursorRenderer = new ToolCursorRenderer()
