import { describe, expect, it } from 'vitest'
import { SKINS } from '../data/skins'
import { CHAPTERS } from '../data/chapters'
import { LEVELS, LEVEL_BY_ID, MAX_STARS } from '../data/levels'
import { createLevel, isBossLevel } from '../engine/levels/bossAndSpecial'
import { fingerRenderer } from '../engine/FingerRenderer'
import { FingerTracker } from '../engine/FingerTracker'
import { HeroFinger, type HeroZone } from '../engine/HeroFinger'
import type { BaseLevel, TickContext, DrawContext } from '../engine/context'
import {
  emptyFinger,
  starsForScore,
  type FingerState,
  type GameEvent,
  type Point,
  type ToolKind,
} from '../types/game'
import {
  defaultSave,
  highestUnlockedLevel,
  isLevelUnlocked,
  isSkinUnlocked,
  recordResult,
  sanitizeSave,
  totalStars,
  unlockedSkins,
  withExplorer,
  withSkin,
} from './progress'

function mockCanvasContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined }
  const target: Record<string, unknown> = {}
  return new Proxy(target, {
    get(obj, prop: string) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient
      if (prop === 'measureText') return () => ({ width: 10 })
      if (prop in obj) return obj[prop]
      return () => undefined
    },
    set(obj, prop: string, value) {
      obj[prop] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

function fingerAt(patch: Partial<FingerState>): FingerState {
  return Object.assign(emptyFinger(), patch)
}

const FRAMES: FingerState[] = [
  fingerAt({ x: 450, y: 300, isDown: true, activeGesture: 'POKE', pressure: 0.5 }),
  fingerAt({ x: 452, y: 305, isDown: true, holdMs: 620, speed: 8, activeGesture: 'HOLD' }),
  fingerAt({ x: 520, y: 260, px: 470, py: 290, isDown: true, speed: 780, vx: 620, vy: -340, tracePoints: [{ x: 450, y: 300 }, { x: 520, y: 260 }], activeGesture: 'TRACE' }),
  fingerAt({ x: 600, y: 210, px: 520, py: 260, isDown: false, speed: 1400, vx: 1100, vy: -700, flickImpulse: 1200, flickWindow: 180, flickAngle: -0.56, activeGesture: 'FLICK' }),
  fingerAt({ x: 430, y: 310, isDown: true, speed: 420, vx: 400, vy: 0, scrubHeat: 0.82, scrubCount: 3, activeGesture: 'SCRUB' }),
  fingerAt({ x: 505, y: 255, isDown: true, speed: 260, orbitDelta: 2.4, orbitSpeed: 3.4, orbitAngle: 1.1, activeGesture: 'ORBIT' }),
  fingerAt({ x: 470, y: 285, isDown: false, speed: 40, activeGesture: 'IDLE' }),
]

describe('level catalogue', () => {
  it('has exactly 50 contiguous level ids', () => {
    expect(LEVELS).toHaveLength(50)
    expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1))
    for (const level of LEVELS) expect(LEVEL_BY_ID[level.id]).toBe(level)
  })

  it('has ten levels per chapter', () => {
    for (const chapter of CHAPTERS) {
      expect(LEVELS.filter((l) => l.chapter === chapter.id)).toHaveLength(10)
    }
  })

  it('has unique titles and valid star thresholds', () => {
    expect(new Set(LEVELS.map((l) => l.title)).size).toBe(LEVELS.length)
    expect(MAX_STARS).toBe(150)
    for (const level of LEVELS) {
      const { one, two, three } = level.thresholds
      for (const value of [one, two, three]) {
        expect(Number.isFinite(value)).toBe(true)
        expect(value).toBeGreaterThan(0)
      }
      // Time limit 0 means the untimed Ultimate Finger Sandbox.
      expect(Number.isFinite(level.timeLimit)).toBe(true)
      expect(level.timeLimit).toBeGreaterThanOrEqual(0)
      expect(one).toBeLessThanOrEqual(two)
      expect(two).toBeLessThanOrEqual(three)
      expect(starsForScore(level, 0)).toBe(0)
      expect(starsForScore(level, one)).toBe(1)
      expect(starsForScore(level, two)).toBe(2)
      expect(starsForScore(level, three)).toBe(3)
    }
  })

  it('marks the five chapter bosses and resolves every level', () => {
    expect([10, 20, 30, 40, 50].every(isBossLevel)).toBe(true)
    expect([1, 11, 21, 31, 41].some(isBossLevel)).toBe(false)
    for (const level of LEVELS) expect(() => createLevel(level.id)).not.toThrow()
  })
})

