import type { BaseLevel } from '../context'
import type { LevelConfig } from '../../types/game'
import { LEVEL_BY_ID } from '../../data/levels'
import { careLevels } from './careMechanics'
import { medicalLevels } from './medicalMechanics'
import { physicsToyLevels } from './physicsToyMechanics'
import { performanceLevels } from './performanceMechanics'
import { cosmicAndSandboxLevels } from './cosmicAndSandboxMechanics'

export type LevelConstructor = new (config: LevelConfig) => BaseLevel

/** Exactly one bespoke handler per level id, in chapter order. */
export const LEVEL_CLASSES: LevelConstructor[] = [
  ...careLevels,
  ...medicalLevels,
  ...physicsToyLevels,
  ...performanceLevels,
  ...cosmicAndSandboxLevels,
] as LevelConstructor[]

/** Boss levels get a longer celebration and a distinct seal palette. */
export const BOSS_IDS = new Set([10, 20, 30, 40, 50])

export const CHAPTER_STARTS: Record<string, number> = {
  care: 1, medical: 11, physics: 21, style: 31, cosmic: 41,
}

export function isBossLevel(id: number): boolean {
  return BOSS_IDS.has(id) || Boolean(LEVEL_BY_ID[id]?.isBoss)
}

export function createLevel(id: number): BaseLevel {
  const config = LEVEL_BY_ID[id]
  if (!config) throw new Error(`Unknown level id: ${id}`)
  const Ctor = LEVEL_CLASSES[id - 1]
  if (!Ctor) throw new Error(`No mechanic registered for level ${id}`)
  return new Ctor(config)
}

/** All boss handlers live in their chapter modules; this export makes them easy to find. */
export const SPECIAL_LEVELS = {
  spaSovereign: LEVEL_CLASSES[9],
  operatingTheater: LEVEL_CLASSES[19],
  quantumCollider: LEVEL_CLASSES[29],
  fashionFinale: LEVEL_CLASSES[39],
  fingerAscension: LEVEL_CLASSES[49],
}
