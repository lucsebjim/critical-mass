# Critical Mass — Design Document

Started Nov 25, 2026 by Andres Jimenez. Rewritten in t22 (Nov 28, 2026) to describe the game as it is
now. Owner: Lucas.

This doc says how the game plays and how the code is organised. `docs/PRD.md` says what we build and
why. `docs/NOTES_FOR_CLAUDE.md` has the history, the owner's decisions and the Phaser gotchas. The
per-ticket sections at the end (t19, Endless, t20, t21) have the detail for the ground assault.

## Design pillars

1. **A few games in one.** Each level chains different skills: inertial flight in the hangar, a
   side-scrolling attack run, then a side-scrolling fight on foot.
2. **The clock is the villain.** The impact clock runs from the hangar to the launch button. If it
   reaches 0, the city is lost.
3. **Thumbs first.** Everything must play well with two thumbs on a 375 px phone, and with a
   keyboard or gamepad.
4. **Read in one glance.** Threats show a warning shape and colour before they hurt you (red bomb and
   grenade markers, red blast rings, "!" when an enemy spots you).

## Game loop

```
Main menu (choose level + difficulty)
   -> Hangar launch -> takeoff (crossfade) -> Attack run (60 s)
   -> Eject + parachute -> Ground assault -> Press T at the launch button
   -> Result card (~3 s) -> Main menu

Clock reaches 0 -> "LAUNCH SUCCEEDED: CITY LOST" card -> menu (2 cities lost = Game Over)
Out of planes (planes are also the soldier's lives) -> Game Over

Endless: hangar -> attack run -> ground assault -> board the plane in the open hangar
   -> next random biome ... until the planes run out. No clock.
```

A first Play ever shows the tutorial slides, then a practice run on the `tutorial` difficulty.

## Levels

Five levels, each a biome with its own backgrounds, buildings, vehicles, SAM sites and towers, troop
kits and hangar crew (`state/levels.ts`, `game/theme/biomes.ts`, `game/theme/troops.ts`,
`game/theme/hangarLocal.ts`).

| Id | Name | Look | Special |
| --- | --- | --- | --- |
| `swamp` | Black Bayou | Fog, moss, mangroves | Original heavy "hauler" vehicle |
| `desert` | Red Dunes | Dunes and mesas, low sun | Camo humvee with a gunner on top |
| `coldfront` | Cold Front | Night, pine forests, lakes, snowy peaks | Default level |
| `snow` | White Out | Tundra, glaciers, blizzards | |
| `moon` | Far Side | Cratered moon base, Earth overhead | Enemy jets are UFOs |

Our side is blue and on the left; the enemy is red and on the right. Background troops and dogfights
are scenery the player can't touch.

## Stages

### Main menu (React, `ui/MainMenu.tsx`)
- Title page: Play, Select level (5 levels + Endless card), Inventory, Achievements, Settings.
- Selecting a level shows it on the start screen; it doesn't start the mission.
- Settings: music volume, SFX volume, haptics, reduced flashing, How to play (replays the tutorial).
- Inventory: a Plane row (jet, gun, bomb) and a Soldier row (Guns, Side tools, Armor). Guns & store
  holds the daily store. The Guns page lists only guns you own. Achievements are 3D medal coins.

### Hangar launch (`HangarScene`)
- Level-themed bay with a walking crew that babbles over a crowd murmur (audio only, no text).
- Inertial flight: rotate and thrust, no brake (`HANGAR` in `tuning.ts`). Slow wall hits bounce,
  fast ones crash and cost a plane.
- Action opens the bay doors; they stay open `HANGAR.doorOpenDuration` s. Fly out to launch.
- Flying out plays the takeoff animation (`TakeoffCutscene`, Fire skips), then crossfades into the
  attack run. No fade to black.

### Attack run (`AttackRunScene`)
- Side-scroller over the level's terrain for `ATTACK_RUN.duration` (60 s; 45 s before t24).
- The plane has momentum and pitches up and down. Bullets fly straight forward.
- It takes `ATTACK_RUN.planeHits` (3) hits; the hull gauge is top right. On Pilot and Suicidal,
  touching the ground crashes.
- Enemies: tanks (aim their turret, one shot about every 10 s), SAM sites, towers, enemy jets (UFOs on
  the Moon), heat-seekers from behind (fly low to make them overshoot). Buildings and towers are solid.
- Bombs look like real bombs, show a red landing marker, can hit planes, and home in on a tank or
  launcher that is within about a tank's width.
- Background war: soldiers on a lit field strip, tank gunners, distant dogfights (grey-and-blue allies).

### Eject and ground assault (`GroundAssaultScene`)
- When the run ends the pilot ejects (seat rocket, parachute) and lands in a side-scroller on foot.
- Goal: reach the big red button in the launch bunker and press T at the pop-up.
- Full rules: see the t19, t20 and t21 sections below; t24 changes are in the t24 section.

### Result card
- Button pressed: "LAUNCH ABORTED", score, and a gold/silver/bronze medal by health left. Clock ran
  out: "LAUNCH SUCCEEDED: CITY LOST". About 3 s, then the menu.
- Beating a level the first time earns its medal and a plane part (no guns since t26).

### Game Over (`GameOverScene`)
- Shown when the planes run out or 2 cities are lost. It is drawn on the canvas
  (allowed exception for full-screen overlays).

## Controls

All devices feed one `InputRouter` state, so stage code never checks which device is in use.

### Global mapping

| Input | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move X / Y | Arrows or WASD | Left stick | Floating joystick, bottom-left |
| Fire | Space | A | FIRE button, bottom-right |
| Action | Shift, K or X | B | ◉ button |
| Interact | T | X | Tap the on-screen pop-up |
| Weapon wheel (hold) | H (or 1–4 to pick a slot directly) | Y | GUNS button |
| Side tool (hold to aim, release to use) | J | RB | ITEM button |
| Next side tool | Q | LB | Tap the item card |
| Pause | Esc or P | Start | ❚❚ button, top right (shows ▶ while paused) |
| Debug overlay | F1 | | |

The game also pauses on tab switch or app background. Touch buttons only appear on touch devices
(or after a real touch), and each one shows a label for what it does in the current stage.

### Per stage

| Stage | Move | Fire | Action | Touch labels |
| --- | --- | --- | --- | --- |
| Hangar | X rotates, up thrusts | Skip takeoff animation | Open doors / launch | FLY, SKIP, OPEN / LAUNCH |
| Attack run | Fly (up/down height, left/right speed) | Guns | Drop bomb | FLY, SHOOT, BOMB |
| Ground assault | Walk, down crouches | Shoot (hold in cover to pop up) | Jump (up also jumps) | MOVE, SHOOT, JUMP, GUNS, ITEM |

### Touch rules
- `touch-action: none` on the canvas; no zoom, scroll or long-press menus during play.
- Multi-touch: stick and buttons track separate pointers, so moving and shooting work together.
- The pause button (`TouchPauseButton` in `ui/PauseOverlay.tsx`, position in `input/touchLayout.ts`)
  shows only while the touch controls show. Its tap area is 96 canvas px (about 50 CSS px on a
  375 px-tall phone). It toggles pause through `InputRouter.tapPause()`.
- Tutorial slides (8): every slide's text fits on a phone screen. Text shrinks from 26 to 22 canvas
  px if needed, and only scrolls as a last resort. The Back / Next row always stays on screen.

## Tuning and difficulty

Every number lives in `src/state/tuning.ts`. Stage code never hard-codes numbers.

### Difficulty (`TUNING`)

| Parameter | Tutorial | Cadet | Pilot | Suicidal |
| --- | --- | --- | --- | --- |
| Impact clock | 390 s | 300 s | 250 s | 200 s |
| Starting planes | 7 | 5 | 4 | 3 |
| Ground contact in attack run | Harmless | Harmless | Crash | Crash |
| Enemy fire rate | ×0.4 | ×0.7 | ×1.0 | ×1.3 |
| Score multiplier | ×1 | ×1 | ×1.5 | ×2 |

`tutorial` is only used for the practice run after the first-play slides.

### Health
- Plane: 3 hits (`ATTACK_RUN.planeHits`), 4 in Endless.
- Soldier: 5 hits (`GROUND.playerHits`), 8 in Endless, +1 with the light vest, +2 with heavy armor.
- Planes are the shared lives: a downed plane or a downed soldier costs one. Running out ends the mission.

### Scoring (main values)

| Event | Points |
| --- | --- |
| Tank or SAM site (gun) | 150 |
| SAM site (bomb) | 200 |
| Enemy jet | 250 |
| Heat-seeker shot from behind | 500 |
| Enemy soldier (ground) | 250 (`GROUND.scoreKill`) |
| Gun-post gunner (`GROUND.scoreNest`) | 750 |
| Launch button pressed | 5,000 |
| Seconds left on the impact clock | ×10 each |
| Endless: any enemy | 100 flat; every 1,000 points pays 5 store credits |

## Art, audio and UI