describe('all 50 mechanics', () => {
  for (const config of LEVELS) {
    it(`level ${config.id} (${config.title}) survives poke/hold/drag/flick/scrub/orbit frames`, () => {
      const level = createLevel(config.id)
      const hero = new HeroFinger()
      hero.reset(960, 640)
      const ctx = mockCanvasContext()
      let now = 1000

      for (const finger of FRAMES) {
        now += 16.7
        const tick: TickContext = {
          dt: 1 / 60,
          time: (now - 1000) / 1000,
          finger,
          width: 960,
          height: 640,
          now,
          emit: () => undefined,
          renderer: fingerRenderer,
          hero,
        }
        expect(() => level.tick(tick)).not.toThrow()
        const draw: DrawContext = {
          ctx,
          width: 960,
          height: 640,
          time: tick.time,
          dt: tick.dt,
          finger,
          skin: SKINS[0],
          accent: config.accent,
          hero,
        }
        expect(() => level.draw(draw)).not.toThrow()
        expect(Number.isFinite(level.score)).toBe(true)
        expect(Number.isFinite(level.progress)).toBe(true)
        expect(Number.isFinite(level.elapsed)).toBe(true)
      }

      level.drainEvents()
    })
  }
})

describe('save and unlock logic', () => {
  it('starts clean and sanitizes corrupt data', () => {
    const fresh = defaultSave()
    expect(totalStars(fresh)).toBe(0)
    expect(isLevelUnlocked(fresh, 1)).toBe(true)
    expect(isLevelUnlocked(fresh, 2)).toBe(false)

    const dirty = sanitizeSave({
      version: 99,
      stars: { 1: -4, 2: Infinity, 3: 2.7, 4: 7 },
      best: { 1: -100 },
      skin: 'not-a-skin',
      muted: 'yes' as unknown as boolean,
      explorer: 1 as unknown as boolean,
      totalWonders: -3,
    })
    expect(dirty.stars[1]).toBe(0)
    expect(dirty.stars[3]).toBe(2)
    expect(dirty.stars[4]).toBe(3)
    expect(dirty.best[1]).toBe(0)
    expect(dirty.skin).toBe('porcelain')
    expect(dirty.muted).toBe(false)
    expect(dirty.explorer).toBe(false)
    expect(dirty.totalWonders).toBe(0)
  })

  it('records only improvements without mutating the previous save', () => {
    const first = recordResult(defaultSave(), 1, 420, 1)
    expect(first.stars[1]).toBe(1)
    expect(first.best[1]).toBe(420)
    expect(first.totalWonders).toBe(1)
    expect(defaultSave().stars[1]).toBeUndefined()

    const worse = recordResult(first, 1, 100, 1)
    expect(worse).toBe(first)

    const better = recordResult(first, 1, 900, 3)
    expect(better.stars[1]).toBe(3)
    expect(better.best[1]).toBe(900)
    expect(recordResult(first, 999, 10000, 3)).toBe(first)
  })

  it('unlocks levels and skins by stars, with explorer bypass', () => {
    let save = recordResult(defaultSave(), 1, 100, 3)
    expect(isLevelUnlocked(save, 2)).toBe(true)
    expect(isLevelUnlocked(save, 3)).toBe(false)
    expect(highestUnlockedLevel(save)).toBe(2)

    expect(isSkinUnlocked(save, 'porcelain')).toBe(true)
    expect(isSkinUnlocked(save, 'obsidian-neon')).toBe(false)
    expect(withSkin(save, 'obsidian-neon')).toBe(save)

    for (const level of LEVELS.slice(0, 5)) save = recordResult(save, level.id, 100, 3)
    expect(totalStars(save)).toBe(15)
    expect(isSkinUnlocked(save, 'obsidian-neon')).toBe(true)
    expect(isSkinUnlocked(save, 'midas-gold')).toBe(true)
    expect(isSkinUnlocked(save, 'ink-sketch')).toBe(false)
    expect(unlockedSkins(save)).toEqual(['porcelain', 'obsidian-neon', 'midas-gold'])
    expect(withSkin(save, 'midas-gold').skin).toBe('midas-gold')

    const explorer = withExplorer(defaultSave(), true)
    expect(isLevelUnlocked(explorer, 50)).toBe(true)
    expect(highestUnlockedLevel(explorer)).toBe(50)
  })
})

