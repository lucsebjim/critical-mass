// First-play tutorial: the slides shown the first time the player presses Play, and the
// step-by-step hints during the easier practice run that follows.
// Plain TypeScript (no Phaser / React). KEEP THIS FILE IN SYNC WITH THE GAME: whenever a main
// mechanic changes (new stage, control, weapon, rule), update the slides and hints here.
import type { DeviceHint } from './gameUi';

export interface TutorialSlide {
  /** Which illustration the menu draws for this slide. */
  art: 'mission' | 'fly' | 'weapons' | 'danger' | 'ground' | 'tools' | 'stealth' | 'loadout' | 'store';
  title: string;
  /** Short lines; `{move}`, `{fire}`, `{action}`, `{pause}` are replaced with the device's controls. */
  lines: string[];
}

export const TUTORIAL_SLIDES: readonly TutorialSlide[] = [
  {
    art: 'mission', title: 'Your mission',
    lines: [
      'An enemy missile is about to launch. Each level is one strike to stop it.',
      'Take off from the hangar, fight through the attack run, then eject and fight on foot to the launch button.',
      'Press the button before the clock hits 0 to win the level. If the clock runs out, the city is lost.',
    ],
  },
  {
    art: 'fly', title: 'Flying',
    lines: [
      '{move} to fly: up and down changes height, left and right moves you forward and back.',
      'Stay above the ground and keep moving.',
    ],
  },
  {
    art: 'weapons', title: 'Guns and bombs',
    lines: [
      '{fire} shoots your guns forward at enemy jets.',
      '{action} drops a bomb. Bombs home in on nearby tanks and missile launchers.',
    ],
  },
  {
    art: 'danger', title: 'Watch out',
    lines: [
      'Your plane can take 3 hits; the hull gauge (top right) shows what is left. The 3rd hit downs it.',
      'Buildings and towers are solid: fly over them. Heat-seekers chase you: duck low to shake them.',
      'Enemy fighters make real attack passes: they fire short bursts when lined up, dodge your shots, and some loop round to come at you from behind.',
      'Run out of planes and the mission is over.',
    ],
  },
  {
    art: 'ground', title: 'Ground assault',
    lines: [
      'After the run you eject and land on foot. Fight to the bunker; at the big red button, press T (tap the pop-up on touch).',
      '{move} to walk and crouch, {action} or up to jump, {fire} to shoot. You can take 5 hits.',
      'Hold H (Y on a pad, GUNS on touch) to pick from the 4 guns you carry.',
      'Crouch next to sandbags to take cover; hold fire to pop up and shoot over them.',
      'Headshots: when you lock on, a needle sweeps a meter over his head. Fire in the green for a one-hit headshot.',
      'New enemies: shield troopers block shots from the front (flank them, use grenades, fire or a headshot), attack dogs charge and bite, and armored heavies soak up bullets.',
    ],
  },
  {
    art: 'tools', title: 'Grenades and smoke',
    lines: [
      'J uses your side tool (RB on a pad, ITEM on touch); Q switches.',
      'Hold J to aim a grenade, firebomb or smoke: a red marker shows where it lands. Hold longer to throw farther, release to throw.',
      'A red ring on a live grenade is the blast: get out of it. Enemies cannot see or shoot through smoke.',
      'Gadgets (pick them in Inventory): a landmine arms where it lands and blows under the next enemy; the attack drone hunts outside for a while; the airstrike radio is a red smoke marker: throw it outdoors and a jet bombs the spot.',
      'Keep your distance: walk up to an enemy and he kicks you down and shoots you (2 hits).',
    ],
  },
  {
    art: 'stealth', title: 'Stealth and buildings',
    lines: [
      'Enemies only see what is in front of them. Crouch to be much harder to spot.',
      'A yellow mark over an enemy fills while he watches you: get out of sight before it is full.',
      'Shooting is loud: every enemy on screen hears it, except soldiers inside buildings.',
      'Buildings have solid walls: walk up to a door and press T (or tap the pop-up) to go in or out. Soldiers inside only notice you once you enter.',
      'Stairs: hold up (W, ↑ or the stick up) to climb them. Walk on to pass by, hold down to step off.',
    ],
  },
  {
    art: 'loadout', title: 'Medals and parts',
    lines: [
      'Beating a level earns its medal and unlocks a plane part. Black Bayou: a Chinook that lands with 2 teammates. Far Side: a fast UFO that beams down aliens to draw fire.',
      'Chinook teammates fight like marines: one covers while the other rushes forward, they call reloads, crouch and hold fire when you sneak, and follow you through doors.',
      'Inventory on the main menu has your plane parts and your soldier kit: guns, 3 side-tool slots and armor.',
      '{pause} pauses the game.',
    ],
  },
  {
    art: 'store', title: 'Endless and the store',
    lines: [
      'Endless mode (in Select level) runs random biomes back to back: reach the hangar to fly again.',
      'Every enemy is 100 points; each 1000 points earns 5 credits for the daily store (Guns & store).',
      'You start with only the Service Pistol; guns come from the store in tiers from common to mythic (higher = better). Armor: light vest +1 hit, heavy +2 but slower.',
      'Achievements: beat a level for its medal, and finish Challenges (kill counts, headshots, gadget feats, collecting guns) for bonus credits.',
      'Seasonal events: around Halloween (Oct 24–31) and Christmas (Dec 1–25) a special event level appears (Haunted Hollow, Frost Village). There enemies drop candy or presents, and collecting 25 wins a special gun and jet.',
      'Special guns: the Silent Crossbow makes no noise (bolts drop with distance), the Flamethrower sets the ground alight, the Grenade Launcher lobs in an arc, the Minigun needs a moment to spin up and slows you, and the Railgun beam goes through everything.',
    ],
  },
];

/** Practice-run hints during the first attack run: [start second, text]. */
export const TUTORIAL_HINTS: readonly [number, string][] = [
  [1.5, '{move} to fly'],
  [8, '{fire} to shoot enemy jets'],
  [15, '{action} to drop a bomb on a tank'],
  [22, 'Fly over buildings and towers. You can take 3 hits'],
  [29, 'Reach the end of the run, then eject'],
];
/** Seconds each practice hint stays up. */
export const TUTORIAL_HINT_SECS = 5.5;

const CONTROLS: Record<DeviceHint, Record<'move' | 'fire' | 'action' | 'pause', string>> = {
  keyboard: { move: 'Arrow keys / WASD', fire: 'Space', action: 'Shift', pause: 'Esc' },
  gamepad:  { move: 'Left stick',        fire: 'A',     action: 'B',     pause: 'Start' },
  touch:    { move: 'The joystick',      fire: 'FIRE',  action: '◉',     pause: 'The ❚❚ button (top right)' },
};

/** Fills in control names for the current device. */
export function withControls(text: string, device: DeviceHint): string {
  const c = CONTROLS[device] ?? CONTROLS.keyboard;
  return text.replace(/\{(move|fire|action|pause)\}/g, (_, k: keyof typeof c) => c[k]);
}

const KEY = 'cm_tutorial_v1';

export function isTutorialDone(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return true; }
}

export function markTutorialDone(): void {
  try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
}