### Visual direction
- Clean vector style drawn with Phaser graphics: antialiased, 1280 × 720, no pixel art (it was tried
  and dropped as illegible on real screens). There are no sprite atlases; models are code in
  `game/models/`.
- Detailed parallax backgrounds per biome: clouds, shaded peaks, haze, forests, lakes, landmarks,
  weather (`game/effects/Backdrop.ts`).
- Jets look like real 2D fighter jets. Soldiers wear regional military kit with only a small blue or
  red patch. Deaths are ragdolls.
- Reduced flashing setting: no white explosion flashes or screen shake.

| Spec | Value |
| --- | --- |
| Internal resolution | 1280 × 720, Phaser Scale FIT, letterboxed, `pixelArt: false`, `antialias: true`, rendered at `devicePixelRatio` |
| Px constants | Pre-multiplied by `WORLD_SCALE = 10/3` in `tuning.ts` |
| Fonts | Space Grotesk (labels), JetBrains Mono (numbers), self-hosted via `@fontsource` |
| In-canvas text | Not allowed in stage code. All text is React (`GameOverlay`, `GameHud`, `WeaponHud`). Exception: full-screen overlays such as Game Over |

### HUD
- Score, impact clock, planes and the hull gauge at the top; the weapon HUD and side-tool card during
  the ground assault. Event callouts ("+5 CREDITS", "CITY LOST") are short centred banners.
- Nothing important in the bottom corners, where the thumbs are.

### Audio
All sound is generated with Web Audio in `game/audio/` (no audio files).

| Cue | Treatment |
| --- | --- |
| Menu | Original tense orchestral war march |
| Battle | Tense battle music; quieter (not silent) when paused; stops back in the hangar |
| Hangar | Crew babble over a crowd murmur (no words, no text bubbles) |
| Jet | Engine sound, louder on boost; whoosh when passing planes |
| SFX | Guns, explosions, missile proximity beep, all mixed with the music |

### Saves (localStorage)
`cm_settings_v1`, `cm_progress_v1` (parts, achievements), `cm_armory_v1` (guns, credits, store),
`cm_kit_v1` (side tools, armor), `cm_tutorial_v1`, `cm_htplay_*`, `cm_player_id`, `cm_player_name`.

## Technical architecture

Stack: **Vite + React 18 + TypeScript (strict) + Phaser 4.2.1**, deployed on Vercel (push a branch =
preview, merge to `main` = production). React draws menus and all text; Phaser draws the game canvas
and handles scaling, multi-touch and gamepads.

### Modules

| Module | Responsibility |
| --- | --- |
| `ui/` (React) | Main menu, inventory, store, achievements, tutorial, HUD, pause, result card, touch labels |
| `state/MissionState.ts` | Mission rules: difficulty, level, seed, planes, cities, score, impact clock, Endless stage, credits. Plain TS, unit-tested |
| `state/gameUi.ts`, `debugInfo.ts` | Plain-TS state Phaser writes and React reads via `useHudState` (rAF polling) |
| `state/tuning.ts` | Every number |
| `state/rng.ts` | Seeded PRNG; the only randomness in game logic (audio noise may use `Math.random`) |
| `state/armory.ts`, `soldierKit.ts`, `progress.ts`, `settings.ts`, `tutorial.ts`, `foes.ts`, `geom.ts`, `levels.ts` | Guns and store, kit, medals and parts, settings, tutorial text, enemy types, hit geometry, level list |
| `input/InputRouter.ts` | Merges keyboard, gamepad and touch into one state |
| `input/TouchControls.ts` | Joystick and buttons, per-stage labels, touch devices only |
| `game/scenes/` | `BootScene`, `MenuScene`, `HangarScene`, `AttackRunScene`, `GroundAssaultScene`, `GameOverScene`; persistent `InputScene`, `HudScene`, `DebugOverlayScene`; `MapScene` (invisible router, see leftovers); `DebugScene` (`?debug=1`) |
| `game/models/` | Jets, vehicles, buildings, structures, guns, weapons, `SoldierRig`, `Ragdoll`, `Trooper` |
| `game/effects/` | Backdrop, background war (`BattleLayer`), explosions and particles |
| `game/audio/` | Music, engine, guns, explosions, proximity beep, hangar ambience |
| `game/theme/` | Biomes, troop kits, hangar crew looks, factions |

### Folder layout

```
src/
  main.tsx, App.tsx
  ui/            # React menus, HUD and overlays
  game/
    config.ts    # Phaser config: 1280x720, FIT
    scenes/      # Boot, Menu, Map (router), Hangar, AttackRun, GroundAssault, GameOver, Hud, Input, Debug
    models/      # vector models
    effects/     # backgrounds, battle layer, effects
    audio/       # Web Audio music and SFX
    hangar/      # hangar decor, crew chatter, takeoff cutscene
    theme/       # biomes, troops, hangar looks, factions
  state/         # plain-TS game state, tuning, rng, saves
  input/         # InputRouter, TouchControls
tests/           # Vitest unit tests
```

### Key technical decisions
- **Fixed timestep.** Game logic steps at 60 Hz; rendering is decoupled.
- **Rules outside Phaser.** `MissionState` and the other `state/` files are plain TypeScript and
  unit-tested without a browser.
- **Lifecycle.** `visibilitychange` and `blur` pause the game; resize and orientation changes re-fit
  the canvas.
- **Testing.** Vitest for state (`npm test`). Playwright smoke tests are optional for now.

### Known leftovers in the code (not fixed in t22)
- `MapScene` no longer shows a map; it only routes each launch to the hangar. After 4 launches it would
  start `PlaceholderAssaultScene`, which no longer exists (normally unreachable: a level ends after
  one launch).
- `state/challengeLink.ts` and the challenge-link check in `BootScene` / `MapScene` still exist, but
  sharing is not part of the game.
- Old tuning for removed stages: `ASSAULT`, `REACTOR`, the reactor/silo `SCORE` values, `LIMITS`
  discs and map timer, and `sniperPool` / `robots` / `meltdownTimer` / `mortarArcPreview` in `TUNING`.

## Ticket list

| Ticket | What it did | Status |
| --- | --- | --- |
| t1–t3 | Scaffold, input and touch controls, MissionState, tuning, seeded rng | Done |
| t4–t5 | Hangar, map, HUD, mission loop | Done |
| t6–t7 | Attack run, silo strike (silo later removed) | Done |
| t10 | Menu and level select | Done |
| t11 | Fighter jets, driving tanks, per-level vehicles and buildings | Done |
| t12 | Level-themed hangar and crew, detailed backgrounds, inventory and achievements, briefing removed | Done |
| t13 | Launch-site map skipped | Done |
| t14 | Projectiles, homing bombs, music and engine sound, takeoff animation, background war, Game Over screen | Done |
| t15 | Plane parts, achievements, per-level SAMs and towers, animated buildings | Done |
| t16 | First-play tutorial and practice run, coin achievements, orchestral menu march | Done |
| t17–t18 | Regional hangar crew and troops, humvee, hauler, UFOs, smoother flight, 3-hit hull, HUD refresh | Done |
| t19 | Ground assault replaces the silo strike, weapon wheel, daily store, Endless mode | Done |
| t20 | Alive enemies, animated soldiers, cover, side items, no end screens, +50% clock | Done |
| t21 | Lower sandbags, swept hits, grenade aiming, smoke, ragdolls, detailed guns, inventory rows, armor | Done |
| t22 | Docs cleanup: DESIGN, PRD and CLAUDE.md match the game; KICKOFF.md removed | Done |
| t23 | Tutorial first slide fixed (one strike per level), touch pause button, tutorial Back / Next always visible | Done |
| t24 | Ground fixes: gun posts replace nests, no crates/barrels, no pushing, kick knockdown, longer ground and attack run | Done |
| t25 | Enterable buildings (wall fades inside, enemies busy inside grab guns when they notice you) and stealth | Done |
| t26 | Store and guns: tiered daily offers, everyone back to the Service Pistol (no refund), no guns from levels, hide locked guns | Done |
| t27 | Building looks: per-biome houses and bases (desert: 2-story domed sand-brick houses), stairs, detailed military-occupied interiors | Done |
| t28 | Looks: realistic soldiers, guns and animations, bigger background dogfights, better bullets | Done |
| t29 | New rides: Chinook (Swamp reward) and UFO (Moon reward) | Done |
| t31 | Shading on soldiers and aircraft | Done |
| t32 | HUD themed per level | Done |
| t33 | Different building shapes per level, stairs fixed | Done |
| t34 | Menu themed per level with animated buttons | Done |
| t35 | Decorations around the menu buttons | Done |
| t36 | Fix missed / late Space, bomb and hangar presses | Done |
| t37 | Houses: solid base, walls stop bullets, inside soldiers only notice you inside | Done |
| t38 | A two-story building in every level | Done |
| t39 | Timed headshots with a meter; bodies knock props over | Done |
| t40 | Real rounds in the dogfights; close planes that whizz past and crash | Done |
| t41 | Button animations and polish | Done |
| t42 | Sharper rendering (supersampling) | Done |
| t43 | Background planes: parallax, roll turns, crash behind the hills | Done |
| t44 | Buildings: solid walls, in and out by the doors | Done |
| t45 | Unique building outlines: roof terraces and mansards | Done |
| t46 | Marine fire-team AI for Chinook teammates | Done |
| t47 | Cooler background and in-game animations | Done |
| t48 | Six new guns | Done |
| t49 | New enemies: shield trooper, attack dog, heavy | Done |
| t50 | Gadgets: landmine, attack drone, airstrike radio | Done |
| t51 | Three new maps: Green Hell, Dead City, Ash Peak | Done |
| t52 | Achievements: challenges with credit rewards, pop-ups | Done |
| t53 | Polish pass over every level and menu | Done |
| t54 | Seasonal events: Halloween and Christmas | Done |
| t55 | Seasonal events are their own levels | Done |
| t56 | Detailed menu background: airbase and sky battle | Done |
| t57 | More detailed hangars | Done |
| t58 | Fixes: festive overlap, door kicks, menu overflow | Done |
| t59 | Smoother, livelier soldier motion | Done |
| t60 | Smarter enemies and teammates | Done |
| t61 | Air combat: real dogfighting | Done |
| t62 | Part picker wraps (no cards off screen) | Done |
| t63 | Easier: softer enemies and fighters | Done |
| t64 | The Sleigh is a real sleigh | Done |
| t65 | Visual finish (bloom, grade, vignette), festive run music | Done |
| t66 | Bright levels no longer wash out | Done |
| t67 | Remove the seasonal "New level" banner from the title screen | Done |
| t68 | Hide scrollbars everywhere | Done |
| t69 | Realistic soldiers (faces, joined legs, readable guns) and menu depth sorting | Done |
| t70 | Pixel-art look (HD-2D style), level atmosphere, art gallery page | Done |
| t71 | Finish the pixel look: soft sunbeams, background and ground detail, full gallery | Done |
| t72 | Pixel UI: pixel fonts, fat level-coloured lettering, square panels, pixel menu backdrop | Done |
| t73 | More unique models: attack-run building styles, Frost Village set, menu crew and parked jets | Done |
| t74 | Own chunky pixel font, HD-2D finish (glow, grade, vignette), little details | Done |
| t75 | Spooky creatures in Haunted Hollow, elves and a nutcracker in Frost Village | Done |
| t76 | Pixel-art look in the hangar and the take-off cutscene | Built |

