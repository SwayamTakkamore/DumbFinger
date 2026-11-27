import type { ChapterDef, ChapterId } from '../types/game'

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'care',
    name: 'CARE',
    subtitle: 'Clips, polish & impossibly soft cuticles',
    accent: '#e8dcd5',
    glow: 'rgba(232,220,213,0.12)',
    glyph: '✂',
  },
  {
    id: 'medical',
    name: 'MEDICAL',
    subtitle: 'Cracks, stitches & questionable surgery',
    accent: '#d0dce3',
    glow: 'rgba(208,220,227,0.12)',
    glyph: '✚',
  },
  {
    id: 'physics',
    name: 'PHYSICS',
    subtitle: 'Stretch, freeze & bounce the rules',
    accent: '#e2dcc8',
    glow: 'rgba(226,220,200,0.12)',
    glyph: '✷',
  },
  {
    id: 'style',
    name: 'STYLE',
    subtitle: 'Gold, moss & absolutely too much sparkle',
    accent: '#dad4e5',
    glow: 'rgba(218,212,229,0.12)',
    glyph: '✦',
  },
  {
    id: 'cosmic',
    name: 'COSMIC',
    subtitle: 'Orbits, portals & the final ascension',
    accent: '#cfe0d8',
    glow: 'rgba(207,224,216,0.12)',
    glyph: '✺',
  },
]

export const CHAPTER_BY_ID: Record<ChapterId, ChapterDef> = CHAPTERS.reduce(
  (acc, chapter) => {
    acc[chapter.id] = chapter
    return acc
  },
  {} as Record<ChapterId, ChapterDef>,
)

export const chapterForLevel = (id: number): ChapterDef =>
  CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor((id - 1) / 10)))]
