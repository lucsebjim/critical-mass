# Notes for Claude: project memory

Context carried over from the sessions that built t1–t21, so work can continue on any computer.
CLAUDE.md has the rules; `docs/PRD.md` and `docs/DESIGN.md` have the design. This file has what those
don't: history, gotchas and how the owner likes to work. Keep it up to date at the end of each ticket.

## How the owner likes to work
- **Merge only when asked.** Build each ticket on its own branch (`t<N>-<name>`), push, and give the
  Vercel preview link. Merge to `main` only when the owner explicitly says "merge".
- **The owner plays the production site**, https://critical-mass-smoky.vercel.app (Vercel project
  `critical-mass` on Lucas's account, deployed from `main`), not branch previews. The old
  critical-mass-seven.vercel.app is retired.
  After pushing a branch, say plainly: "production won't have this until it's merged". Before debugging
  a "still broken" report, check `git log origin/main` against HEAD and ask which URL they're on.
- **Keep the tutorial in sync.** When a main game mechanic changes (stage, control, weapon, rule, flow),
  update the slides and practice hints in `src/state/tutorial.ts` (and the art in
  `src/ui/TutorialPage.tsx` if needed) in the same ticket, and mention it in the report.
- **Crew chatter is audio only.** The owner rejected on-screen speech bubbles and text boxes for crew
  talk, and later asked to remove the spoken lines too: the crew just babble over a crowd murmur.
- **Original designs only.** When the owner names something from another game, make an original
  version instead (for example, the swamp "hauler" vehicle).
- **Don't commit** `.claude/settings.local.json` or `.claude/worktrees/` (machine-specific). The shared
  dev-server config `.claude/launch.json` is committed on purpose.
- Commit messages end with the co-author line Claude Code provides.

## Phaser 4.2.1 gotchas (verified against the types)
- Most examples online are Phaser 3. Grep `node_modules/phaser/types` before using a property you saw
  in an example.
- Gamepad has no `.A` / `.B` / `.start` shortcuts: use `pad.isButtonDown(i)` (0 = A, 1 = B, 4 = LB,
  5 = RB, 9 = Start).
- `Phaser.Scale.FIT` / `CENTER_BOTH`, `addKey`, `JustDown`, `scene.add.arc`, and pointer ids for
  multi-touch work as in Phaser 3. `banner: false` hides the console logo.
- Phaser doesn't call a scene's `shutdown()` method on its own: register it with
  `this.events.once('shutdown', this.shutdown, this)`.
- `fillPoints` needs the `pts()` cast.
- `src/state/MissionState.ts` and `missionState.ts` are the same file on macOS (case-insensitive disk).

## Architecture quick map
- Canvas 1280×720, `WORLD_SCALE = 10/3` in `src/state/tuning.ts`. All numbers live in `tuning.ts`.
- All in-game text is React (`GameOverlay`, `GameHud`, `WeaponHud`). Phaser writes plain-TS state
  (`missionState`, `gameUi`, `debugInfo`) and React polls it with `useHudState` (rAF). New `gameUi`
  fields must be added to both the `HudState` interface and `snapshot()`.
- Flow: menu → hangar launch → attack run → eject → ground assault (side-scroller) → result card → menu.
  Endless mode loops hangar → attack run → ground → hangar with random biomes.

## History (what each ticket added)
- **≤ t14:** title menu, 5 levels (swamp, desert, coldfront, snow, moon), biomes, models, BattleLayer,
  pixel game-over screen, hangar → takeoff cutscene, weapons and homing bombs, music and engine sound.
- **t15:** plane parts and achievements (`state/progress.ts`, `cm_progress_v1`), Inventory and
  achievement coins (`ui/LoadoutPages.tsx`), per-level SAM/tower kinds, animated residents.
- **t16:** first-play tutorial (`state/tutorial.ts`, `ui/TutorialPage.tsx`, `cm_tutorial_v1`; Settings →
  How to play replays it), the 'tutorial' difficulty for the practice run, orchestral menu march.
- **t17–t18:** per-level hangar crew looks and props, regional troop kits (`theme/troops.ts`,
  `models/Trooper.ts`), humvee and hauler vehicles, UFO enemy jets on the Moon, snapshot crossfades,
  plane momentum and pitch, a 3-hit hull, restyled HUD.
- **t19:** the ground assault replaces the silo strike (`GroundAssaultScene`). Guns and the daily store
  (`state/armory.ts`, `cm_armory_v1`, `ui/ArmoryPages.tsx`), weapon wheel (hold H / pad Y / touch GUNS),
  "Press T" button prompt, Endless mode (credits are earned only there: every enemy is 100 points, every
  1000 points pays 5 credits). Touch buttons show only on touch devices.
- **t20:** no end screens (result card → menu), +50% clock, animated `SoldierRig`, enemy types
  (rifleman, SMG, shotgun, machine gunner, grenadier) with black rifles/SMGs/shotguns/MGs/pistols only,
  enemy AI (patrol, "!" alert, cover, reload, flinch, flee), enemies only on open ground and never
  overlapping, player cover, side items on J. You own only the Service Pistol at first; other guns come
  from the store or a newly earned medal (`grantMedalGun`).
- **t21:** low sandbags (38 px) and swept bullet hits (`state/geom.ts`), hold J to aim throws (dotted arc
  + red landing marker) and red danger rings on live grenades, smoke grenade, ragdoll deaths
  (`models/Ragdoll.ts`), detailed guns, grey-and-blue ally jets, Inventory with a Plane row and a Soldier
  row (Guns, Side tools, Armor; `state/soldierKit.ts`, `cm_kit_v1`). Armor costs 120 / 300 credits,
  bought once. Characters were removed for now except the starter (Rook); the player wears the region's
  kit. They may come back later.

## Open ideas the owner mentioned
- A touch pause button.
- Different hangar / level music.
- More characters later.
