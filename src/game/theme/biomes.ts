// Biomes — scenery look for each level: sky, background layers, front ground, buildings.
// Stage code never names colours; it reads the active biome from here (CLAUDE.md theme rule).
import type { LevelId } from '../../state/levels';
import type { Season } from '../../state/season';
import { RED, type JetPalette, type VehiclePalette } from './factions';
import { HANGAR_LOCAL, type HangarLocal } from './hangarLocal';
import { TROOPS, type Troops } from './troops';

export type RidgeStyle = 'peaks' | 'dunes' | 'mesas' | 'skyline';
export type TreeKind = 'pine' | 'snowpine' | 'swamp' | 'cactus' | 'rocks' | 'jungle' | 'ruins' | 'charred' | 'xmaspine';
export type PoolKind = 'lake' | 'ice' | 'bog' | 'oasis' | 'crater' | 'lava';
export type SkyBodyKind = 'moon' | 'sun' | 'earth';
export type BuildingKind =
  | 'block' | 'cabin' | 'adobe' | 'logcabin' | 'dome'
  // t33: one-story shapes so each building in a level looks different.
  | 'quonset' | 'house' | 'mudhut' | 'thatch' | 'pod'
  // t73: Frost Village's own festive chalet.
  | 'chalet';
/** Look of the SAM launch site ("ground cannon"). Same hitbox for every kind. */
export type SamKind = 'bunker' | 'raft' | 'sandbag' | 'snowdome' | 'pod';
/** Look of the tall thin obstacle (pylon). Same hitbox for every kind. */
export type TowerKind = 'mast' | 'watchtower' | 'derrick' | 'turbine' | 'antenna' | 'xmastree';
export type Weather = 'none' | 'rain' | 'fireflies' | 'dust' | 'snow' | 'meteors' | 'ash' | 'embers' | 'bats';
export type Landmark = 'tower' | 'shack' | 'arch' | 'radar' | 'dish' | 'temple' | 'crane' | 'volcano' | 'chapel';
export type GroundDecor = 'grass' | 'reeds' | 'stones' | 'snow' | 'craters';

export interface RidgeLayer {
  style: RidgeStyle;
  color: number;
  /** Colour of the summit caps (snow / ice / highlights); null = no caps. */
  cap: number | null;
}

export interface Biome {
  sky: { top: number; bottom: number; stars: number; starAlpha: number; horizonGlow: number | null };
  body: { kind: SkyBodyKind; color: number; glow: number; x: number; y: number; r: number };
  far: RidgeLayer;
  mid: RidgeLayer;
  hills: number;
  pools: { kind: PoolKind; color: number; shine: number; chance: number };
  forest: { kind: TreeKind; floor: number; dark: number; light: number; accent: number };
  /** Low mist band over the forest (swamp); null = none. */
  fog: { color: number; alpha: number } | null;
  ground: { fill: number; band: number; surface: number; decor: GroundDecor; decorColor: number };
  building: {
    kind: BuildingKind; wall: number; edge: number; roof: number; window: number; windowAlpha: number;
    /** t33: the styles used in this level, one per building (first = the level's signature). */
    variants: BuildingKind[];
    /** Window colour while its light is on, and the colour of the people living there. */
    lamp: number; person: number; smoke: number;
  };
  vehicle: VehiclePalette;
  /** Infantry and vehicle-crew uniforms for both sides. */
  troops: Troops;
  enemyJet: JetPalette;
  /** SAM launch site: style and colours (box, rail, trim = second material, light = indicator). */
  sam: { kind: SamKind; box: number; rail: number; trim: number; light: number };
  /** Hangar interior and the top-down view outside its doors. */
  hangar: {
    floor: number; floorLine: number; wall: number; wallRib: number; lamp: number;
    /** What blows in through the doors (sand, snow, mud); null = nothing. */
    drift: number | null;
    outside: number; outsideDetail: number;
    /** Crew uniforms, kit colours, local props and chatter for this location. */
    local: HangarLocal;
  };
  /** Tall obstacle: style, main colour, beacon light, second detail colour. */
  pylon: { kind: TowerKind; body: number; beacon: number; detail: number };
  /** Background atmosphere: drifting clouds, weather particles, landmark silhouettes. */
  atmos: {
    clouds: { color: number; shade: number; alpha: number } | null;
    weather: Weather; weatherColor: number;
    landmark: Landmark; beacon: number;
  };
}

