import { TOOL_LABELS } from '../../data/tools'
import type { DrawContext, TickContext } from '../context'
import type { GameEvent, ToolKind } from '../../types/game'
import type { HeroHit } from '../HeroFinger'
import {
  circle, label, roundRect, TAU,
} from './kit'
import {
  ExpressiveLevel, expressiveLevel, target,
  type ExpressiveConstructor, type ExpressiveOptions,
} from './expressive'

// 41 ── Moon Petting ────────────────────────────────────────────────────────
const MoonPettingLevel = expressiveLevel('MoonPettingLevel', {
  targets: [
    target('pad', 'PET', 'moon', 3, '#fff3c4'),
    target('tip', 'PET', 'moon', 2, '#fff3c4'),
  ],
  complete: 'The moon is purring!',
})

// 42 ── Star Map ────────────────────────────────────────────────────────────
const StarMapLevel = expressiveLevel('StarMapLevel', {
  targets: [
    target('nail', 'CHART', 'star', 3, '#ffe9a8'),
    target('shaft', 'CHART', 'star', 2, '#ffe9a8'),
  ],
  complete: 'Constellation complete!',
})

// 43 ── Comet Flick ─────────────────────────────────────────────────────────
const CometFlickLevel = expressiveLevel('CometFlickLevel', {
  targets: [
    target('tip', 'FLICK', 'comet', 3, '#bdefff'),
    target('joint', 'FLICK', 'comet', 2, '#bdefff'),
  ],
  complete: 'Comet launched!',
})

// 44 ── Gravity Orbit ───────────────────────────────────────────────────────
const GravityOrbitLevel = expressiveLevel('GravityOrbitLevel', {
  targets: [
    target('joint', 'ORBIT', 'orbit', 3, '#ffe9a8'),
    target('tip', 'ORBIT', 'orbit', 2, '#ffe9a8'),
  ],
  complete: 'Stable orbit!',
})

// 45 ── Solar Scrub ─────────────────────────────────────────────────────────
const SolarScrubLevel = expressiveLevel('SolarScrubLevel', {
  targets: [
    target('nail', 'SCRUB', 'solar', 3, '#ffd76b'),
    target('pad', 'SCRUB', 'solar', 2, '#ff9f7a'),
  ],
  complete: 'Solar polished!',
})

// 46 ── Portal Pinch ────────────────────────────────────────────────────────
const PortalPinchLevel = expressiveLevel('PortalPinchLevel', {
  targets: [
    target('tip', 'PINCH', 'portal', 3, '#d7b6ff'),
    target('cuticle', 'PINCH', 'portal', 2, '#d7b6ff'),
  ],
  complete: 'Portal stabilized!',
})

// 47 ── Black Hole Dodge ────────────────────────────────────────────────────
const BlackHoleDodgeLevel = expressiveLevel('BlackHoleDodgeLevel', {
  targets: [
    target('tip', 'DODGE', 'dodge', 3, '#c9b6ff'),
    target('pad', 'DODGE', 'dodge', 2, '#c9b6ff'),
  ],
  complete: 'Escaped the event horizon!',
})

// 48 ── Aurora Weave ────────────────────────────────────────────────────────
const AuroraWeaveLevel = expressiveLevel('AuroraWeaveLevel', {
  targets: [
    target('nail', 'WEAVE', 'aurora', 3, '#9fffe0'),
    target('shaft', 'WEAVE', 'aurora', 2, '#bdefff'),
  ],
  complete: 'Aurora woven!',
})

interface BeltSlot {
  tool: ToolKind
  x: number
  y: number
  w: number
  h: number
  color: string
}

const SANDBOX_TOOLS: Array<{ tool: ToolKind; color: string }> = [
  { tool: 'hand', color: '#ffe6bd' },
  { tool: 'clipper', color: '#c9ffe1' },
  { tool: 'brush', color: '#ff9fc9' },
  { tool: 'tweezers', color: '#ffe1a8' },
  { tool: 'hammer', color: '#ffe9a8' },
  { tool: 'freeze', color: '#c9f4ff' },
  { tool: 'zap', color: '#d7b6ff' },
  { tool: 'wand', color: '#fff3c4' },
]

const TOOL_EVENT: Partial<Record<ToolKind, GameEvent['type']>> = {
  clipper: 'snip', brush: 'brush', freeze: 'bubble', zap: 'zap', hammer: 'crack', hand: 'squish',
}

// 49 ── Ultimate Finger Sandbox ─────────────────────────────────────────────
class SandboxToolbeltLevel extends ExpressiveLevel {
  toolbelt: BeltSlot[] = []
  selectedTool: ToolKind = 'hand'
  usedTools = new Set<ToolKind>()
  private beltWasDown = false

  protected recipe(): ExpressiveOptions {
    return { targets: [], tool: 'belt', complete: 'Master of every tool!' }
  }

  protected layout(): void {
    super.layout()
    const gap = 8
    const width = Math.min(96, (this.W - 80 - gap * (SANDBOX_TOOLS.length - 1)) / SANDBOX_TOOLS.length)
    const total = width * SANDBOX_TOOLS.length + gap * (SANDBOX_TOOLS.length - 1)
    const startX = this.cx - total / 2
    const y = this.H - 108
    this.toolbelt = SANDBOX_TOOLS.map((entry, i) => ({
      ...entry,
      x: startX + i * (width + gap),
      y,
      w: width,
      h: 48,
    }))
    this.selectedTool = 'hand'
    this.tool = 'hand'
    this.usedTools = new Set<ToolKind>()
    this.message = 'Choose a tool, then poke the Hero Finger'
  }

