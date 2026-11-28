import { Vector3 } from '@dcl/sdk/math'

/** Arena geometry. The scene is 2x2 parcels (32 m x 32 m). */
export const CENTER_X = 16
export const CENTER_Z = 16
/** Height of the walkable arena surface. Everything below is the void. */
export const ARENA_Y = 10
export const ARENA_RADIUS = 13
export const PEDESTAL_RADIUS = 3.2
export const TILE_SIZE = 2

/** Core (boss) placement. */
export const CORE_HEIGHT = 4.2
export const CORE_POS = Vector3.create(CENTER_X, ARENA_Y + CORE_HEIGHT, CENTER_Z)
export const SHIELD_RADIUS = 3.1
export const SHIELD_SEGMENTS = 12
/** Segments removed from the ring to form the gap the player must strike through. */
export const SHIELD_GAP = 2

/** Spark pads (where the player charges a strike). Angles in degrees. */
export const PAD_RADIUS = 9
export const PAD_ANGLES = [270, 30, 150]
export const PAD_CHARGE_SECONDS = 1.4
export const PAD_TRIGGER_RADIUS = 1.4

/** Spawn is on the first pad, facing the core. */
export const SPAWN = Vector3.create(CENTER_X, ARENA_Y + 0.6, CENTER_Z - PAD_RADIUS)

/** Combat tuning. */
export const PLAYER_MAX_HP = 5
export const HITS_PER_PHASE = 3
export const BOSS_MAX_HP = HITS_PER_PHASE * 3
export const INVULN_SECONDS = 1.3
export const STRIKE_MAX_DISTANCE = 26

export type PhaseTuning = {
  shieldSpeed: number // degrees per second
  waveEvery: number // seconds between shockwaves
  waveSpeed: number // metres per second
  laserEvery: number // seconds between laser volleys, 0 = none
  laserBeams: number
  collapseEvery: number // seconds between floor collapses, 0 = none
}

export const PHASES: Record<1 | 2 | 3, PhaseTuning> = {
  1: { shieldSpeed: 24, waveEvery: 4.2, waveSpeed: 5.5, laserEvery: 0, laserBeams: 0, collapseEvery: 0 },
  2: { shieldSpeed: 36, waveEvery: 5.5, waveSpeed: 6.2, laserEvery: 4.5, laserBeams: 1, collapseEvery: 0 },
  3: { shieldSpeed: 48, waveEvery: 4.6, waveSpeed: 7.0, laserEvery: 5.0, laserBeams: 2, collapseEvery: 2.2 }
}