const BIOMES: Record<Exclude<LevelId, 'halloween' | 'christmas'>, Biome> = {
  coldfront: {
    sky:  { top: 0x07111f, bottom: 0x16304a, stars: 0xc8d8ff, starAlpha: 0.85, horizonGlow: null },
    body: { kind: 'moon', color: 0xe8eef8, glow: 0xe8eef8, x: 1030, y: 110, r: 30 },
    far:  { style: 'peaks', color: 0x1f3550, cap: 0x9fb4cc },
    mid:  { style: 'peaks', color: 0x172a3e, cap: 0x9fb4cc },
    hills: 0x12291f,
    pools:  { kind: 'lake', color: 0x1f4466, shine: 0x6f9cc4, chance: 0.65 },
    forest: { kind: 'pine', floor: 0x0d2017, dark: 0x0a1a12, light: 0x163a26, accent: 0x2a1d12 },
    fog: null,
    ground:   { fill: 0x1a3020, band: 0x15281a, surface: 0x2a5030, decor: 'grass', decorColor: 0x2f5a34 },
    building: { kind: 'block', variants: ['block', 'quonset', 'house'], wall: 0x334455, edge: 0x446688, roof: 0x2a3644, window: 0x88aacc, windowAlpha: 0.5, lamp: 0xffe6a0, person: 0x1c2630, smoke: 0x8a96a6 },
    vehicle:  { kind: 'tank', hull: 0x4a5a36, dark: 0x34401f, camo: [0x2f3a1e, 0x5f6e44], tread: 0x22281a, wheel: 0x3a4430, marking: RED },
    troops:   TROOPS.coldfront,
    enemyJet: { body: 0x56606c, dark: 0x3a424c, camo: [], canopy: 0x9ad0e8, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'bunker', box: 0x443322, rail: 0x556644, trim: 0x6a7480, light: 0xff3322 },
    hangar:   { floor: 0x2a3138, floorLine: 0x384048, wall: 0x1c2430, wallRib: 0x2c3846, lamp: 0xfff2c8, drift: null, outside: 0x1a3020, outsideDetail: 0x0f2216, local: HANGAR_LOCAL.coldfront },
    pylon:    { kind: 'mast', body: 0x445566, beacon: 0xffaa00, detail: 0x2c3a48 },
    atmos:    { clouds: { color: 0x2c3e58, shade: 0x1a2638, alpha: 0.55 }, weather: 'rain', weatherColor: 0x9fb8d8, landmark: 'tower', beacon: 0xff3a2a },
  },
  swamp: {
    sky:  { top: 0x0e1612, bottom: 0x2b3a2c, stars: 0xc9d6b0, starAlpha: 0.35, horizonGlow: 0x4a5a38 },
    body: { kind: 'moon', color: 0xd8e0a8, glow: 0xb8c890, x: 260, y: 130, r: 26 },
    far:  { style: 'dunes', color: 0x223024, cap: null },
    mid:  { style: 'dunes', color: 0x1b2a1d, cap: null },
    hills: 0x17241a,
    pools:  { kind: 'bog', color: 0x2a3a22, shine: 0x6b7f4a, chance: 0.9 },
    forest: { kind: 'swamp', floor: 0x121d13, dark: 0x0f1a10, light: 0x22361f, accent: 0x5a6b3a },
    fog: { color: 0x9aaa88, alpha: 0.14 },
    ground:   { fill: 0x24301a, band: 0x1c2614, surface: 0x3c4a26, decor: 'reeds', decorColor: 0x4f6030 },
    building: { kind: 'cabin', variants: ['cabin', 'thatch', 'house'], wall: 0x5a4430, edge: 0x3a2c1e, roof: 0x5c6260, window: 0xffc860, windowAlpha: 0.85, lamp: 0xffc860, person: 0x2a2018, smoke: 0x9aa094 },
    vehicle:  { kind: 'hauler', hull: 0x56592e, dark: 0x3c3e1f, camo: [0x3a3020, 0x6e6a3a, 0x2c3a22], tread: 0x24261a, wheel: 0x3a3c26, marking: RED },
    troops:   TROOPS.swamp,
    enemyJet: { body: 0x4e5638, dark: 0x343a24, camo: [0x3a3020, 0x6a6e44], canopy: 0xb8d8a0, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'raft', box: 0x4a3a26, rail: 0x5a5a34, trim: 0x2f4a22, light: 0xffcc55 },
    hangar:   { floor: 0x2c3029, floorLine: 0x3a3f34, wall: 0x22261e, wallRib: 0x343a2c, lamp: 0xf4e8a8, drift: 0x3a3322, outside: 0x24301a, outsideDetail: 0x16220f, local: HANGAR_LOCAL.swamp },
    pylon:    { kind: 'watchtower', body: 0x4a4a3a, beacon: 0xffcc33, detail: 0x6a5434 },
    atmos:    { clouds: { color: 0x3c4a3a, shade: 0x262f24, alpha: 0.45 }, weather: 'fireflies', weatherColor: 0xd8ff6a, landmark: 'shack', beacon: 0xffb84a },
  },
  desert: {
    sky:  { top: 0x5a8cc8, bottom: 0xf0c890, stars: 0xffffff, starAlpha: 0, horizonGlow: 0xffd8a0 },
    body: { kind: 'sun', color: 0xfff4c8, glow: 0xffe0a0, x: 980, y: 150, r: 42 },
    far:  { style: 'mesas', color: 0xc88a5a, cap: 0xe0a878 },
    mid:  { style: 'dunes', color: 0xd8a060, cap: null },
    hills: 0xe2b070,
    pools:  { kind: 'oasis', color: 0x3a8aa0, shine: 0xbfe8f0, chance: 0.25 },
    forest: { kind: 'cactus', floor: 0xd8a464, dark: 0x4a7a3a, light: 0x6a9a4a, accent: 0xb07840 },
    fog: null,
    ground:   { fill: 0xc8935a, band: 0xb27f4a, surface: 0xe0b078, decor: 'stones', decorColor: 0x8a6440 },
    building: { kind: 'adobe', variants: ['adobe', 'mudhut', 'quonset'], wall: 0xc8996a, edge: 0xe0b888, roof: 0xa87a50, window: 0x3a2618, windowAlpha: 0.9, lamp: 0xffc070, person: 0x5a3020, smoke: 0xd8c8b0 },
    vehicle:  { kind: 'humvee', hull: 0xd2b47e, dark: 0x9a7c4c, camo: [0xa8804e, 0xead6a4, 0x7a5c38], tread: 0x5a4a34, wheel: 0x7a6448, marking: RED },
    troops:   TROOPS.desert,
    enemyJet: { body: 0xc0a478, dark: 0x8e7650, camo: [0x9c7a4c, 0xdcc498], canopy: 0x6ab0d0, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'sandbag', box: 0xa8885a, rail: 0x8a7048, trim: 0xc9b07a, light: 0xff5522 },
    hangar:   { floor: 0x6a6458, floorLine: 0x7a7466, wall: 0x4a4236, wallRib: 0x5e5446, lamp: 0xfff4d8, drift: 0xd2a868, outside: 0xc8935a, outsideDetail: 0x4a7a3a, local: HANGAR_LOCAL.desert },
    pylon:    { kind: 'derrick', body: 0x8a7458, beacon: 0xff5522, detail: 0x3a2c20 },
    atmos:    { clouds: { color: 0xfff4e4, shade: 0xe8c8a0, alpha: 0.8 }, weather: 'dust', weatherColor: 0xe8c48a, landmark: 'arch', beacon: 0xff3a2a },
  },
  snow: {
    sky:  { top: 0x7f9ab8, bottom: 0xdfe8f0, stars: 0xffffff, starAlpha: 0, horizonGlow: 0xf4f8fc },
    body: { kind: 'sun', color: 0xfafcff, glow: 0xe8f0f8, x: 300, y: 120, r: 32 },
    far:  { style: 'peaks', color: 0xa8bccf, cap: 0xf4f8fc },
    mid:  { style: 'peaks', color: 0x8ea6bd, cap: 0xeef4fa },
    hills: 0xd8e4ee,
    pools:  { kind: 'ice', color: 0xb8d8ec, shine: 0xffffff, chance: 0.6 },
    forest: { kind: 'snowpine', floor: 0xcfdce8, dark: 0x1f3a32, light: 0x2c4c40, accent: 0xf4f8fc },
    fog: { color: 0xffffff, alpha: 0.12 },
    ground:   { fill: 0xe6eef5, band: 0xcfdce8, surface: 0xffffff, decor: 'snow', decorColor: 0xb8c8d8 },
    building: { kind: 'logcabin', variants: ['logcabin', 'house', 'quonset'], wall: 0x7a5236, edge: 0x5a3a24, roof: 0xf4f8fc, window: 0xffd070, windowAlpha: 0.9, lamp: 0xffd070, person: 0x8a2a2a, smoke: 0xc8d0d8 },
    vehicle:  { kind: 'tank', hull: 0xdfe6ec, dark: 0xaab6c2, camo: [0x8c98a6, 0xbfc9d2, 0x6e7a88], tread: 0x4a525a, wheel: 0x6a747e, marking: RED },
    troops:   TROOPS.snow,
    enemyJet: { body: 0xd2d9e0, dark: 0x9aa6b2, camo: [0x8c98a6, 0xb4bec8], canopy: 0x5a8ab0, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'snowdome', box: 0xc8d0d8, rail: 0x8a96a2, trim: 0xf4f8fc, light: 0xff3322 },
    hangar:   { floor: 0x4a525c, floorLine: 0x5a636e, wall: 0x2e3640, wallRib: 0x3e4854, lamp: 0xe8f4ff, drift: 0xeef4fa, outside: 0xe6eef5, outsideDetail: 0x1f3a32, local: HANGAR_LOCAL.snow },
    pylon:    { kind: 'turbine', body: 0x5a6a7a, beacon: 0xff3322, detail: 0xe8eef4 },
    atmos:    { clouds: { color: 0xe4ecf4, shade: 0xb8c6d4, alpha: 0.6 }, weather: 'snow', weatherColor: 0xffffff, landmark: 'radar', beacon: 0xff3a2a },
  },
  moon: {
    sky:  { top: 0x010205, bottom: 0x0a0c14, stars: 0xffffff, starAlpha: 1, horizonGlow: null },
    body: { kind: 'earth', color: 0x3a78c8, glow: 0x6aa8ff, x: 1000, y: 140, r: 48 },
    far:  { style: 'dunes', color: 0x3a3c42, cap: 0x55585f },
    mid:  { style: 'peaks', color: 0x2c2e33, cap: 0x4a4d54 },
    hills: 0x4a4c52,
    pools:  { kind: 'crater', color: 0x34363b, shine: 0x6a6d74, chance: 0.85 },
    forest: { kind: 'rocks', floor: 0x55575d, dark: 0x3a3c41, light: 0x6a6c72, accent: 0x2a2b2f },
    fog: null,
    ground:   { fill: 0x6b6e75, band: 0x5a5c62, surface: 0x8a8d94, decor: 'craters', decorColor: 0x4e5056 },
    building: { kind: 'dome', variants: ['dome', 'pod', 'quonset'], wall: 0xc8ccd4, edge: 0x8a8f99, roof: 0xe4e8ee, window: 0x66ddff, windowAlpha: 0.85, lamp: 0x9af0ff, person: 0xf0f2f6, smoke: 0xc8ccd4 },
    vehicle:  { kind: 'rover', hull: 0xd4d8e0, dark: 0x8a909a, camo: [], tread: 0x3a3c42, wheel: 0x55585f, marking: RED },
    troops:   TROOPS.moon,
    enemyJet: { body: 0x9aa0aa, dark: 0x5e646e, camo: [], canopy: 0x7affc8, marking: RED, markingCore: 0x5a2424, ufo: true },
    sam:      { kind: 'pod', box: 0xb8bcc4, rail: 0x6a6e76, trim: 0x4c525c, light: 0x66ddff },
    hangar:   { floor: 0x3a3e46, floorLine: 0x4c525c, wall: 0x262a32, wallRib: 0x3a404a, lamp: 0xbfeaff, drift: null, outside: 0x6b6e75, outsideDetail: 0x4e5056, local: HANGAR_LOCAL.moon },
    pylon:    { kind: 'antenna', body: 0x9aa0aa, beacon: 0x66ddff, detail: 0x5a606a },
    atmos:    { clouds: null, weather: 'meteors', weatherColor: 0xfff2d0, landmark: 'dish', beacon: 0x6af0ff },
  },
  // t51: three new levels.
  jungle: {
    sky:  { top: 0x3a6a6a, bottom: 0xb8d0a0, stars: 0xffffff, starAlpha: 0, horizonGlow: 0xd8e8b0 },
    body: { kind: 'sun', color: 0xfff8d8, glow: 0xf0f0c0, x: 860, y: 120, r: 36 },
    far:  { style: 'peaks', color: 0x4a7a6a, cap: null },
    mid:  { style: 'dunes', color: 0x2e5a3e, cap: null },
    hills: 0x24502e,
    pools:  { kind: 'lake', color: 0x3a7a6a, shine: 0xa8e0c8, chance: 0.5 },
    forest: { kind: 'jungle', floor: 0x163a1c, dark: 0x0f2e16, light: 0x2a6a2a, accent: 0x5a3a22 },
    fog: { color: 0xe0f0d0, alpha: 0.16 },
    ground:   { fill: 0x2e4a1e, band: 0x243c16, surface: 0x4a7a2a, decor: 'grass', decorColor: 0x5a8a30 },
    building: { kind: 'thatch', variants: ['thatch', 'cabin', 'house'], wall: 0x6a4e30, edge: 0x4a3420, roof: 0xa08a4a, window: 0xffd080, windowAlpha: 0.85, lamp: 0xffd080, person: 0x2a2018, smoke: 0xb8c0a8 },
    vehicle:  { kind: 'hauler', hull: 0x4a5a2e, dark: 0x323e1e, camo: [0x2a3a1a, 0x6a7a3a, 0x3a2a1a], tread: 0x22281a, wheel: 0x3a3c26, marking: RED },
    troops:   TROOPS.jungle,
    enemyJet: { body: 0x4a5a3a, dark: 0x323e26, camo: [0x2a3a1a, 0x6a7a44], canopy: 0xb8e0a0, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'sandbag', box: 0x5a4a2e, rail: 0x4a5a2e, trim: 0x7a6a3a, light: 0xffcc33 },
    hangar:   { floor: 0x2e322a, floorLine: 0x3c4236, wall: 0x22281e, wallRib: 0x343c2c, lamp: 0xf4ecb0, drift: 0x2a3a1a, outside: 0x2e4a1e, outsideDetail: 0x163a1c, local: HANGAR_LOCAL.jungle },
    pylon:    { kind: 'watchtower', body: 0x5a4a32, beacon: 0xffcc33, detail: 0x3a2a1a },
    atmos:    { clouds: { color: 0xf0f4e8, shade: 0xc8d4b8, alpha: 0.55 }, weather: 'rain', weatherColor: 0xd8ecd0, landmark: 'temple', beacon: 0xffd860 },
  },
  ruins: {
    sky:  { top: 0x2a2430, bottom: 0xc87a5a, stars: 0xffd8c0, starAlpha: 0.25, horizonGlow: 0xe89060 },
    body: { kind: 'sun', color: 0xffc890, glow: 0xff9a60, x: 330, y: 300, r: 40 },
    far:  { style: 'skyline', color: 0x4a3a44, cap: 0xffc070 },
    mid:  { style: 'skyline', color: 0x342a32, cap: 0xffb060 },
    hills: 0x3a3236,
    pools:  { kind: 'lake', color: 0x3a3a44, shine: 0xc89070, chance: 0.3 },
    forest: { kind: 'ruins', floor: 0x2a2428, dark: 0x1e1a1e, light: 0x3e363a, accent: 0x8a5a3a },
    fog: { color: 0x8a7a7a, alpha: 0.12 },
    ground:   { fill: 0x4a4446, band: 0x3c3638, surface: 0x6a6262, decor: 'stones', decorColor: 0x5a5254 },
    building: { kind: 'block', variants: ['block', 'house', 'quonset'], wall: 0x6a6262, edge: 0x8a8080, roof: 0x4a4446, window: 0x2a2228, windowAlpha: 0.9, lamp: 0xffb060, person: 0x1e1a1e, smoke: 0x6a6266 },
    vehicle:  { kind: 'tank', hull: 0x5a5a56, dark: 0x3a3a38, camo: [0x4a4a46, 0x7a7a74, 0x2e2e2c], tread: 0x22221e, wheel: 0x3a3a36, marking: RED },
    troops:   TROOPS.ruins,
    enemyJet: { body: 0x5a5e66, dark: 0x3a3e46, camo: [0x4a4e56, 0x7a7e86], canopy: 0xe8b080, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'bunker', box: 0x4a4446, rail: 0x5a5a56, trim: 0x8a8080, light: 0xff5522 },
    hangar:   { floor: 0x34322f, floorLine: 0x44413e, wall: 0x262224, wallRib: 0x363034, lamp: 0xffe0b8, drift: 0x5a5254, outside: 0x4a4446, outsideDetail: 0x2a2428, local: HANGAR_LOCAL.ruins },
    pylon:    { kind: 'mast', body: 0x4a4446, beacon: 0xff5522, detail: 0x2a2428 },
    atmos:    { clouds: { color: 0x6a5056, shade: 0x3a2e34, alpha: 0.6 }, weather: 'ash', weatherColor: 0xb8aaa8, landmark: 'crane', beacon: 0xff3a2a },
  },
  volcano: {
    sky:  { top: 0x120606, bottom: 0x6a2418, stars: 0xffb080, starAlpha: 0.3, horizonGlow: 0xff5a20 },
    body: { kind: 'sun', color: 0xff8a50, glow: 0xff5020, x: 1080, y: 160, r: 30 },
    far:  { style: 'peaks', color: 0x2a1614, cap: 0xff6a20 },
    mid:  { style: 'peaks', color: 0x1e1210, cap: null },
    hills: 0x2a1c18,
    pools:  { kind: 'lava', color: 0xff5a14, shine: 0xffd040, chance: 0.75 },
    forest: { kind: 'charred', floor: 0x1e1614, dark: 0x0e0a0a, light: 0x2a201c, accent: 0xff7a20 },
    fog: { color: 0xff6a30, alpha: 0.08 },
    ground:   { fill: 0x2e2422, band: 0x241c1a, surface: 0x4a3a34, decor: 'stones', decorColor: 0x5a2a1a },
    building: { kind: 'adobe', variants: ['block', 'adobe', 'house'], wall: 0x4a403c, edge: 0x6a5a54, roof: 0x2e2624, window: 0xff9a40, windowAlpha: 0.85, lamp: 0xff9a40, person: 0x1a1210, smoke: 0x5a4a46 },
    vehicle:  { kind: 'tank', hull: 0x4a3e38, dark: 0x2e2622, camo: [0x3a2e2a, 0x6a5a52], tread: 0x1e1816, wheel: 0x3a302c, marking: RED },
    troops:   TROOPS.volcano,
    enemyJet: { body: 0x4a4040, dark: 0x2e2626, camo: [0x3a2e2e, 0x6a5656], canopy: 0xff9a60, marking: RED, markingCore: 0xffffff },
    sam:      { kind: 'bunker', box: 0x3a302c, rail: 0x4a403c, trim: 0x6a5a54, light: 0xff9a20 },
    hangar:   { floor: 0x2e2826, floorLine: 0x3e3634, wall: 0x1e1816, wallRib: 0x2e2624, lamp: 0xffd0a0, drift: 0x3a2e2a, outside: 0x2e2422, outsideDetail: 0x1e1614, local: HANGAR_LOCAL.volcano },
    pylon:    { kind: 'derrick', body: 0x3a302c, beacon: 0xff9a20, detail: 0x1e1614 },
    atmos:    { clouds: { color: 0x3a2624, shade: 0x1e1210, alpha: 0.7 }, weather: 'embers', weatherColor: 0xffa040, landmark: 'volcano', beacon: 0xff6a20 },
  },
};

