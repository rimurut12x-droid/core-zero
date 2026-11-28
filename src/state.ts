import { BOSS_MAX_HP, PLAYER_MAX_HP } from './config'

export type Mode = 'intro' | 'fight' | 'transition' | 'defeat' | 'victory'

/** Single source of truth for the encounter. The UI only reads from here. */
export const game = {
  mode: 'intro' as Mode,
  phase: 1 as 1 | 2 | 3,
  bossHp: BOSS_MAX_HP,
  playerHp: PLAYER_MAX_HP,
  spark: 0, // 0..1 charge from the pads
  sparkReady: false,
  invuln: 0,
  elapsed: 0, // fight clock in seconds (includes retries)
  bestTime: 0,
  retries: 0,
  hurtFlash: 0, // UI red flash timer
  hitFlash: 0, // UI white flash when the core is struck
  banner: '', // big centered message
  bannerTime: 0,
  hint: '',
  hintTime: 0
}

export function showBanner(text: string, seconds = 2.5) {
  game.banner = text
  game.bannerTime = seconds
}

export function showHint(text: string, seconds = 2.5) {
  game.hint = text
  game.hintTime = seconds
}

export function formatTime(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  const cs = Math.floor((t * 10) % 10)
  return `${m}:${s.toString().padStart(2, '0')}.${cs}`
}