function levelTick(time: number, finger: FingerState, overrides: Partial<TickContext> = {}): TickContext {
  return {
    dt: 1 / 60,
    time,
    finger,
    width: 960,
    height: 640,
    now: 1000 + time * 1000,
    emit: () => undefined,
    renderer: fingerRenderer,
    ...overrides,
  }
}

describe('orbit step tracking', () => {
  it('reports only the current frame\'s angular movement and resets it', () => {
    const tracker = new FingerTracker()
    tracker.setFocus({ x: 500, y: 300 }, 120)
    tracker.begin(600, 300, 1000)
    tracker.move(592, 277, 1016)
    tracker.move(566, 258, 1032)

    let state = tracker.tick(1032)
    const cumulative = state.orbitDelta
    expect(state.orbitStep).toBeCloseTo(cumulative, 6)
    expect(Math.abs(state.orbitStep)).toBeGreaterThan(0.5)

    state = tracker.tick(1048)
    expect(state.orbitStep).toBe(0)
    expect(state.orbitDelta).toBe(cumulative)

    tracker.move(550, 253, 1064)
    state = tracker.tick(1064)
    expect(state.orbitStep).not.toBe(0)
    expect(Math.abs(state.orbitStep)).toBeLessThan(Math.abs(cumulative))
    expect(state.orbitDelta).toBeCloseTo(cumulative + state.orbitStep, 6)
  })

  it('stamps the latest input time for idle detection', () => {
    const tracker = new FingerTracker()
    tracker.begin(100, 100, 2000)
    expect(tracker.state.lastMoveMs).toBe(2000)
    tracker.move(110, 110, 2100)
    expect(tracker.state.lastMoveMs).toBe(2100)
    tracker.end(110, 110, 2150)
    expect(tracker.state.lastMoveMs).toBe(2150)
  })
})

interface ExpressiveState {
  hero: HeroFinger
  targets: Array<{ zone: HeroZone; hits: number; total: number; done: boolean }>
  tool: ToolKind
  selectedTool?: ToolKind
  toolbelt?: Array<{ tool: ToolKind; x: number; y: number; w: number; h: number }>
  usedTools?: Set<ToolKind>
}

function expressiveState(level: BaseLevel): ExpressiveState {
  return level as unknown as ExpressiveState
}

function freshHero(): HeroFinger {
  const hero = new HeroFinger()
  hero.reset(960, 640)
  return hero
}

function zonePoint(hero: HeroFinger, zone: HeroZone): Point {
  const g = hero.geometry()
  switch (zone) {
    case 'nail': return g.nail
    case 'cuticle': return g.cuticle
    case 'tip': return g.tip
    case 'pad': return g.pad
    case 'joint': return g.joints[1]
    case 'knuckle': return g.joints[2]
    case 'base': return g.root
    default: return {
      x: (g.joints[0].x + g.joints[1].x) / 2,
      y: (g.joints[0].y + g.joints[1].y) / 2,
    }
  }
}

function frame(level: BaseLevel, hero: HeroFinger, time: number, finger: FingerState): GameEvent[] {
  level.tick(levelTick(time, finger, { hero }))
  return level.drainEvents()
}