function mixC(a: number, b: number, t: number): number {
  const ch = (sh: number): number => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh;
  return ch(16) | ch(8) | ch(0);
}

/** t54/t55: a base level dressed for a season (Halloween: dusk-purple sky, a huge orange moon, bats
 *  and jack-o-lantern windows; Christmas: snowfall and warm windows). Used for the seasonal levels. */
function seasonal(b: Biome, s: Season): Biome {
  if (s === 'halloween') return {
    ...b,
    sky: { top: mixC(b.sky.top, 0x1a0828, 0.65), bottom: mixC(b.sky.bottom, 0x7a3418, 0.55), stars: 0xffd8a0, starAlpha: Math.max(0.45, b.sky.starAlpha), horizonGlow: 0xff7a20 },
    body: { kind: 'moon', color: 0xffb860, glow: 0xff8a30, x: b.body.x, y: Math.max(130, b.body.y), r: 54 },
    far: { ...b.far, color: mixC(b.far.color, 0x2a1438, 0.45) },
    mid: { ...b.mid, color: mixC(b.mid.color, 0x1e0e28, 0.45) },
    fog: { color: 0x9a5ab8, alpha: 0.12 },
    building: { ...b.building, window: 0xff9a30, windowAlpha: 0.9, lamp: 0xff9a30 },
    atmos: { ...b.atmos, clouds: b.atmos.clouds ? { color: 0x3a2448, shade: 0x1e1028, alpha: 0.6 } : null, weather: 'bats', weatherColor: 0x140a14, beacon: 0xff8a20 },
  };
  return {
    ...b,
    building: { ...b.building, window: 0xffd080, windowAlpha: 0.95, lamp: 0xffd080 },
    atmos: { ...b.atmos, weather: 'snow', weatherColor: 0xffffff, landmark: 'chapel' },
  };
}

