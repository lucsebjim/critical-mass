# Critical Mass — PRD

Started Nov 25, 2026 by Andres Jimenez. Rewritten in t22 (Nov 28, 2026) to match the game as it is
now. Owner: Lucas.

## Summary

**Critical Mass** is a browser arcade game for phone, tablet and desktop. It started as a modern
remake of the *structure* of *Raid Over Moscow* (Access Software, 1984), with an original name, art,
music and setting, and has grown into its own game.

Each level is one strike against an enemy missile launch: fly out of the hangar, fight through a
side-scrolling attack run, eject, and fight on foot to the launch button before the impact clock hits
0. There are five biome levels, an Endless mode, and a progression layer (medals, plane parts, guns,
a daily store, soldier kit).

The original's map, silo, defence-centre and reactor stages, the mission briefing, themes and
sharing were planned in the first version of this PRD and are no longer part of the game (see
"Removed from scope").

### Goals

1. **One codebase, every device.** One web codebase (TypeScript, React + Phaser 4) runs in any modern
   browser on phone, tablet and desktop. No native apps.
2. **Short, varied runs.** A level takes a few minutes and mixes three skills: inertial flight, a
   side-scrolling dogfight and bombing run, and a side-scrolling fight on foot.
3. **Something to come back for.** Medals, plane parts, guns, a daily store, armor and Endless mode.
4. **Play well with two thumbs or a keyboard.** Touch, keyboard and gamepad are all first-class.
5. **Legally clean.** No original name, code, graphics, sound or real-world target.

### Non-goals (for now)

- Online multiplayer, leaderboards, accounts
- Native iOS or Android builds (Capacitor could wrap the same build later)
- Monetization (ads, in-app purchases)
- 3D rendering

## Background: the original game

Kept for context. Our game now uses only the hangar and attack-run ideas from it; the rest was replaced.


*Raid Over Moscow* was designed, programmed and scored by Bruce Carver at Access Software. It came out on the Commodore 64 in 1984 (U.S. Gold published it in Europe), with Atari 8-bit, Apple II, Amstrad CPC, ZX Spectrum and BBC Micro ports in 1985–86. It was Access's second best-selling C64 title after *Beach-Head*, and *Crash* gave the Spectrum version 92%. ([Wikipedia](https://en.wikipedia.org/wiki/Raid_over_Moscow), [Crash review](https://crashonline.org.uk/15/rmoscow.htm))

**Premise.** Soviet missiles launch at North American cities. Under a fictional arms treaty the US has no missiles, only a squadron of stealth spaceplanes docked at an orbiting space station. The player flies them to stop each launch, then leads commandos into Moscow to destroy the reactor beneath the defence centre.

#### Stage by stage

| # | Stage | What the player does | Controls | Win | Lose |
| --- | --- | --- | --- | --- | --- |
| 1 | SAC world map | Watch a northern-hemisphere map; a launch site turns white and shows target city and time to impact | Space to go to the hangar | Respond to the launch | Impact countdown reaches 0 |
| 2 | Space station hangar | Fly a spaceplane out of the hangar in near-zero gravity; open the bay doors (they stay open briefly); launch extra planes as spares | Left/right rotate, forward = thrust, no brake (turn around and thrust to slow) | Clear the doors | Crash into walls; lose a plane |
| 3 | Attack run | Side-scrolling flight low over enemy terrain; use your shadow to judge height | Left/right bank, forward dive, back climb, fire | Reach the silos | Hit by missiles or tanks; ground contact on Advanced and Suicidal |
| 4 | Missile silos | One central control silo, four side silos; fire through each small window when your plane changes colour to show it is lined up | Move in 2D, fire | Destroy the central silo | Missile reaches its target first |
| 5 | Defence centre | A commando in a trench fires a mortar at a building facade: snipers on the walls respawn, tanks exit side doors, towers are bonus targets; one of 5 doors, random each game, leads to the reactor | Left/right move, forward/back aim elevation, fire | Clear soldiers and tanks, open the marked door | Run out of men |
| 6 | Reactor | Throw discs that bounce off the back wall to hit a maintenance robot from behind (it is armoured in front); catch returning discs | Left/right move, forward/back moves an aiming dot on the back wall, fire | Destroy all robots, then escape before the reactor goes critical | ETCM timer reaches 0, or out of men |
| 7 | Ending | Flight home and a results screen showing how many men survived | — | Escape bonus | — |

#### Rules worth keeping

