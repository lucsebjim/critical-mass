# Notes for Claude: project memory

Context carried over from the sessions that built t1–t29, so work can continue on any computer.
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
- **Commit author** (since t22, on Lucas's own account): `Lucas <362398924+lucsebjim@users.noreply.github.com>`
  (his GitHub noreply address). Set it with `git config user.name` / `user.email` in the repo.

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
- **t22:** docs cleanup only (no game code). DESIGN, PRD and CLAUDE.md rewritten to match the game
  (1280×720 vector style; no map, silo, briefing, reactor or sharing; current controls; current
  ticket list). The t19–t21 sections in DESIGN were kept. KICKOFF.md deleted. Playwright made optional.
  After the merge, Lucas asked to delete the old merged `t*` branches on GitHub; the cloud session's
  git connection refused branch deletes, so he deletes them on GitHub's Branches page.
- **t23:** tutorial first slide says one strike per level (art labels HANGAR / FLY / EJECT / BUTTON).
  Touch pause button, top right (`TouchPauseButton`, `InputRouter.tapPause()`), only on touch devices;
  the pause screen says "TAP ▶ TO RESUME" on touch. Tutorial slides have a fixed height and
  Back / Next always stay on screen. Lucas wanted the text to fit (no cut-off, no "scroll for more"
  hint), so the long slides were split (8 slides now: Ground assault / Grenades and smoke, Medals
  and parts / Endless and the store) and text shrinks 26 → 22 px to fit, scrolling only as a last
  resort. Keep every tutorial slide short enough to fit. Contextual hints hide while paused.
- **t24:** ground fixes from Lucas's big request (split into t24–t28). Machine-gun nests (static
  drawing, 14 HP, fired one way: the "soldiers behind sandbags" glitch) replaced by gun posts: a
  normal animated gunner behind a sandbag wall who ducks and pops up. Crates, stacks and barrels
  removed (only sandbag walls). Soldiers are solid (no pushing). Walk up to a soldier: he kicks you
  (1 hit, ragdoll knockback), shoots you on the ground (1 hit), you get back up. Ground level 7000 px,
  attack run 60 s, clock +20–30 s. Tutorial and stage intros updated. Dev-only `window.__cmGame`
  hook for browser tests (`/tmp`-style Playwright scripts with system Chrome at /usr/bin/google-chrome).

- **t25:** buildings and stealth (see DESIGN "t25"). Lucas added stealth: "crouch makes you less
  detectable; if you shoot, all the enemies on your screen can see; like Metal Gear Solid but
  without the camouflage". Built as facing-based sight + crouch range + suspicion meter.

- **t26:** store and guns (see DESIGN "t26"): tiered offers common → mythic with better stats,
  upgrades, save v3 wipes to the Service Pistol (credits kept, no refund), no guns from medals,
  Guns page shows only owned guns.

- **t27:** building looks per biome (see DESIGN "t27"). Lucas asked for houses or bases instead
  of boxes; desert = domed sand-brick houses in the spirit of a famous desert movie planet (made an
  original design), 2 stories, interiors taken over by the military.

- **t28:** looks (see DESIGN "t28"): soldier details and faces, gun rails/slings/sights, walk
  bob and gun sway, shell casings, glowing tracers, rocket smoke, 5 dogfight groups with loops,
  dives, furballs, bomber formations and flak, also in the ground-assault sky.

- **t29:** Chinook (Black Bayou reward: 5 hull hits, slower, lands with 2 AI teammates) and UFO
  (Far Side reward: faster, beams down 3 aliens who draw enemy fire). See DESIGN "t29". Also fixed
  a t27 bug where the enemy shoot check lost its range/flinch/player-down conditions (a comment
  swallowed them); fixed on main.
- Tickets t24–t29 were built back to back on stacked branches (each based on the previous one)
  because Lucas asked to keep going; all merged to main in order on Nov 28 (main = t29).

