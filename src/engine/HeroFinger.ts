import { sound } from '../audio/soundEngine'
import heroFingerSrc from '../assets/hero-finger.png'
import type { FingerState, Point, SkinDef, ToolKind } from '../types/game'

export type HeroZone = 'nail' | 'cuticle' | 'tip' | 'pad' | 'joint' | 'knuckle' | 'shaft' | 'base'

export interface HeroHit {
  zone: HeroZone
  point: Point
  distance: number
}

export interface HeroGeometry {
  root: Point
  joints: Point[]
  tip: Point
  nail: Point
  cuticle: Point
  pad: Point
  dir: Point
  perp: Point
  dirAngle: number
  scale: number
}

type ParticleKind = 'shard' | 'spark' | 'bubble' | 'snow' | 'leaf'

interface HeroParticle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  age: number
  life: number
  size: number
  color: string
}

interface HeroEmote {
  text: string
  x: number
  y: number
  age: number
  life: number
  color: string
}

interface SurfaceSpot {
  x: number
  y: number
  r: number
  phase: number
}

interface RingMark {
  joint: 0 | 1
  color: string
  phase: number
}

const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const point = (x: number, y: number): Point => ({ x, y })

interface SkinTint {
  color: string
  alpha: number
  filter?: string
}

/** Subtle, alpha-preserving wardrobe hues layered over the photographic cutout. */
const SKIN_TINTS: Record<string, SkinTint> = {
  'obsidian-neon': { color: '#2b1d50', alpha: 0.76, filter: 'grayscale(0.35) contrast(1.2)' },
  'midas-gold': { color: '#f4c04a', alpha: 0.58 },
  'ink-sketch': { color: '#eee9dd', alpha: 0.2, filter: 'grayscale(1) contrast(1.7) brightness(1.06)' },
  'bubblegum-pop': { color: '#ff86bd', alpha: 0.46 },
  'cyber-phalanx': { color: '#78a9c4', alpha: 0.54, filter: 'grayscale(0.45) contrast(1.22)' },
  'crystal-glass': { color: '#bfeeff', alpha: 0.42, filter: 'saturate(0.72) brightness(1.1)' },
  'astral-cosmic': { color: '#7449da', alpha: 0.58, filter: 'saturate(0.7)' },
}

let heroSprite: HTMLImageElement | null = null
const tintedSprites = new Map<string, CanvasImageSource>()

/** Lazily request the photo only where a DOM Image exists (Node/Vitest falls back). */
function spriteImage(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null
  if (!heroSprite) {
    const img = new Image()
    img.onload = () => tintedSprites.clear()
    img.src = heroFingerSrc
    heroSprite = img
  }
  return heroSprite.complete && heroSprite.naturalWidth > 0 ? heroSprite : null
}

/** Keeps the photograph's alpha cutout while recolouring it for a wardrobe skin. */
function spriteForSkin(img: HTMLImageElement, skin: SkinDef): CanvasImageSource {
  if (skin.id === 'porcelain') return img
  const cached = tintedSprites.get(skin.id)
  if (cached) return cached
  if (typeof document === 'undefined') return img
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return img
  const tint = SKIN_TINTS[skin.id] ?? { color: skin.base[1], alpha: 0.45 }
  ctx.filter = tint.filter ?? 'none'
  ctx.drawImage(img, 0, 0)
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = tint.alpha
  ctx.fillStyle = tint.color
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  tintedSprites.set(skin.id, canvas)
  return canvas
}

/**
 * The Hero Finger: a living, articulated three-phalanx character that every
 * level pokes, trims, freezes, stretches and decorates. Physics is deliberately
 * spring based so even a tiny contact produces an immediate, readable response.
 */
export class HeroFinger {
  scale = 1
  root: Point = point(400, 500)
  baseAngle = -1.28

  /** Spring state for each of the three phalanges. */
  readonly bends = [0.1, -0.06, -0.1]
  readonly bendTargets = [0.1, -0.06, -0.1]
  readonly bendVels = [0, 0, 0]
  /** Extra impulse used by the pinky-bed flinch; decays into the springs. */
  bendVel = 0

  squish = 0
  bounce = 0
  bounceVel = 0
  wiggle = 0
  blush = 0
  flash = 0
  stretch = 0
  stretchAngle = -Math.PI / 2
  time = 0

  // Nail state.
  nailLength = 0.72
  nailRough = 0.18
  nailColor: string | null = null
  gems: Array<{ x: number; y: number; color: string }> = []
  clipCount = 0

  // Surface stories.
  dirt: SurfaceSpot[] = []
  bubbles: SurfaceSpot[] = []
  splinters: SurfaceSpot[] = []
  cuts: SurfaceSpot[] = []
  stitches = 0
  bandages = 0
  frost = 0
  sunburn = 0
  fracture = 0
  xray = 0
  rings: RingMark[] = []
  googly = false
  mustache = false
  crown = 0
  gold = 0
  cyborg = 0
  moss = 0
  muscle = 0
  cracks = 0

  emotes: HeroEmote[] = []
  particles: HeroParticle[] = []

  private pointer: Point = point(0, 0)
  private wasDown = false
  private sized = false
  private seed = 0x5eed1234

