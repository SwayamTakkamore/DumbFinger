import { LEVELS, MAX_STARS } from '../data/levels'
import { SKINS } from '../data/skins'
import type { SaveData } from '../types/game'

const STORAGE_KEY = 'fingerverse.save.v1'
const SAVE_VERSION = 1

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    stars: {},
    best: {},
    skin: 'porcelain',
    muted: false,
    explorer: false,
    totalWonders: 0,
  }
}

/** localStorage may be unavailable (SSR, privacy mode, tests), so never throw. */
export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    return sanitizeSave(parsed)
  } catch {
    return defaultSave()
  }
}

export function sanitizeSave(raw: Partial<SaveData> | null | undefined): SaveData {
  const base = defaultSave()
  if (!raw || typeof raw !== 'object') return base
  const stars: Record<number, number> = {}
  const best: Record<number, number> = {}
  for (const level of LEVELS) {
    const s = raw.stars?.[level.id]
    const b = raw.best?.[level.id]
    if (typeof s === 'number' && Number.isFinite(s)) stars[level.id] = Math.max(0, Math.min(3, Math.floor(s)))
    if (typeof b === 'number' && Number.isFinite(b)) best[level.id] = Math.max(0, Math.floor(b))
  }
  const skin = typeof raw.skin === 'string' && SKINS.some((s) => s.id === raw.skin) ? raw.skin : base.skin
  return {
    version: SAVE_VERSION,
    stars,
    best,
    skin,
    muted: raw.muted === true,
    explorer: raw.explorer === true,
    totalWonders: typeof raw.totalWonders === 'number' && Number.isFinite(raw.totalWonders)
      ? Math.max(0, Math.floor(raw.totalWonders))
      : 0,
  }
}

export function writeSave(save: SaveData): SaveData {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save))
  } catch {
    /* storage is optional */
  }
  return save
}

export function totalStars(save: SaveData): number {
  return LEVELS.reduce((sum, level) => sum + (save.stars[level.id] ?? 0), 0)
}

export function completedLevels(save: SaveData): number {
  return LEVELS.filter((level) => (save.stars[level.id] ?? 0) > 0).length
}

export function isLevelUnlocked(save: SaveData, id: number): boolean {
  if (save.explorer) return true
  if (id <= 1) return true
  return (save.stars[id - 1] ?? 0) > 0
}

export function highestUnlockedLevel(save: SaveData): number {
  if (save.explorer) return LEVELS.length
  let highest = 1
  for (const level of LEVELS) {
    if ((save.stars[level.id] ?? 0) > 0) highest = Math.min(LEVELS.length, level.id + 1)
  }
  return highest
}

export function isSkinUnlocked(save: SaveData, skinId: string): boolean {
  const skin = SKINS.find((s) => s.id === skinId)
  if (!skin) return false
  return totalStars(save) >= skin.unlockStars
}

export function unlockedSkins(save: SaveData): string[] {
  return SKINS.filter((skin) => isSkinUnlocked(save, skin.id)).map((skin) => skin.id)
}

/** Returns a fresh save with the result folded in; never mutates the input. */
export function recordResult(save: SaveData, id: number, score: number, stars: number): SaveData {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0
  const safeStars = Number.isFinite(stars) ? Math.max(0, Math.min(3, Math.round(stars))) : 0
  if (!LEVELS.some((level) => level.id === id)) return save
  const hadStars = save.stars[id] ?? 0
  const improved = safeScore > (save.best[id] ?? 0) || safeStars > hadStars
  if (!improved) return save
  return {
    ...save,
    stars: { ...save.stars, [id]: Math.max(hadStars, safeStars) },
    best: { ...save.best, [id]: Math.max(save.best[id] ?? 0, safeScore) },
    totalWonders: Math.max(save.totalWonders, completedLevels({ ...save, stars: { ...save.stars, [id]: Math.max(hadStars, safeStars) } })),
  }
}

export function withSkin(save: SaveData, skinId: string): SaveData {
  return isSkinUnlocked(save, skinId) ? { ...save, skin: skinId } : save
}

export function withMuted(save: SaveData, muted: boolean): SaveData {
  return { ...save, muted }
}

export function withExplorer(save: SaveData, explorer: boolean): SaveData {
  return { ...save, explorer }
}

export function resetSave(): SaveData {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* optional */ }
  return defaultSave()
}

export const MAX_TOTAL_STARS = MAX_STARS