- **t30 (scrapped, Dec 9):** a painted look (dusk palettes, fireflies, painted trees, military
  camps) and a pixel-art test were both tried and dropped by Lucas. Kept only as local branches /
  a stash, never pushed. He wants realism and good shading in the existing 2D vector style.
- **t31:** shading on soldiers and aircraft (see DESIGN "t31"): new `tone()`, `INK`, and
  `Xform.limb / inked / stroke` helpers in `models/shapes.ts`. Use them for any new model art.
- **t32:** HUD themed per level (see DESIGN "t32"). New HUD panels should spread `PANEL` from
  `src/ui/hudTheme.ts` and use `ACCENT` / `LABEL_COLOR`, not hard-coded colours.
- **t33:** three different building shapes per level and fixed stairs (see DESIGN "t33").
  Tutorial "Stealth and buildings" page has the stairs line. t31, t32, t33 are stacked branches
  (t32 on t31, t33 on t32), built while Lucas was away.
- t31–t35 merged to main on Dec 10 (fast-forward, main = t35).
- **t34:** menu themed per level with animated button effects (see DESIGN "t34"). New menu
  buttons: use `MenuButton`, or add `className="cm-btn"` plus a `<span className="cm-fx" />` child.
  Menu colours must use ACCENT / GLOW from menuKit (CSS variables), not hex with alpha suffixes.
- **t35:** outside decorations on menu buttons (see DESIGN "t35"). Inline SVGs in CSS: write
  colours as `#hex` inside the markup (svg() URL-encodes them; `%23` gets double-encoded = black).
- **t36:** missed/late presses fixed (see DESIGN "t36"). Rule for new scenes: never pass a
  per-frame "just pressed" straight into the fixed-step loop; keep it pending until a step runs.
- **t37:** house fixes (see DESIGN "t37"). Any new "who hears / who's alerted" code must check
  `spaceOf()` so soldiers in another building stay unaware.
- **t38:** a two-story building in every level (see DESIGN "t38").
- **t39:** timed headshots and props that tip over (see DESIGN "t39"); tuning in `HEADSHOT`.
- **t40:** real dogfight rounds; close planes that whizz past and crash (see DESIGN "t40").
- **t41:** button animations and polish (see DESIGN "t41"). t36–t41 are stacked branches, each on
  the previous one.
- t36–t41 merged to main on Dec 10 (fast-forward, main = t41).
- **t42:** supersampled rendering (see DESIGN "t42"). Pointer coords ÷ RENDER_SCALE.
- **t43:** background plane fixes (see DESIGN "t43").
- **t44:** door-only building entry and per-actor rooms (see DESIGN "t44"). Rule: anything new
  that hits, sees or touches must check `room` equality; never infer "inside" from x alone.
- **t45:** building outlines (see DESIGN "t45"). Style drawing code goes through `shaped()`: keep
  using fillRect / lineBetween for walls so the clipping works.
- **t46:** marine fire-team AI (see DESIGN "t46"). t42–t46 are stacked branches built in one
  go at Lucas's request ("do all of it at once").
- Touch FIRE / action taps also latch through `InputRouter.press()` (quick taps were missed).
- **t47:** background ambience (artillery, AA tracers and airbursts, birds, night searchlights)
  and in-game juice (dust, sparks, muzzle glow, camera kick, helmet pop). See DESIGN "t47".
