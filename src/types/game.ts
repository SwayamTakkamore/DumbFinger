/**
 * FINGERVERSE core domain types.
 * Everything in the game is described in terms of a single finger interacting
 * with a stage. These types are shared by engines, renderer and UI.
 */

export type ChapterId = 'care' | 'medical' | 'physics' | 'style' | 'cosmic'

export type GestureKind = 'IDLE' | 'POKE' | 'HOLD' | 'FLICK' | 'SCRUB' | 'ORBIT' | 'TRACE'

/** Tools the player can hold at the pointer. */
export type ToolKind =
  | 'hand' | 'clipper' | 'file' | 'brush' | 'tweezers' | 'scalpel' | 'hammer'
  | 'freeze' | 'zap' | 'needle' | 'stethoscope' | 'spray' | 'drill' | 'moss'
  | 'ring' | 'googly' | 'mustache' | 'crown' | 'gold' | 'muscle' | 'wand' | 'belt'

export interface Point {
  x: number
  y: number
}

/** The live, smoothed state of the player's finger. */
export interface FingerState {
  x: number
  y: number
  /** previous smoothed position */
  px: number
  py: number
  /** velocity in px/s */
  vx: number
  vy: number
  /** magnitude of velocity */
  speed: number
  /** magnitude of acceleration */
  accel: number
  isDown: boolean
  /** ms the finger has been held down */
  holdMs: number
  /** impulse (px/s) captured on release */
  flickImpulse: number
  /** radians of the flick on release */
  flickAngle: number
  /** 0..1 energy of rapid back-and-forth motion */
  scrubHeat: number
  /** number of direction reversals detected while touching */
  scrubCount: number
  /** signed accumulated radians around the current focus (never reset mid-press) */
  orbitDelta: number
  /** signed radians orbited since the previous tick (reset every frame) */
  orbitStep: number
  /** current polar angle around the focus */
  orbitAngle: number
  /** angular velocity around the focus (rad/s) */
  orbitSpeed: number
  /** recent path while the finger is touching the stage */
  tracePoints: Point[]
  activeGesture: GestureKind
  /** normalised pressure (mouse always ~0.6) */
  pressure: number
  /** where the current press began */
  downX: number
  downY: number
  downAt: number
  /** short-lived window after release used by flick handlers */
  flickWindow: number
  /** timestamp (ms) of the most recent begin/move/end input */
  lastMoveMs: number
}

export const emptyFinger = (): FingerState => ({
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  speed: 0,
  accel: 0,
  isDown: false,
  holdMs: 0,
  flickImpulse: 0,
  flickAngle: 0,
  scrubHeat: 0,
  scrubCount: 0,
  orbitDelta: 0,
  orbitStep: 0,
  orbitAngle: 0,
  orbitSpeed: 0,
  tracePoints: [],
  activeGesture: 'IDLE',
  pressure: 0.6,
  downX: 0,
  downY: 0,
  downAt: 0,
  flickWindow: 0,
  lastMoveMs: 0,
})

/** Every level uses one unique mechanic key; keys drive bespoke tuning. */
export type MechanicKey =
  | 'nail-clipper' | 'cuticle-push' | 'nail-file' | 'cuticle-cream' | 'bubble-wash'
  | 'lotion-massage' | 'hangnail-snip' | 'polish-paint' | 'crystal-art' | 'spa-finale'
  | 'knuckle-crack' | 'splinter-rescue' | 'bandage-wrap' | 'stitch-studio' | 'splint-cast'
  | 'thermometer-tap' | 'pulse-check' | 'deep-freeze' | 'energy-zap' | 'operating-theater'
  | 'rubber-stretch' | 'gravity-boot' | 'elastic-snap' | 'friction-fire' | 'bubble-levitation'
  | 'magnet-pull' | 'ice-skate' | 'boing-bounce' | 'pendulum-tap' | 'quantum-collider'
  | 'googly-eyes' | 'mustache-studio' | 'crown-fitting' | 'midas-touch' | 'moss-garden'
  | 'muscle-pump' | 'tattoo-parlour' | 'cyber-upgrade' | 'disco-lights' | 'fashion-finale'
  | 'moon-petting' | 'star-map' | 'comet-flick' | 'gravity-orbit' | 'solar-scrub'
  | 'portal-pinch' | 'blackhole-dodge' | 'aurora-weave' | 'sandbox-toolbelt' | 'finger-ascension'

export interface StarThresholds {
  /** score needed for one star */
  one: number
  /** score needed for two stars */
  two: number
  /** score needed for three stars */
  three: number
}

export interface LevelConfig {
  id: number
  chapter: ChapterId
  /** 1..10 within its chapter */
  chapterIndex: number
  title: string
  /** tiny action tag e.g. "POKE", "ORBIT" */
  verb: string
  instruction: string
  /** short hint shown inside the stage on entry */
  hint: string
  accent: string
  mechanic: MechanicKey
  /** Tool shown at the pointer and applied to the Hero Finger. */
  tool?: ToolKind
  /** bespoke numeric / textual tuning used by the handler */
  params: Record<string, number | string | boolean>
  thresholds: StarThresholds
  /** seconds; 0 means untimed */
  timeLimit: number
  isBoss: boolean
}

export interface SkinDef {
  id: string
  name: string
  description: string
  unlockStars: number
  /** two-stop gradient for the phalanges */
  base: [string, string]
  /** shadow colour around the knuckles */
  knuckle: string
  /** nail gradient pair */
  nail: [string, string]
  trail: string
  /** optional decorative detail */
  detail: string
}

export interface SaveData {
  version: number
  /** level id -> best star count 0..3 */
  stars: Record<number, number>
  /** level id -> best score */
  best: Record<number, number>
  skin: string
  muted: boolean
  /** Explorer Mode unlocks every level immediately */
  explorer: boolean
  totalWonders: number
}

export interface ChapterDef {
  id: ChapterId
  name: string
  subtitle: string
  accent: string
  glow: string
  /** character used on the hand map */
  glyph: string
}

/** A transient signal emitted by a level for audio / particle feedback. */
export interface GameEvent {
  type:
    | 'score' | 'hit' | 'fail' | 'chime' | 'snap' | 'harmonic' | 'poke' | 'flick' | 'scrub'
    | 'snip' | 'bubble' | 'crack' | 'zap' | 'brush' | 'squish' | 'nick' | 'tool'
  amount?: number
  x?: number
  y?: number
  text?: string
  /** Tool changes (level 49 belt) and tool-flavoured events use this. */
  tool?: ToolKind
}

/** HUD-facing live snapshot of the running level. */
export interface LevelRuntime {
  levelId: number
  status: 'intro' | 'running' | 'won' | 'lost'
  score: number
  progress: number
  time: number
  timeLimit: number
  message: string
  stars: number
}

export function starsForScore(config: LevelConfig, score: number): number {
  if (score >= config.thresholds.three) return 3
  if (score >= config.thresholds.two) return 2
  if (score >= config.thresholds.one) return 1
  return 0
}
