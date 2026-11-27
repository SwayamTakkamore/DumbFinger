import type { FingerState, GameEvent, GestureKind, LevelConfig, SkinDef } from '../types/game'
import type { FingerRenderer } from './FingerRenderer'
import type { HeroFinger } from './HeroFinger'
import { RNG } from './levels/kit'

export interface TickContext {
  /** seconds since previous frame (clamped) */
  dt: number
  /** seconds since level start */
  time: number
  finger: FingerState
  width: number
  height: number
  /** absolute clock in ms */
  now: number
  emit: (event: GameEvent) => void
  renderer: FingerRenderer
  /** Shared Hero Finger; levels that need one fall back to their own instance. */
  hero?: HeroFinger
}

export interface DrawContext {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  time: number
  dt: number
  finger: FingerState
  skin: SkinDef
  accent: string
  /** Same instance passed to tick(), so tool effects stay visible while drawing. */
  hero?: HeroFinger
}

export type LevelStatus = 'running' | 'won' | 'lost'

/**
 * Shared lifecycle for all fifty levels. Subclasses implement `setup`,
 * `update` and `draw`; the base owns timer, score, status and event queue.
 */
export abstract class BaseLevel {
  status: LevelStatus = 'running'
  score = 0
  progress = 0
  message = ''
  elapsed = 0
  focus: { x: number; y: number; r: number } | null = null
  readonly timeLimit: number
  protected rng: RNG
  private pending: GameEvent[] = []

  constructor(public readonly config: LevelConfig) {
    this.timeLimit = config.timeLimit > 0 ? config.timeLimit : Infinity
    this.rng = new RNG(config.id * 7919 + 13)
    this.setup()
  }

  protected abstract setup(): void
  abstract update(ctx: TickContext): void
  abstract draw(ctx: DrawContext): void
  onGesture?(kind: GestureKind, finger: FingerState, ctx: TickContext): void

  /** The only method the game loop calls. */
  tick(ctx: TickContext): void {
    if (this.status !== 'running') return
    this.elapsed = ctx.time
    this.update(ctx)
    if (this.status === 'running' && this.elapsed >= this.timeLimit) this.lose('Time!')
  }

  drainEvents(): GameEvent[] {
    const out = this.pending
    this.pending = []
    return out
  }

  protected emit(type: GameEvent['type'], extra: Partial<GameEvent> = {}): void {
    this.pending.push({ type, ...extra })
  }

  protected award(points: number, text?: string, x?: number, y?: number): void {
    if (!Number.isFinite(points)) return
    this.score += points
    this.emit('score', { amount: points, text, x, y })
  }

  protected penalty(points: number, text?: string): void {
    this.score = Math.max(0, this.score - Math.max(0, points))
    this.emit('fail', { amount: points, text })
  }

  protected win(message = 'Nailed it!'): void {
    if (this.status === 'running') {
      this.status = 'won'
      this.progress = 1
      this.message = message
      this.emit('chime')
    }
  }

  protected lose(message = 'Try again'): void {
    if (this.status === 'running') {
      this.status = 'lost'
      this.message = message
      this.emit('fail')
    }
  }

  protected num(key: string, fallback = 0): number {
    const v = this.config.params[key]
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback
  }

  protected text(key: string, fallback = ''): string {
    const v = this.config.params[key]
    return typeof v === 'string' ? v : fallback
  }

  protected get cx(): number { return this.config.id % 2 === 0 ? 0.5 : 0.5 }
}