- t42–t47 merged to main and live (Dec 12).
- **t48–t53** (Dec 15, "big update"): Lucas asked for more weapons, maps, enemies, gadgets, achievements and polish on all levels. Built as stacked branches.
- **t48:** six new guns with new optional `GunStats` fields (gravity, silent, spinUp, carrySpeed, flame, beam).
- **t49:** shield trooper, attack dog, heavy. A sniper enemy was planned but dropped because of the "no enemy snipers" rule.
- **t50:** landmine, attack drone, airstrike radio. Friendly blasts (`blast` with playerHits 0) never hurt the player.
- **t51:** three new levels (jungle, ruins, volcano). Adding a level means: `levels.ts`, `biomes.ts`, `troops.ts`, `hangarLocal.ts`, `hudTheme.ts`, `menuTheme.ts`, a medal + part in `progress.ts`, a skin in `loadoutTheme.ts`, and a `Diorama` case.
- **t52:** challenges in `achievements.ts` (separate from the level medals in `progress.ts`). New challenges: add to `ACH` and record the stat where it happens.
- **t53:** polish pass (see DESIGN "t53"). t48–t53 are stacked branches, not pushed until Lucas says so.
- **t54:** seasons (Halloween, Christmas) with festive music, looks and rewards; secret code `gty6az` on the title screen unlocks a season picker (Lucas's request). Keep the code out of the tutorial.
- t48–t54 merged to main and live (Dec 16).
- **t55:** seasons are now event levels (Haunted Hollow, Frost Village), not a game-wide skin. Use `seasonOf(level)`.
- **t56:** menu background: `MenuAirbase` + a BattleLayer sky in MenuScene.
- **t57:** hangar extra kit (`extraKit`) and a moving-details layer (`drawHangarLive`). t55–t57 merged to main and live (Dec 16).
- **t58–t61** (Dec 16): Lucas asked for fixes, Alan Becker–style motion (keep the detailed soldiers), better AI for enemies, teammates and planes. Stacked branches.
- **t58:** festive overlap, door-kick grace, menu overflow (script /tmp/scripts/overflow.py checks pages).
- **t59:** `Motion` springs per soldier (call `step` each tick, `apply` in the pose builder); `walkAdvance` for foot-locked walk cycles.
- **t60:** enemy reaction/shout/suppress/push/retreat; teammates take your target and unstick. Test scripts: /tmp/scripts/ai60.py, team.py.
- **t61:** interceptors are heading-based dogfighters (`stepDogfighter`). Test: /tmp/scripts/dogfight.py. t58–t62 merged to main and live (Dec 16).
- **t63–t65** (Dec 16): easier tuning, the Sleigh as a real sleigh, PostFx (settings.graphics) and festive run music. Dev hook `window.__cmPhaser` exposes Phaser for filter experiments.
- t63–t65 merged to main and live (Dec 16).
- **t66:** bright levels get a gentler PostFx (less bloom, slight dim). Merged and live (Dec 16).

## Open ideas
Each one is its own ticket later. Don't do them unless Lucas asks.

From Lucas:
- Different hangar / level music.
- More characters later.

Found in the t22 check (to do later as separate tickets):
- **Big download:** the game ships as one JS file of about 540 KB gzipped; the PRD target is 250 KB.
  Split it (lazy-load scenes or Phaser) so phones load faster.
- **npm audit warnings:** 6 vulnerabilities (2 critical, 1 high, 3 moderate), probably in the dev
  tools (Vite, Vitest). Fixing needs major-version upgrades, so test carefully.
- **Leftover code:** `MapScene` is only an invisible router and would start a missing
  `PlaceholderAssaultScene` after 4 launches; `state/challengeLink.ts` and the challenge-link check
  in `BootScene` are unused; old tuning for removed stages (`ASSAULT`, `REACTOR`, reactor/silo
  `SCORE` values, `sniperPool` / `robots` / `meltdownTimer` / `mortarArcPreview`). See DESIGN
  "Known leftovers".
- **Node version:** `.nvmrc` says 24; the t22 check ran on Node 22 without problems.
- **Playwright smoke tests:** optional for now (not installed).

## Who you're working with
- The game is **Lucas's** (the owner). His dad helped set things up and ran the early sessions. Lucas
  types fast and casually (typos, voice dictation, long run-on requests with several asks in one
  message): read the whole message, split it into a list, and do every item. Confirm the list in the
  plan so nothing is missed.
- **Be careful with tokens.** He said "you are killing my tokens" during a long music bug hunt. Don't
  re-debug things that may already work: first check whether he's on the live site and whether the fix
  is merged (see "production site" above). Keep reports short and plain: what changed, what to test.
- He tests on his phone and on a computer. Every change must work with touch and with keyboard.

## Decisions and corrections (so they aren't repeated)
Things he asked for, changed his mind on, or rejected. Follow these unless he says otherwise.

**Look and feel**
- Pixel art was tried and dropped ("illegible on real screens"): clean vector style, 1280×720,
  antialiased. All text in the React overlay, never on the canvas.
- Five levels, each a biome with its own look: swamp, desert, coldfront (pine forest), snow, moon. Each
  level has its own buildings, vehicles, troop kits and hangar crew. Background layers are detailed
  (forests, lakes, mountains).
- Jets look like real 2D fighter jets. Enemy jets on the Moon are UFOs. Blue-side jets in dogfights are
  grey fighters with a little blue, not solid blue.
- Soldiers wear real regional military kit with only a tiny blue or red patch, not blue/red outfits.
  Variety between soldiers: "different but not too different".
- Swamp vehicle: an original heavy "hauler" (he named a vehicle from another game; we made an original
  one). Desert: a camo humvee with a gunner on top.
- Our side is blue and on the left; the enemy is red and on the right. Background troops and dogfights
  are scenery the player can't interact with.

**Flow**
- No mission briefing pop-ups, no "4 missions" screen, no "launch spare" step, no MISSION COMPLETE
  screen. Leaving the hangar flows straight into gameplay with no fade to black (crossfade).
- Selecting a level shows it on the start screen; it doesn't start the mission right away.
- The silo strike was removed and replaced by the ground assault: you eject and fight on foot to a
  button (press T via a pop-up, not walk-into).
- End of a level: a short result card (score, medal), then back to the menu.
- The impact clock was given +50% time because levels felt too rushed.

**Plane and attack run**
- The plane takes 3 hits. Its movement is smooth with momentum, pitching up and down like real planes.
- Player bullets fly straight forward (they don't follow the plane up and down).
- Tanks aim their turret at you but fire one shot at a time, roughly every 10 seconds, not 3 at once.
- Bombs can hit planes, look like real bombs, explode properly, and have a red marker showing where
  they'll land. Bombs home in on a tank if they land within about a tank's width of it.
- Destroyed planes fall and blow up; tanks blow up; buildings animate when they shoot.

**Ground assault**
- No crates or barrels (removed in t24, Lucas said they were in the way); only sandbag walls.
- Soldiers are solid (no pushing them); up close they kick you down and shoot (t24).
- Enemies stand only on open ground (never on or in front of cover), never overlap, and there are
  fewer of them. Everyone sits properly on the ground (no floating).
- Enemy guns are only black pistols, shotguns, SMGs, machine guns and assault rifles (no snipers or
  rockets for enemies).
- You start with only the Service Pistol. Other guns are bought in the daily store (different for each
  player, rarer guns show up less) or granted by a medal, but only a medal newly earned from then on
  (no back-pay for old medals).
- Credits come only from Endless mode: every enemy is 100 points, every 1000 points pays 5 credits.
- Sandbags are low enough to shoot over. Grenades are aimed with a red landing marker. Deaths are
  ragdolls.
- Inventory has a Plane row and a Soldier row (Guns, Side tools, Armor). Characters were asked for, then
  removed again "for right now" except the starter: don't bring them back unless he asks.

**Sound**
- Music must start with the game and keep playing. When paused it gets quieter, not silent. In the
  hangar after a level, the battle music stops.
- Sound effects he wants: jet engine (louder on boost), a whoosh when passing planes, explosions, all
  mixed together with the music.
- Voice lines and the blue word pop-ups ("ENGAGE" etc.) were tried and removed. Crew chatter is
  background babble only: no text bubbles, no spoken lines.
- The menu music is a tense orchestral war march (he referenced other games' menu music; ours is an
  original composition).

**Mobile**
- Touch controls show labels for what each button does, and touch buttons only appear on touch devices.
- Moving and shooting at the same time must work on touch (multi-touch).
- Tutorial (and any menu page) navigation buttons must always stay visible on screen; long content
  scrolls inside the page, never pushing Back / Next off screen (t23).
- Touch has an on-screen pause button, top right (t23).
- **t67:** removed the title-screen seasonal "New level" banner (owner request). Seasonal levels stay in Select level. Merged and live (Dec 16).
- **t68:** scrollbars hidden globally in index.html; content still scrolls. Panel overflowX hidden. Merged and live (Dec 16).
- **t69:** soldier rig upgrade (faces, joined legs, gun outline + grip hand), menu truck/crew depth sort. Next idea from Lucas: HD-2D pixel look (reference screenshots: forest with light shafts, fireflies, depth blur).
- **t70 (in progress):** Lucas chose option B (pixel-art look like his HD-2D reference shots: chunky pixels, cartoon outlines, light beams, fireflies). Built so far: effects/PixelLayer.ts (Graphics → 1/PIXEL render texture, nearest upscale, ink outline, lit top / shaded bottom edges; drawing a Texture straight into a DynamicTexture crashes in Phaser 4.2.1, so copies go through an Image), effects/Atmosphere.ts + theme/atmosphere.ts (per-level beams, motes, shading, foreground framing), models/Cover.ts (drawBox moved out of the scene), and gallery.html (src/gallery: every element by type with labels tank1, tank2…, filters for type/level, zoom, pixel on/off). Wired into AttackRunScene and GroundAssaultScene via enablePixelStyle (depth bands composed at low res for speed). Lucas wants the UI left as is for now.
- t69–t70 merged to main and live (Dec 16). Gallery: /gallery.html.
- **t71:** soft sunbeams, hill/tree/ground detail, gallery complete (dogs, gadgets, ground buildings, landmarks). Gallery calls GroundAssaultScene.prototype.drawThrowable / drawGadgets with stand-in objects; keep those methods free of other `this` use.
- t71 merged to main and live (Dec 16).
- **t72:** pixel UI (Tiny5 body, Silkscreen fat titles via .px-fat, per-level text colours in ui/pixelText.ts, square corners), pixel menu backdrop. Lucas: t73 = MORE unique models per level (vehicles, enemy looks, buildings/props, trees/landmarks), keep all existing ones and add new.
- **t73:** attack-run building styles (incl. missing thatch), Frost Village unique set (snowcat, chalet, xmastree, xmaspine, chapel), menu crew via soldier rig and jets on landing gear. Open idea: Haunted Hollow still shares most models with Black Bayou; more per-level vehicles/enemy looks next.
- t72–t73 merged to main and live (Dec 17).
- **t74 (built, not merged):** Critical Pixel font (tools/font), HD-2D finish (grade, vignette, gentle glow), critters / falling leaves / flowers / mushrooms. To resume: check the menu overflow script with the new font, then ask Lucas to merge.
- **t74 (in progress, branch t74-font-finish, committed locally, not pushed):** own font Critical Pixel, HD-2D finish, critters/flowers/falling leaves. Remaining: overflow check (/tmp/scripts/overflow.py), final checks, push, merge when Lucas says.
- t74 merged to main and live (Dec 23); menu overflow check all OK.
- **t75:** seasonal creatures (models/Creatures.ts): skeletons, ghosts, pumpkin dudes, witch, pumpkin brute in Haunted Hollow; elves + nutcracker in Frost Village. Open idea: creature-shaped ragdolls (they reuse the soldier ragdoll in creature colours).
- t75 merged to main and live (Dec 23).
- **t76:** hangar + take-off pixelated (HANGAR_BANDS); pixelateScene accepts Containers and Rectangles.
- t76 merged to main and live (Dec 27).
