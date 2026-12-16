// Levels — which world the mission is flown in. A level is a skin: it changes the
// scenery, colours and names only; rules, timing and scoring are identical (PRD T-02).
// Plain TypeScript: NO Phaser imports.

export type LevelId = 'swamp' | 'desert' | 'coldfront' | 'snow' | 'moon' | 'jungle' | 'ruins' | 'volcano' | 'halloween' | 'christmas';

export interface LevelInfo {
  id: LevelId;
  name: string;
  premise: string;
  /** Two CSS colours for the menu card preview (sky → ground). */
  preview: [string, string];
  /** t55: a seasonal event level (only listed while its season is available). */
  seasonal?: boolean;
}

export const LEVELS: readonly LevelInfo[] = [
  { id: 'swamp',     name: 'Black Bayou',   premise: 'Fog, moss and mangroves. Launch sites hide in the marsh.', preview: ['#1d2a22', '#2f3a1e'] },
  { id: 'desert',    name: 'Red Dunes',     premise: 'Blazing dunes and mesas under a low sun.',                preview: ['#e88a4a', '#c98a4a'] },
  { id: 'coldfront', name: 'Cold Front',    premise: 'Night over pine forests, lakes and snowy peaks.',         preview: ['#07111f', '#16304a'] },
  { id: 'snow',      name: 'White Out',     premise: 'Frozen tundra, glaciers and blizzard skies.',            preview: ['#9fb6cc', '#e6eef5'] },
  { id: 'moon',      name: 'Far Side',      premise: 'A cratered moon base with Earth hanging overhead.',      preview: ['#020308', '#6b6e75'] },
  // t51
  { id: 'jungle',    name: 'Green Hell',    premise: 'Steaming rainforest, vines and old temple ruins.',        preview: ['#2a4a3a', '#1e3a1a'] },
  { id: 'ruins',     name: 'Dead City',     premise: 'A bombed-out city under a smoky dusk sky.',               preview: ['#4a3a3a', '#3a3a3e'] },
  { id: 'volcano',   name: 'Ash Peak',      premise: 'Black rock, lava rivers and an erupting volcano.',        preview: ['#2a0e0a', '#3a2622'] },
  // t55: seasonal event levels.
  { id: 'halloween', name: 'Haunted Hollow', premise: 'Halloween event: a haunted bayou under a giant orange moon.', preview: ['#2a1038', '#3a2418'], seasonal: true },
  { id: 'christmas', name: 'Frost Village',  premise: 'Christmas event: a snowy village strung with lights.',       preview: ['#2a3a5a', '#e6eef5'], seasonal: true },
] as const;

/** t55: levels that can be picked now (seasonal ones only while available). */
export function availableLevels(isAvailable: (id: LevelId) => boolean): LevelInfo[] {
  return LEVELS.filter(l => !l.seasonal || isAvailable(l.id));
}

export function levelInfo(id: LevelId): LevelInfo {
  return LEVELS.find(l => l.id === id) ?? LEVELS[2];
}