Next ideas (each its own ticket, not scheduled): see "Open ideas" in `docs/NOTES_FOR_CLAUDE.md`.

## t31 — Shading on soldiers and aircraft
- Light comes from above. Limbs are drawn with `Xform.limb`: dark outline, base colour, a lit
  stripe on the top side and a shadow stripe underneath, so arms and legs look round.
- Torsos, packs and the jet / helicopter hulls get a thin dark outline (`inked` / `stroke`), a lit
  top edge, and shadow toward the bottom. Helmets get a dome highlight and a brim shadow.
- Jet: lit spine and specular streak, darker belly band, shaded canopy, lit wing and fin leading
  edges, wing-root shadow, extra panel lines. UFO: metal sheen. Chinook: lit roof, dark belly.
- Pure looks: no gameplay or hitbox change.

## t32 — HUD themed per level
- `src/ui/hudTheme.ts` holds one theme per level; `GameOverlay` sets its CSS variables
  (`--hud-bg`, `--hud-border`, `--hud-accent`, …) on the HUD wrapper from `HudState.level`.
- Panels (`PANEL`), labels, the stage breadcrumb, the cue banner and the result card read them.
- Cold Front: steel-navy night-scope panels with scan lines and blue corner brackets. Red Dunes:
  leather-and-brass panels with a hazard stripe and orange accent. Black Bayou: moss-green glass
  with spore dots and lime accent. White Out: frosted slate with icy rim and frost highlight.
  Far Side: black sci-fi console with cyan glow and scan lines.
- Status colours (health, timer, rarity, warnings) are the same in every theme.

## t33 — Building shapes and stairs
- Each biome lists `building.variants` (biomes.ts); the level's buildings take them in a shuffled
  order, so all three look different. New one-story styles in `models/GroundBuildings.ts`:
  `quonset` (half-round corrugated hut), `house` (siding, shutters, pitched shingle roof, chimney,
  porch), `mudhut` (round mud dome with beam ends and a smoke hole), `thatch` (round hut under a
  conical straw roof), `pod` (moon habitat with a porthole ring and beacon).
  Cold Front: barracks, quonset, house. Red Dunes: two-story adobe, mud hut, quonset.
  Black Bayou: stilt cabin, thatch hut, house. White Out: log cabin, house (red), quonset.
  Far Side: base module, pod, quonset (metal).
- Rounded shells (quonset, mud hut, pod) are superellipses: `ceilAt()` gives the ceiling at any x,
  so windows, lamps and ribs stay inside the curve; the outline stays drawn while you're inside.
- Huts are `BUILDINGS.hutScale` (0.82) times the normal width.
- Stairs (Red Dunes house): you only step onto them while holding up, so you can walk past and
  under them; hold down to step off. At the top you step up onto the upper floor (`SLAB_STEP`)
  instead of bumping into its edge (that bump was the old "can't get upstairs" bug).

## t34 — Menu themed per level
- `src/ui/menuTheme.ts`: colours per level as CSS variables on the menu root (`data-menu` =
  the chosen level, or the one being browsed on the level page, so hovering a level card switches
  the whole menu to it). `menuKit` ACCENT / GLOW and panels read the variables.
- Every `MenuButton`, level card and difficulty button has a `.cm-fx` layer that animates on
  hover, keyboard focus or touch press: Black Bayou = hanging moss swaying over rippling murky
  water with bubbles; Red Dunes = blowing sand, grains and a sun glare sweep; Cold Front = slanted
  rain and a lightning flicker; White Out = falling snow and frost on the edges; Far Side =
  drifting stars, scan lines and a cyan sweep. CSS only; off with "reduce motion".

## t35 — Decorations around the menu buttons
- `MenuButton` has a `.cm-deco` layer that sits outside the button edges (SVG drawn inline in
  `menuTheme.ts`). Faint at rest; grows and moves on hover / focus / press.
- White Out: snow piled on top, icicles underneath that lengthen and glint. Black Bayou: vines
  down both sides and hanging underneath, swaying. Red Dunes: a sand drift along the bottom that
  blows sideways, a small cactus at the corner. Cold Front: rain dripping off the bottom edge.
  Far Side: an antenna with a blinking light pops up, plus a glowing ring.
- The title menu's button gap went from 14 to 24 px to make room.

## t36 — Input fix (missed or late presses)
- Cause 1: Hangar and Attack Run worked out "just pressed" once per drawn frame but only use it
  inside fixed 60 Hz steps. On 120 Hz screens about half the frames run no step, so the press was
  thrown away (bombs, door, launch felt dead or late). Now a press is kept until a step uses it.
  Ground Assault carries presses the same way.
- Cause 2: a quick tap could go down and up between two polls. `InputRouter.press()` latches key
  down events (Space, Shift/K/X, T, J) so every tap is seen once (tests/input.test.ts).
- `InputScene` now updates first each frame (second in the scene list) so stages read this
  frame's keys, not last frame's.
- HUD panels no longer use a backdrop blur (costly on phones; the panels are nearly opaque).

## t37 — House fixes
- Every outer wall has a solid base (lattice skirting on the stilt cabin) so feet, shadows and
  floor props inside never show under it. Door steps at both doors.
- Walls and roofs stop bullets and sight lines (`wallHit`: a shot passing from inside a building
  to outside, or back, stops at the wall). You can't shoot soldiers inside from outside, and they
  can't shoot out.
- Soldiers inside a building don't hear shots or kills outside it; they only notice you once
  you're in the same building.

## t38 — Two-story buildings
- Each level's main building style (barracks, stilt cabin, adobe, log cabin, moon base) is now
  two-story: `STORY_H` taller, with stairs and an upper floor like the Red Dunes house, a floor
  band and a second row of windows. The two huts in the level stay one-story.

## t39 — Timed headshots
- When the auto-aim locks on an enemy, a small meter shows over his head (crosshair icon, grey
  bar, green zone in the middle, white needle sweeping across and back every `HEADSHOT.period`).
- Firing while the needle is in the green zone (`HEADSHOT.zone`) sends the shot straight to his
  head (no spread) and it kills him outright: he crumples with almost no push, "HEADSHOT" cue,
  +`HEADSHOT.bonus` points. Not for splash weapons, not through cover. The needle restarts after
  every shot, so each headshot has to be timed.
- Any soldier who dies next to furniture knocks it over (tables, chairs, crates, jerry cans,
  pots, racks, radios, lockers, cots) away from him; it rotates about its bottom corner and
  settles with a small bounce.

