# Critical Mass — project rules for Claude Code

Browser arcade game, one codebase for phone, tablet and desktop. It started as a remake of the
*structure* of a 1984 multi-stage arcade game, with an original name, art, music and setting. Each
level: hangar launch → attack run → eject → ground assault to the launch button → result card →
menu. Five biome levels plus Endless mode. Owner: Lucas.

## Source of truth
- `docs/PRD.md` — what the game is and why, with requirement IDs (F-xx) and their status.
- `docs/DESIGN.md` — how each stage plays, controls, tuning, architecture, ticket list, and the
  t19–t21 ground-assault sections.
- `docs/NOTES_FOR_CLAUDE.md` — project memory: history, the owner's decisions, Phaser 4 gotchas, open
  ideas. Read it at the start of every session and update it at the end of each ticket.
- `SETUP.md` — how to set the project up on a new computer.
- Read the PRD and DESIGN before every ticket. If a number is missing, add it to `src/state/tuning.ts`
  and say so; never hard-code it in stage code.

## Stack (do not change without asking)
- Vite + React + TypeScript (strict) + Phaser 4 (pinned at exactly 4.2.1 in package.json).
- Phaser 4 APIs only. Most examples online are Phaser 3: check `node_modules/phaser/types` first.
- Vitest for unit tests. Playwright smoke tests are optional for now.
- Deploy: Vercel via GitHub integration. Push to a branch = preview URL; merge to `main` = production
  (https://critical-mass-smoky.vercel.app). Never ask for or store Vercel tokens.

## Architecture rules
- Internal canvas **1280 × 720**, Phaser scale mode FIT, letterboxed. `pixelArt: false`,
  `antialias: true`, rendered at `devicePixelRatio`. Everything is drawn in code (no sprite atlas).
  Since t70 (owner decision) the play scenes show a pixel-art look: `effects/PixelLayer.ts` renders the
  Graphics layers at 1/PIXEL and scales them up with nearest sampling, adding ink outlines and lit/shaded
  edges; `effects/Atmosphere.ts` adds per-level light beams, particles and foreground framing.
  Graphics = Off turns the pixel look off. `gallery.html` shows every element for style review.
- All px-based constants are pre-multiplied by `WORLD_SCALE = 10/3` from `tuning.ts`. Never hard-code
  raw pixel values.
- All in-game text lives in the React overlay (`GameOverlay`, `GameHud`, `WeaponHud`; Space Grotesk for
  labels, JetBrains Mono for numbers). Never call `scene.add.text()` in stage code; write to
  `missionState.hudCue` or `gameUi` and let React display it. Exception: full-screen overlays
  (Game Over, loading) may use canvas text.
- Game logic steps at a fixed 60 Hz; rendering is decoupled.
- Stage code reads only `InputRouter.read()`
  (`moveX, moveY, fire, action, pause, inventory, slot, interact, item, itemNext`); never raw keys,
  pointers or gamepads. `InputScene` (persistent parallel scene) owns keyboard + gamepad.
- `MissionState`, `gameUi` and the other `src/state/` files are plain TypeScript (no Phaser or React
  imports) and unit-tested where they hold rules.
- Never call `Math.random` in game logic; use `src/state/rng.ts` (seeded). Audio noise in
  `game/audio/` may use `Math.random`.
- Biome names, colours and looks come from `src/state/levels.ts` and `src/game/theme/`, not from
  stage code.
- React never touches Phaser objects; it reads `missionState`, `debugInfo` and `gameUi` via
  `useHudState` (rAF polling). New `gameUi` fields go in both `HudState` and `snapshot()`.

## Controls (keep the tutorial in sync)
| Input | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / WASD | Left stick | Joystick |
| Fire | Space | A | FIRE |
| Action (doors, bomb, jump) | Shift, K or X | B | ◉ |
| Interact | T | X | Tap the pop-up |
| Weapon wheel (hold) / slots | H / 1–4 | Y | GUNS |
| Side tool (hold to aim) / next | J / Q | RB / LB | ITEM / tap the card |
| Pause | Esc or P | Start | ❚❚ button, top right |

`gameUi.device` tracks the last active device for labels. Touch buttons show only on touch devices.
When a main mechanic changes (stage, control, weapon, rule, flow), update `src/state/tutorial.ts`
(and `src/ui/TutorialPage.tsx` if needed) in the same ticket.

## Definition of done for every ticket
1. `npm run typecheck`, `npm test` and `npm run build` pass.
2. Works at 375 x 667 landscape (touch) and 1920 x 1080 (keyboard).
3. Pauses on tab switch / app background.
4. Commit on a branch named `t<N>-<short-name>`, push, and report the Vercel preview URL. Say that
   production won't have it until it's merged. Merge to `main` only when the owner says "merge".
5. Update `docs/NOTES_FOR_CLAUDE.md` (history, decisions, open ideas).
6. End with: what was built, what to test on the phone, and any open questions.

## Working style
- One ticket per session. Plan first in 5–10 bullets, then build.
- Small commits with clear messages.
- If something in the docs conflicts or is unclear, stop and ask instead of guessing.