function pressAt(level: BaseLevel, hero: HeroFinger, p: Point, time: number): GameEvent[] {
  const release = frame(level, hero, time, fingerAt({ x: 60, y: 60, isDown: false, activeGesture: 'IDLE' }))
  const press = frame(level, hero, time + 1 / 60, fingerAt({
    x: p.x,
    y: p.y,
    isDown: true,
    pressure: 0.6,
    activeGesture: 'POKE',
  }))
  return [...release, ...press]
}

describe('Hero Finger anatomy and physics', () => {
  it('builds a three-phalanx skeleton with precise hit zones', () => {
    const hero = freshHero()
    const g = hero.geometry()
    expect(g.joints).toHaveLength(4)
    expect(g.joints[0]).toEqual(g.root)
    expect(hero.hitTest(g.nail)?.zone).toBe('nail')
    expect(hero.hitTest(g.joints[1])?.zone).toBe('joint')
    expect(hero.hitTest(g.root)?.zone).toBe('base')
    expect(hero.hitTest({ x: -999, y: -999 })).toBeNull()
  })

  it('springs from pokes and flinches, then settles back toward rest', () => {
    const hero = freshHero()
    hero.poke(hero.geometry().tip, 'tip')
    expect(hero.squish).toBeGreaterThan(0)
    expect(hero.bounceVel).toBeGreaterThan(0)

    hero.bend(1, 1)
    expect(hero.bendVel).toBeGreaterThan(0)
    for (let i = 0; i < 60; i += 1) hero.update(1 / 60)
    expect(Math.abs(hero.bendVel)).toBeLessThan(0.05)
    expect(hero.squish).toBeLessThan(0.1)
    expect(Math.abs(hero.bounce)).toBeLessThan(1)
    expect(Number.isFinite(hero.bends[2])).toBe(true)
  })

  it('tracks expressive nail, injury and costume states', () => {
    const hero = freshHero()
    expect(hero.clipNail()).toBe(true)
    expect(hero.clipCount).toBe(1)
    expect(hero.nailLength).toBeLessThan(0.72)
    expect(hero.particles.some((p) => p.kind === 'shard' && Number.isFinite(p.spin))).toBe(true)
    expect(hero.emotes.some((e) => e.text === '*SNIP!*')).toBe(true)

    expect(hero.nickNailBed()).toBe(true)
    expect(hero.bendVel).toBeLessThan(0)
    expect(hero.blush).toBe(1)
    expect(hero.flash).toBe(1)
    expect(hero.cuts.length).toBe(1)
    expect(hero.emotes.some((e) => e.text === 'ouch!')).toBe(true)

    hero.paintNail('#ff77aa')
    hero.bedazzle('#bdefff')
    expect(hero.nailColor).toBe('#ff77aa')
    expect(hero.gems.length).toBeGreaterThan(0)

    hero.freeze(0.8)
    hero.addSunburn(0.4)
    hero.addRing('#ffd76b', 1)
    hero.toggleGoogly()
    hero.setGold(true)
    hero.setCyborg(0.5)
    hero.bloomMoss()
    hero.pumpMuscle()
    expect(hero.frost).toBeGreaterThan(0)
    expect(hero.sunburn).toBeGreaterThan(0)
    expect(hero.rings.length).toBe(1)
    expect(hero.googly).toBe(true)
    expect(hero.gold).toBeGreaterThan(0)
    expect(hero.cyborg).toBeGreaterThan(0)
    expect(hero.moss).toBeGreaterThan(0)
    expect(hero.muscle).toBeGreaterThan(0)
  })
})

