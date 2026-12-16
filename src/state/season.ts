// Seasons (t54) — festive events by date: Halloween (Oct 24–31) and Christmas (Dec 1–25).
// While one is on, the menus, HUD, scenery, soldiers and music take its look, enemies drop
// candy or presents, and seasonal challenges unlock special rewards.
// A secret code typed on the main menu unlocks a picker so either season can be played any time.
// Plain TypeScript (no Phaser or React): saved to localStorage, every access guarded.

export type Season = 'halloween' | 'christmas';
export type SeasonPick = 'auto' | 'off' | Season;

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

interface SeasonSave { unlocked: boolean; pick: SeasonPick }
const KEY = 'cm_season_v1';

function load(): SeasonSave {
  const s: SeasonSave = { unlocked: false, pick: 'auto' };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return s;
    const p = JSON.parse(raw) as Partial<SeasonSave>;
    if (p.unlocked === true) s.unlocked = true;
    if (p.pick === 'auto' || p.pick === 'off' || p.pick === 'halloween' || p.pick === 'christmas') s.pick = p.pick;
  } catch { /* storage unavailable: defaults */ }
  if (!s.unlocked) s.pick = 'auto';
  return s;
}

export const seasonState: SeasonSave = load();

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(seasonState)); } catch { /* ignore */ }
}

/** The season being played right now: by date, or the one picked after the code was entered. */
export function activeSeason(d: Date = new Date()): Season | null {
  const p = seasonState.pick;
  if (p === 'auto') return seasonByDate(d);
  if (p === 'off') return null;
  return p;
}

export function setSeasonPick(p: SeasonPick): void {
  if (!seasonState.unlocked && p !== 'auto') return;
  seasonState.pick = p;
  save();
}

/** Feeds one typed key into the code matcher. Returns true when the code was just completed. */
let typed = '';
export function typeSeasonKey(key: string): boolean {
  if (key.length !== 1) return false;
  typed = (typed + key.toLowerCase()).slice(-SEASON_CODE.length);
  if (typed !== SEASON_CODE) return false;
  typed = '';
  seasonState.unlocked = true;
  // First time: jump straight into a season so the code visibly does something.
  if (seasonState.pick === 'auto' && seasonByDate() === null) seasonState.pick = 'halloween';
  save();
  return true;
}

/** Test helper. */
export function resetSeason(): void {
  seasonState.unlocked = false; seasonState.pick = 'auto'; typed = '';
  save();
}