- **Four launches.** Leningrad, Kiev, Minsk and Saratov. Stage 5 unlocks only after the outer sites fall. Stages 2–4 repeat per launch.
- **The clock never stops.** Time to impact shows on every flight screen. A missile that lands before you kill the central silo costs you the planes in flight.
- **Risk for reward.** Each side silo gives high points and an extra plane, up to a cap of 9. Destroying all five silos gives a bonus.
- **Heat-seekers come from behind.** Fly low to let one pass, then shoot it from behind for bonus points.
- **Robots escalate.** Each robot takes 4 rear hits, and every hit makes it faster and more aggressive. Destroying one gives an extra disc. A disc in flight is saved if you die. With no discs left, you go back to the defence centre.
- **Final robot.** It ignores the reactor and hunts you; the reactor goes critical, and you have about 2 minutes to kill it and reach your plane.
- **Difficulty.** Beginner: no ground crashes, 2 robots. Advanced: ground crashes, 4 robots. Suicidal: ground crashes, 5 robots.
- **Quality of life.** Pause key; demo mode after about 1 minute idle; a hidden stage-select for practice.

#### What reviewers criticised

- The first sequences felt trivial and sometimes irritating, then difficulty spiked.
- Each stage was a simple shoot-'em-up with little strategy.
- The theme drew protests. Finland's parliament debated a ban in 1985 after a Soviet petition, and West Germany put it on its harmful-media index the same year.

The manuals never published point values, starting lives, starting discs or exact timer lengths. We set those ourselves in the design doc.

## Players and platforms

### Players

| Player | Context | What they need |
| --- | --- | --- |
| Retro player, 40–60 | Played C64/Spectrum games; shares links on forums and social media | Recognisable structure, fair difficulty, no download |
| Casual mobile player | Plays in 5–10 minute gaps, portrait or landscape, one thumb or two | One-screen tutorial per stage, checkpoints, pause on app switch |
| Desktop arcade player | Keyboard or gamepad, wants mastery | High scores, Suicidal difficulty, tight controls |

### Supported platforms

| Platform | Minimum | Input |
| --- | --- | --- |
| iOS Safari | iOS 16, iPhone SE (375 × 667) | Touch |
| Android Chrome | Android 10, mid-range phone | Touch |
| Desktop Chrome, Edge, Firefox, Safari | Last 2 versions | Keyboard, mouse, gamepad |
| Tablet | iPad 9th gen | Touch or gamepad |

Landscape is the primary orientation. Portrait shows a rotate prompt on phones; v1.1 may add portrait layouts.


## Scope and functional requirements

Status: **Built** = in the game now. **Idea** = wanted later, not scheduled. Each idea becomes its own
ticket.

### Game flow

| ID | Requirement | Status |
| --- | --- | --- |
| F-01 | Main menu: Play, Select level (5 levels + Endless), Inventory, Achievements, Settings (incl. How to play) | Built |
| F-02 | Selecting a level shows it on the start screen; Play starts it | Built |
| F-03 | Each level: hangar launch → attack run → eject → ground assault → launch button → result card → menu | Built |
| F-04 | Impact clock runs from the hangar to the launch button and shows on the HUD | Built |
| F-05 | Clock at 0 = city lost; 2 cities lost = Game Over. Out of planes = Game Over | Built |
| F-06 | Result card for ~3 s (score, medal by health left), then the menu. No end screens or briefings | Built |
| F-07 | Endless mode: random biomes back to back, no clock, more health, earns store credits | Built |
| F-08 | First-play tutorial slides, then a practice run on the `tutorial` difficulty | Built |

### Stages

| ID | Requirement | Status |
| --- | --- | --- |
| F-10 | Hangar: inertial flight (rotate + thrust, no brake), timed bay doors, level-themed crew (audio-only babble), takeoff animation and crossfade | Built |
| F-11 | Attack run: 60 s side-scroller, momentum and pitch, 3-hit hull, tanks, SAMs, towers, enemy jets (UFOs on the Moon), heat-seekers, homing bombs with a landing marker | Built |
| F-12 | Ground assault: eject and fight on foot to the bunker button (press T), 5 hits, sandbag cover, enemy types and AI, gun posts, close-combat kick knockdown, weapon wheel, side tools with aimed throws, ragdolls | Built |
| F-13 | Enterable buildings: front wall fades inside; busy unarmed soldiers grab their racked guns when alerted | Built (t25) |
| F-14 | Stealth: facing-based sight, crouch to sneak, suspicion meter, shots alert everyone on screen | Built (t25) |

### Progression

| ID | Requirement | Status |
| --- | --- | --- |
| F-15 | Medals per level unlock plane parts (jet, gun, bomb) when newly earned (no ground guns since t26); Black Bayou = Chinook (tough, lands with 2 AI teammates), Far Side = UFO (fast, beams down aliens that draw fire) | Built (t29) |
| F-16 | Guns: start with the Service Pistol only; 4 carried slots; daily store: 4 offers per player per day, each a gun at a tier (common … mythic, higher = better stats); buying a higher tier upgrades | Built (t26) |
| F-17 | Credits only from Endless: every enemy 100 points, every 1000 points pays 5 credits | Built |
| F-18 | Soldier kit: 3 side-tool slots (frag, firebomb, medkit, smoke), armor (light vest 120 / heavy 300 credits, bought once) | Built |
| F-19 | Characters beyond the starter (Rook) | Idea (removed for now; only on request) |