## t40 — Real rounds and crashing planes
- Far dogfights (attack run and ground-assault sky) fire real rounds instead of instant flash
  lines: 4–6 per burst, a short glowing streak travelling at `BATTLE.roundSpeed`, a muzzle spark
  per round, a spark where they hit. When a burst is a kill, the target catches fire when the
  rounds reach it.
- Ground assault: every `NEAR_JETS.everyMin–everyMax` s a big close plane crosses the screen
  fast (speed lines). `crashChance` of them are burning and dive to a spot on screen (clear of
  you and the buildings) and crash: big fireball with a shockwave ring, dirt and debris, smoke,
  screen shake, a scorched crater, a burning patch that burns enemies, and a charred wreck nose-
  down in the dirt that keeps burning. Within `hurtRadius` it costs you 1 heart and kills
  enemies outside buildings.

## t41 — Button animations and polish
- Menu buttons: squash when pressed, a light sweep across on hover/focus, a ring that pops out
  on click, the Play button breathes with the level's glow, and the title buttons and level
  cards slide in one after another. All off with "reduce motion".
- Touch buttons in game squash while held, spring back with a small overshoot, and get a bright
  rim while held.
- The stage intro card ("HANGAR LAUNCH" etc.) uses the level's HUD theme and pops in.
- On touch screens the bottom cue banner sits higher so it doesn't cover "drag here to move".

## t42 — Sharper rendering
- The canvas is drawn at `RENDER_SCALE` × 1280×720 (`src/game/renderScale.ts`: screen pixel
  density × how big the game appears, in 0.5 steps, 1–2.5, at most 2 on touch devices). Every
  scene's main camera zooms by it on create, so all layout stays in 1280×720 units.
- `TouchControls` divides pointer coordinates by `RENDER_SCALE`. Any new code reading pointers
  must do the same.

## t43 — Background planes fixed
- The far sky slides a little against the camera (`BATTLE.skyParallax`), so planes no longer
  look frozen or move backwards while you run (`BattleLayer.scrollSky`, both scenes).
- Turning back is a barrel roll (the jet thins edge-on, then shows its other side) instead of
  an instant mirror flip (`roll`, `squash` in `drawJet` / `Xform`).
- Shot-down jets keep their speed and drop their nose, burning, then go down behind the hills
  (`BATTLE.skyCrashY`) with a far-off flash and a smoke column, instead of vanishing mid-air.
- A dogfight is only retired once every jet in it (wingman too) is off screen or down.

## t44 — Doors, not walls
- Everyone has a space: `room` = building index, or -1 outdoors (player `room`, `Enemy.room`,
  `Ally.room`, and every bullet, throwable, fire and dropped gun). Things only meet things in the
  same space: shots, sight lines, kicks, blasts, fire, bumping into each other.
- Outdoors, people walk past in front of buildings (drawn on `actorGfx`, above the front walls);
  people inside are drawn on `roomGfx`, behind the front walls.
- Walls are solid: inside you're held between them (`BUILDINGS.wallPad`). You go in or out only
  by a front door: stand at it on the ground floor and press interact (T / X button / tap the
  pop-up, "Go inside" / "Go outside"). The door shows swung open for a moment
  (`doorOpen`, `BUILDINGS.doorOpenSecs`). Doors are real doors now (panels, handle); from inside
  they show daylight and a green EXIT plate. `doorXs()` / `DOOR_W` give their positions.
- Inside, shots stop at that building's walls and ceiling (`leavesRoom`) and throws bounce off
  them. Outdoors, buildings never block anything (everyone outside is in front of them).
- Stairs and upper floors only count for whoever is inside that building.

## t45 — Building outlines
- Two-story buildings aren't plain blocks any more (`GBuilding.shape`):
  - `setback` (barracks, adobe, moon base): a tall part, and beside it a one-story part whose
    roof is a terrace with a parapet, railing, sandbag nest and an AC unit or sun shade
    (`split` = where the tall part ends). The stairs climb toward the tall side (top at the left
    end) and the upper floor is in the tall part.
  - `mansard` (log cabin, stilt cabin): the top floor sits under steep side roofs with shingle
    rows and a dormer window on each slope, capped by the style's own roof.
- `ceilAt()` follows the outline, so bullets, sight lines and throws inside use it too.
- Drawing: `shaped()` wraps the Graphics so the existing style code is clipped to the outline
  (rectangles become strips that stop at the outline, lines are trimmed, other shapes are drawn
  only when wholly inside). Roofs are drawn unclipped.
- Fix: upper-floor slabs now carry their own building index (they all had the wrong one).

## t46 — Marine fire team
Based on real infantry drills (bounding overwatch, controlled fire, stacking at doors):
- **Patrol:** staggered column behind you (`RIDES.patrolGaps`), weapons at the low ready, the
  rear man turns to check behind now and then. They sprint to catch up if left far behind and
  top up a half-empty magazine in a lull.
- **Contact:** the first man to see an enemy raises a fist, shows a contact bubble and the HUD
  calls "CONTACT FRONT".
- **Bounding overwatch:** one man kneels (fully down behind sandbags if they're within
  `coverReach`) and covers; the other rushes `boundDist` forward for up to `boundSecs` (to the
  next cover if there is one), then gets down and takes over, and the first goes next. A man
  without his own line of sight still moves up to support his buddy.
- **Fire control:** 3-round bursts (`allyBurst`), tighter when kneeling, 30-round magazines;
  a reload takes `allyReload` s with a magazine bubble and a progress ring.
- **Stealth:** if you crouch and no enemy in your space is alert, they crouch-walk and hold fire.
- **Doors:** when you go in, they stack beside the door you used (crouched, `stackGap` apart),
  go in one by one (`stackPause`), and take the corners, kneeling. When you go out, they head to
  the nearest door and follow.
- New pose: `signal` (raised fist). Callout bubbles are icons only (no text): contact, reload,
  moving, covering, stack.

## t19 — Ground Assault (replaces the Silo Strike)
- When the attack run timer ends the pilot **ejects** (seat rocket, then parachute) and the game
  crossfades into `GroundAssaultScene`: a 2D side-scroller on foot.
- Goal: reach the big red button in the launch bunker at `GROUND.levelLength`. A "Press T" pop-up
  appears there (gamepad X; on touch the pop-up is the button). Input: `InputRouter.interact`. The soldier takes `GROUND.playerHits` (5) hits; at 0 a life
  is lost and the stage restarts. The impact clock keeps running (city lost at 0).
- Enemies: patrolling soldiers (some on crates) and machine-gun nests near the bunker. Crates,
  sandbags and barrels block movement and bullets; stacks always have a step up.
- Guns: 4 carried slots (`src/state/armory.ts`). **Hold H** (pad Y, touch GUNS) opens the weapon wheel
  (time slows to 0.25×), stick/arrows pick, release equips; keys 1–4 swap directly. Auto-aim within
  `GROUND.autoAimAngle`; auto-reload on empty. Stats in `GUN_STATS`.
- Credits: earned only in **Endless**: every enemy is 100 points (`ENDLESS.pointsPerKill`) and each
  1000 points pays 5 credits (`MissionState.payCredits` → `onCredits`), saved in localStorage (`cm_armory_v1`).
- **Daily store**: 4 offers per player per day (player id + local date seeded), rarity-weighted
  (`STORE.weight`); chance % is shown. Level medals also unlock specific guns for free.
- The Silo Strike (`SiloScene`, its placeholder, `SILO` tuning, pseudo3d) has been deleted.

## Endless mode
- Started from the Endless card in Select level (`MenuRequest.endless`). `MissionState.endless`,
  `endlessStage`, `nextEndlessStage()` pick a seeded random biome each stage (never the same twice).
- Loop: hangar → attack run → eject → ground assault → reach the open hangar → "Press T: board your
  plane" → next stage's hangar in a new biome. No missile clock. Runs until the planes run out.
- More health: `ATTACK_RUN.endlessPlaneHits` (4) and `GROUND.endlessHits` (8). Enemy count grows by
  `GROUND.endlessStageScale` per stage up to `GROUND.endlessMaxScale`.

## t20 — Alive soldiers
- **No end screens:** the MISSION COMPLETE / coming-soon screens are gone. Pressing the button shows a
  "LAUNCH ABORTED" card (score, gold/silver/bronze medal by health left) for ~3 s, then the menu.
  Running out of clock: "LAUNCH SUCCEEDED: CITY LOST", then the menu (or Game Over).
- **More time:** impact clock +50% (tutorial 360 s, cadet 270, pilot 225, suicidal 180).
- **Enemy types** (`FOES`, `FOE_WEIGHTS`, `state/foes.ts`): rifleman (assault rifle, takes cover),
  SMG and shotgun rushers, machine gunner (holds ground, long bursts), grenadier (pistol, lobs
  grenades). Enemy guns are only rifles, SMGs, shotguns, machine guns and pistols, all drawn black.
  The mix gets harder with each launch / Endless stage.
