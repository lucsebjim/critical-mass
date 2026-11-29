// Colours for each selectable jet skin. The equipped one comes from state/progress.
import { PLAYER_JET, type JetPalette } from './factions';
import { progress, type PartId } from '../../state/progress';

export const JET_SKINS: Partial<Record<PartId, JetPalette>> = {
  falcon: PLAYER_JET,
  chinook: { body: 0x5a6440, dark: 0x3a4228, camo: [], canopy: 0xbfe6ff, marking: 0xffffff, markingCore: 0x1f5ea8, heli: true },
  arctic: { body: 0xe4ebf1, dark: 0x9aa8b6, camo: [0xc3cfdb], canopy: 0x7fd0ff, marking: 0x3a8fe0, markingCore: 0xffffff },
  ufo:    { body: 0xb8c4d4, dark: 0x4a5668, camo: [], canopy: 0x9adcff, marking: 0x66e0ff, markingCore: 0x1f5ea8, ufo: true },
};

/** Palette of the jet the player has equipped. */
export function playerJet(): JetPalette {
  return JET_SKINS[progress.loadout.jet] ?? PLAYER_JET;
}
