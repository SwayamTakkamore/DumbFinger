import type { DrawContext, TickContext } from '../context'
import { toolForMechanic } from '../../data/tools'
import type { GameEvent, LevelConfig, Point, ToolKind } from '../../types/game'
import { HeroFinger, type HeroHit, type HeroZone } from '../HeroFinger'
import { LaidOutLevel } from './thumbMechanics'
import { circle, clamp, label, ParticleField, roundRect, TAU } from './kit'

export type HeroAction =
  | 'clip' | 'push' | 'file' | 'cream' | 'bubble' | 'wash' | 'massage'
  | 'hangnail' | 'paint' | 'bedazzle' | 'spa'
  | 'crack' | 'splinter-out' | 'bandage' | 'stitch' | 'cast' | 'tap' | 'pulse'
  | 'freeze' | 'thaw' | 'zap' | 'operate'
  | 'stretch' | 'gravity' | 'snap' | 'friction' | 'levitate' | 'magnet' | 'ice'
  | 'boing' | 'pendulum' | 'collide'
  | 'googly' | 'mustache' | 'crown' | 'gold' | 'moss' | 'muscle' | 'tattoo'
  | 'cyborg' | 'disco' | 'fashion'
  | 'moon' | 'star' | 'comet' | 'orbit' | 'solar' | 'portal' | 'dodge'
  | 'aurora' | 'wonder' | 'ascend'

export interface TargetSpec {
  zone: HeroZone
  label: string
  action: HeroAction
  count?: number
  color?: string
}

export interface ExpressiveOptions {
  targets: TargetSpec[]
  complete?: string
  tool?: ToolKind
}

export interface ExpressiveTarget extends TargetSpec {
  total: number
  hits: number
  done: boolean
}

export type ExpressiveConstructor = new (config: LevelConfig) => ExpressiveLevel

const EVENT_BY_ACTION: Partial<Record<HeroAction, GameEvent['type']>> = {
  clip: 'snip', hangnail: 'nick', crack: 'crack', bubble: 'bubble',
  cream: 'brush', paint: 'brush', file: 'brush', wash: 'brush', spa: 'brush',
  zap: 'zap', disco: 'zap', collide: 'zap', cyborg: 'zap', ascend: 'zap',
  massage: 'squish', stretch: 'squish', boing: 'squish', muscle: 'squish',
  gravity: 'squish', portal: 'squish', moon: 'squish', levitate: 'squish',
}

/** Shared stage behaviour for all fifty expressive modes. */
export abstract class ExpressiveLevel extends LaidOutLevel {
  hero = new HeroFinger()
  tool: ToolKind = 'hand'
  targets: ExpressiveTarget[] = []
  particles = new ParticleField(this.rng)
  protected complete = 'Beautifully done!'

  protected abstract recipe(): ExpressiveOptions

  protected layout(): void {
    const options = this.recipe()
    this.tool = options.tool ?? toolForMechanic(this.config.mechanic)
    this.complete = options.complete ?? 'Beautifully done!'
    this.targets = options.targets.map((spec) => ({
      ...spec,
      total: Math.max(1, Math.floor(spec.count ?? 1)),
      hits: 0,
      done: false,
    }))
    this.hero.clear()
    this.seedHazards()
    this.message = this.config.hint
  }

  private seedHazards(): void {
    for (const target of this.targets) {
      const point = this.zonePoint(target.zone)
      for (let i = 0; i < target.total; i += 1) {
        if (target.action === 'splinter-out') this.hero.addSplinter(point)
        else if (target.action === 'stitch' || target.action === 'bandage') this.hero.cutSkin(point)
        else if (target.action === 'bubble') this.hero.addBubble(point)
        else if (target.action === 'wash') this.hero.addDirt(2)
      }
    }
  }

  protected zonePoint(zone: HeroZone): Point {
    const g = this.hero.geometry()
    switch (zone) {
      case 'nail': return g.nail
      case 'cuticle': return g.cuticle
      case 'tip': return g.tip
      case 'pad': return g.pad
      case 'joint': return g.joints[1]
      case 'knuckle': return g.joints[2]
      case 'base': return g.root
      case 'shaft':
      default: return { x: (g.joints[0].x + g.joints[1].x) / 2, y: (g.joints[0].y + g.joints[1].y) / 2 }
    }
  }

  protected heroFor(ctx: TickContext | DrawContext): HeroFinger {
    this.hero = ctx.hero ?? this.hero
    return this.hero
  }