### Input, settings, persistence

| ID | Requirement | Status |
| --- | --- | --- |
| F-20 | Touch controls with labels, shown only on touch devices; multi-touch (move and shoot together) | Built |
| F-21 | Keyboard and gamepad | Built |
| F-22 | Pause on Esc / P / Start and when the tab or app goes to the background; music gets quieter, not silent | Built |
| F-22b | On-screen touch pause button (top right, touch devices only) | Built |
| F-23 | Settings: music volume, SFX volume, haptics, reduced flashing | Built |
| F-24 | Saves in localStorage (settings, progress, armory, kit, tutorial) | Built |
| F-25 | Installable PWA, offline after first load | Idea |
| F-26 | Different music per hangar / level | Idea |

### Removed from scope

These were in the first PRD and were dropped or replaced. IDs are kept so old notes still make sense.

| ID | What it was | What happened |
| --- | --- | --- |
| old F-02 / F-03 | Strategic map with 4 launch sites | Removed in t13; a level is one strike |
| old F-12 / F-13 | Silo strike | Replaced by the ground assault in t19 |
| old F-14 | Defence-centre assault with a mortar | Not built |
| old F-15 / F-16 | Reactor with bouncing discs, meltdown escape | Not built |
| old F-07 | Checkpoints / Continue | Not built |
| old F-17 | Mission briefing and "how to play" card before each stage | Briefing removed in t12; the tutorial replaced the cards |
| T-01 to T-05 | Themes (Cold Front / Xenoworld skins, theme picker) | Replaced by 5 biome levels |
| S-01 to S-06 | Score card, challenge links, leaderboards, daily mission, pass-and-play, co-op | Not part of the game (a leftover `challengeLink.ts` is still in the code) |

## Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | 60 fps target; fixed 60 Hz logic step, decoupled from render |
| Load size | Target: initial JS ≤ 250 KB gzipped. Now about 540 KB gzipped in one bundle (open idea: split it) |
| Resolution | Internal 1280 × 720 canvas, rendered at `devicePixelRatio`, letterboxed via Phaser Scale FIT (`pixelArt: false`, `antialias: true`). All text in the React overlay |
| Style | Clean vector art drawn in code; no pixel art, no image or audio files needed |
| Touch | No double-tap zoom, scroll or pull-to-refresh during play |
| Audio | Web Audio, unlocked on first tap; music and SFX mixed; volume settings respected |
| Accessibility | Reduced-flashing mode (no white flashes or screen shake) |
| Privacy | No accounts, no third-party trackers |
| Reliability | Survives tab switch and orientation change without losing state |
| Hosting | Static build on Vercel: branch push = preview, `main` = production (https://critical-mass-smoky.vercel.app) |

## Legal and IP

We copy structure and rules, not expression. Game mechanics are generally not protected by copyright;
the name, code, graphics, music, text and characters are. Get a quick IP review before any commercial
launch.

| Item | Decision |
| --- | --- |
| Title | Original name (*Critical Mass*). Never use "Raid Over Moscow" or "Raid" in the title, listing or metadata |
| Code | Written from scratch; no disassembly or ported routines |
| Graphics and music | Original vector art and original generated music; no traced art, no Bruce Carver melodies |
| Setting | Invented places and factions (five biomes, blue side vs red side); no real countries, cities or capitals |
| Things from other games | When the owner names something from another game, we make an original version |
| Marketing copy | "Inspired by 1980s multi-stage arcade games" is fine; avoid implying an official remake |

## Status and open questions

- t1–t23 are built and live. t24 is the ground fixes; t25–t28 are planned (see DESIGN ticket list).
- The original PRD's 6-week milestone plan (Dec 2026 – Jan 2027 launch) no longer applies.

### Open questions
- [ ] Final title: keep *Critical Mass*?
- [ ] Free forever, or a paid version later?
- [ ] Public launch: when, and does it need the PWA, smaller download and smoke tests first?

## Sources

- [Raid over Moscow — Wikipedia](https://en.wikipedia.org/wiki/Raid_over_Moscow)
- [Raid over Moscow — C64-Wiki](https://c64-wiki.com/wiki/Raid_over_Moscow)
- [Atari manual text, Brian Hendricks](https://ctrl-alt-rees.com/archive/www.cyou.com-~richard/RAID.TXT)
- [Crash issue 15 review](https://crashonline.org.uk/15/rmoscow.htm)
- [Personal Computer Games review](https://everygamegoing.com/larticle/Raid-Over-Moscow-000/31512)
