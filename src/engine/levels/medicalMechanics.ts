import { expressiveLevel, target, type ExpressiveConstructor } from './expressive'

// 11 ── Knuckle Cracker ─────────────────────────────────────────────────────
const KnuckleCrackerLevel = expressiveLevel('KnuckleCrackerLevel', {
  targets: [
    target('knuckle', 'CRACK', 'crack', 2, '#ffe9a8'),
    target('joint', 'CRACK', 'crack', 2, '#ffe9a8'),
  ],
  complete: 'All joints loosened!',
})

// 12 ── Splinter Rescue ─────────────────────────────────────────────────────
const SplinterRescueLevel = expressiveLevel('SplinterRescueLevel', {
  targets: [target('pad', 'PULL', 'splinter-out', 4, '#ffe1a8')],
  complete: 'Splinters gone!',
})

// 13 ── Bandage Wrap ────────────────────────────────────────────────────────
const BandageWrapLevel = expressiveLevel('BandageWrapLevel', {
  targets: [
    target('pad', 'WRAP', 'bandage', 2, '#ffe6bd'),
    target('cuticle', 'WRAP', 'bandage', 2, '#ffe6bd'),
  ],
  complete: 'Bandaged up!',
})

// 14 ── Stitch Studio ───────────────────────────────────────────────────────
const StitchStudioLevel = expressiveLevel('StitchStudioLevel', {
  targets: [target('shaft', 'STITCH', 'stitch', 5, '#d9f7ff')],
  complete: 'Neatly sewn!',
})

// 15 ── Splint & Cast ───────────────────────────────────────────────────────
const SplintCastLevel = expressiveLevel('SplintCastLevel', {
  targets: [
    target('joint', 'CAST', 'cast', 2, '#f3eee2'),
    target('knuckle', 'SPLINT', 'bandage', 2, '#ffe6bd'),
  ],
  complete: 'Stabilized!',
})

// 16 ── Thermometer Tap ─────────────────────────────────────────────────────
const ThermometerTapLevel = expressiveLevel('ThermometerTapLevel', {
  targets: [target('pad', 'TAP', 'tap', 4, '#ff9fa8')],
  complete: 'Temperature checked!',
})

// 17 ── Pulse Check ─────────────────────────────────────────────────────────
const PulseCheckLevel = expressiveLevel('PulseCheckLevel', {
  targets: [
    target('base', 'PULSE', 'pulse', 3, '#ff9fa8'),
    target('joint', 'PULSE', 'pulse', 2, '#ff9fa8'),
  ],
  complete: 'Strong pulse!',
})

// 18 ── Deep Freeze ─────────────────────────────────────────────────────────
const DeepFreezeLevel = expressiveLevel('DeepFreezeLevel', {
  targets: [
    target('tip', 'FREEZE', 'freeze', 2, '#c9f4ff'),
    target('shaft', 'FREEZE', 'freeze', 2, '#c9f4ff'),
    target('joint', 'FREEZE', 'freeze', 2, '#c9f4ff'),
  ],
  complete: 'Frozen solid!',
})

// 19 ── Energy Zap ──────────────────────────────────────────────────────────
const EnergyZapLevel = expressiveLevel('EnergyZapLevel', {
  targets: [
    target('tip', 'ZAP', 'zap', 2, '#d7b6ff'),
    target('joint', 'ZAP', 'zap', 2, '#d7b6ff'),
    target('base', 'ZAP', 'zap', 2, '#d7b6ff'),
  ],
  complete: 'Charged up!',
})

// 20 ── Operating Theater (BOSS) ────────────────────────────────────────────
const OperatingTheaterLevel = expressiveLevel('OperatingTheaterLevel', {
  targets: [
    target('cuticle', 'INCISION', 'hangnail', 2, '#ff8fa5'),
    target('shaft', 'SUTURE', 'operate', 2, '#d9f7ff'),
    target('pad', 'DRESS', 'bandage', 2, '#ffe6bd'),
    target('knuckle', 'X-RAY', 'tap', 2, '#bdefff'),
  ],
  complete: 'Surgery complete!',
})

export const medicalLevels: ExpressiveConstructor[] = [
  KnuckleCrackerLevel,
  SplinterRescueLevel,
  BandageWrapLevel,
  StitchStudioLevel,
  SplintCastLevel,
  ThermometerTapLevel,
  PulseCheckLevel,
  DeepFreezeLevel,
  EnergyZapLevel,
  OperatingTheaterLevel,
]