- **Enemy AI** (`FOE_AI`): patrol open ground and glance around; "!" on spotting you (nearby troops
  join in); run to the far side of a crate/sandbags and duck/peek; reload after 3 bursts; flinch and
  get knocked back; run from grenades and fire; fall away from the shot, dropping their gun.
  Troops spawn and move on open ground only: never on or in front of cover (cover draws over them)
  and they never overlap: a hard `personalSpace` (72 px) between troops, `nestSpace` from nests.
  Fewer troops: `GROUND.enemiesPer1000` 1.3 (about 5 on the first launch).
- **SoldierRig** (`models/SoldierRig.ts`): shared animated soldier with IK legs/arms: walk/run, idle
  breathing, crouch and crouch-walk, jump tuck, landing squash, recoil, flinch, reload, throw, death
  fall. Feet follow the slope. Each enemy gets a personal look (`soldierLook`: skin, kit shade,
  hat, height, pack) from the side's kit.
- **Grounding fixes:** ground hills are smooth (smoothstep) and gentler (`GROUND.hillHeight`), crates
  sit on the lowest ground under their whole width, the drawn ground matches the physics exactly,
  bunker/hangar/nests sink into the ground. Attack run: background troops stand on a lit field strip.
- **Cover:** crouch right next to a crate/sandbags/barrel you face = in cover ("In cover" badge);
  hold fire to pop up and shoot over it (`SOLDIER_ANIM.peekHold`).
- **Side items (J)** (`ITEMS`): frag ×3 (bounces, 1.4 s fuse, blast hurts you too), firebomb ×2
  (fire patch burns enemies), medkit ×1 (+3 health). Q / pad LB / tapping the item card switches;
  pad RB / touch ITEM uses. Refilled each life. J no longer fires (Space only).
- **Start gun:** every ground assault starts with the Service Pistol in hand (`startingLoadout`); if it is not on the wheel it rides along in the first empty slot (or the last slot) for that run, without changing the saved loadout.
- **Guns economy:** everyone owns only the Service Pistol (save format v2). Other guns come from the daily store (which never offers the pistol) or from a level medal, granted only when that medal is newly earned (`grantMedalGun`). Older saves keep only guns they bought.

## t21 — Kit, ragdolls and better grenades
- **Hit fix:** sandbag walls are `GROUND.sandbagHeight` 38 px (was 52), low enough to shoot a soldier
  standing or crouching behind them. Auto-aim aims at the chest, or at the head if cover is in the way,
  and skips targets fully behind cover. Bullets test their whole path each step (`segRect` in
  `state/geom.ts`), and the player's first sweep starts at the body, so point-blank shots land. Foes
  still only take cover behind tall crates (≥ 48 px). Crouched in cover, only what shows above the
  cover can be hit.
- **Grenades:** hold J (pad RB, touch ITEM) to aim: a dotted arc and a red landing marker, using the
  same physics as the real throw. Holding longer throws farther (`ITEMS.aimMinPower` → full over
  `aimFullTime`); release to throw. Live frags (yours and enemy ones) show a pulsing red ring with the
  blast radius on the ground. New model (ribs, cap, lever, pin, spark, smoke trail). Blasts get a
  shockwave, more debris and a scorch mark (`GROUND.scorchSecs`), and throw bodies.
- **Smoke grenade** (new side tool): after `ITEMS.smokeFuse` a cloud (`smokeRadius`, `smokeSecs`);
  enemies can't spot you or shoot through it.
- **Ragdolls** (`models/Ragdoll.ts`): killed soldiers (and the player) go limp: a Verlet body (head,
  neck, hip, knees, feet, elbows, hands) built from the rig's last pose (`rigJoints`), thrown by the
  shot (`GROUND.shotThrow`) or blast (`blastThrow`), colliding with the ground and crates; bodies fade
  after `GROUND.bodyFadeAt`.
- **Guns:** more detailed side views (receiver, barrel, muzzle device, sights, magazine, stock, grip,
  trigger guard, highlight edge). Muzzle lengths unchanged.
- **Dogfights:** blue-side jets are grey fighters with a little blue (`ALLY_JET`).
- **Inventory:** two rows. Plane: jet, gun, bomb (as before). Soldier: Guns (the 4 gun slots page),
  Side tools (3 slots from frag / firebomb / medkit / smoke, counts `KIT.toolCount`), Armor (none / light vest +1 hit /
  heavy armor +2 hits and `KIT.heavySpeed` walk speed; bought once with credits, `KIT.armorPrice`).
  Saved in `state/soldierKit.ts` (`cm_kit_v1`). Characters: only the starter soldier (Rook) for now; the
  extra looks and the Character page were removed at the user's request (may return later).

## t24 — Ground fixes (supersedes parts of t19–t21 above)

- **Gun posts replace machine-gun nests.** The old nest was a static drawing with 14 HP that only
  fired one way. Now each of `GROUND.posts` (2) posts is a normal animated `gunner` (7 HP) standing
  behind a sandbag wall (`GROUND.postWallW`) on the side facing the player's way in. He ducks behind
  it and pops up to fire (the normal cover / peek states), re-decides if you get past the wall, and
  goes back to the post after running from a grenade. Killing him is worth `GROUND.scoreNest` (750).
- **No crates, crate stacks or barrels.** Only sandbag walls: the gun-post walls plus `GROUND.walls`
  (4) low walls along the way as cover. Troops fight in the open (riflemen kneel) until t25 adds
  buildings.
- **Soldiers are solid.** You stop against them and can't push them; they never walk into you.
- **Close combat.** Walk within `FOE_AI.kickRange` of a soldier and he kicks you: 1 hit, you fly
  back as a ragdoll (`kickThrow`); `kickShotDelay` later he fires once at you on the ground (1 more
  hit); after `knockdownTime` you get back up with the usual hit invulnerability. Each soldier
  waits `kickCooldown` before kicking again. The rig has a `kick` pose (front leg snaps out).
- **Longer:** ground level 7000 px (was 5200; enemy count scales with length), attack run 60 s (was
  45), impact clock +30 s on Tutorial / Cadet, +25 s on Pilot, +20 s on Suicidal.
- **Dev test hook:** on the dev server only, `window.__cmGame` is the Phaser game, so browser test
  scripts can jump to a scene. It is stripped from production builds.

## t25 — Buildings and stealth

- **Buildings** (`BUILDINGS` in tuning): 3 per level between the landing zone and the gun posts, on
  flattened ground, 560–700 px wide. Walk-through: an open doorway at each end, no collision. The
  front wall (`facadeGfx`, drawn over everyone inside) fades to `1 - BUILDINGS.fade` while the player
  is inside; the roof always stays. The back layer (on `worldGfx`) has the back wall, ceiling lamps,
  floor slab and props: tables and chairs, consoles, lockers, gun racks. Colours come from
  `biome.building`.
- **Soldiers inside:** 2–3 per building, busy (`activity`: sit at a table, work at a console or
  locker, chat in pairs), unarmed, their gun standing in a rack beside them. Alerted, they run to the
  rack, grab the gun (`pickupTime`) and fight. Killed unarmed, the gun stays on the rack. Unarmed
  kickers don't fire the follow-up shot.
- **Stealth** (`STEALTH` in tuning): an unaware enemy only sees the player in front of him (his
  facing), in the same space (same building, or both outside; `spaceOf`), and not through smoke.
  Range is `GROUND.enemySight` standing, `STEALTH.crouchSight` crouched. While he sees you, his
  suspicion meter fills over `noticeStand` / `noticeCrouch` seconds (up to 2.5× faster up close) and
  drains at `forget`/s out of sight; full = alerted, and he alerts friends within 320 px in the same
  space. Within `feelRange` you are always noticed. Every shot alerts every enemy on screen. Busy
  soldiers inside don't turn around. The meter shows as an outlined "!" over his head that fills up.
- The rig has `armed` and `activity` pose fields (no gun drawn; hands on the table, gesturing, or
  swinging while running).

## t26 — Store and guns

- **Tiers:** common, uncommon, rare, epic, legendary, **mythic** (`RARITIES`). Each gun has a
  lowest tier it can come in (`GunDef.rarity`). A gun's stats at a tier: `TIER_BONUS` per step above
  common (damage +20%, time between shots −5%, reload −7%, magazine +10%), via `gunStats(id, tier)`;
  in battle a gun uses the tier you own it at (`gunTier`).
- **Daily store:** still 4 offers per player per day; each slot rolls a tier by `STORE.weight`
  (mythic 1.5%), then a gun that can come in that tier and isn't offered yet; the Service Pistol
  only above common (an upgrade). Price = `STORE.price[tier]` × (1 + `classPrice` × the gun's
  lowest-tier step). Buying a higher tier of a gun you own upgrades it ("UPGRADE" on the card).