  update(ctx: TickContext): void {
    const hero = this.heroFor(ctx)
    if (!this.ensure(ctx)) return
    hero.update(ctx.dt, ctx.finger, { width: ctx.width, height: ctx.height })
    this.particles.update(ctx.dt)

    const active = this.targets.find((target) => !target.done)
    if (active) {
      const point = this.zonePoint(active.zone)
      this.focus = { x: point.x, y: point.y, r: 62 }
      this.message = `${active.label} · ${active.hits}/${active.total}`
    } else {
      this.focus = { x: hero.geometry().tip.x, y: hero.geometry().tip.y, r: 90 }
    }

    if (ctx.finger.isDown && !this.wasDown) {
      const target = this.targetAt(ctx.finger)
      if (target) {
        const hit = hero.hitTest(ctx.finger) ?? {
          zone: target.zone,
          point: this.zonePoint(target.zone),
          distance: 0,
        }
        this.respond(target, hit, ctx)
      } else {
        const hit = hero.hitTest(ctx.finger)
        if (hit) {
          hero.applyTool(this.tool, hit, ctx.finger, 'press')
          this.particles.spawn(hit.point.x, hit.point.y, this.config.accent, 6, 100, 2.5)
        }
      }
    }
    this.wasDown = ctx.finger.isDown

    const total = this.targets.reduce((sum, target) => sum + target.total, 0)
    const done = this.targets.reduce((sum, target) => sum + target.hits, 0)
    this.progress = total > 0 ? clamp(done / total, 0, 1) : 0
    if (this.status === 'running' && this.targets.length > 0 && this.targets.every((target) => target.done)) {
      this.win(this.complete)
    }
  }

  private wasDown = false

  private targetAt(p: Point): ExpressiveTarget | null {
    let closest: ExpressiveTarget | null = null
    let best = 62 * this.hero.scale
    for (const target of this.targets) {
      if (target.done) continue
      const d = Math.hypot(p.x - this.zonePoint(target.zone).x, p.y - this.zonePoint(target.zone).y)
      if (d < best) {
        best = d
        closest = target
      }
    }
    return closest
  }

  /** Applies one target interaction; public so tests can exercise mechanics directly. */
  respond(target: ExpressiveTarget, hit: HeroHit | null, ctx: TickContext): boolean {
    if (target.done || this.status !== 'running') return false
    const hero = this.heroFor(ctx)
    const point = hit?.point ?? this.zonePoint(target.zone)
    const color = target.color ?? this.config.accent
    this.applyAction(hero, target.action, point, ctx)
    target.hits = Math.min(target.total, target.hits + 1)
    target.done = target.hits >= target.total
    const total = this.targets.reduce((sum, t) => sum + t.total, 0)
    this.award(Math.ceil(this.config.thresholds.three / Math.max(1, total)), target.done ? 'done!' : undefined, point.x, point.y)
    this.particles.spawn(point.x, point.y, color, 11, 160, 3.2)
    const event = EVENT_BY_ACTION[target.action] ?? 'hit'
    this.emit(event, { x: point.x, y: point.y, amount: 1, text: target.label })
    return true
  }

