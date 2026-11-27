import { expressiveLevel, target, type ExpressiveConstructor } from './expressive'

// 1 ── Nail Clipper ─────────────────────────────────────────────────────────
const NailClipperLevel = expressiveLevel('NailClipperLevel', {
  targets: [target('nail', 'CLIP', 'clip', 4, '#c9ffe1')],
  complete: 'Clean clip!',
})

// 2 ── Cuticle Push ─────────────────────────────────────────────────────────
const CuticlePushLevel = expressiveLevel('CuticlePushLevel', {
  targets: [target('cuticle', 'PUSH', 'push', 3, '#ffe9c9')],
  complete: 'Cuticles tucked!',
})

// 3 ── Nail File Finish ─────────────────────────────────────────────────────
const NailFileLevel = expressiveLevel('NailFileLevel', {
  targets: [target('nail', 'FILE', 'file', 3, '#e5ecff')],
  complete: 'Smooth as silk!',
})

// 4 ── Cuticle Cream ────────────────────────────────────────────────────────
const CuticleCreamLevel = expressiveLevel('CuticleCreamLevel', {
  targets: [target('cuticle', 'CREAM', 'cream', 3, '#ffd7b0')],
  complete: 'Softened!',
})

// 5 ── Bubble Hand Wash ─────────────────────────────────────────────────────
const BubbleWashLevel = expressiveLevel('BubbleWashLevel', {
  targets: [
    target('nail', 'SCRUB', 'wash', 2, '#b9f2ff'),
    target('pad', 'BUBBLE', 'bubble', 2, '#d9f7ff'),
    target('tip', 'RINSE', 'wash', 1, '#b9f2ff'),
  ],
  complete: 'Sparkling clean!',
})

// 6 ── Lotion Massage ───────────────────────────────────────────────────────
const LotionMassageLevel = expressiveLevel('LotionMassageLevel', {
  targets: [
    target('joint', 'KNEAD', 'massage', 2, '#ffe6bd'),
    target('pad', 'SQUISH', 'massage', 2, '#ffd7f2'),
    target('base', 'SOOTHE', 'massage', 2, '#ffe9c9'),
  ],
  complete: 'Very relaxed!',
})

// 7 ── Hangnail Catch ───────────────────────────────────────────────────────
const HangnailCatchLevel = expressiveLevel('HangnailCatchLevel', {
  targets: [target('cuticle', 'CATCH', 'hangnail', 2, '#ff8fa5')],
  complete: 'Ouch, but better!',
})

// 8 ── Polish Paint ─────────────────────────────────────────────────────────
const PolishPaintLevel = expressiveLevel('PolishPaintLevel', {
  targets: [target('nail', 'PAINT', 'paint', 3, '#ff9fc9')],
  complete: 'Glossy!',
})

// 9 ── Crystal Nail Art ─────────────────────────────────────────────────────
const CrystalArtLevel = expressiveLevel('CrystalArtLevel', {
  targets: [target('nail', 'PLACE GEM', 'bedazzle', 4, '#bdefff')],
  complete: 'Bedazzled!',
})

// 10 ── Spa Day Sovereign (BOSS) ─────────────────────────────────────────────
const SpaFinaleLevel = expressiveLevel('SpaFinaleLevel', {
  targets: [
    target('nail', 'POLISH', 'spa', 2, '#ffc6e8'),
    target('cuticle', 'CREAM', 'cream', 2, '#ffd7b0'),
    target('pad', 'WASH', 'wash', 2, '#b9f2ff'),
    target('tip', 'MASSAGE', 'massage', 2, '#ffe9c9'),
  ],
  complete: 'Spa royalty!',
})

export const careLevels: ExpressiveConstructor[] = [
  NailClipperLevel,
  CuticlePushLevel,
  NailFileLevel,
  CuticleCreamLevel,
  BubbleWashLevel,
  LotionMassageLevel,
  HangnailCatchLevel,
  PolishPaintLevel,
  CrystalArtLevel,
  SpaFinaleLevel,
]