  private rand(): number {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0
    let t = this.seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  reset(width = 960, height = 640): void {
    this.scale = clamp(Math.min(width, height) / 640, 0.68, 1.42)
    this.root = point(width * 0.5 - 36 * this.scale, height * 0.74)
    this.bends.splice(0, 3, 0.1, -0.06, -0.1)
    this.bendTargets.splice(0, 3, 0.1, -0.06, -0.1)
    this.bendVels.splice(0, 3, 0, 0, 0)
    this.bendVel = 0
    this.squish = 0
    this.bounce = 0
    this.bounceVel = 0
    this.wiggle = 0
    this.blush = 0
    this.flash = 0
    this.stretch = 0
    this.nailLength = 0.72
    this.nailRough = 0.18
    this.nailColor = null
    this.gems = []
    this.clipCount = 0
    this.dirt = []
    this.bubbles = []
    this.splinters = []
    this.cuts = []
    this.stitches = 0
    this.bandages = 0
    this.frost = 0
    this.sunburn = 0
    this.fracture = 0
    this.xray = 0
    this.rings = []
    this.googly = false
    this.mustache = false
    this.crown = 0
    this.gold = 0
    this.cyborg = 0
    this.moss = 0
    this.muscle = 0
    this.cracks = 0
    this.emotes = []
    this.particles = []
    this.wasDown = false
    this.sized = true
  }

  resize(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height)) return
    if (!this.sized) {
      this.reset(width, height)
      return
    }
    const nextScale = clamp(Math.min(width, height) / 640, 0.68, 1.42)
    // The photographic cutout is ~92*s wide; offset by its centre so the whole
    // finger (not just its root) reads as centred on the stage.
    this.root = point(width * 0.5 - 36 * nextScale, height * 0.74)
    this.scale = nextScale
  }

  /** Current three-joint skeleton. Recomputed every frame from spring state. */
  geometry(): HeroGeometry {
    const g = this.geometryAt(0)
    return g
  }

  private geometryAt(wigglePhase: number): HeroGeometry {
    const s = this.scale
    const lenScale = 1 + this.stretch * 0.42 - this.squish * 0.1
    const root = point(this.root.x, this.root.y + this.bounce)
    const points = [root]
    let current = root
    const dirs: Point[] = []
    for (let i = 0; i < 3; i += 1) {
      const wiggle = i === 2 ? Math.sin(wigglePhase * 2) * this.wiggle * 0.14 : 0
      const angle = this.baseAngle + this.bends[i] + this.bendVel * (0.04 + i * 0.035) + wiggle
      const dir = point(Math.cos(angle), Math.sin(angle))
      dirs.push(dir)
      const length = [84, 78, 68][i] * s * lenScale
      current = point(current.x + dir.x * length, current.y + dir.y * length)
      points.push(current)
    }
    const dir = dirs[2]
    const perp = point(-dir.y, dir.x)
    const tip = points[3]
    const nail = point(tip.x + dir.x * 7 * s - perp.x * 2 * s, tip.y + dir.y * 7 * s - perp.y * 2 * s)
    const cuticle = point(nail.x - dir.x * 15 * s, nail.y - dir.y * 15 * s)
    const pad = point(tip.x - dir.x * 7 * s + perp.x * 3 * s, tip.y - dir.y * 7 * s + perp.y * 3 * s)
    return {
      root,
      joints: points,
      tip,
      nail,
      cuticle,
      pad,
      dir,
      perp,
      dirAngle: Math.atan2(dir.y, dir.x),
      scale: s,
    }
  }

  /** Closest interactive anatomy zone to a stage point. */
  hitTest(p: Point): HeroHit | null {
    const g = this.geometry()
    const s = g.scale
    const candidates: Array<[HeroZone, Point, number]> = [
      ['nail', g.nail, (15 + this.nailLength * 8) * s],
      ['cuticle', g.cuticle, 15 * s],
      ['tip', g.tip, 17 * s],
      ['pad', g.pad, 16 * s],
      ['knuckle', g.joints[2], 21 * s],
      ['joint', g.joints[1], 22 * s],
      ['base', g.root, 26 * s],
      ['shaft', point((g.joints[0].x + g.joints[1].x) / 2, (g.joints[0].y + g.joints[1].y) / 2), 27 * s],
    ]
    let best: HeroHit | null = null
    let bestScore = Number.POSITIVE_INFINITY
    for (const [zone, centre, radius] of candidates) {
      const distance = Math.hypot(p.x - centre.x, p.y - centre.y)
      if (distance > radius * 1.25) continue
      const score = distance / Math.max(1, radius)
      if (score < bestScore) {
        bestScore = score
        best = { zone, point: centre, distance }
      }
    }
    return best
  }

  /**
   * Spring integration. `finger` is optional so tests can advance the anatomy
   * without synthesising an entire input state.
   */
  update(dt: number, finger?: FingerState, bounds?: { width: number; height: number }): void {
    if (bounds) this.resize(bounds.width, bounds.height)
    const d = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05)
    this.time += d

    if (finger) {
      const g = this.geometry()
      const nearTip = Math.hypot(finger.x - g.tip.x, finger.y - g.tip.y) < 150 * g.scale
      const nearBody = g.joints.some((j) => Math.hypot(finger.x - j.x, finger.y - j.y) < 105 * g.scale)
      if (nearTip || nearBody) {
        const lean = clamp((finger.x - g.root.x) / (240 * g.scale) + finger.vx / 2800, -0.7, 0.7)
        this.bendTargets[0] = 0.1 + lean * 0.22
        this.bendTargets[1] = -0.06 + lean * 0.3
        this.bendTargets[2] = -0.1 + lean * 0.26
        if (finger.isDown) {
          this.squish = Math.max(this.squish, 0.28 + finger.pressure * 0.22)
          this.bounceVel += d * (12 + finger.speed * 0.02)
          if (finger.activeGesture === 'SCRUB') this.wiggle = Math.max(this.wiggle, 0.45)
        }
      } else {
        this.bendTargets[0] = 0.1
        this.bendTargets[1] = -0.06
        this.bendTargets[2] = -0.1
      }
    }

    for (let i = 0; i < 3; i += 1) {
      const accel = (this.bendTargets[i] - this.bends[i]) * 46 - this.bendVels[i] * 10
      this.bendVels[i] += accel * d
      this.bends[i] = clamp(this.bends[i] + this.bendVels[i] * d, -0.85, 0.85)
    }
    if (Math.abs(this.bendVel) > 0.0001) {
      this.bends[2] = clamp(this.bends[2] + this.bendVel * d * 2.2, -1.05, 1.05)
      this.bendVel *= Math.max(0, 1 - d * 7.5)
    } else {
      this.bendVel = 0
    }

    // Vertical micro-bounce spring.
    this.bounceVel += -this.bounce * 62 * d
    this.bounceVel *= Math.max(0, 1 - d * 8)
    this.bounce = clamp(this.bounce + this.bounceVel * d, -10 * this.scale, 14 * this.scale)

    const decay = (value: number, rate: number) => Math.max(0, value - d * rate)
    this.squish = decay(this.squish, 2.4)
    this.wiggle = decay(this.wiggle, 1.5)
    this.blush = decay(this.blush, 1.25)
    this.flash = decay(this.flash, 2.8)
    this.frost = decay(this.frost, 0.045)
    this.sunburn = decay(this.sunburn, 0.035)
    this.muscle = decay(this.muscle, 0.055)
    this.stretch *= Math.max(0, 1 - d * 1.35)
    this.nailLength = clamp(this.nailLength + d * 0.006, 0.08, 1)

    for (let i = this.emotes.length - 1; i >= 0; i -= 1) {
      this.emotes[i].age += d
      if (this.emotes[i].age >= this.emotes[i].life) this.emotes.splice(i, 1)
    }
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i]
      p.age += d
      p.x += p.vx * d
      p.y += p.vy * d
      p.vy += (p.kind === 'shard' || p.kind === 'leaf' ? 260 : -12) * d
      p.vx *= Math.max(0, 1 - d * 1.2)
      p.angle += p.spin * d
      if (p.age >= p.life) this.particles.splice(i, 1)
    }
    if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140)
    if (this.emotes.length > 12) this.emotes.splice(0, this.emotes.length - 12)
  }

  /** Pointer-driven response: lean, flinch, squish and press edges. */
  interact(finger: FingerState, dt: number, bounds?: { width: number; height: number }): void {
    if (bounds) this.resize(bounds.width, bounds.height)
    this.pointer = point(finger.x, finger.y)
    const hit = this.hitTest(finger)
    const near = hit || Math.hypot(finger.x - this.geometry().tip.x, finger.y - this.geometry().tip.y) < 130 * this.scale
    if (near) {
      if (finger.isDown && !this.wasDown && hit) this.poke(hit.point, hit.zone)
      if (finger.activeGesture === 'SCRUB') this.wiggle = Math.max(this.wiggle, 0.7)
      if (finger.activeGesture === 'FLICK') this.bendVel += clamp(finger.vx / 2600, -0.9, 0.9)
    }
    this.wasDown = finger.isDown
    this.update(dt, finger, bounds)
  }

  poke(at?: Point, zone: HeroZone = 'tip'): void {
    const g = this.geometry()
    const p = at ?? g.tip
    const direction = p.x >= g.tip.x ? 1 : -1
    this.bendVel += direction * (zone === 'joint' || zone === 'knuckle' ? 0.75 : 0.38)
    this.squish = Math.max(this.squish, 0.48)
    this.bounceVel += 0.9
    this.spawn('spark', p.x, p.y, '#fff2cf', 5, 120, 2.6)
  }

  tickle(): void {
    this.wiggle = Math.max(this.wiggle, 0.95)
    this.bendTargets[2] = 0.24
    this.emote('hehe!', '#ffe6a6')
  }

  bend(direction = 1, force = 1): void {
    this.bendVel += direction * force
    this.bounceVel += force * 0.4
  }

  squishNow(force = 1): void {
    this.squish = Math.max(this.squish, clamp(force, 0, 1.4))
    this.bounceVel += force * 0.8
  }

  /** Clean clip: spinning crescent shard, micro-bounce and a happy wiggle. */
  clipNail(at?: Point): boolean {
    const g = this.geometry()
    const p = at ?? g.nail
    if (this.nailLength <= 0.12) {
      this.emote('clean!', '#b9ffd3')
      sound.playSnip()
      return false
    }
    this.nailLength = Math.max(0.12, this.nailLength - 0.16)
    this.clipCount += 1
    this.squish = Math.max(this.squish, 0.62)
    this.wiggle = Math.max(this.wiggle, 0.85)
    this.bounceVel += 1.5
    this.nailRough = Math.max(0, this.nailRough - 0.1)
    this.spawn('shard', p.x, p.y, this.nailColor ?? '#fff3ee', 2, 165, 6 * this.scale)
    this.emote(this.clipCount % 2 === 1 ? '*SNIP!*' : 'clean!', '#c9ffe1')
    sound.playSnip()
    return true
  }

  /** Accidental pinky nail-bed nick: sharp recoil, blush and a hurt sound. */
  nickNailBed(at?: Point): boolean {
    const g = this.geometry()
    const p = at ?? g.cuticle
    this.bendVel -= 2.6
    this.bounceVel -= 1.2
    this.blush = 1
    this.flash = 1
    this.cuts.push({ x: p.x, y: p.y, r: 5 * g.scale, phase: 0 })
    this.emote('ouch!', '#ff8fa5')
    this.spawn('spark', p.x, p.y, '#ff8fa5', 6, 140, 2.8)
    sound.playHit()
    return true
  }

  knuckleCrack(at?: Point): boolean {
    const g = this.geometry()
    const p = at ?? g.joints[2]
    this.cracks += 1
    this.bendVel += 0.85
    this.squish = Math.max(this.squish, 0.42)
    this.spawn('spark', p.x, p.y, '#ffe9a8', 8, 150, 3)
    this.emote('CRACK!', '#ffe9a8')
    sound.playKnuckleCrack()
    return true
  }

  fileNail(amount = 0.2): void {
    this.nailRough = Math.max(0, this.nailRough - amount)
    this.nailLength = clamp(this.nailLength - amount * 0.08, 0.12, 1)
    this.squish = Math.max(this.squish, 0.18)
    sound.playScrubTick()
  }

  paintNail(color: string): void {
    this.nailColor = color
    this.wiggle = Math.max(this.wiggle, 0.35)
    this.spawn('spark', this.geometry().nail.x, this.geometry().nail.y, color, 6, 90, 2.5)
    sound.playBrush()
  }

  bedazzle(color = '#bdefff'): void {
    const g = this.geometry()
    const n = this.gems.length
    this.gems.push({
      x: (n % 3 - 1) * 5 * g.scale,
      y: (Math.floor(n / 3) % 3 - 1) * 5 * g.scale,
      color,
    })
    this.emote('sparkle!', color)
    this.spawn('spark', g.nail.x, g.nail.y, color, 9, 110, 3)
  }

  addDirt(count = 3): void {
    const g = this.geometry()
    for (let i = 0; i < count; i += 1) {
      this.dirt.push({
        x: g.root.x + this.rand() * 60 * g.scale,
        y: g.root.y - (20 + this.rand() * 110) * g.scale,
        r: (2 + this.rand() * 3) * g.scale,
        phase: this.rand() * TAU,
      })
    }
    if (this.dirt.length > 40) this.dirt.splice(0, this.dirt.length - 40)
  }

  cleanNail(): void {
    this.dirt = []
    this.nailRough = 0
    this.emote('clean!', '#c9ffe1')
  }

  addBubble(at?: Point): void {
    const g = this.geometry()
    const p = at ?? g.pad
    this.bubbles.push({ x: p.x, y: p.y, r: (5 + this.rand() * 8) * g.scale, phase: this.rand() * TAU })
    if (this.bubbles.length > 34) this.bubbles.shift()
    sound.playBubble()
  }

  popBubble(at: Point): boolean {
    const i = this.bubbles.findIndex((b) => Math.hypot(b.x - at.x, b.y - at.y) <= b.r * 1.5)
    if (i < 0) return false
    const b = this.bubbles.splice(i, 1)[0]
    this.spawn('bubble', b.x, b.y, '#b9f2ff', 5, 110, b.r * 0.5)
    sound.playBubble()
    return true
  }

  addSplinter(at?: Point): void {
    const g = this.geometry()
    const p = at ?? g.pad
    this.splinters.push({ x: p.x, y: p.y, r: 8 * g.scale, phase: this.rand() * TAU })
  }

  removeSplinter(at?: Point): boolean {
    if (!this.splinters.length) return false
    const g = this.geometry()
    const p = at ?? g.pad
    let index = 0
    let best = Infinity
    this.splinters.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y)
      if (d < best) { best = d; index = i }
    })
    this.splinters.splice(index, 1)
    this.emote('got it!', '#ffe1a8')
    this.spawn('spark', p.x, p.y, '#ffe1a8', 6, 130, 2.6)
    return true
  }

  cutSkin(at?: Point): void {
    const g = this.geometry()
    const p = at ?? g.cuticle
    this.cuts.push({ x: p.x, y: p.y, r: 9 * g.scale, phase: 0 })
    this.stitchesCheck()
  }

  private stitchesCheck(): void {
    if (this.cuts.length > 5) this.cuts.shift()
  }

  stitch(at?: Point): void {
    if (!this.cuts.length) {
      this.stitches += 1
      this.emote('stitch!', '#d9f7ff')
      return
    }
    this.cuts.shift()
    this.stitches += 1
    this.squish = Math.max(this.squish, 0.25)
    this.emote('all sewn!', '#d9f7ff')
    sound.playBrush()
    void at
  }

  bandage(at?: Point): void {
    this.bandages = Math.min(5, this.bandages + 1)
    this.squish = Math.max(this.squish, 0.3)
    this.emote('all better', '#ffe6bd')
    void at
  }

  addFracture(): void {
    this.fracture = 1
    this.xray = Math.max(this.xray, 0.7)
    this.bendVel += 1.2
    this.emote('set it!', '#bdefff')
  }

  setXray(on: boolean): void {
    this.xray = on ? 1 : 0
  }

  freeze(amount = 1): void {
    this.frost = clamp(this.frost + amount, 0, 1)
    this.bendVel += 0.3
    this.spawn('snow', this.geometry().tip.x, this.geometry().tip.y, '#c9f4ff', 4, 80, 3)
    sound.playZap()
  }

  thaw(amount = 1): void {
    this.frost = Math.max(0, this.frost - amount)
    this.emote('thawed!', '#ffd6a8')
  }

  addSunburn(amount = 1): void {
    this.sunburn = clamp(this.sunburn + amount, 0, 1)
    this.blush = Math.max(this.blush, 0.7)
    this.emote('hot!', '#ff9f7a')
  }

  zap(): void {
    const g = this.geometry()
    this.flash = 1
    this.bendVel += 1.4
    this.cyborg = clamp(this.cyborg + 0.25, 0, 1)
    this.spawn('spark', g.tip.x, g.tip.y, '#d7b6ff', 12, 210, 3.5)
    this.emote('ZAP!', '#d7b6ff')
    sound.playZap()
  }

  stretchBy(amount: number, angle = -Math.PI / 2): void {
    this.stretch = clamp(this.stretch + amount, 0, 0.9)
    this.stretchAngle = angle
    this.bendTargets[1] += amount * 0.4
    this.squish = Math.max(this.squish, 0.15)
    sound.playSquish()
  }

  addRing(color = '#ffd76b', joint: 0 | 1 = 1): void {
    if (this.rings.some((r) => r.joint === joint && r.color === color)) return
    this.rings.push({ joint, color, phase: this.rand() * TAU })
    this.emote('ring!', color)
  }

  toggleGoogly(): void {
    this.googly = !this.googly
    this.emote(this.googly ? 'googly!' : 'serious', '#fff8c9')
  }

  toggleMustache(): void {
    this.mustache = !this.mustache
    this.emote(this.mustache ? 'classy' : 'clean-shaven', '#ffe0b5')
  }

  addCrown(): void {
    this.crown = Math.min(1, this.crown + 0.5)
    this.emote('royal!', '#ffe78a')
  }

  setGold(on = true): void {
    this.gold = on ? 1 : 0
    this.emote('Midas!', '#ffd76b')
    this.spawn('spark', this.geometry().tip.x, this.geometry().tip.y, '#ffd76b', 14, 150, 4)
  }

  setCyborg(amount = 1): void {
    this.cyborg = clamp(this.cyborg + amount, 0, 1)
    this.emote('upgrade!', '#9ff5ff')
  }

  bloomMoss(): void {
    this.moss = clamp(this.moss + 0.24, 0, 1)
    const g = this.geometry()
    this.spawn('leaf', g.joints[0].x, g.joints[0].y, '#8effc4', 5, 90, 4)
    this.emote('bloom!', '#8effc4')
  }

  pumpMuscle(): void {
    this.muscle = clamp(this.muscle + 0.22, 0, 1)
    this.squish = Math.max(this.squish, 0.55)
    this.bounceVel += 1.1
    this.emote('flex!', '#ffc0a0')
    sound.playSquish()
  }

  emote(text: string, color = '#fff6d8'): void {
    const g = this.geometry()
    this.emotes.push({ text, x: g.tip.x, y: g.tip.y - 30 * g.scale, age: 0, life: 1.15, color })
    if (this.emotes.length > 12) this.emotes.shift()
  }

  /** Maps any tool contact to the matching anatomy story. */
  applyTool(tool: ToolKind, hit: HeroHit, finger: FingerState, phase: 'press' | 'hold' | 'release'): void {
    const g = this.geometry()
    const p = hit.point
    switch (tool) {
      case 'clipper':
        if (phase === 'press' && (hit.zone === 'nail' || hit.zone === 'tip')) this.clipNail(p)
        break
      case 'scalpel':
        if (phase === 'press' && hit.zone === 'cuticle') this.nickNailBed(p)
        else if (phase === 'press') { this.cutSkin(p); this.emote('snip!', '#ffb1a3') }
        break
      case 'file':
        if (phase === 'hold' || finger.activeGesture === 'SCRUB') this.fileNail(0.12)
        break
      case 'brush':
        if (hit.zone === 'nail' || phase === 'hold') this.paintNail('#ff9fc9')
        break
      case 'tweezers':
        if (!this.removeSplinter(p)) this.bedazzle()
        break
      case 'hammer':
        if (hit.zone === 'joint' || hit.zone === 'knuckle' || phase === 'press') this.knuckleCrack(p)
        break
      case 'freeze':
        this.freeze(phase === 'press' ? 0.35 : 0.08)
        break
      case 'zap':
        if (phase === 'press') this.zap()
        break
      case 'needle':
        if (phase === 'press') this.stitch(p)
        else if (phase === 'release') this.bandage(p)
        break
      case 'spray':
        if (phase === 'press') { this.addBubble(p); this.cleanNail() }
        break
      case 'drill':
        if (phase === 'press') this.setCyborg(0.35)
        break
      case 'moss':
        if (phase === 'press') this.bloomMoss()
        break
      case 'ring':
        if (phase === 'press') this.addRing('#ffd76b')
        break
      case 'googly':
        if (phase === 'press') this.toggleGoogly()
        break
      case 'mustache':
        if (phase === 'press') this.toggleMustache()
        break
      case 'crown':
        if (phase === 'press') this.addCrown()
        break
      case 'gold':
        if (phase === 'press') this.setGold(true)
        break
      case 'muscle':
        if (phase === 'press') this.pumpMuscle()
        break
      case 'stethoscope':
        if (phase === 'press') this.emote('thump…', '#ff9fa8')
        break
      case 'wand':
        if (phase === 'press') {
          this.emote('wonder!', g.dirAngle > 0 ? '#bdefff' : '#ffe9a8')
          this.spawn('spark', g.tip.x, g.tip.y, '#ffe9a8', 8, 130, 3)
        }
        break
      case 'hand':
        if (phase === 'press') this.poke(p, hit.zone)
        else if (phase === 'hold' && finger.speed < 90) this.tickle()
        break
      case 'belt':
        break
    }
  }

  clear(): void {
    this.emotes = []
    this.particles = []
  }

  private spawn(kind: ParticleKind, x: number, y: number, color: string, count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i += 1) {
      const a = this.rand() * TAU
      const v = speed * (0.35 + this.rand() * 0.65)
      const life = 0.45 + this.rand() * 0.65
      this.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (kind === 'shard' ? 70 : 0),
        angle: a,
        spin: (this.rand() - 0.5) * 12,
        age: 0,
        life,
        size: size * (0.6 + this.rand() * 0.8),
        color,
      })
    }
    if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140)
  }

  draw(ctx: CanvasRenderingContext2D, skin: SkinDef, accent = '#ffab5e'): void {
    if (!this.sized) this.resize(960, 640)
    const g = this.geometryAt(this.time)
    const s = g.scale

    ctx.save()

    // Contact shadow and aura.
    ctx.save()
    ctx.globalAlpha = 0.22
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(g.root.x + 12 * s, g.root.y + 14 * s, 62 * s, 18 * s, 0.12, 0, TAU)
    ctx.fill()
    ctx.restore()

    if (this.xray > 0) {
      ctx.save()
      ctx.globalAlpha = this.xray * 0.35
      ctx.strokeStyle = '#9ff5ff'
      ctx.shadowColor = '#9ff5ff'
      ctx.shadowBlur = 24
      ctx.lineWidth = 3
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath()
        ctx.moveTo(g.joints[i].x, g.joints[i].y)
        ctx.lineTo(g.joints[i + 1].x, g.joints[i + 1].y)
        ctx.stroke()
      }
      ctx.restore()
    }

    const img = spriteImage()
    const src = img ? spriteForSkin(img, skin) : null
    const widths = (img && src ? [82, 70, 56] : [38, 32, 25]).map(
      (w) => w * s * (1 + this.squish * 0.14 + this.muscle * 0.22),
    )

    // The procedural body only needs its knuckle cushions before the strokes.
    // The photograph already carries its own shaded joints.
    if (!src) {
      for (const joint of [g.root, g.joints[1], g.joints[2]]) {
        ctx.save()
        ctx.globalAlpha = 0.5
        ctx.fillStyle = skin.knuckle
        ctx.shadowColor = 'rgba(0,0,0,0.5)'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.arc(joint.x + 3 * s, joint.y + 3 * s, 22 * s, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    }

    if (img && src) {
      this.drawSpritePhalanges(ctx, g, s, img, src)
    } else {
      for (let i = 0; i < 3; i += 1) {
        const a = g.joints[i]
        const b = g.joints[i + 1]
        const w = widths[i]
        const grad = ctx.createLinearGradient(a.x - g.perp.x * w, a.y - g.perp.y * w, b.x + g.perp.x * w, b.y + g.perp.y * w)
        grad.addColorStop(0, skin.base[0])
        grad.addColorStop(1, skin.base[1])
        ctx.save()
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.strokeStyle = grad
        ctx.lineWidth = w
        ctx.shadowColor = 'rgba(0,0,0,0.42)'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()

        ctx.shadowBlur = 0
        ctx.globalAlpha = 0.32
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'
        ctx.lineWidth = w * 0.24
        ctx.beginPath()
        ctx.moveTo(a.x - g.perp.x * w * 0.24, a.y - g.perp.y * w * 0.24)
        ctx.lineTo(b.x - g.perp.x * w * 0.22, b.y - g.perp.y * w * 0.22)
        ctx.stroke()
        ctx.restore()
      }
    }

    // Costume, injury and dirt layers stay on top of either body.
    for (let i = 0; i < 3; i += 1) {
      const a = g.joints[i]
      const b = g.joints[i + 1]
      const w = widths[i]
      this.drawSkinDetail(ctx, a, b, w, g.perp, skin, i)
      if (this.cyborg > 0) this.drawCyborg(ctx, a, b, w, g.perp, s)
      if (this.muscle > 0) this.drawMuscle(ctx, a, b, w, g.perp, s, this.muscle)
      if (this.moss > 0) this.drawMoss(ctx, a, b, w, s, i)
      if (this.dirt.length) this.drawDirt(ctx, a, b, s)
    }

    // Knuckle creases (a light accent over the photograph's own texture).
    ctx.save()
    ctx.strokeStyle = skin.knuckle
    ctx.globalAlpha = src ? 0.28 : 0.55
    ctx.lineWidth = 1.8
    const crease = (src ? 19 : 12) * s
    for (const joint of [g.joints[1], g.joints[2]]) {
      ctx.beginPath()
      ctx.moveTo(joint.x - g.perp.x * crease, joint.y - g.perp.y * crease)
      ctx.lineTo(joint.x + g.perp.x * crease, joint.y + g.perp.y * crease)
      ctx.stroke()
    }
    ctx.restore()

    if (this.sunburn > 0) {
      ctx.save()
      ctx.globalAlpha = this.sunburn * 0.32
      ctx.fillStyle = '#ff5f55'
      ctx.shadowColor = '#ff5f55'
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.arc(g.joints[2].x, g.joints[2].y, 30 * s, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    if (this.blush > 0) {
      ctx.save()
      ctx.globalAlpha = this.blush * 0.42
      ctx.fillStyle = '#ff6f92'
      ctx.beginPath()
      ctx.ellipse(g.pad.x, g.pad.y, 18 * s, 8 * s, g.dirAngle, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    if (this.flash > 0) {
      ctx.save()
      ctx.globalAlpha = this.flash * 0.45
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(g.tip.x, g.tip.y, 30 * s * (1.4 - this.flash * 0.4), 0, TAU)
      ctx.fill()
      ctx.restore()
    }

    this.drawNail(ctx, g, skin, s, img !== null && src !== null)
    if (this.frost > 0) this.drawFrost(ctx, g, s)
    this.drawSplinters(ctx, g, s)
    this.drawInjuries(ctx, g, s)
    this.drawRings(ctx, g, s)
    this.drawFace(ctx, g, s)
    if (this.crown > 0) this.drawCrown(ctx, g, s)
    this.drawBubbles(ctx, g, s)
    this.drawParticles(ctx)
    this.drawEmotes(ctx, g, s, accent)
    ctx.restore()
  }

  /**
   * Three rotated, overlapping photo slices follow the live skeleton. The base
   * and middle slices extend past their joints; the distal slice carries extra
   * padding beyond the tip so the photographed nail lands exactly on g.nail.
   */
  private drawSpritePhalanges(
    ctx: CanvasRenderingContext2D,
    g: HeroGeometry,
    s: number,
    img: HTMLImageElement,
    src: CanvasImageSource,
  ): void {
    const iw = img.naturalWidth
    const ih = img.naturalHeight
    const destW = 92 * s * (1 + this.squish * 0.18 + this.muscle * 0.22)
    const slices = [
      { sy: 0.6, sh: 0.4, overlap: 1.24 },
      { sy: 0.3, sh: 0.36, overlap: 1.2 },
      { sy: 0, sh: 0.36, overlap: 1 },
    ]
    for (let i = 0; i < 3; i += 1) {
      const a = g.joints[i]
      const b = g.joints[i + 1]
      const segment = Math.hypot(b.x - a.x, b.y - a.y)
      const angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2
      const tipPad = i === 2 ? (26 + this.stretch * 14) * s : 0
      const destH = (segment * slices[i].overlap + tipPad) * (1 + this.stretch * 0.07)
      const slice = slices[i]
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.rotate(angle)
      ctx.drawImage(src, 0, slice.sy * ih, iw, slice.sh * ih, -destW / 2, -destH, destW, destH)
      ctx.restore()
    }
  }

  private drawNail(ctx: CanvasRenderingContext2D, g: HeroGeometry, skin: SkinDef, s: number, photographic: boolean): void {
    ctx.save()
    ctx.translate(g.nail.x, g.nail.y)
    ctx.rotate(g.dirAngle + Math.PI / 2)
    const natural = photographic && this.nailColor === null && this.gold === 0
    // The real nail is broad and shallow; painted/procedural nails stay rounder.
    const nx = photographic ? (23 + this.nailLength * 7) * s : 11.5 * s * (0.74 + this.nailLength * 0.32)
    const ny = photographic ? (10 + this.nailLength * 6) * s : 14 * s * (0.5 + this.nailLength * 0.55)

    // An unpainted photo nail stays bare; paint/gold gets a glossy overlay.
    if (!natural) {
      const grad = ctx.createLinearGradient(0, -ny, 0, ny)
      grad.addColorStop(0, this.nailColor ?? skin.nail[0])
      grad.addColorStop(1, this.gold > 0 ? '#d99b18' : this.nailColor ?? skin.nail[1])
      ctx.fillStyle = grad
      ctx.shadowColor = this.gold > 0 ? '#ffd76b' : 'rgba(0,0,0,0.32)'
      ctx.shadowBlur = this.gold > 0 ? 16 : 7
      if (photographic) ctx.globalAlpha = 0.92
      ctx.beginPath()
      ctx.ellipse(0, -2 * s, nx, ny, 0, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
    }

    if (this.nailRough > 0.02) {
      ctx.strokeStyle = natural ? 'rgba(120,70,60,0.34)' : 'rgba(120,70,60,0.5)'
      ctx.lineWidth = 1.1
      for (let i = 0; i < 3; i += 1) {
        const x = (i - 1) * nx * 0.55
        ctx.beginPath()
        ctx.moveTo(x, ny * (0.35 + i * 0.12))
        ctx.lineTo(x + this.nailRough * 3, -ny * 0.1)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = natural ? 0.26 : 0.75
    ctx.fillStyle = 'rgba(255,255,255,0.78)'
    ctx.beginPath()
    ctx.ellipse(-nx * 0.3, -ny * 0.38, nx * 0.22, ny * 0.3, -0.45, 0, TAU)
    ctx.fill()
    ctx.globalAlpha = 1

    if (natural && this.nailLength > 0.78) {
      // A freshly grown white crescent just past the photographic nail bed.
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.lineWidth = 2.6 * s
      ctx.beginPath()
      ctx.ellipse(0, -ny * 0.38, nx * 0.86, ny * 0.72, 0, Math.PI * 1.13, Math.PI * 1.87)
      ctx.stroke()
    }

    if (this.gold > 0) {
      ctx.strokeStyle = '#fff1ac'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.ellipse(0, -2 * s, nx * 0.72, ny * 0.72, 0, 0, TAU)
      ctx.stroke()
    }
    for (const gem of this.gems) {
      ctx.save()
      ctx.translate(gem.x, gem.y - 2 * s)
      ctx.rotate(this.time * 1.4)
      ctx.fillStyle = gem.color
      ctx.shadowColor = gem.color
      ctx.shadowBlur = 8
      ctx.beginPath()
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU
        const r = 3.2 * s * (i % 2 ? 0.6 : 1)
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawSkinDetail(
    ctx: CanvasRenderingContext2D,
    a: Point,
    b: Point,
    width: number,
    perp: Point,
    skin: SkinDef,
    index: number,
  ): void {
    if (!skin.detail) return
    ctx.save()
    ctx.globalAlpha = 0.38
    ctx.lineWidth = 1.2
    if (skin.detail === 'circuit' || skin.detail === 'panel') {
      ctx.strokeStyle = skin.detail === 'circuit' ? '#d3a8ff' : '#b9f4ff'
      ctx.beginPath()
      ctx.moveTo(a.x + perp.x * width * 0.24, a.y + perp.y * width * 0.24)
      ctx.lineTo(b.x + perp.x * width * 0.2, b.y + perp.y * width * 0.2)
      ctx.stroke()
    } else if (skin.detail === 'hatch') {
      ctx.strokeStyle = 'rgba(20,20,25,0.55)'
      for (let i = 1; i < 4; i += 1) {
        const t = i / 4
        const x = a.x + (b.x - a.x) * t
        const y = a.y + (b.y - a.y) * t
        ctx.beginPath()
        ctx.moveTo(x - perp.x * width * 0.4, y - perp.y * width * 0.4)
        ctx.lineTo(x + perp.x * width * 0.4, y + perp.y * width * 0.4)
        ctx.stroke()
      }
    } else if (skin.detail === 'stars' || skin.detail === 'sparkle' || skin.detail === 'freckles') {
      ctx.fillStyle = skin.detail === 'freckles' ? 'rgba(150,80,65,0.7)' : '#fff4bd'
      for (let i = 0; i < 3; i += 1) {
        const t = 0.3 + i * 0.22
        const x = a.x + (b.x - a.x) * t - perp.x * width * 0.25
        const y = a.y + (b.y - a.y) * t - perp.y * width * 0.25
        ctx.beginPath()
        ctx.arc(x, y, 1.3 + (i === index ? 0.7 : 0), 0, TAU)
        ctx.fill()
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.beginPath()
      ctx.moveTo(a.x - perp.x * width * 0.3, a.y - perp.y * width * 0.3)
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2, b.x + perp.x * width * 0.3, b.y + perp.y * width * 0.3)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawCyborg(ctx: CanvasRenderingContext2D, a: Point, b: Point, width: number, perp: Point, s: number): void {
    ctx.save()
    ctx.globalAlpha = clamp(this.cyborg, 0, 1) * 0.82
    ctx.strokeStyle = '#9ff5ff'
    ctx.lineWidth = 2
    ctx.shadowColor = '#9ff5ff'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.moveTo(a.x + perp.x * width * 0.42, a.y + perp.y * width * 0.42)
    ctx.lineTo(b.x + perp.x * width * 0.42, b.y + perp.y * width * 0.42)
    ctx.stroke()
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    ctx.beginPath()
    ctx.arc(mx - perp.x * width * 0.4, my - perp.y * width * 0.4, 3 * s, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  private drawMuscle(ctx: CanvasRenderingContext2D, a: Point, b: Point, width: number, perp: Point, s: number, amount: number): void {
    ctx.save()
    ctx.globalAlpha = amount * 0.5
    ctx.strokeStyle = '#a34c3c'
    ctx.lineWidth = 2.2 * s
    for (let i = -1; i <= 1; i += 1) {
      const offset = i * width * 0.24
      ctx.beginPath()
      ctx.moveTo(a.x + perp.x * offset, a.y + perp.y * offset)
      ctx.quadraticCurveTo(
        (a.x + b.x) / 2 + perp.x * offset * 1.3,
        (a.y + b.y) / 2 + perp.y * offset * 1.3,
        b.x + perp.x * offset,
        b.y + perp.y * offset,
      )
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawMoss(ctx: CanvasRenderingContext2D, a: Point, b: Point, width: number, s: number, index: number): void {
    ctx.save()
    ctx.globalAlpha = clamp(this.moss, 0, 1)
    ctx.fillStyle = '#6fdc9a'
    ctx.strokeStyle = '#2b8b59'
    ctx.lineWidth = 1
    for (let i = 0; i < 4; i += 1) {
      const t = 0.2 + i * 0.2
      const x = a.x + (b.x - a.x) * t
      const y = a.y + (b.y - a.y) * t
      const dir = i % 2 === 0 ? 1 : -1
      ctx.beginPath()
      ctx.ellipse(x + dir * width * 0.4, y, 5 * s, 2.4 * s, dir * 0.7 + index, 0, TAU)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawDirt(ctx: CanvasRenderingContext2D, a: Point, b: Point, s: number): void {
    ctx.save()
    ctx.fillStyle = 'rgba(82,60,42,0.55)'
    for (const spot of this.dirt) {
      const onSegment =
        spot.x >= Math.min(a.x, b.x) - 30 * s && spot.x <= Math.max(a.x, b.x) + 30 * s &&
        spot.y >= Math.min(a.y, b.y) - 30 * s && spot.y <= Math.max(a.y, b.y) + 30 * s
      if (!onSegment) continue
      ctx.beginPath()
      ctx.arc(spot.x, spot.y, spot.r, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawFrost(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    ctx.globalAlpha = clamp(this.frost, 0, 1) * 0.85
    ctx.strokeStyle = '#d9f7ff'
    ctx.lineWidth = 1.6
    ctx.shadowColor = '#b9f2ff'
    ctx.shadowBlur = 8
    const centre = g.tip
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU + this.time * 0.1
      const r = (20 + (i % 3) * 7) * s
      ctx.beginPath()
      ctx.moveTo(centre.x, centre.y)
      ctx.lineTo(centre.x + Math.cos(a) * r, centre.y + Math.sin(a) * r)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawSplinters(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    for (const sp of this.splinters) {
      ctx.save()
      ctx.translate(sp.x, sp.y)
      ctx.rotate(sp.phase)
      ctx.strokeStyle = '#7b4b24'
      ctx.lineWidth = 2.4 * s
      ctx.beginPath()
      ctx.moveTo(-sp.r, 0)
      ctx.lineTo(sp.r, -sp.r * 0.3)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawInjuries(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    for (const cut of this.cuts) {
      ctx.strokeStyle = '#c74455'
      ctx.lineWidth = 2.2 * s
      ctx.beginPath()
      ctx.moveTo(cut.x - cut.r, cut.y + cut.r * 0.3)
      ctx.lineTo(cut.x, cut.y - cut.r * 0.5)
      ctx.lineTo(cut.x + cut.r, cut.y + cut.r * 0.2)
      ctx.stroke()
    }
    for (let i = 0; i < this.stitches; i += 1) {
      const x = g.joints[1].x + (i - (this.stitches - 1) / 2) * 8 * s
      const y = g.joints[1].y
      ctx.strokeStyle = '#eef7ff'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x - 4 * s, y - 6 * s)
      ctx.lineTo(x + 4 * s, y + 6 * s)
      ctx.stroke()
    }
    for (let i = 0; i < this.bandages; i += 1) {
      const a = g.joints[1 + (i % 2)]
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.rotate(g.dirAngle + (i % 2 ? 0.7 : -0.7))
      ctx.fillStyle = '#f1d5a8'
      ctx.strokeStyle = '#b98c55'
      ctx.lineWidth = 1
      const w = 30 * s
      const h = 12 * s
      ctx.beginPath()
      ctx.moveTo(-w / 2, -h / 2)
      ctx.lineTo(w / 2, -h / 2)
      ctx.lineTo(w / 2, h / 2)
      ctx.lineTo(-w / 2, h / 2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(180,120,70,0.3)'
      for (let dot = -1; dot <= 1; dot += 1) {
        ctx.beginPath()
        ctx.arc(dot * 8 * s, 0, 1.4 * s, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }
    if (this.fracture > 0) {
      const a = g.joints[1]
      const b = g.joints[2]
      ctx.save()
      ctx.globalAlpha = this.fracture
      ctx.strokeStyle = '#bdefff'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo((a.x + b.x) / 2 - 8 * s, (a.y + b.y) / 2 + 5 * s)
      ctx.lineTo((a.x + b.x) / 2 + 6 * s, (a.y + b.y) / 2 - 4 * s)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawRings(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    for (const ring of this.rings) {
      const p = g.joints[ring.joint + 1]
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(g.dirAngle)
      ctx.strokeStyle = ring.color
      ctx.shadowColor = ring.color
      ctx.shadowBlur = 9
      ctx.lineWidth = 4 * s
      ctx.beginPath()
      ctx.ellipse(0, 0, 22 * s, 10 * s, 0, 0, TAU)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawFace(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    if (this.googly) {
      const mid = point((g.joints[2].x + g.tip.x) / 2, (g.joints[2].y + g.tip.y) / 2)
      ctx.save()
      ctx.translate(mid.x, mid.y)
      ctx.rotate(g.dirAngle + Math.PI / 2)
      for (const side of [-1, 1]) {
        const ex = side * 10 * s
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(ex, -7 * s, 8 * s, 0, TAU)
        ctx.fill()
        const lookX = clamp((this.pointer.x - mid.x) / 200, -1, 1) * 3 * s
        const lookY = clamp((this.pointer.y - mid.y) / 200, -1, 1) * 3 * s
        ctx.fillStyle = '#171821'
        ctx.beginPath()
        ctx.arc(ex + lookX, -7 * s + lookY, 3.2 * s, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }
    if (this.mustache) {
      ctx.save()
      ctx.translate(g.tip.x, g.tip.y)
      ctx.rotate(g.dirAngle + Math.PI / 2)
      ctx.fillStyle = '#3a2a25'
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.ellipse(side * 7 * s, 5 * s, 9 * s, 4 * s, side * 0.35, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawCrown(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    ctx.translate(g.tip.x, g.tip.y)
    ctx.rotate(g.dirAngle + Math.PI / 2)
    ctx.globalAlpha = clamp(this.crown, 0, 1)
    ctx.fillStyle = '#ffd76b'
    ctx.strokeStyle = '#fff2b8'
    ctx.lineWidth = 1.5
    ctx.shadowColor = '#ffd76b'
    ctx.shadowBlur = 12
    ctx.beginPath()
    const w = 22 * s
    const h = 16 * s
    ctx.moveTo(-w, h / 2)
    ctx.lineTo(-w, -h / 2)
    ctx.lineTo(-w * 0.5, -h * 0.05)
    ctx.lineTo(0, -h * 0.75)
    ctx.lineTo(w * 0.5, -h * 0.05)
    ctx.lineTo(w, -h / 2)
    ctx.lineTo(w, h / 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawBubbles(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number): void {
    ctx.save()
    for (const b of this.bubbles) {
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = '#d9f7ff'
      ctx.fillStyle = 'rgba(180,235,255,0.12)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(b.x, b.y, b.r * (1 + Math.sin(this.time * 2 + b.phase) * 0.08), 0, TAU)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
    void g
    void s
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    for (const p of this.particles) {
      const t = clamp(p.age / p.life, 0, 1)
      ctx.globalAlpha = 1 - t
      ctx.fillStyle = p.color
      ctx.strokeStyle = p.color
      ctx.shadowColor = p.color
      ctx.shadowBlur = 6
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      if (p.kind === 'shard') {
        // A crescent nail shard: two offset arcs joined into a sliver.
        ctx.beginPath()
        ctx.arc(0, 0, p.size, -0.9, 0.9)
        ctx.arc(p.size * 0.45, 0, p.size * 0.9, 0.9, -0.9, true)
        ctx.closePath()
        ctx.fill()
      } else if (p.kind === 'leaf') {
        ctx.beginPath()
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, TAU)
        ctx.fill()
      } else if (p.kind === 'bubble') {
        ctx.globalAlpha *= 0.7
        ctx.beginPath()
        ctx.arc(0, 0, p.size, 0, TAU)
        ctx.stroke()
      } else {
        ctx.beginPath()
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * TAU
          const r = i % 2 ? p.size * 0.35 : p.size
          const x = Math.cos(a) * r
          const y = Math.sin(a) * r
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()
  }

  private drawEmotes(ctx: CanvasRenderingContext2D, g: HeroGeometry, s: number, accent: string): void {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${Math.round(16 * s)}px "DM Sans", "Segoe UI", system-ui, sans-serif`
    for (const e of this.emotes) {
      const t = clamp(e.age / e.life, 0, 1)
      ctx.globalAlpha = 1 - t * t
      ctx.fillStyle = e.color
      ctx.shadowColor = accent
      ctx.shadowBlur = 12
      ctx.fillText(e.text, e.x, e.y - t * 34 * s)
    }
    ctx.restore()
    void g
  }
}

export const heroFinger = new HeroFinger()
