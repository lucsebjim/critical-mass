// Seasons (t54, t55) — festive event levels by date: Halloween (Oct 24–31) and Christmas
// (Dec 1–25). Each season is its own level ("Haunted Hollow", "Frost Village") that shows up in
// level select during its dates; on it the menus, HUD, scenery, soldiers and music are festive,
// enemies drop candy or presents, and seasonal challenges unlock special rewards.
// A secret code typed on the main menu makes both levels available all year.
// Plain TypeScript (no Phaser or React): saved to localStorage, every access guarded.

export type Season = 'halloween' | 'christmas';

/** Typed on the main menu (letters and digits, any case). */
export const SEASON_CODE = 'gty6az';

export interface SeasonInfo { id: Season; name: string; banner: string; drop: string }
export const SEASONS: Record<Season, SeasonInfo> = {
  halloween: { id: 'halloween', name: 'Halloween', banner: 'HALLOWEEN EVENT', drop: 'candy' },
  christmas: { id: 'christmas', name: 'Christmas', banner: 'CHRISTMAS EVENT', drop: 'present' },
};

/** The season on this date, if any (local time). */
export function seasonByDate(d: Date = new Date()): Season | null {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 10 && day >= 24) return 'halloween';
  if (m === 12 && day <= 25) return 'christmas';
  return null;
}

interface SeasonSave { unlocked: boolean }
const KEY = 'cm_season_v1';

function load(): SeasonSave {
  const s: SeasonSave = { unlocked: false };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw && (JSON.parse(raw) as Partial<SeasonSave>).unlocked === true) s.unlocked = true;
  } catch { /* storage unavailable: defaults */ }
  return s;
}

export const seasonState: SeasonSave = load();

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(seasonState)); } catch { /* ignore */ }
}

/** t55: the seasonal level for each season (they are levels, not a game-wide skin). */
export const SEASON_LEVEL: Record<Season, 'halloween' | 'christmas'> = { halloween: 'halloween', christmas: 'christmas' };

/** The season a level belongs to (null for every normal level). */
export function seasonOf(level: string): Season | null {
  return level === 'halloween' ? 'halloween' : level === 'christmas' ? 'christmas' : null;
}

/** Can this season's level be played: during its dates, or always once the code was typed. */
export function seasonAvailable(s: Season, d: Date = new Date()): boolean {
  return seasonState.unlocked || seasonByDate(d) === s;
}

/** Feeds one typed key into the code matcher. Returns true when the code was just completed. */
let typed = '';
export function typeSeasonKey(key: string): boolean {
  if (key.length !== 1) return false;
  typed = (typed + key.toLowerCase()).slice(-SEASON_CODE.length);
  if (typed !== SEASON_CODE) return false;
  typed = '';
  seasonState.unlocked = true;
  save();
  return true;
}

/** Test helper. */
export function resetSeason(): void {
  seasonState.unlocked = false; typed = '';
  save();
}
