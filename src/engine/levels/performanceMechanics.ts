import { expressiveLevel, target, type ExpressiveConstructor } from './expressive'

// 31 ── Googly Eyes ─────────────────────────────────────────────────────────
const GooglyEyesLevel = expressiveLevel('GooglyEyesLevel', {
  targets: [target('tip', 'STICK', 'googly', 3, '#fff8c9')],
  complete: 'Now you see me!',
})

// 32 ── Mustache Studio ─────────────────────────────────────────────────────
const MustacheStudioLevel = expressiveLevel('MustacheStudioLevel', {
  targets: [target('shaft', 'STICK', 'mustache', 3, '#ffe0b5')],
  complete: 'Distinguished!',
})

// 33 ── Crown Fitting ───────────────────────────────────────────────────────
const CrownFittingLevel = expressiveLevel('CrownFittingLevel', {
  targets: [target('tip', 'PLACE', 'crown', 4, '#ffe78a')],
  complete: 'Long live the Finger!',
})

// 34 ── Midas Touch ─────────────────────────────────────────────────────────
const MidasTouchLevel = expressiveLevel('MidasTouchLevel', {
  targets: [
    target('tip', 'GILD', 'gold', 2, '#ffd76b'),
    target('shaft', 'GILD', 'gold', 2, '#ffd76b'),
    target('base', 'GILD', 'gold', 2, '#ffd76b'),
  ],
  complete: 'Golden touch!',
})

// 35 ── Moss Garden ─────────────────────────────────────────────────────────
const MossGardenLevel = expressiveLevel('MossGardenLevel', {
  targets: [
    target('joint', 'BLOOM', 'moss', 2, '#8effc4'),
    target('shaft', 'BLOOM', 'moss', 2, '#8effc4'),
    target('base', 'BLOOM', 'moss', 2, '#8effc4'),
  ],
  complete: 'A tiny ecosystem!',
})

// 36 ── Muscle Pump ─────────────────────────────────────────────────────────
const MusclePumpLevel = expressiveLevel('MusclePumpLevel', {
  targets: [
    target('shaft', 'FLEX', 'muscle', 3, '#ffc0a0'),
    target('joint', 'FLEX', 'muscle', 2, '#ffc0a0'),
  ],
  complete: 'Ripped!',
})

// 37 ── Tattoo Parlour ──────────────────────────────────────────────────────
const TattooParlourLevel = expressiveLevel('TattooParlourLevel', {
  targets: [
    target('nail', 'INK', 'tattoo', 3, '#cbb6ff'),
    target('pad', 'INK', 'tattoo', 2, '#cbb6ff'),
  ],
  complete: 'Fresh ink!',
})

// 38 ── Cyber Upgrade ───────────────────────────────────────────────────────
const CyberUpgradeLevel = expressiveLevel('CyberUpgradeLevel', {
  targets: [
    target('joint', 'UPGRADE', 'cyborg', 2, '#9ff5ff'),
    target('shaft', 'UPGRADE', 'cyborg', 2, '#9ff5ff'),
    target('tip', 'UPGRADE', 'cyborg', 2, '#9ff5ff'),
  ],
  complete: 'System online!',
})

// 39 ── Disco Nail Lights ───────────────────────────────────────────────────
const DiscoLightsLevel = expressiveLevel('DiscoLightsLevel', {
  targets: [
    target('nail', 'FLASH', 'disco', 3, '#9ff5ff'),
    target('tip', 'FLASH', 'disco', 2, '#d7b6ff'),
  ],
  complete: 'Disco time!',
})

// 40 ── Fashion Finale (BOSS) ───────────────────────────────────────────────
const FashionFinaleLevel = expressiveLevel('FashionFinaleLevel', {
  targets: [
    target('tip', 'CROWN', 'crown', 2, '#ffe78a'),
    target('nail', 'GEMS', 'bedazzle', 2, '#bdefff'),
    target('shaft', 'GOLD', 'gold', 2, '#ffd76b'),
    target('joint', 'MOSS', 'moss', 2, '#8effc4'),
  ],
  complete: 'Runway ready!',
})

export const performanceLevels: ExpressiveConstructor[] = [
  GooglyEyesLevel,
  MustacheStudioLevel,
  CrownFittingLevel,
  MidasTouchLevel,
  MossGardenLevel,
  MusclePumpLevel,
  TattooParlourLevel,
  CyberUpgradeLevel,
  DiscoLightsLevel,
  FashionFinaleLevel,
]