describe('expressive mechanic regressions', () => {
  it('Nail Clipper clips cleanly with a snip, shard, squish and happy wiggle', () => {
    const level = createLevel(1)
    const hero = freshHero()
    frame(level, hero, 0, fingerAt({ x: 60, y: 60, isDown: false }))

    const firstPoint = zonePoint(hero, expressiveState(level).targets[0].zone)
    const events = pressAt(level, hero, firstPoint, 0.05)
    expect(events.filter((e) => e.type === 'snip').length).toBe(1)
    expect(hero.clipCount).toBe(1)
    expect(hero.squish).toBeGreaterThanOrEqual(0.62)
    expect(hero.wiggle).toBeGreaterThanOrEqual(0.85)
    expect(hero.particles.some((p) => p.kind === 'shard')).toBe(true)
    expect(hero.emotes.some((e) => e.text === '*SNIP!*' || e.text === 'clean!')).toBe(true)

    for (let i = 1; i < 4; i += 1) {
      pressAt(level, hero, zonePoint(hero, expressiveState(level).targets[0].zone), 0.05 + i * 0.1)
    }
    expect(hero.clipCount).toBe(4)
    expect(level.status).toBe('won')
  })

  it('Knuckle Cracker rewards knuckle and joint cracks with an audible recoil', () => {
    const level = createLevel(11)
    const hero = freshHero()
    frame(level, hero, 0, fingerAt({ x: 60, y: 60, isDown: false }))

    const events: GameEvent[] = []
    for (let i = 0; i < 2; i += 1) {
      events.push(...pressAt(level, hero, zonePoint(hero, 'knuckle'), 0.05 + i * 0.1))
    }
    for (let i = 0; i < 2; i += 1) {
      events.push(...pressAt(level, hero, zonePoint(hero, 'joint'), 0.25 + i * 0.1))
    }

    expect(events.filter((e) => e.type === 'crack').length).toBe(4)
    expect(hero.cracks).toBe(4)
    expect(hero.squish).toBeGreaterThan(0)
    expect(hero.emotes.some((e) => e.text === 'CRACK!')).toBe(true)
    expect(level.status).toBe('won')
  })

  it('Rubber Stretch extends the finger on tip and shaft pulls', () => {
    const level = createLevel(21)
    const hero = freshHero()
    frame(level, hero, 0, fingerAt({ x: 60, y: 60, isDown: false }))

    for (let i = 0; i < 3; i += 1) {
      pressAt(level, hero, zonePoint(hero, 'tip'), 0.05 + i * 0.1)
    }
    for (let i = 0; i < 2; i += 1) {
      pressAt(level, hero, zonePoint(hero, 'shaft'), 0.35 + i * 0.1)
    }

    expect(hero.stretch).toBeGreaterThan(0)
    expect(hero.bendTargets[1]).toBeGreaterThan(-0.06)
    expect(level.status).toBe('won')
  })

  it('Deep Freeze accumulates frost across tip, shaft and joint targets', () => {
    const level = createLevel(18)
    const hero = freshHero()
    frame(level, hero, 0, fingerAt({ x: 60, y: 60, isDown: false }))

    for (const zone of ['tip', 'shaft', 'joint'] as const) {
      for (let i = 0; i < 2; i += 1) {
        pressAt(level, hero, zonePoint(hero, zone), 0.05 + (['tip', 'shaft', 'joint'].indexOf(zone) * 2 + i) * 0.1)
      }
    }

    expect(hero.frost).toBeGreaterThan(0.5)
    expect(hero.particles.some((p) => p.kind === 'snow')).toBe(true)
    expect(level.status).toBe('won')
  })

  it('Ultimate Finger Sandbox tool belt selects tools and tracks every tool used', () => {
    const level = createLevel(49)
    const hero = freshHero()
    frame(level, hero, 0, fingerAt({ x: 60, y: 60, isDown: false }))

    const state = expressiveState(level)
    expect(state.tool).toBe('hand')
    expect(state.toolbelt?.length).toBe(8)
    const slots = state.toolbelt ?? []
    expect(slots.map((s) => s.tool)).toEqual(['hand', 'clipper', 'brush', 'tweezers', 'hammer', 'freeze', 'zap', 'wand'])

    let time = 0.05
    const events: GameEvent[] = []
    for (const slot of slots) {
      events.push(...pressAt(level, hero, { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 }, time))
      time += 0.1
      expect(state.selectedTool).toBe(slot.tool)
      expect(state.tool).toBe(slot.tool)
      events.push(...pressAt(level, hero, zonePoint(hero, 'pad'), time))
      time += 0.1
    }

    expect(events.filter((e) => e.type === 'tool' && e.tool === 'clipper').length).toBe(1)
    expect(state.usedTools?.size).toBe(8)
    expect(level.progress).toBe(1)
    expect(level.status).toBe('won')
  })
})
