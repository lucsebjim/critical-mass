// Player progress: level achievements and the equipped loadout (jet skin, gun, bomb).
// Plain TypeScript (no Phaser). Saved to localStorage; every access is guarded so private
// windows or blocked storage just fall back to defaults.
import { isEarned } from './achievements';
import type { LevelId } from './levels';

export type PartSlot = 'jet' | 'gun' | 'bomb';
export type PartId = 'falcon' | 'chinook' | 'arctic' | 'ufo' | 'cannon' | 'twin' | 'iron' | 'cluster' | 'viper' | 'ghost' | 'inferno' | 'witch' | 'sleigh';

export interface PartDef {
  id: PartId;
  slot: PartSlot;
  name: string;
  /** One-line description shown on the part card. */
  desc: string;
  /** Short stat lines shown when the part is highlighted. */
  stats: string[];
  /** Level whose achievement unlocks this part; null = available from the start. */
  /** Level medal that unlocks it, `ach:<id>` for a challenge (t54), or null = always. */
  unlock: LevelId | `ach:${string}` | null;
}

export const PARTS: readonly PartDef[] = [
  { id: 'falcon',  slot: 'jet',  name: 'Falcon',      desc: 'Standard-issue blue fighter.',            stats: ['Squadron blue', 'Standard markings'], unlock: null },
  { id: 'chinook', slot: 'jet',  name: 'Chinook',     desc: 'Twin-rotor transport. Tough, and it lands with two teammates.', stats: ['5 hull hits (3 for jets)', 'A bit slower', '2 AI teammates fight with you on the ground'], unlock: 'swamp' },
  { id: 'arctic',  slot: 'jet',  name: 'Arctic Fox',  desc: 'Winter-white fighter with ice-blue trim.', stats: ['Snow camouflage', 'Earned in White Out'], unlock: 'snow' },
  { id: 'viper',   slot: 'jet',  name: 'Viper',       desc: 'Tiger-stripe jungle fighter.',           stats: ['Jungle camouflage', 'Earned in Green Hell'], unlock: 'jungle' },
  { id: 'ghost',   slot: 'jet',  name: 'Ghost',       desc: 'Dark grey urban stealth fighter.',       stats: ['Urban camouflage', 'Earned in Dead City'], unlock: 'ruins' },
  { id: 'inferno', slot: 'jet',  name: 'Inferno',     desc: 'Black fighter with flame paint.',        stats: ['Flame paint', 'Earned in Ash Peak'], unlock: 'volcano' },
  { id: 'witch',   slot: 'jet',  name: 'Night Witch', desc: 'Purple and orange Halloween fighter.',   stats: ['Halloween paint', 'Earned in the Halloween event'], unlock: 'ach:treats' },
  { id: 'sleigh',  slot: 'jet',  name: 'Sleigh',      desc: 'Red and gold Christmas fighter.',        stats: ['Christmas paint', 'Earned in the Christmas event'], unlock: 'ach:gifts' },
  { id: 'ufo',     slot: 'jet',  name: 'UFO',         desc: 'A captured saucer. Fast, and it beams down aliens.', stats: ['30% faster', '3 aliens draw enemy fire on the ground'], unlock: 'moon' },
  { id: 'cannon',  slot: 'gun',  name: 'Cannon',      desc: 'Single forward gun.',                     stats: ['1 round per shot', 'Up to 4 rounds in the air'], unlock: null },
  { id: 'twin',    slot: 'gun',  name: 'Twin Cannon', desc: 'Two guns firing a slight spread.',        stats: ['2 rounds per shot', 'Up to 6 rounds in the air'], unlock: 'desert' },
  { id: 'iron',    slot: 'bomb', name: 'Iron Bomb',   desc: 'Reliable free-fall bomb.',                stats: ['Standard blast', 'Standard reload'], unlock: null },
  { id: 'cluster', slot: 'bomb', name: 'Cluster Bomb', desc: 'Scatters bomblets over a wide area.',   stats: ['Much wider blast', 'Slightly slower reload'], unlock: 'coldfront' },
];

