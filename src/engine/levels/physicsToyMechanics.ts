import { expressiveLevel, target, type ExpressiveConstructor } from './expressive'

// 21 ── Rubber Stretch ──────────────────────────────────────────────────────
const RubberStretchLevel = expressiveLevel('RubberStretchLevel', {
  targets: [
    target('tip', 'STRETCH', 'stretch', 3, '#ffd7f2'),
    target('shaft', 'PULL', 'stretch', 2, '#ffd7f2'),
  ],
  complete: 'Elastic genius!',
})

// 22 ── Gravity Boot ────────────────────────────────────────────────────────
const GravityBootLevel = expressiveLevel('GravityBootLevel', {
  targets: [
    target('joint', 'STOMP', 'gravity', 3, '#ffe9a8'),
    target('base', 'WEIGH', 'gravity', 2, '#ffe9a8'),
  ],
  complete: 'Gravity tamed!',
})

// 23 ── Elastic Snap ────────────────────────────────────────────────────────
const ElasticSnapLevel = expressiveLevel('ElasticSnapLevel', {
  targets: [target('tip', 'SNAP', 'snap', 5, '#c9ffe1')],
  complete: 'Perfect snap!',
})

// 24 ── Friction Fire ───────────────────────────────────────────────────────
const FrictionFireLevel = expressiveLevel('FrictionFireLevel', {
  targets: [
    target('pad', 'RUB', 'friction', 3, '#ff9f7a'),
    target('shaft', 'RUB', 'friction', 2, '#ff9f7a'),
  ],
  complete: 'Warm enough to cook!',
})

// 25 ── Bubble Levitation ───────────────────────────────────────────────────
const BubbleLevitationLevel = expressiveLevel('BubbleLevitationLevel', {
  targets: [
    target('pad', 'LIFT', 'levitate', 3, '#b9f2ff'),
    target('tip', 'FLOAT', 'levitate', 2, '#d9f7ff'),
  ],
  complete: 'Up, up, up!',
})

// 26 ── Magnet Pull ─────────────────────────────────────────────────────────
const MagnetPullLevel = expressiveLevel('MagnetPullLevel', {
  targets: [
    target('tip', 'ATTRACT', 'magnet', 3, '#ffe9a8'),
    target('joint', 'ATTRACT', 'magnet', 2, '#ffe9a8'),
  ],
  complete: 'Magnetic!',
})

// 27 ── Ice Skate ───────────────────────────────────────────────────────────
const IceSkateLevel = expressiveLevel('IceSkateLevel', {
  targets: [
    target('pad', 'GLIDE', 'ice', 3, '#c9f4ff'),
    target('knuckle', 'GLIDE', 'ice', 2, '#c9f4ff'),
  ],
  complete: 'Smooth glide!',
})

// 28 ── Boing Bounce ────────────────────────────────────────────────────────
const BoingBounceLevel = expressiveLevel('BoingBounceLevel', {
  targets: [target('pad', 'BOING', 'boing', 5, '#c9ffe1')],
  complete: 'Bouncing beautifully!',
})

// 29 ── Pendulum Tap ────────────────────────────────────────────────────────
const PendulumTapLevel = expressiveLevel('PendulumTapLevel', {
  targets: [
    target('joint', 'TAP', 'pendulum', 3, '#ffe9a8'),
    target('tip', 'TAP', 'pendulum', 2, '#ffe9a8'),
  ],
  complete: 'Perfect rhythm!',
})

// 30 ── Quantum Collider (BOSS) ─────────────────────────────────────────────
const QuantumColliderLevel = expressiveLevel('QuantumColliderLevel', {
  targets: [
    target('tip', 'COLLIDE', 'collide', 2, '#d7b6ff'),
    target('joint', 'COLLIDE', 'collide', 2, '#d7b6ff'),
    target('knuckle', 'COLLIDE', 'collide', 2, '#d7b6ff'),
    target('pad', 'COLLIDE', 'collide', 2, '#d7b6ff'),
  ],
  complete: 'Quantum champion!',
})

export const physicsToyLevels: ExpressiveConstructor[] = [
  RubberStretchLevel,
  GravityBootLevel,
  ElasticSnapLevel,
  FrictionFireLevel,
  BubbleLevitationLevel,
  MagnetPullLevel,
  IceSkateLevel,
  BoingBounceLevel,
  PendulumTapLevel,
  QuantumColliderLevel,
]