  update(ctx: TickContext): void {
    const hero = this.heroFor(ctx)
    if (!this.ensure(ctx)) return
    hero.update(ctx.dt, ctx.finger, { width: ctx.width, height: ctx.height })
    this.particles.update(ctx.dt)
    this.focus = { x: hero.geometry().tip.x, y: hero.geometry().tip.y, r: 100 }

    if (ctx.finger.isDown && !this.beltWasDown) {
      const slot = this.toolbelt.find((s) =>
        ctx.finger.x >= s.x && ctx.finger.x <= s.x + s.w && ctx.finger.y >= s.y && ctx.finger.y <= s.y + s.h)
      if (slot) {
        this.selectedTool = slot.tool
        this.tool = slot.tool
        this.emit('tool', { tool: slot.tool, x: slot.x + slot.w / 2, y: slot.y + slot.h / 2, text: TOOL_LABELS[slot.tool] })
        this.particles.spawn(slot.x + slot.w / 2, slot.y + slot.h / 2, slot.color, 8, 90, 2.6)
        hero.emote(TOOL_LABELS[slot.tool], slot.color)
      } else {
        const hit: HeroHit = hero.hitTest(ctx.finger) ?? {
          zone: 'pad',
          point: hero.geometry().pad,
          distance: 0,
        }
        hero.applyTool(this.selectedTool, hit, ctx.finger, 'press')
        this.particles.spawn(hit.point.x, hit.point.y, TOOL_LABELS[this.selectedTool] ? '#fff3c4' : '#ffffff', 10, 150, 3)
        const event = TOOL_EVENT[this.selectedTool] ?? 'hit'
        this.emit(event, { x: hit.point.x, y: hit.point.y, tool: this.selectedTool })
        if (!this.usedTools.has(this.selectedTool)) {
          this.usedTools.add(this.selectedTool)
          this.award(Math.ceil(this.config.thresholds.three / this.toolbelt.length), `used ${TOOL_LABELS[this.selectedTool]}`)
        }
      }
    }
    this.beltWasDown = ctx.finger.isDown
    this.progress = this.usedTools.size / Math.max(1, this.toolbelt.length)
    this.message = `${TOOL_LABELS[this.selectedTool]} · ${this.usedTools.size}/${this.toolbelt.length} tools tried`
    if (this.status === 'running' && this.usedTools.size >= this.toolbelt.length) {
      this.win('Ultimate sandbox cleared!')
    }
  }

  draw(ctx: DrawContext): void {
    const hero = this.heroFor(ctx)
    if (!this.ensure(ctx)) return
    this.particles.draw(ctx.ctx)
    hero.draw(ctx.ctx, ctx.skin, ctx.accent)

    for (const slot of this.toolbelt) {
      const active = slot.tool === this.selectedTool
      ctx.ctx.save()
      ctx.ctx.fillStyle = active ? '#f2efe9' : '#0c0c0e'
      ctx.ctx.strokeStyle = active ? '#f2efe9' : 'rgba(242,239,233,0.11)'
      ctx.ctx.lineWidth = 1
      roundRect(ctx.ctx, slot.x, slot.y, slot.w, slot.h, 12)
      ctx.ctx.fill()
      ctx.ctx.stroke()
      ctx.ctx.restore()
      label(ctx.ctx, TOOL_LABELS[slot.tool], slot.x + slot.w / 2, slot.y + 18, 9, active ? '#0c0c0e' : '#f2efe9')
      circle(ctx.ctx, slot.x + slot.w / 2, slot.y + 34, 6, active ? '#0c0c0e' : 'rgba(242,239,233,0.5)', undefined, 1)
      if (this.usedTools.has(slot.tool)) {
        circle(ctx.ctx, slot.x + slot.w - 8, slot.y + 8, 4, '#f2efe9', '#0c0c0e', 1)
      }
    }
  }
}

// 50 ── Ascension of the Finger (BOSS FINALE) ───────────────────────────────
class FingerAscensionLevel extends ExpressiveLevel {
  protected recipe(): ExpressiveOptions {
    return {
      targets: [
        target('pad', 'GATHER', 'wonder', 2, '#fff3c4'),
        target('joint', 'ORBIT', 'orbit', 2, '#ffe9a8'),
        target('nail', 'AURORA', 'aurora', 2, '#9fffe0'),
        target('shaft', 'GILD', 'gold', 2, '#ffd76b'),
        target('tip', 'ASCEND', 'ascend', 2, '#fff3c4'),
      ],
      complete: 'The Finger has ascended!',
    }
  }

  draw(ctx: DrawContext): void {
    const hero = this.heroFor(ctx)
    super.draw(ctx)
    if (!this.ensure(ctx)) return
    const tip = hero.geometry().tip
    ctx.ctx.save()
    ctx.ctx.globalAlpha = 0.35 + Math.sin(ctx.time * 2) * 0.12
    ctx.ctx.strokeStyle = ctx.accent
    ctx.ctx.lineWidth = 2
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + ctx.time * 0.2
      ctx.ctx.beginPath()
      ctx.ctx.moveTo(tip.x + Math.cos(a) * 38, tip.y + Math.sin(a) * 38)
      ctx.ctx.lineTo(tip.x + Math.cos(a) * 88, tip.y + Math.sin(a) * 88)
      ctx.ctx.stroke()
    }
    ctx.ctx.restore()
  }
}

export const cosmicAndSandboxLevels: ExpressiveConstructor[] = [
  MoonPettingLevel,
  StarMapLevel,
  CometFlickLevel,
  GravityOrbitLevel,
  SolarScrubLevel,
  PortalPinchLevel,
  BlackHoleDodgeLevel,
  AuroraWeaveLevel,
  SandboxToolbeltLevel,
  FingerAscensionLevel,
]
