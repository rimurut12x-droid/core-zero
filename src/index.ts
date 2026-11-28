import { setupGame } from './game'
import { setupSfx } from './sfx'
import { setupUi } from './ui'

export function main() {
  setupSfx()
  setupGame()
  setupUi()
}