  private applyAction(hero: HeroFinger, action: HeroAction, point: Point, ctx: TickContext): void {
    const speedAngle = Math.atan2(ctx.finger.vy, ctx.finger.vx)
    switch (action) {
      case 'clip': hero.clipNail(point); break
      case 'push': hero.bend(0.25, 0.45); hero.squishNow(0.3); hero.emote('tucked!', '#ffe9c9'); break
      case 'file': hero.fileNail(0.22); break
      case 'cream': hero.squishNow(0.32); hero.paintNail('#ffd7b0'); break
      case 'bubble': hero.addBubble(point); break
      case 'wash': hero.cleanNail(); break
      case 'massage': hero.tickle(); hero.poke(point); break
      case 'hangnail': hero.nickNailBed(point); break
      case 'paint': hero.paintNail(this.config.accent); break
      case 'bedazzle': hero.bedazzle(this.config.accent); break
      case 'spa':
        hero.cleanNail(); hero.paintNail('#ffc6e8'); hero.bedazzle('#bdefff'); hero.emote('spa day!', '#ffd7f2')
        break
      case 'crack': hero.knuckleCrack(point); break
      case 'splinter-out': hero.removeSplinter(point); hero.emote('got it!', '#ffe1a8'); break
      case 'bandage': hero.bandage(point); break
      case 'stitch': hero.stitch(point); break
      case 'cast': hero.bandage(point); hero.paintNail('#f3eee2'); break
      case 'tap': hero.poke(point, 'pad'); hero.emote('tap!', '#ffe9a8'); break
      case 'pulse': hero.emote('thump…', '#ff9fa8'); hero.squishNow(0.3); break
      case 'freeze': hero.freeze(0.55); break
      case 'thaw': hero.thaw(0.55); break
      case 'zap': hero.zap(); break
      case 'operate': hero.stitch(point); hero.bandage(point); hero.setXray(true); break
      case 'stretch': hero.stretchBy(0.24, speedAngle); break
      case 'gravity': hero.bend(-0.85, 0.8); hero.squishNow(0.42); break
      case 'snap': hero.bend(1.05, 1); hero.emote('boing!', '#ffe9a8'); break
      case 'friction': hero.addSunburn(0.22); hero.emote('warm!', '#ff9f7a'); break
      case 'levitate': hero.bounceVel += 1.8; hero.addBubble(point); break
      case 'magnet': hero.stretchBy(0.14, speedAngle); hero.bend(0.42, 0.4); break
      case 'ice': hero.freeze(0.4); break
      case 'boing': hero.bounceVel += 2.2; hero.squishNow(0.52); hero.emote('boing!', '#c9ffe1'); break
      case 'pendulum': hero.bend(point.x > this.cx ? 0.7 : -0.7, 0.62); break
      case 'collide': hero.zap(); hero.stretchBy(0.2, speedAngle); break
      case 'googly': hero.toggleGoogly(); break
      case 'mustache': hero.toggleMustache(); break
      case 'crown': hero.addCrown(); break
      case 'gold': hero.setGold(true); break
      case 'moss': hero.bloomMoss(); break
      case 'muscle': hero.pumpMuscle(); break
      case 'tattoo': hero.paintNail('#7b5cff'); hero.emote('inked!', '#cbb6ff'); break
      case 'cyborg': hero.setCyborg(0.34); break
      case 'disco': hero.zap(); hero.paintNail('#9ff5ff'); break
      case 'fashion': hero.addCrown(); hero.setGold(true); hero.bedazzle(); break
      case 'moon': hero.tickle(); hero.poke(point, 'pad'); break
      case 'star': hero.paintNail('#ffe9a8'); hero.bedazzle('#fff2b5'); break
      case 'comet': hero.bend(1, 1); hero.emote('whoosh!', '#bdefff'); break
      case 'orbit': hero.addRing(this.config.accent, 1); hero.bend(0.3, 0.3); break
      case 'solar': hero.addSunburn(0.4); hero.cleanNail(); break
      case 'portal': hero.stretchBy(0.3, speedAngle); hero.emote('whoa!', '#d7b6ff'); break
      case 'dodge': hero.bend(-0.85, 0.72); hero.squishNow(0.3); break
      case 'aurora': hero.paintNail('#9fffe0'); hero.bedazzle('#bdefff'); break
      case 'wonder': hero.emote('wonder!', '#ffe9a8'); hero.squishNow(0.35); break
      case 'ascend': hero.addCrown(); hero.setGold(true); hero.zap(); hero.emote('ASCEND!', '#fff3c4'); break
    }
  }

  draw(ctx: DrawContext): void {
    const hero = this.heroFor(ctx)
    if (!this.ensure(ctx)) return
    const c = ctx.ctx
    this.particles.draw(c)
    hero.draw(c, ctx.skin, ctx.accent)

    // Rings, progress arcs and labels render above the hero. A subtle dark pill
    // behind each label keeps it 100% readable over any skin tone or effect.
    for (const target of this.targets) {
      const point = this.zonePoint(target.zone)
      const radius = 25 + Math.sin(ctx.time * 3 + target.hits) * 3
      circle(c, point.x, point.y, radius, target.done ? 'rgba(242,239,233,.45)' : ctx.accent, undefined, 1.5)
      if (!target.done) {
        c.save()
        c.strokeStyle = ctx.accent
        c.lineWidth = 1.5
        c.beginPath()
        c.arc(point.x, point.y, radius + 6, -Math.PI / 2, -Math.PI / 2 + TAU * (target.hits / target.total))
        c.stroke()
        c.restore()

        const text = `${target.label} ${target.hits}/${target.total}`
        const labelY = point.y - radius - 15
        c.save()
        c.font = '600 11px "DM Sans", "Segoe UI", system-ui, sans-serif'
        const textWidth = c.measureText(text).width
        roundRect(c, point.x - textWidth / 2 - 7, labelY - 9, textWidth + 14, 18, 7)
        c.fillStyle = 'rgba(12,12,14,0.88)'
        c.fill()
        c.strokeStyle = 'rgba(242,239,233,0.11)'
        c.lineWidth = 1
        c.stroke()
        c.restore()
        label(c, text, point.x, labelY, 11, '#f2efe9')
      }
    }
  }
}

export function expressiveLevel(
  name: string,
  options: ExpressiveOptions,
): ExpressiveConstructor {
  return class extends ExpressiveLevel {
    constructor(config: LevelConfig) {
      super(config)
      Object.defineProperty(this, 'name', { value: name, configurable: true })
    }
    protected recipe(): ExpressiveOptions { return options }
  }
}

export const target = (
  zone: HeroZone,
  labelText: string,
  action: HeroAction,
  count = 1,
  color?: string,
): TargetSpec => ({ zone, label: labelText, action, count, color })