- **Reset:** save format v3. Any older save goes back to just the Service Pistol (common); credits
  are kept, nothing is refunded (Lucas's choice).
- **No guns from levels** (`grantMedalGun` removed); medals still unlock plane parts.
- The Guns page lists only guns you own (no locked list); the store shows what's available.

## t27 — Building looks

Drawing lives in `src/game/models/GroundBuildings.ts`; the style is the biome's `building.kind`.

| Biome | Style | Notes |
| --- | --- | --- |
| Cold Front (`block`) | Concrete barracks | Block walls, flat roof with vents and a sandbag lookout, camo netting |
| Black Bayou (`cabin`) | Plank shack | Short stilts, porch boards, rusty corrugated tin roof |
| Red Dunes (`adobe`) | Two-story sand-brick house | Rounded corners, arched doors and windows, two domes, vent pipe, rigged antenna; stairs inside to a second floor |
| White Out (`logcabin`) | Log cabin | Stacked logs with log ends, steep snowy roof, chimney |
| Far Side (`dome`) | Moon base module | Panelled hull, hazard stripe, glass dome, dish antenna, airlock lights |

- **Military-occupied interiors:** sandbagged back windows, ceiling lamps, gun racks, plus clutter
  placed where nobody works: ammo crate stacks, a pinned battle map, field radios, cots with
  bedrolls, lockers, jerrycans, a red faction banner; the Red Dunes house also has pots and a rug.
  Sandbags are piled under some front windows too.
- **Second floor (Red Dunes):** stairs (`GBuilding.stairs`, a ramp in `supportY`) from just inside
  the left door up to a slab (`GBuilding.upper`, also a `slab` box: you stand on it, it blocks
  bullets and sight, enemies ignore it for movement). One soldier is upstairs (`Enemy.upper`) and
  stays on that floor. You can also jump up through the slab from below.
- Sight now needs a clear line (`blocked`): sandbags hide a crouched player, floors block sight,
  and soldiers inside a building don't shoot through floors.

## t28 — Looks

- **Soldiers** (`models/Trooper.ts`, `SoldierRig.ts`): tapered jacket with a shaded back, collar,
  chest rig with three magazine pouches and a shoulder strap, belt buckle; faces (eye, brow, nose,
  mouth, ear, cheek shadow); helmet with a cover band, brim and chin strap; goggles on hoods; cargo
  pockets, a knee pad, laced boots with heavy soles, gloves.
- **Animation:** higher steps, head bob with the stride, the gun sways with each step and with
  breathing. Spent **shell casings** eject from every shot (player and enemies; not rockets or the
  laser), bounce once and fade.
- **Guns** (`models/Guns.ts`): rails, a red-dot sight and angled foregrip on the rifle, charging
  handles, slings on the SMG, rifle, LMG and sniper.
- **Bullets:** tracers with a glow, a tail fading in three steps and a white-hot head (length grows
  with speed); rockets have fins, a flickering exhaust and a smoke trail.
- **Background war** (`effects/BattleLayer.ts`, `BATTLE`): 5 dogfight groups (was 2), jets at scale
  0.4 (was 0.3). Targets jink, loop or dive; some groups are 2-on-1 with a wingman. Bomber
  formations (3 bombers + 2 escorts) cross high up every ~16 s, and flak bursts dot the sky. The
  ground assault now shows the same sky battle (`updateSky` / `drawSky`).

## t29 — Chinook and UFO

- **Rewards:** the Black Bayou medal unlocks the **Chinook** and the Far Side medal the **UFO**
  (jet slot), replacing the Bayou Viper and Nova skins. `JetPalette.heli` / `ufo` make `drawJet`
  and `drawJetTopDown` draw them (hangar, takeoff, attack run); the loadout page has icons for both.
- **Chinook:** +`RIDES.chinookExtraHits` hull hits (5), speed × `chinookSpeed`. At the end of the
  run it descends instead of ejecting; the ground assault starts on the ground with the Chinook
  landed (rotor wash), lifting off after `landTime`. `RIDES.allies` (2) AI teammates follow behind
  you (`allyGap`), shoot the nearest enemy they can see (`allyRange`, `allyDamage`, every
  `allyFireMin`–`allyFireMax` s; shots are loud like yours), and can be shot (5 hits, ragdoll).
  They wear a small blue chevron.
- **UFO:** speed × `ufoSpeed`. It hovers over the drop zone with a light beam and beams you down
  with `RIDES.aliens` (3) aliens (original design: thin grey-green body, big head, dark eyes,
  glowing antenna). Aliens walk to the nearest enemy and dance in front of it; they don't fight.
- **Enemy targeting:** aware enemies fight the nearest of you / teammates / aliens in the same
  space; alien distance counts × `alienBait` (0.5), so they draw fire. Enemies also notice your
  teammates and aliens. Enemy bullets hit teammates and aliens on the way. Grenadiers only throw
  at you.
- Fixed a t27 slip: a comment had swallowed the enemy shoot checks (flinch, range, you being down).

## t47 — Background and in-game animations
- Background (`BattleLayer.setAmbience`): distant artillery flashes and salvos with smoke, AA guns
  firing tracer streams with airburst flashes, bird V flocks by day, searchlights at night (not on
  the moon). All scroll with sky parallax. Tuning in `BATTLE` (artyMin/Max, aaMin/Max, aaSpeed,
  searchlights, birdsEvery).
- In game (`Effects`): footstep and landing dust in the biome colour, muzzle glow on the ground,
  small camera kick on player shots (off with reduced flashing), dust on ground hits and sparks on
  hard hits, enemy hit sparks plus cloth puff, helmet pop on headshots, blast glow.

## t48 — Six new guns
All from the daily store like the others (`GUNS` in `armory.ts`, stats in `GUN_STATS`).
| Gun | Min tier | Special |
| --- | --- | --- |
| Hand Cannon (revolver) | common | 6 heavy rounds, slow |
| Silent Crossbow | uncommon | `silent` (no alert), bolts fall (`gravity`) |
| Flamethrower | rare | `flame`: short fireballs, pierce, burn, can light small ground fires |
| Grenade Launcher | rare | lobbed (`gravity`), `splash` 95 |
| Minigun | epic | `spinUp` 0.45 s before firing, `carrySpeed` 0.8 |
| Railgun | legendary | `beam`: pierces, drawn as a fading beam |
Timed headshots don't apply to flame or falling shots.

## t49 — New enemies
- **Shield trooper** (`shield`): pistol, rushes slowly behind a riot shield. Shots from the front
  spark off it; fire, railgun beams, blasts and timed headshots get through, as do shots from behind.
- **Attack dog** (`dog`, `melee`): no gun, sprints in and bites (1 hit, every 0.9 s). Low hitbox,
  passes between other troops, drops where it dies (no ragdoll).
- **Heavy** (`heavy`, `armor` 0.6, `bulk` 1.16): LMG, 16 HP, plate carrier and visor, advances slowly,
  no knockback. Headshots still kill.
- Weights per tier in `FOE_WEIGHTS`: dogs from the first launch, shields from launch 2, heavies from 3.
- No enemy sniper: owner rule "no snipers or rockets for enemies".

## t50 — Gadgets
New side tools in the Inventory (`TOOLS` in `soldierKit.ts`, counts in `KIT.toolCount`, tuning in `ITEMS`):
- **Landmine** (3): thrown like a grenade, arms 0.6 s after it stops, blows under the first enemy
  within 46 px (never hurts the player).
- **Attack drone** (1): instant; outdoors only. Hovers off the shoulder of the nearest outdoor enemy
  and fires 1-damage shots every 0.45 s for 14 s, then flies off. Green light, red in its last 3 s.
- **Airstrike radio** (1): a red smoke marker thrown like smoke. Outdoors, after 2.4 s a friendly jet
  passes and drops 4 bombs across the spot (no damage to the player). Indoors it fizzles.

## t51 — Three new maps
Same rules as every level (levels are skins). New `LevelId`s `jungle`, `ruins`, `volcano`, with entries in
`biomes.ts`, `troops.ts`, `hangarLocal.ts`, `hudTheme.ts`, `menuTheme.ts` (colours, button decorations
and hover effects) and a medal diorama.
- **Green Hell** (jungle): rainforest trees and palms (`jungle` trees), stepped temple landmark, rain, mist.
  Medal "Canopy Hunter" unlocks the Viper jet skin.
- **Dead City** (ruins): ruined skyline ridges with lit windows (`skyline`), broken walls and lamp posts
  (`ruins` trees), crane landmark, falling ash, dusk sky. Medal "Street Sweeper" unlocks the Ghost skin.
- **Ash Peak** (volcano): dark peaks with lava caps, lava pools, charred trees, a volcano landmark with
  lava streams and an ash plume (one at a time), rising embers, night searchlights. Medal "Firewalker"
  unlocks the Inferno skin.
Medal grid is now 4 × 2.

## t52 — Achievements (challenges)
`src/state/achievements.ts` (plain TS, unit-tested): 25 lifetime challenges (`ACH`) over stats
(`record` adds, `setAtLeast` keeps a best value, `playedMap` for World Tour). Each pays store credits
once when earned and queues a pop-up (`toasts`). Bronze / silver / gold tiers.
- Ground assault records kills (by enemy type and by cause: gun, blast, mine, airstrike, fire,
  crossbow, drone), headshots, most kills in one blast or railgun shot, button presses, flawless
  assaults (no hit taken), medals and Endless stages. The store records credits spent, guns owned
  and mythic guns.
- `AchievementToast` (left, under the weapon and item panels, any screen) slides in with a spinning medal and a chime.
- Achievements page has two tabs: Level Medals (the 8 coins) and Challenges (progress bars).

## t53 — Polish pass
Screenshotted every level (hangar, attack run, ground, buildings), the menus, store, guns, inventory,
achievements and the phone layout, then fixed what looked off:
- Sun and moon glow through high clouds instead of looking bitten by them.
- Metal buildings (block, quonset, dome, pod) have steel doors with a window and push bar, not wooden doors.
- Gun stats show one decimal (no more `9.799999`), with SILENT / FIRE / SPIN-UP tags; the gun list scrolls.
- Achievement pop-up sits on the left under the weapon panels so it never covers the touch pause button.
- One volcano on screen at a time; Ash Peak uses block, adobe and house buildings.

## t54 — Seasonal events
`src/state/season.ts` (plain TS, unit-tested): Halloween Oct 24–31, Christmas Dec 1–25 (local date).
Typing the secret code `gty6az` on the title screen unlocks a SEASON picker (By date / Halloween /
Christmas / Off) saved in `cm_season_v1`; the first time it jumps into Halloween if no season is on.
While a season is active:
- **Music:** every scene plays the festive song (`MusicTrack.pickSong`). Halloween: original spooky
  theme (harpsichord arpeggios, organ, theremin, bells). Christmas: the public-domain "Jingle Bells"
  chorus with sleigh bells and glockenspiel. Battle versions add drums.
- **Look:** menu colours, button decorations and hover effects (`seasonTheme.tsx`: cobwebs, a
  dropping spider and pumpkins / twinkling lights, snow caps, holly and candy-cane stripes), title art
  (web, spider, jack-o-lanterns / light string and a tree), event banner with progress, HUD accent.
  Scenery: Halloween dusk-purple sky, a big orange moon and bats; Christmas snowfall (Far Side keeps
  its space sky). Hangar decorations. Ground: Santa hats or witch hats on our side, Santa hats or
  pumpkin heads on enemies, antlers and a red nose on dogs, lights and wreaths or cobwebs and
  jack-o-lanterns on buildings.
- **Rewards:** every enemy drops candy or a present (+5 credits each). Challenges "Trick or Treat"
  and "Secret Santa" (25 each) give the Pumpkin Launcher (lobbed exploding pumpkins) and Night Witch
  jet, or the Snowball Cannon (snowballs freeze enemies: they move and shoot at 30 % for 1.6 s) and
  Sleigh jet. Seasonal guns are never in the store.

## t55 — Seasonal events as levels
Lucas: "make the seasonal events a level, not the whole game". The festive look is no longer
game-wide. Two event levels (`LevelInfo.seasonal`):
- **Haunted Hollow** (`halloween`): Black Bayou dressed for Halloween (purple sky, giant orange moon,
  bats, pumpkin-headed enemies, cobwebs and jack-o-lanterns, spooky music, candy drops).
- **Frost Village** (`christmas`): White Out dressed for Christmas (snow, Santa hats, light strings
  and wreaths on houses, Jingle Bells, present drops).
They appear in level select (marked EVENT) during their dates (Oct 24–31, Dec 1–25), or always after
the code `gty6az` is typed on the title screen (the season picker is gone). When one is available and
not selected, the title shows a "Play <level>" invite. Festive menu, HUD, hangar, music, hats, drops
and rewards only apply on those levels (`seasonOf(level)`). No medals for event levels; not in Endless.

## t56 — Menu background
`MenuAirbase` (effects/MenuAirbase.ts) draws a busy airbase in front of the level's scenery on the
menu: fence, control tower (lit cab, swinging radar bar, beacon), arched hangars with lit doors and a
jet inside, radar, fuel tanks, floodlights with light cones, windsock, flag, sandbags, crates; an apron
with parked jets (chocks, ladders, carts), a fuel truck driving and ground crew walking; a runway with
dashes, tyre marks, edge lights and a chasing strobe; a jet takes off every 9–15 s. The menu sky also
runs the BattleLayer (dogfights, flak, artillery, birds or searchlights). Colours come from the biome.

## t57 — Hangar detail
`HangarDecor.extraKit` adds a ground power unit with a cable to the spare jet, a maintenance stand,
a jet engine out on its stand, a bomb trolley, two workbenches (vice, tools, lamp, welding mask), a
hose reel with a hose to the fuel truck, wall extinguishers and a first-aid box, floor drains and a
drip pan. `drawHangarLive` (own layer, every frame): rotating amber beacons at the door posts with
light sweeps, the overhead crane's shadow gliding along with a swinging hook, ceiling-fan shadows,
welding flashes and sparks, a flickering tube light and steam from a floor vent.

## t58 — Fixes
- Christmas lights only hang along the flat top of a roof (not across mansard slopes, dormers or a lower
  terrace); wreaths sit clear of the door frames.
- Kicks: none for `FOE_AI.doorGrace` (1.6 s) after you go through a door, and only from a soldier who is
  aware, past his "!" reaction, armed and facing you.
- Menus: panels scroll if they ever run long; level select is compact (Back sits in the difficulty row).
  Every menu page checked at 1280×720 and 667×375 for anything off screen.

## t59 — Soldier motion (Alan Becker / 12 principles)
Same detailed soldiers, better motion. `models/Motion.ts` gives every soldier (player, enemies,
teammates) a few damped springs that feed the rig:
- Lean into acceleration and back when braking, with the head and gun trailing behind (follow-through).
- Hits rock the body back on a spring that overshoots forward and settles.
- Landing squash scaled by fall speed, springing back past neutral; a stretch on take-off.
- Aim eases onto a new target (slow-in / slow-out) instead of snapping.
Rig (`SoldierRig.solve`): two body bobs per stride (low at foot plant, high at passing), the swinging
foot moves in an arc with a heel kick at a run, jumps go stretch → tuck at the top → reach down to land,
run lean grows with speed. Walk-cycle speed is now tied to ground speed (`walkAdvance`), so planted
feet don't slide.

## t60 — Ground AI
Enemies (`stepFoe`, tuning in `FOE_AI`):
- Reaction time: first shot 0.35–0.75 s after spotting you.
- A soldier who spots you shouts: troops in the same space within 700 px react, farther ones later.
- Suppressing fire: if you're behind cover they can see, cover/hold-style soldiers fire at its top
  edge (sparks, keeps you down) instead of going quiet.
- Camping: after 2.5 s behind the same cover, chargers (SMG, shotgun, shield) push up to it and
  grenadiers throw sooner.
- Badly hurt (under 40 % HP) non-chargers often fall back to cover.
- Harder to hit you while you sprint, a little easier while you stand still.
Teammates (`stepMarine`):
- They engage the enemy you're locked onto first (if they can see him), then their own.
- Never stuck: trying to move but going nowhere, or 900 px behind, they catch up out of sight right
  behind you (same building or outside).

## t61 — Air combat
Enemy fighters in the attack run (`stepDogfighter`, tuning in `DOGFIGHT`) fly on a heading with a
limited turn rate instead of sliding across the screen:
- **Attack:** nose onto you with a little lead, short bursts only when you're in a 0.22 rad cone and
  within 620 px; break off over or under you at 230 px (no ramming).
- **Jink:** when your rounds come close it dodges up or down for a moment.
- **Loop back** (55 % on Pilot, ×0.5 Cadet, ×1.45 Suicidal, never in the practice run): extend past
  you, pull a loop (over the top if low, under if high), chase you from behind and fire, then leave.
- Drawn along the heading, with roll (thin side-on look) through the steep part of a loop.
Your plane banks (thinner, rolling) when climbing / diving hard, and the cannon shows a muzzle flash.

## t62 — Part picker overflow
Choose jet / gun / bomb wraps into rows of up to 5, with compact cards when a slot has more than 5
parts (the jet list has 9), so nothing runs off the side. The overflow check script now also visits
every Inventory sub-page and the tutorial, and flags anything cut off sideways inside a scroll box.

## t63 — Easier
Lucas: "a little too hard". You take 6 hits on foot (was 5). Enemy fire rate per difficulty: cadet 0.6,
pilot 0.8, suicidal 1.15. Enemies react slower (0.6–1.1 s), only riflemen/grenadiers fire suppression,
camping takes 4 s to provoke them, and sprinting never makes you easier to hit. Heavies 12 HP, dogs
bite every 1.25 s. Fighters: 35 % loop chance, tighter fire cone (0.16), 1.9 s between bursts, dodge less.

## t64 — The Sleigh
The Christmas reward jet (`sleigh` skin, `JetPalette.sleigh`) is drawn as Santa's sleigh everywhere:
side view (`drawSleigh`: red scrolled sleigh with gold trim and runners, a sack of presents, a pilot in
a red hat, two galloping reindeer on reins, the lead one with a glowing red nose, golden sparkle trail
instead of an afterburner), top-down in the hangar, and the Inventory icon. The Night Witch skin now
has its own purple-and-orange paint (it was missing). Same hitbox as a jet. Also: the moon/sun now
glows through the lower cloud layer too (no more "bitten" moon).

## t65 — Visual finish
`effects/PostFx.ts` adds a camera finish to the main scenes (menu, hangar, attack run, ground, map,
game over) on WebGL: bloom (bright things — lamps, windows, fire, lava, the moon, tracers, muzzle
flashes — glow onto their surroundings), a gentle grade (+saturation, +contrast) and a soft vignette.
Settings → Graphics: High (all), Low (grade + vignette; default on touch devices), Off. Changing it
applies at once. The sky gradient uses 96 bands (no visible banding).
Fix: the attack run and ground assault build their music when the scene starts, so the event levels
play their festive songs in the run and on the ground (before, only the menu did).

## t66 — Bright levels no longer wash out
Lucas: White Out / Frost Village were blown out to white with Graphics on High. Bloom now only picks up
genuinely bright things (threshold 0.78, amount 0.5), and on bright levels (average sky + ground
luminance over 0.5: snow, desert, daytime) bloom is cut to 15 % and the picture is dimmed 10 % so
mountains, trees and ground keep their shading. The menu re-applies the finish when you browse levels.

## t67 — No seasonal event banner
Lucas asked to remove the "Christmas/Halloween event · New level · Play ..." button on the title screen.
Seasonal levels are still in Select level.

## t68 — No scrollbars
Lucas asked to hide the scroll bars (seen on Select level in a small browser window). index.html hides
scrollbars on every element (scrollbar-width: none plus ::-webkit-scrollbar); panels still scroll with
wheel, touch and keys. Panel (menuKit) has overflowX hidden so no sideways scroll.

## t69 — Realistic soldiers
Lucas: soldiers should look like people (faces, legs attached, clearly holding a gun) and nobody should
walk over a truck. SoldierRig: trousers in the uniform colour with rounded hip and knee joints and a
belt/seat piece joining the near thigh to the torso; a skin neck; head radius 2.25 with a fuller face
(eye white + pupil, brow, shaded nose, cheekbone, mouth, chin); head tips toward the aim; gun drawn at
0.84 k (muzzle maths matches) with a dark outline so its shape reads on any uniform, and the trigger
hand drawn on the grip; slimmer front arm. MenuAirbase: fuel truck and ground crew are depth-sorted by
their feet (crew walk on lanes in front of or behind the truck).

## t70 — Pixel-art look, atmosphere, gallery
Lucas picked the HD-2D pixel look from reference screenshots (chunky pixels, cartoon outlines, light
beams, fireflies). PixelLayer renders the play scenes' Graphics in depth bands (backdrop, world +
soldiers, shots/effects, light, framing, jet) at 1/PIXEL (PIXEL = 3 in tuning), composes a 1-pixel ink
outline and lit top / shaded bottom edges at low resolution, and shows one nearest-scaled quad per
band (cheap on phones). Atmosphere (theme/atmosphere.ts per level): light beams from the sun / moon,
particles (fireflies, dust, snow, ash, embers), top/bottom shading, dark foreground framing (leaves,
pines, rocks, rubble) at 1.4× scroll. The old bloom/grade finish is skipped in the play scenes; menus
keep it. Graphics = Off disables the pixel look. gallery.html: every element by type with labels
(soldier1, tank1…), filters for type and level, zoom, pixel on/off. models/Cover.ts holds the crate,
sandbag and barrel drawing (was private in the scene). Known gaps: beams read a bit like searchlights;
backgrounds need more detail (leaf clusters, grass, rocks); gallery lacks dogs, ground buildings,
landmarks and gadgets.

