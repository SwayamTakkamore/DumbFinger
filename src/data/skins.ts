import type { SkinDef } from '../types/game'

export const SKINS: SkinDef[] = [
  {
    id: 'porcelain',
    name: 'Porcelain',
    description: 'The original fingertip. Warm, soft, endlessly dependable.',
    unlockStars: 0,
    base: ['#ffe5d2', '#d9a889'],
    knuckle: 'rgba(120,68,52,0.30)',
    nail: ['#fff4ef', '#e9b8b0'],
    trail: '#ffd9be',
    detail: 'freckles',
  },
  {
    id: 'obsidian-neon',
    name: 'Obsidian Neon',
    description: 'A midnight digit stitched with electric violet.',
    unlockStars: 6,
    base: ['#3b3152', '#100d1c'],
    knuckle: 'rgba(0,0,0,0.55)',
    nail: ['#b78bff', '#5d35c9'],
    trail: '#b98bff',
    detail: 'circuit',
  },
  {
    id: 'midas-gold',
    name: 'Midas Gold',
    description: 'Everything this finger touches turns to legend.',
    unlockStars: 14,
    base: ['#ffe79a', '#b87717'],
    knuckle: 'rgba(94,52,5,0.42)',
    nail: ['#fff9d9', '#e7b44c'],
    trail: '#ffd76b',
    detail: 'filigree',
  },
  {
    id: 'ink-sketch',
    name: 'Ink Sketch',
    description: 'Ink-paper phalanges with hand-drawn hatching.',
    unlockStars: 24,
    base: ['#f4f1e8', '#c9c4b7'],
    knuckle: 'rgba(35,35,40,0.30)',
    nail: ['#ffffff', '#8b8b93'],
    trail: '#26262c',
    detail: 'hatch',
  },
  {
    id: 'bubblegum-pop',
    name: 'Bubblegum Pop',
    description: 'Sugar cotton candy with a glossy bubble nail.',
    unlockStars: 36,
    base: ['#ffd0e6', '#ff7fb4'],
    knuckle: 'rgba(180,40,105,0.25)',
    nail: ['#fff3fa', '#ff9ecb'],
    trail: '#ff8fc2',
    detail: 'sparkle',
  },
  {
    id: 'cyber-phalanx',
    name: 'Cyber Phalanx',
    description: 'Segmented alloy with luminous joint rings.',
    unlockStars: 50,
    base: ['#9fb6c8', '#33475e'],
    knuckle: 'rgba(8,22,36,0.55)',
    nail: ['#9ff5ff', '#2a8fb0'],
    trail: '#75eaff',
    detail: 'panel',
  },
  {
    id: 'crystal-glass',
    name: 'Crystal Glass',
    description: 'A translucent prism refracting every motion.',
    unlockStars: 72,
    base: ['rgba(226,248,255,0.92)', 'rgba(120,190,225,0.55)'],
    knuckle: 'rgba(60,120,160,0.28)',
    nail: ['#ffffff', '#a9dbff'],
    trail: '#bdefff',
    detail: 'facet',
  },
  {
    id: 'astral-cosmic',
    name: 'Astral Cosmic',
    description: 'A fingertip holding an entire tiny galaxy.',
    unlockStars: 100,
    base: ['#5d4bb8', '#120d33'],
    knuckle: 'rgba(0,0,0,0.52)',
    nail: ['#ffe9a8', '#9a6bff'],
    trail: '#cda4ff',
    detail: 'stars',
  },
]

export const SKIN_BY_ID: Record<string, SkinDef> = SKINS.reduce(
  (acc, skin) => {
    acc[skin.id] = skin
    return acc
  },
  {} as Record<string, SkinDef>,
)

export const getSkin = (id: string): SkinDef => SKIN_BY_ID[id] ?? SKINS[0]
