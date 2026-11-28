# CORE//ZERO

A five-minute final boss fight for Decentraland, built with SDK7 (TypeScript) for **GAME OVER 2026: The Final Boss Fight**.

The station's reactor woke up and sealed the ring. You are the last engineer standing on it. There's no tutorial level and no grind, just the boss.

## How to play

1. Stand on a glowing **spark pad** until the spark meter fills.
2. **Click the core's eye** through the **gap** in its rotating shield. The shield blocks every other angle, so you have to move around the ring until the gap faces you.
3. Nine hits shut the core down. You have five hull points, and falling into the void costs one.

| Phase | Name | What changes |
|---|---|---|
| 1 | Containment Breach | Shockwave rings roll out from the core. **Jump** over them. |
| 2 | Overclock | Laser beams track you, lock on with a red line, then fire. **Sidestep** before they fire. One spark pad goes offline at a time. |
| 3 | Meltdown | Two lasers fire at once and floor tiles flash red, then drop into the void. The shield spins faster. |

If your hull hits zero you retry from the start of the current phase. The clock keeps running, so a clean run gets the best time.

**Controls:** WASD to move, Space to jump, mouse click to strike. On the menu screens, E works as well as clicking the button.

## Run locally

```bash
npm install
npm run start
```

`npm run build` type-checks and bundles the scene.

## Deploy to a World

Set `worldConfiguration.name` in `scene.json` to a World you can deploy to, then run:

```bash
npx @dcl/sdk-commands deploy --target-content https://worlds-content-server.decentraland.org
```

The deploying wallet signs in the browser.

## Project layout

- `src/config.ts`: arena geometry and per-phase tuning
- `src/game.ts`: arena, boss, attacks, hazards and game flow
- `src/ui.tsx`: HUD, intro, defeat and victory screens
- `src/sfx.ts`: sound cues
- `tools/gen_sounds.py`: synthesizes every sound in `sounds/` from code
- `tools/gen_cover.py`: renders the scene thumbnail and cover art from code

## Credits

All geometry is SDK primitives. All sounds are generated procedurally by `tools/gen_sounds.py`. There are no third-party assets.

## License

MIT