## t71 — Finish the pixel look
Sunbeams: three wide shafts from the sun / moon, each built from three nested layers so the edges fade
in pixel steps, swaying and breathing slowly (the thin streaks still seen on night levels are those
levels' own searchlights). Background detail (Backdrop): lit crest and dark hollows / bush clumps on
the rolling hills; canopy trees (jungle, swamp) built from clumps with a dark underside, lit tops and
stray leaves; pines with a lit left and shaded right flank; ribbed cacti; rocks with a lit top and a
crack. Ground (effects/GroundDetail.ts, both play scenes): lit lip under the surface, soil specks and
pebbles, grass clumps with lit tips or stones. Gallery adds dogs (models/Dog.ts, moved out of the
scene), gadgets and grenades (the scene's own drawing), ground-level buildings per level, and landmarks.

## t72 — Pixel UI
Lucas wanted the UI "sorta pixelated" with lettering like the Thaleah Fat sample (that font is only on
itch.io, which this workspace can't reach, so Silkscreen Bold stands in). Body text: Tiny5 (readable
pixel font; Pixelify Sans was tried, its bold C reads as O). Titles, panel titles, menu buttons, the level
name, stage intro / result headlines and the score use `.px-fat` (index.html): Silkscreen 700 with a
stepped light / mid / dark fill, a 2px ink outline and a 4px drop shadow, coloured per level from
ui/pixelText.ts (CSS vars set on the overlay from the level played, or the menu preview). Corners are
square everywhere except true circles; text is drawn without smoothing. The menu backdrop uses the
pixel look and the level's atmosphere too (MENU_BANDS; Atmosphere.setLevel when browsing). HudState
gains menuPreview.

## t73 — More unique models (keeps every existing model)
- Attack-run buildings: new styles thatch (Green Hell's main kind had no drawing, so its buildings were
  invisible), quonset, house, mudhut, pod and chalet; each obstacle picks one of the level's styles by
  position, so every run mixes the level's buildings.
- Frost Village now has its own set (White Out keeps its tank, turbine, pines and radar): red snowcat
  (vehicle kind 'snowcat'), festive chalet, giant decorated Christmas-tree mast (tower 'xmastree'), pines
  with baubles, blinking lights and stars (tree 'xmaspine'), and a snowy chapel landmark ('chapel').
- Menu airbase: parked jets stand on landing gear (struts + wheels) and join the depth sort with the fuel
  truck and crew; the crew are drawn with the soldier rig (layered limbs, face, cap, hi-vis vest).
- Gallery: building entries per style (building1…), Frost Village's new models appear automatically.

## t74 — Own pixel font, HD-2D finish, little details
- Font: Lucas's sample ("Pixel Game", dafont, unreachable here) recreated as our own font, Critical Pixel:
  7-pixel caps, 2-pixel strokes, rounded corners, digits, punctuation, arrows and UI symbols. Glyphs in
  tools/font/glyphs.py, build with `python3 tools/font/build.py` (fonttools + brotli) →
  src/assets/fonts/CriticalPixel.woff2. Used for all UI text and the .px-fat titles; font-synthesis off.
- Finish (pixel scenes): per-level colour grade multiplied over the scene (theme/atmosphere.ts `grade`),
  stepped side vignette, and on Graphics High a glow only on the brightest pixels (PIXEL_FINISH in
  PostFx; skipped on bright levels) plus a little saturation / contrast.
- Details: birds, butterflies or bats per level, falling leaves / petals (jungle, swamp, ruins, Haunted
  Hollow), flowers between the grass and mushrooms in damp levels (GroundDetail extras).
- Menu overflow check: all 28 pages fit at 1280×720 and 667×375.

## t75 — Spooky and festive enemies
models/Creatures.ts. Same stats, AI and timing; only the look and the shots change (creatureFor maps
season + FoeKind). Haunted Hollow: rifleman / gunner / shield → skeleton (bones, ribcage, skull with
glowing eyes, chattering jaw; shield = coffin lid), smg → ghost (floating sheet, wavy hem, flicker; on
death it rises and fades, no ragdoll), shotgun → pumpkin dude (cloak, vine limbs, carved head),
grenadier → witch (robe, broom, green face, hat), heavy → pumpkin brute. They fire glowing orbs from
the front hand (Bullet.bolt, colour per creature) and their hand orb flares when they cast. Frost
Village: elves (striped stockings, bell shoes, pointy ears, floppy hat with bell, candy-striped toy
guns, gingerbread shield) and a nutcracker heavy (bearskin hat, beard, clacking jaw, gold gun).
Ragdolls use creaturePalette colours. Gallery enemy entries show the creatures and flash their attack.

## t76 — Pixel hangar and take-off
HangarScene runs pixelateScene with HANGAR_BANDS: the top-down hangar (floor, crew, live props, bay
doors), the jet (a Container), and the side-view take-off cutscene (far/mid hills and the runway, depth
20.x; its sky stays smooth like the play scenes). pixelateScene now also takes Containers and
Rectangles. The hangar gets the pixel finish instead of the old bloom.
