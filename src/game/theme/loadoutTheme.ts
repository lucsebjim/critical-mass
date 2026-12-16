// Colours for each selectable jet skin. The equipped one comes from state/progress.
import { PLAYER_JET, type JetPalette } from './factions';
import { progress, type PartId } from '../../state/progress';

export const JET_SKINS: Partial<Record<PartId, JetPalette>> = {
  falcon: PLAYER_JET,
  chinook: { body: 0x5a6440, dark: 0x3a4228, camo: [], canopy: 0xbfe6ff, marking: 0xffffff, markingCore: 0x1f5ea8, heli: true },
  arctic: { body: 0xe4ebf1, dark: 0x9aa8b6, camo: [0xc3cfdb], canopy: 0x7fd0ff, marking: 0x3a8fe0, markingCore: 0xffffff },
  viper:  { body: 0x5a6a3a, dark: 0x34401e, camo: [0x2a3218, 0x8a8a4a], canopy: 0xd8f0a0, marking: 0x3a8fe0, markingCore: 0xffffff },
  ghost:  { body: 0x4a4e56, dark: 0x2a2e34, camo: [0x5e626a, 0x3a3e44], canopy: 0xff9a50, marking: 0x9aa0aa, markingCore: 0x2a2e34 },
  inferno: { body: 0x1e1a1a, dark: 0x0e0a0a, camo: [0xff5a14, 0xffb030], canopy: 0xffc070, marking: 0xff7a20, markingCore: 0xffe080 },
  // t54/t64: seasonal rewards. The Sleigh is drawn as Santa's sleigh with two reindeer.
  witch:  { body: 0x3a1a4a, dark: 0x1e0e28, camo: [0x5a2a6a, 0xff8a20], canopy: 0xffb040, marking: 0xff8a20, markingCore: 0x1a0a14 },
  sleigh: { body: 0xc8262a, dark: 0x7a1418, camo: [], canopy: 0xffd040, marking: 0xffd040, markingCore: 0xffffff, sleigh: true },
  ufo:    { body: 0xb8c4d4, dark: 0x4a5668, camo: [], canopy: 0x9adcff, marking: 0x66e0ff, markingCore: 0x1f5ea8, ufo: true },
};

/** Palette of the jet the player has equipped. */
export function playerJet(): JetPalette {
  return JET_SKINS[progress.loadout.jet] ?? PLAYER_JET;
}