/** t55: Haunted Hollow = the bayou at Halloween; Frost Village = White Out at Christmas. */
const SEASONAL: Record<'halloween' | 'christmas', Biome> = {
  halloween: seasonal({ ...BIOMES.swamp, troops: TROOPS.halloween, hangar: { ...BIOMES.swamp.hangar, local: HANGAR_LOCAL.halloween },
    building: { ...BIOMES.swamp.building, variants: ['cabin', 'house', 'thatch'] } }, 'halloween'),
  christmas: seasonal({ ...BIOMES.snow, troops: TROOPS.christmas, hangar: { ...BIOMES.snow.hangar, local: HANGAR_LOCAL.christmas },
    building: { ...BIOMES.snow.building, kind: 'chalet', variants: ['house', 'logcabin', 'house'], roof: 0xf4f8fc },
    // t73: Frost Village's own models (White Out keeps its tank, turbine, pines and radar).
    vehicle: { kind: 'snowcat', hull: 0xc8302a, dark: 0x3a2a2a, camo: [], tread: 0x2a2a30, wheel: 0x5a5a64, marking: 0xf4f8fc },
    pylon: { ...BIOMES.snow.pylon, kind: 'xmastree' },
    forest: { ...BIOMES.snow.forest, kind: 'xmaspine' },
  }, 'christmas'),
};

export function getBiome(level: LevelId): Biome {
  if (level === 'halloween' || level === 'christmas') return SEASONAL[level];
  return BIOMES[level] ?? BIOMES.coldfront;
}
