import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'
import { CORE_POS } from './config'

const CLIPS = [
  'shockwave',
  'laser_charge',
  'laser_fire',
  'hit',
  'hurt',
  'spark_ready',
  'crack',
  'phase',
  'victory',
  'defeat'
] as const
export type Clip = (typeof CLIPS)[number]

const players = new Map<Clip, Entity>()

/** One AudioSource entity per cue so overlapping cues never cut each other off. */
export function setupSfx() {
  for (const clip of CLIPS) {
    const e = engine.addEntity()
    Transform.create(e, { parent: engine.PlayerEntity })
    AudioSource.create(e, { audioClipUrl: `sounds/${clip}.wav`, playing: false, loop: false, volume: 0.8, global: true })
    players.set(clip, e)
  }
  const drone = engine.addEntity()
  Transform.create(drone, { position: CORE_POS })
  AudioSource.create(drone, { audioClipUrl: 'sounds/drone_loop.wav', playing: true, loop: true, volume: 0.7 })
}

export function sfx(clip: Clip) {
  const e = players.get(clip)
  if (e !== undefined) AudioSource.playSound(e, `sounds/${clip}.wav`)
}