export interface AchievementDef {
  level: LevelId;
  name: string;
  desc: string;
  unlocks: PartId;
}

/** One achievement per level, earned by finishing all four launches on it. */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { level: 'swamp',     name: 'Swamp Rat',       desc: 'Beat Black Bayou: survive all four launches in the swamp.', unlocks: 'chinook' },
  { level: 'desert',    name: 'Dune Breaker',    desc: 'Beat Red Dunes: finish every launch across the desert.',    unlocks: 'twin' },
  { level: 'coldfront', name: 'Front Line',      desc: 'Beat Cold Front: hold the line through the night storm.',   unlocks: 'cluster' },
  { level: 'snow',      name: 'Whiteout Ace',    desc: 'Beat White Out: fly blind through the blizzard and win.',   unlocks: 'arctic' },
  { level: 'moon',      name: 'Far Side Legend', desc: 'Beat Far Side: take the fight to the Moon and come back.',  unlocks: 'ufo' },
  { level: 'jungle',    name: 'Canopy Hunter',   desc: 'Beat Green Hell: fight through the rainforest and the temple ruins.', unlocks: 'viper' },
  { level: 'ruins',     name: 'Street Sweeper',  desc: 'Beat Dead City: clear the bombed-out city block by block.', unlocks: 'ghost' },
  { level: 'volcano',   name: 'Firewalker',      desc: 'Beat Ash Peak: launch through ash and lava and live.',     unlocks: 'inferno' },
];

export interface Progress {
  achieved: LevelId[];
  loadout: Record<PartSlot, PartId>;
}

const KEY = 'cm_progress_v1';
const DEFAULT_LOADOUT: Record<PartSlot, PartId> = { jet: 'falcon', gun: 'cannon', bomb: 'iron' };

function load(): Progress {
  const base: Progress = { achieved: [], loadout: { ...DEFAULT_LOADOUT } };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return base;
    const p = JSON.parse(raw) as Partial<Progress>;
    if (Array.isArray(p.achieved)) base.achieved = p.achieved.filter(l => ACHIEVEMENTS.some(a => a.level === l));
    if (p.loadout) for (const slot of ['jet', 'gun', 'bomb'] as const) {
      const id = p.loadout[slot];
      const part = PARTS.find(x => x.id === id && x.slot === slot);
      if (part && unlockedBy(part.unlock, base.achieved)) base.loadout[slot] = part.id;
    }
  } catch { /* storage unavailable: defaults */ }
  return base;
}

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* ignore */ }
}

export const progress: Progress = load();

function unlockedBy(u: PartDef['unlock'], achieved: readonly LevelId[]): boolean {
  if (u === null) return true;
  if (u.startsWith('ach:')) return isEarned(u.slice(4));
  return achieved.includes(u as LevelId);
}

export function partDef(id: PartId): PartDef { return PARTS.find(p => p.id === id)!; }

export function isPartUnlocked(id: PartId): boolean {
  const u = partDef(id).unlock;
  return unlockedBy(u, progress.achieved);
}

/** Equips a part if it is unlocked. Returns whether it is now equipped. */
export function equip(id: PartId): boolean {
  if (!isPartUnlocked(id)) return false;
  progress.loadout[partDef(id).slot] = id;
  save();
  return true;
}

export function equipped(slot: PartSlot): PartDef { return partDef(progress.loadout[slot]); }

/** Records beating a level. Returns the achievement if it was newly earned, else null. */
export function earnLevelAchievement(level: LevelId): AchievementDef | null {
  if (progress.achieved.includes(level)) return null;
  const a = ACHIEVEMENTS.find(x => x.level === level);
  if (!a) return null;
  progress.achieved.push(level);
  save();
  return a;
}

/** Test helper: back to a fresh profile. */
export function resetProgress(): void {
  progress.achieved = [];
  progress.loadout = { ...DEFAULT_LOADOUT };
  save();
}
