// Ground-assault buildings (t25, styles t27): walk-in houses and bases, one style per biome, with
// interiors taken over by the military. Two layers: the back (inside, drawn behind soldiers) and
// the front (outer wall that fades while the player is inside, plus the roof, always drawn).
//
// Styles come from the biome's building kind:
//   block    — Cold Front: concrete barracks with a flat roof, vents and camo netting
//   cabin    — Black Bayou: plank shack on short stilts with a rusty tin roof and a porch
//   adobe    — Red Dunes: two-story rounded sand-brick house with domed roofs and stairs inside
//   logcabin — White Out: log cabin, steep snowy roof, chimney
//   dome     — Far Side: moon base module, panelled hull, glass dome, airlock doors, dish
// t33 one-story shapes, mixed in so every building in a level looks different:
//   quonset  — half-round corrugated military hut (olive, sand or metal by biome)
//   house    — small wooden house with siding, a pitched shingle roof, chimney and porch
//   mudhut   — round mud-brick dome hut with beam ends poking out and a smoke hole
//   thatch   — round hut on a low wall under a big conical straw roof
//   pod      — rounded moon habitat pod with a ring of portholes and a beacon
import type Phaser from 'phaser';
import type { BuildingKind } from '../theme/biomes';
import type { GunId } from '../../state/armory';
import { drawGun } from './Guns';
import { Xform } from './shapes';
import { pts } from '../effects/points';
import { BUILDINGS } from '../../state/tuning';

export type PropKind =
  | 'table' | 'chair' | 'console' | 'locker' | 'rack'
  | 'ammo' | 'map' | 'radio' | 'cot' | 'pots' | 'rug' | 'banner' | 'jerry';

export interface Prop {
  kind: PropKind; x: number; /** Floor the prop stands on (screen y). */ y: number;
  /** t39: knocked over by a falling body: angle (0 upright … π/2 on its side), speed, which way. */
  tip?: { a: number; v: number; dir: 1 | -1; rest: boolean };
}

/** Half-widths of props, for the corner they pivot on when they tip. */
const PROP_HALF: Partial<Record<PropKind, number>> = { table: 38, chair: 14, ammo: 40, jerry: 25, pots: 30, rack: 20, radio: 22, locker: 24, cot: 52 };

/** Props a falling body can knock over (wall hangings, rugs and heavy consoles stay put). */
export const TIPPABLE: ReadonlySet<PropKind> = new Set<PropKind>(['table', 'chair', 'ammo', 'jerry', 'pots', 'rack', 'radio', 'locker', 'cot']);

/** Second floor (Red Dunes): a slab you can stand on, reached by the stairs. */
export interface Upper { x: number; w: number; top: number; bottom: number }
export interface Stairs { x0: number; x1: number; y0: number; y1: number }

export interface GBuilding {
  style: BuildingKind;
  x: number; w: number; top: number; floor: number;
  /** 0 outside … 1 inside: how far the front wall has faded. */
  fade: number;
  seed: number;
  props: Prop[];
  upper: Upper | null;
  stairs: Stairs | null;
  /** t44: seconds each door stays shown open after someone goes through it. */
  doorOpen?: number[];
  /** t45: outline of a two-story building: a tall part beside a lower roof terrace ('setback'),
   *  or a top floor under sloped roofs ('mansard'). Flat / missing = a plain block. */
  shape?: 'flat' | 'setback' | 'mansard';
  /** t45 setback: world x where the tall part ends and the terrace starts. */
  split?: number;
}

/** t44: door width, px. */
export const DOOR_W = 66;

/** t44: world x of the left edge of each front door (the only way in or out). */
export function doorXs(b: GBuilding): number[] {
  const din = curveOf(b.style) > 0 ? (b.style === 'mudhut' ? 70 : 46) : 22;
  return [b.x + din, b.x + b.w - din - DOOR_W];
}

export interface BuildingPalette {
  wall: number; edge: number; roof: number; window: number; windowAlpha: number; lamp: number;
}

/** Fixed colours used inside every building. */
const IN = {
  doorDark: 0x0e1114, lamp: 0xffe08a, metal: 0x1e2226, olive: 0x4a5634, oliveDark: 0x343e24,
  stencil: 0xd8d0a0, paper: 0xe8e2d0, pinRed: 0xe0302a, pinBlue: 0x3a8fe0, sand: 0xb8a070,
  sandDark: 0x8a7a56, banner: 0x8a1e1a, bannerMark: 0xe8c040, screen: 0x46e08a, cloth: 0x5a6a48,
  console: 0x2c3238, consoleLight: 0x4a5560, glass: 0x9adcf0, rust: 0x8a4a2a,
} as const;

/** Colour scaled toward black (f < 1) or brighter (f > 1). */
export function shade(c: number, f: number): number {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (ch((c >> 16) & 255) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255);
}

function h01(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/** Height of each style's walls above the floor (the Red Dunes house has two floors). */
export function styleHeight(style: BuildingKind): number {
  switch (style) {
    case 'adobe': return 310;
    case 'logcabin': return 230;
    case 'dome': return 240;
    case 'quonset': return 215;
    case 'mudhut': return 225;
    case 'pod': return 205;
    case 'house': return 200;
    case 'thatch': return 185;
    default: return 250;
  }
}

/** Rounded shells (t33): superellipse exponent of the outline, or 0 for straight walls. */
function curveOf(style: BuildingKind): number {
  return style === 'quonset' ? 4.2 : style === 'mudhut' ? 2.6 : style === 'pod' ? 3.2 : 0;
}

/** Ceiling height (screen y) at world x for this building's shell. */
export function ceilAt(b: GBuilding, wx: number): number {
  const p = curveOf(b.style);
  if (!p) {
    // t45: two-story outlines.
    if (!b.upper || !b.shape || b.shape === 'flat') return b.top;
    const low = b.upper.top;
    if (b.shape === 'setback') return wx > (b.split ?? b.x + b.w) ? low : b.top;
    const m = mansardInset(b), d = Math.min(wx - b.x, b.x + b.w - wx);
    return low - (low - b.top) * Math.max(0, Math.min(1, d / m));
  }
  const u = Math.min(1, Math.abs((wx - (b.x + b.w / 2)) / (b.w / 2)));
  return b.floor - (b.floor - b.top) * Math.pow(Math.max(0, 1 - Math.pow(u, p)), 1 / p);
}

/** t45: how far in the mansard roof slopes reach. */
export function mansardInset(b: GBuilding): number { return Math.round(b.w * 0.2); }

/**
 * t45: a stand-in for the Graphics object that keeps drawing inside the building's outline
 * (`ceilAt`), so the style code written for plain blocks also draws setbacks and mansards:
 * rectangles are cut into strips that stop at the outline, lines are trimmed, and other shapes
 * are only drawn when they're wholly inside. Plain buildings get the real Graphics back.
 */
function shaped(g: Phaser.GameObjects.Graphics, b: GBuilding, x: number): Phaser.GameObjects.Graphics {
  if (!b.upper || !b.shape || b.shape === 'flat' || curveOf(b.style) > 0) return g;
  const ceil = (sx: number) => ceilAt(b, sx - x + b.x);
  const maxCeil = (x0: number, x1: number) => {
    let m = -Infinity;
    for (let sx = x0; sx <= x1; sx += 4) m = Math.max(m, ceil(sx));
    return Math.max(m, ceil(x1));
  };
  const splitS = b.shape === 'setback' && b.split !== undefined ? b.split - b.x + x : null;
  const inside = (x0: number, y0: number, x1: number) => y0 >= maxCeil(x0, x1) - 0.5;
  const handlers: Record<string, (...a: number[]) => unknown> = {
    fillRect: (rx, ry, rw, rh) => {
      const step = 12;
      let sx = rx;
      while (sx < rx + rw) {
        let ex = Math.min(rx + rw, Math.floor(sx / step) * step + step);
        if (splitS !== null && sx < splitS && ex > splitS) ex = splitS;
        const t = Math.max(ry, maxCeil(sx, ex - 0.01));
        if (t < ry + rh) g.fillRect(sx, t, ex - sx, ry + rh - t);
        sx = ex;
      }
      return g;
    },
    lineBetween: (x1, y1, x2, y2) => {
      if (Math.abs(y1 - y2) < 1) {
        let a = Math.min(x1, x2), c = Math.max(x1, x2);
        while (a < c && ceil(a) > y1) a += 2;
        while (c > a && ceil(c) > y1) c -= 2;
        if (c > a) g.lineBetween(a, y1, c, y2);
      } else if (Math.abs(x1 - x2) < 1) {
        const t = Math.max(Math.min(y1, y2), ceil(x1));
        if (t < Math.max(y1, y2)) g.lineBetween(x1, t, x2, Math.max(y1, y2));
      } else if (inside(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2))) g.lineBetween(x1, y1, x2, y2);
      return g;
    },
  };
  const boxed = (fn: string, bbox: (a: number[]) => [number, number, number]) => (...a: number[]) => {
    const [x0, y0, x1] = bbox(a);
    if (inside(x0, y0, x1)) (g as unknown as Record<string, (...v: unknown[]) => unknown>)[fn](...a);
    return g;
  };
  // A rounded wall that crosses the outline is drawn as clipped strips (its corners go square).
  handlers.fillRoundedRect = (...a: number[]) => {
    if (inside(a[0], a[1], a[0] + a[2])) g.fillRoundedRect(a[0], a[1], a[2], a[3], a[4] as unknown as number);
    else handlers.fillRect(a[0], a[1], a[2], a[3]);
    return g;
  };
  handlers.strokeRect = boxed('strokeRect', a => [a[0], a[1], a[0] + a[2]]);
  handlers.fillEllipse = boxed('fillEllipse', a => [a[0] - a[2] / 2, a[1] - a[3] / 2, a[0] + a[2] / 2]);
  handlers.fillCircle = boxed('fillCircle', a => [a[0] - a[2], a[1] - a[2], a[0] + a[2]]);
  handlers.strokeCircle = boxed('strokeCircle', a => [a[0] - a[2], a[1] - a[2], a[0] + a[2]]);
  handlers.fillTriangle = boxed('fillTriangle', a => [Math.min(a[0], a[2], a[4]), Math.min(a[1], a[3], a[5]), Math.max(a[0], a[2], a[4])]);
  return new Proxy(g, {
    get(target, prop, recv) {
      if (typeof prop === 'string' && prop in handlers) return handlers[prop];
      const v = Reflect.get(target, prop, recv);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  });
}

/** Outline of a rounded shell in screen space (inset px from the edge). */
function shellPts(b: GBuilding, x: number, inset: number): { x: number; y: number }[] {
  const p = curveOf(b.style), H = b.floor - b.top - inset, hw = b.w / 2 - inset, cxm = x + b.w / 2;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * (i / 40);
    const c = Math.cos(a), sn = Math.sin(a);
    const ux = Math.sign(c) * Math.pow(Math.abs(c), 2 / p), uy = Math.pow(sn, 2 / p);
    out.push({ x: cxm + ux * hw, y: b.floor - uy * H });
  }
  return out;
}

/** Biome-flavoured materials for the t33 huts (from the level's main building kind). */
function hutColors(st: BuildingKind, pal: BuildingPalette & { kind?: BuildingKind }): { body: number; trim: number; roof: number } {
  const k0 = pal.kind ?? 'block', k = k0 === 'chalet' ? 'logcabin' : k0; // t73: chalet = log cabin palette
  if (st === 'quonset') {
    if (k === 'adobe') return { body: 0xb89a6a, trim: 0x8a7048, roof: 0xc8aa78 };
    if (k === 'dome') return { body: 0xaab0ba, trim: 0x6e747e, roof: 0xd0d4dc };
    if (k === 'logcabin') return { body: 0x5e6a50, trim: 0x3e4834, roof: 0xf0f4f8 };
    return { body: 0x4e5a3c, trim: 0x343e26, roof: 0x5e6a48 };
  }
  if (st === 'house') {
    if (k === 'logcabin') return { body: 0x8e3a2c, trim: 0xf0ece4, roof: 0xf4f8fc };   // Nordic red, snow on the roof
    if (k === 'cabin') return { body: 0x6a7a62, trim: 0xc8c4a8, roof: 0x4a4038 };      // faded green bayou house
    return { body: 0x7a6248, trim: 0xd8d0bc, roof: 0x3e3a40 };                         // brown siding, slate roof
  }
  if (st === 'mudhut') return { body: 0xb88a5c, trim: 0x8a6440, roof: 0x6a4a30 };
  if (st === 'thatch') return { body: 0x7a5a3a, trim: 0x5a4028, roof: 0xb8964e };
  return { body: 0xd6dae2, trim: 0x8a8f99, roof: 0xe8ecf2 };                            // pod
}

/** Second floor height above the ground floor, and slab thickness. */
export const STORY_H = 160;
export const SLAB_T = 14;

// ── Back layer: inside ──────────────────────────────────────────────────────

export function drawBuildingBack(
  g: Phaser.GameObjects.Graphics, b: GBuilding, cx: number, time: number, pal: BuildingPalette,
  rackGun: (x: number) => GunId | null, gunTint: { body: number; accent: number },
): void {
  const x = b.x - cx, w = b.w, top = b.top, fl = b.floor, st = b.style;
  g = shaped(g, b, x); // t45: inside follows the building's outline
  // Back wall by style.
  const hc = hutColors(st, pal);
  const curved = curveOf(st) > 0;
  const wallCol = st === 'quonset' || st === 'house' || st === 'mudhut' || st === 'thatch' || st === 'pod' ? hc.body : pal.wall;
  const back = shade(wallCol, st === 'dome' || st === 'pod' ? 0.55 : 0.45);
  g.fillStyle(back, 1);
  if (curved) g.fillPoints(pts(shellPts(b, x, 0)), true); else g.fillRect(x, top, w, fl - top);
  if (curved) {
    // Inside a rounded shell: ribs follow the curve.
    g.lineStyle(3, shade(wallCol, 0.32), 1);
    for (const f of [0.25, 0.5, 0.75]) {
      const ring = shellPts(b, x, 0).map(q => ({ x: q.x, y: fl - (fl - q.y) * f }));
      g.strokePoints(pts(ring), false);
    }
    for (let px = x + 70; px < x + w - 60; px += 90) g.lineBetween(px, ceilAt(b, px - x + b.x) + 4, px, fl);
  } else if (st === 'house' || st === 'thatch') {
    g.lineStyle(2, shade(wallCol, 0.3), 1);
    for (let py = top + 14; py < fl; py += 14) g.lineBetween(x, py, x + w, py);
  } else if (st === 'adobe') {
    // Rounded plaster with niches and arches.
    g.fillStyle(shade(pal.wall, 0.38), 1);
    for (let nx = x + 70; nx < x + w - 60; nx += 150) {
      g.fillRoundedRect(nx, fl - 110, 44, 60, { tl: 22, tr: 22, bl: 0, br: 0 });
      if (b.upper) g.fillRoundedRect(nx + 40, b.upper.top - 110, 44, 60, { tl: 22, tr: 22, bl: 0, br: 0 });
    }
  } else if (st === 'cabin' || st === 'logcabin') {
    g.lineStyle(2, shade(pal.wall, 0.3), 1);
    for (let py = top + 16; py < fl; py += st === 'logcabin' ? 22 : 16) g.lineBetween(x, py, x + w, py);
  } else if (st === 'dome') {
    g.lineStyle(2, shade(pal.wall, 0.4), 1);
    for (let px = x + 60; px < x + w; px += 80) g.lineBetween(px, top + 10, px, fl);
    g.lineBetween(x, top + 60, x + w, top + 60);
  } else {
    g.lineStyle(2, shade(pal.wall, 0.33), 1);
    for (let py = top + 24; py < fl; py += 24) g.lineBetween(x, py, x + w, py);
    for (let py = top + 24, r = 0; py < fl; py += 24, r++) for (let px = x + (r % 2 ? 30 : 0); px < x + w; px += 60) g.lineBetween(px, py, px, py + 24);
  }
  // Boarded / sandbagged back windows: the place is a fighting position now.
  const winY = (floorY: number) => floorY - 120;
  const floors = b.upper ? [fl, b.upper.top] : [fl];
  for (const fy of floors) {
    for (let wx = x + 150; wx < x + w - 140; wx += 210) {
      const sy = winY(fy);
      if (curved && ceilAt(b, wx - x + b.x) > sy - 8) continue;
      g.fillStyle(shade(pal.wall, 0.25), 1);
      if (st === 'adobe' || st === 'dome') g.fillRoundedRect(wx, sy, 70, 52, { tl: 26, tr: 26, bl: 0, br: 0 }); else g.fillRect(wx, sy, 70, 52);
      g.fillStyle(shade(0x1a2a3a, 1), 0.9); g.fillRect(wx + 6, sy + 12, 58, 18); // night outside
      for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
        const bx = wx + 4 + i * 22 + (r ? 11 : 0);
        if (bx + 22 > wx + 70) continue;
        g.fillStyle(IN.sandDark, 1); g.fillRoundedRect(bx, sy + 30 + r * -9 + 9, 22, 12, 5);
        g.fillStyle(IN.sand, 1); g.fillRoundedRect(bx + 1, sy + 31 + r * -9 + 9, 20, 9, 4);
      }
    }
  }
  // Ceiling lamps (and a beam) on each floor.
  const ceilings = b.upper ? [{ c: b.upper.bottom, f: fl }, { c: top, f: b.upper.top }] : [{ c: top, f: fl }];
  // t44: the doors seen from inside: daylight in the frame, so you can find the way out.
  for (const [di, dwx] of doorXs(b).entries()) {
    const dx = dwx - b.x + x, open = (b.doorOpen?.[di] ?? 0) > 0;
    g.fillStyle(shade(wallCol, 0.3), 1); g.fillRect(dx - 6, fl - BUILDINGS.doorH - 6, DOOR_W + 12, BUILDINGS.doorH + 6);
    g.fillStyle(open ? 0xfff2c8 : 0xcfe0ea, open ? 0.95 : 0.55); g.fillRect(dx, fl - BUILDINGS.doorH, DOOR_W, BUILDINGS.doorH);
    g.fillStyle(0xffffff, 0.12); g.fillRect(dx - 20, fl - 4, DOOR_W + 40, 6);
    g.fillStyle(0x2a1c10, 0.8); g.fillRect(dx + DOOR_W / 2 - 14, fl - BUILDINGS.doorH - 22, 28, 12);  // EXIT plate
    g.fillStyle(0x7dff9a, 0.9); g.fillRect(dx + DOOR_W / 2 - 11, fl - BUILDINGS.doorH - 20, 22, 8);
  }
  for (const { c: c0, f } of ceilings) {
    if (!curved) { g.fillStyle(shade(wallCol, 0.25), 1); g.fillRect(x, c0, w, 10); }
    for (let lx = x + 90; lx < x + w - 40; lx += 190) {
      const c = curved ? ceilAt(b, lx - x + b.x) - 6 : c0;
      if (curved && f - c < 170) continue;
      const flick = 0.85 + 0.15 * Math.sin(time * 0.004 + lx);
      const lampCol = st === 'dome' ? pal.lamp : IN.lamp;
      g.fillStyle(lampCol, 0.07 * flick); g.fillTriangle(lx, c + 14, lx - 90, f, lx + 90, f);
      g.lineStyle(2, IN.metal, 1); g.lineBetween(lx, c + 10, lx, c + 16);
      g.fillStyle(lampCol, flick); g.fillRect(lx - 11, c + 15, 22, 5);
    }
  }
  // Floors.
  g.fillStyle(st === 'adobe' ? shade(pal.wall, 0.7) : st === 'dome' ? 0x5a5e66 : st === 'block' ? 0x5e6266 : shade(pal.wall, 0.6), 1);
  g.fillRect(x, fl - 2, w, 10);
  if (b.upper) {
    const u = b.upper, ux = u.x - cx;
    g.fillStyle(shade(pal.wall, 0.62), 1); g.fillRect(ux, u.top, u.w, SLAB_T);
    g.fillStyle(shade(pal.wall, 0.4), 1); g.fillRect(ux, u.top + SLAB_T - 4, u.w, 4);
    // Wooden posts under the slab.
    g.fillStyle(shade(pal.roof, 0.6), 1);
    for (let px = ux + 40; px < ux + u.w - 10; px += 170) g.fillRect(px, u.bottom, 10, fl - u.bottom);
  }
  if (b.stairs) {
    const s = b.stairs, n = 9;
    const sx0 = s.x0 - cx, sx1 = s.x1 - cx;
    // Stringer and steps.
    g.lineStyle(6, shade(pal.roof, 0.55), 1); g.lineBetween(sx0, s.y0 + 6, sx1, s.y1 + 6);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const ax = sx0 + (sx1 - sx0) * t0, bx = sx0 + (sx1 - sx0) * t1, y = s.y0 + (s.y1 - s.y0) * t1;
      g.fillStyle(shade(pal.roof, 0.85), 1); g.fillRect(ax, y, bx - ax + 1, 6);
      g.fillStyle(shade(pal.roof, 0.55), 1); g.fillRect(ax, y + 6, bx - ax + 1, s.y0 - y > 6 ? 3 : 0);
    }
    g.lineStyle(3, IN.metal, 1); g.lineBetween(sx0 + 6, s.y0 - 44, sx1 + 6, s.y1 - 44); // handrail
    g.lineBetween(sx0 + 6, s.y0 - 44, sx0 + 6, s.y0);
  }
  for (const p of b.props) {
    if (p.tip && p.tip.a > 0.001) {
      // Tipping over: rotate about the bottom corner it falls toward.
      const half = PROP_HALF[p.kind] ?? 24, px = p.x - cx + p.tip.dir * half;
      g.save(); g.translateCanvas(px, p.y); g.rotateCanvas(p.tip.a * p.tip.dir); g.translateCanvas(-px, -p.y);
      drawProp(g, p, cx, time, pal, b.style, rackGun, gunTint);
      g.restore();
    } else drawProp(g, p, cx, time, pal, b.style, rackGun, gunTint);
  }
}

function drawProp(
  g: Phaser.GameObjects.Graphics, p: Prop, cx: number, time: number, pal: BuildingPalette, st: BuildingKind,
  rackGun: (x: number) => GunId | null, gunTint: { body: number; accent: number },
): void {
  const px = p.x - cx, fl = p.y;
  const wood = shade(pal.roof, st === 'dome' ? 0.6 : 0.8);
  switch (p.kind) {
    case 'table':
      g.fillStyle(st === 'dome' ? 0x8a8f99 : wood, 1); g.fillRect(px - 38, fl - 42, 76, 7);
      g.fillStyle(shade(st === 'dome' ? 0x8a8f99 : wood, 0.6), 1); g.fillRect(px - 32, fl - 35, 5, 35); g.fillRect(px + 27, fl - 35, 5, 35);
      g.fillStyle(IN.paper, 1); g.fillRect(px - 16, fl - 45, 14, 3);                 // map sheet
      g.fillStyle(IN.olive, 1); g.fillRect(px + 6, fl - 50, 12, 8);                  // ammo tin
      g.fillStyle(IN.paper, 1); g.fillRect(px + 22, fl - 47, 6, 5);                  // mug
      break;
    case 'chair':
      g.fillStyle(shade(wood, 0.7), 1); g.fillRect(px - 14, fl - 28, 28, 5);
      g.fillRect(px - 12, fl - 23, 4, 23); g.fillRect(px + 8, fl - 23, 4, 23);
      break;
    case 'console':
      g.fillStyle(IN.console, 1); g.fillRect(px - 26, fl - 74, 52, 74);
      g.fillStyle(IN.consoleLight, 1); g.fillRect(px - 28, fl - 78, 56, 6);
      g.fillStyle(IN.screen, 0.55 + 0.25 * Math.sin(time * 0.006 + px)); g.fillRect(px - 18, fl - 66, 36, 20);
      g.fillStyle(IN.pinRed, 1); g.fillRect(px - 16, fl - 38, 6, 4); g.fillStyle(IN.bannerMark, 1); g.fillRect(px - 4, fl - 38, 6, 4);
      break;
    case 'locker':
      g.fillStyle(0x5a6470, 1); g.fillRect(px - 24, fl - 116, 48, 116);
      g.lineStyle(2, 0x3a424a, 1); g.lineBetween(px, fl - 114, px, fl - 2);
      g.fillStyle(0x3a424a, 1); for (let k = 0; k < 3; k++) { g.fillRect(px - 18, fl - 104 + k * 6, 12, 2); g.fillRect(px + 6, fl - 104 + k * 6, 12, 2); }
      break;
    case 'rack': {
      g.fillStyle(wood, 1); g.fillRect(px - 20, fl - 100, 4, 100); g.fillRect(px + 16, fl - 100, 4, 100);
      g.fillRect(px - 20, fl - 62, 40, 4); g.fillRect(px - 20, fl - 14, 40, 4);
      const gun = rackGun(p.x);
      if (gun) drawGun(new Xform(g, px - 4, fl - 16, -Math.PI / 2, 1, 3.7), gun, time, gunTint);
      g.fillStyle(IN.metal, 1); g.fillRect(px - 20, fl - 104, 40, 4);
      break;
    }
    case 'ammo':
      // Stacked olive ammo crates with stencils.
      for (const [ox, oy, cw, ch] of [[-40, 0, 44, 26], [6, 0, 40, 26], [-22, 26, 44, 24]] as const) {
        const bx = px + ox, by = fl - oy - ch;
        g.fillStyle(IN.oliveDark, 1); g.fillRect(bx, by, cw, ch);
        g.fillStyle(IN.olive, 1); g.fillRect(bx + 2, by + 2, cw - 4, ch - 4);
        g.fillStyle(IN.stencil, 0.8); g.fillRect(bx + 8, by + ch / 2 - 2, cw - 16, 3);
        g.fillStyle(IN.metal, 1); g.fillRect(bx + cw / 2 - 4, by, 8, 3);
      }
      break;
    case 'map':
      // Battle map pinned to the wall.
      g.fillStyle(shade(wood, 0.7), 1); g.fillRect(px - 46, fl - 150, 92, 64);
      g.fillStyle(IN.paper, 1); g.fillRect(px - 42, fl - 146, 84, 56);
      g.lineStyle(2, 0x8aa070, 1); g.lineBetween(px - 40, fl - 120, px - 10, fl - 130); g.lineBetween(px - 10, fl - 130, px + 30, fl - 112);
      g.lineStyle(2, 0x6a9ac0, 1); g.lineBetween(px - 30, fl - 98, px + 40, fl - 104);
      for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? IN.pinBlue : IN.pinRed, 1); g.fillCircle(px - 30 + i * 15, fl - 130 + (i * 37 % 26), 3); }
      g.lineStyle(2, IN.pinRed, 0.9); g.lineBetween(px - 30, fl - 130, px + 15, fl - 115);
      break;
    case 'radio': {
      // Field radio on a crate, antenna, blinking light.
      g.fillStyle(IN.oliveDark, 1); g.fillRect(px - 22, fl - 30, 44, 30);
      g.fillStyle(IN.olive, 1); g.fillRect(px - 20, fl - 28, 40, 26);
      g.fillStyle(0x2a3020, 1); g.fillRect(px - 18, fl - 62, 36, 32);
      g.fillStyle(0x4a5440, 1); g.fillRect(px - 15, fl - 58, 18, 10);
      g.fillStyle(Math.sin(time * 0.01 + px) > 0 ? IN.pinRed : 0x4a1410, 1); g.fillCircle(px + 10, fl - 53, 3);
      g.fillStyle(IN.metal, 1); g.fillCircle(px + 6, fl - 40, 4); g.fillCircle(px - 8, fl - 40, 4);
      g.lineStyle(2, IN.metal, 1); g.lineBetween(px + 14, fl - 62, px + 26, fl - 130);
      g.lineStyle(2, IN.metal, 0.8); g.lineBetween(px - 10, fl - 34, px - 34, fl - 2); // handset cord
      break;
    }
    case 'cot':
      g.fillStyle(IN.metal, 1); g.fillRect(px - 50, fl - 24, 4, 24); g.fillRect(px + 46, fl - 24, 4, 24);
      g.fillStyle(IN.cloth, 1); g.fillRect(px - 52, fl - 30, 104, 8);
      g.fillStyle(shade(IN.cloth, 0.75), 1); g.fillRoundedRect(px - 50, fl - 40, 70, 12, 5);  // bedroll
      g.fillStyle(IN.paper, 0.9); g.fillRoundedRect(px + 26, fl - 38, 22, 9, 4);             // pillow
      break;
    case 'pots':
      for (const [ox, r, hgt] of [[-18, 12, 34], [4, 15, 42], [26, 10, 26]] as const) {
        g.fillStyle(shade(pal.roof, 0.95), 1); g.fillEllipse(px + ox, fl - hgt / 2, r * 2, hgt);
        g.fillStyle(shade(pal.roof, 0.7), 1); g.fillRect(px + ox - r * 0.5, fl - hgt - 3, r, 5);
      }
      break;
    case 'rug':
      g.fillStyle(0x8a2a24, 1); g.fillRect(px - 60, fl - 3, 120, 5);
      g.fillStyle(0xd8a040, 1); for (let i = -54; i < 54; i += 12) g.fillRect(px + i, fl - 3, 5, 5);
      break;
    case 'banner':
      g.fillStyle(IN.metal, 1); g.fillRect(px - 40, fl - 190, 80, 3);
      g.fillStyle(IN.banner, 1); g.fillRect(px - 34, fl - 187, 68, 74);
      g.fillStyle(IN.bannerMark, 1);
      g.fillTriangle(px, fl - 172, px - 14, fl - 140, px + 14, fl - 140);
      g.fillStyle(IN.banner, 1); g.fillCircle(px, fl - 150, 5);
      break;
    case 'jerry':
      for (const ox of [-14, 12]) {
        g.fillStyle(IN.rust, 1); g.fillRoundedRect(px + ox - 11, fl - 38, 22, 38, 3);
        g.fillStyle(shade(IN.rust, 0.7), 1); g.fillRect(px + ox - 6, fl - 42, 12, 5); g.fillRect(px + ox - 8, fl - 26, 16, 2);
      }
      break;
  }
}

// ── Front layer: outer walls and roof ───────────────────────────────────────

export function drawBuildingFront(g: Phaser.GameObjects.Graphics, b: GBuilding, cx: number, pal: BuildingPalette, fadeMax: number, doorH: number): void {
  const x = b.x - cx, w = b.w, top = b.top, fl = b.floor, st = b.style;
  const roofG = g;
  g = shaped(g, b, x); // t45: walls follow the building's outline
  const al = 1 - b.fade * fadeMax;
  const curved = curveOf(st) > 0;
  const hc = hutColors(st, pal);
  const doors = doorXs(b).map(d => d - b.x + x);
  const doorShape = (dx: number, a: number, round: boolean) => {
    g.fillStyle(shade(pal.edge, 0.85), a);
    if (round) g.fillRoundedRect(dx - 7, fl - doorH - 8, 80, doorH + 8, { tl: 36, tr: 36, bl: 0, br: 0 });
    else g.fillRect(dx - 6, fl - doorH - 6, 78, doorH + 6);
    g.fillStyle(IN.doorDark, a);
    if (round) g.fillRoundedRect(dx, fl - doorH, 66, doorH, { tl: 30, tr: 30, bl: 0, br: 0 }); else g.fillRect(dx, fl - doorH, 66, doorH);
    // t44: a real door in the frame: panels and a handle, swung open just after someone used it.
    const di = doors.indexOf(dx), open = (b.doorOpen?.[di] ?? 0) > 0;
    // t53: metal buildings get steel doors (window, ribs, push bar); the rest wooden panel doors.
    const metal = st === 'dome' || st === 'pod' || st === 'quonset' || st === 'block';
    const leaf = st === 'dome' || st === 'pod' ? 0xb8bec8 : metal ? shade(pal.wall, 0.75) : 0x6a4a30;
    if (open) {
      g.fillStyle(0x000000, 0.55 * a); g.fillRect(dx + 4, fl - doorH + (round ? 26 : 4), 58, doorH - (round ? 26 : 4));
      g.fillStyle(leaf, a); g.fillPoints(pts([{ x: dx, y: fl - doorH + 6 }, { x: dx + 16, y: fl - doorH + 14 }, { x: dx + 16, y: fl - 4 }, { x: dx, y: fl }]), true);
    } else {
      g.fillStyle(leaf, a);
      if (round) g.fillRoundedRect(dx + 3, fl - doorH + 3, 60, doorH - 3, { tl: 28, tr: 28, bl: 0, br: 0 }); else g.fillRect(dx + 3, fl - doorH + 3, 60, doorH - 3);
      if (metal) {
        const top0 = fl - doorH + (round ? 34 : 14);
        g.fillStyle(shade(leaf, 0.55), a); g.fillRoundedRect(dx + 18, top0, 30, 26, 4);
        g.fillStyle(0x9ad0e8, 0.55 * a); g.fillRoundedRect(dx + 21, top0 + 3, 24, 20, 3);
        g.fillStyle(0xffffff, 0.35 * a); g.fillRect(dx + 23, top0 + 5, 6, 14);
        g.lineStyle(2, shade(leaf, 0.7), a);
        for (let k = 0; k < 4; k++) g.lineBetween(dx + 6, top0 + 42 + k * 18, dx + 60, top0 + 42 + k * 18);
        g.fillStyle(shade(leaf, 1.25), a); g.fillRoundedRect(dx + 8, fl - doorH / 2 - 2, 46, 7, 3);
        g.fillStyle(0xffb030, a); g.fillRect(dx + 3, fl - 10, 60, 4);
      } else {
        g.lineStyle(2, shade(leaf, 0.7), a);
        g.strokeRect(dx + 11, fl - doorH + 30, 44, 38); g.strokeRect(dx + 11, fl - doorH + 80, 44, 46);
        g.fillStyle(0xd8c070, a); g.fillCircle(dx + 52, fl - doorH / 2 + 4, 3.5);
      }
    }
  };
  const windows = (floorY: number, round: boolean, a: number) => {
    for (let wx = x + 130; wx < x + w - 160; wx += 130) {
      const lit = h01(b.seed + wx - x + floorY) > 0.5, wy = floorY - 125;
      if (curved && Math.max(ceilAt(b, wx - x + b.x), ceilAt(b, wx + 50 - x + b.x)) > wy - 14) continue;
      g.fillStyle(pal.edge, a);
      if (round) g.fillRoundedRect(wx - 5, wy - 5, 60, 56, { tl: 28, tr: 28, bl: 0, br: 0 }); else g.fillRect(wx - 4, wy - 4, 58, 52);
      g.fillStyle(lit ? pal.lamp : pal.window, a * (lit ? 0.9 : pal.windowAlpha));
      if (round) g.fillRoundedRect(wx, wy, 50, 46, { tl: 24, tr: 24, bl: 0, br: 0 }); else g.fillRect(wx, wy, 50, 44);
      if (!round) { g.fillStyle(pal.edge, a); g.fillRect(wx + 23, wy, 4, 44); g.fillRect(wx, wy + 20, 50, 3); }
      // Sandbags piled under the window: the house is held by troops.
      if (h01(b.seed * 3 + wx) > 0.4) {
        for (let i = 0; i < 3; i++) {
          g.fillStyle(IN.sandDark, a); g.fillRoundedRect(wx - 6 + i * 20, wy + 44, 22, 12, 5);
          g.fillStyle(IN.sand, a); g.fillRoundedRect(wx - 5 + i * 20, wy + 45, 20, 9, 4);
        }
      }
    }
  };

  if (al > 0.01) {
    if (curved) {
      // t33 rounded shells: quonset hut, mud dome hut, moon pod.
      g.fillStyle(st === 'pod' ? hc.trim : shade(hc.body, 0.72), al); g.fillPoints(pts(shellPts(b, x, 0)), true);
      g.fillStyle(hc.body, al); g.fillPoints(pts(shellPts(b, x, 6)), true);
      if (st === 'quonset') {
        // Corrugated sheet: vertical ribs clipped to the curve, lit crown, shadowed base.
        for (let px = x + 10; px < x + w - 6; px += 12) {
          const cy = ceilAt(b, px - x + b.x) + 6;
          g.lineStyle(2, shade(hc.body, (px / 12) % 2 < 1 ? 0.82 : 1.12), al); g.lineBetween(px, cy, px, fl);
        }
        g.fillStyle(0xffffff, 0.08 * al); g.fillEllipse(x + w * 0.45, top + 40, w * 0.55, 50);
        g.fillStyle(0x000000, 0.18 * al); g.fillRect(x + 6, fl - 30, w - 12, 30);
        // Stencilled number and a sandbag row along the base.
        g.fillStyle(0xe8e0c0, 0.7 * al); g.fillRect(x + w * 0.5 - 30, top + 70, 22, 34); g.fillRect(x + w * 0.5 + 2, top + 70, 22, 34);
        g.fillStyle(hc.body, al); g.fillRect(x + w * 0.5 - 24, top + 76, 10, 22); g.fillRect(x + w * 0.5 + 8, top + 76, 10, 28);
      } else if (st === 'mudhut') {
        // Mud plaster: lighter patches, cracks, a band of darker splash near the ground.
        for (let i = 0; i < 9; i++) {
          const px = x + 60 + h01(b.seed + i) * (w - 120), py = top + 50 + h01(b.seed + i * 5) * (fl - top - 90);
          if (ceilAt(b, px - x + b.x) > py - 12) continue;
          g.fillStyle(shade(hc.body, 1.1), 0.7 * al); g.fillEllipse(px, py, 34 + 24 * h01(i * 3 + b.seed), 14);
        }
        g.fillStyle(shade(hc.body, 0.7), 0.6 * al); g.fillRect(x + 8, fl - 24, w - 16, 24);
        g.lineStyle(2, shade(hc.body, 0.6), al);
        g.lineBetween(x + w * 0.38, top + 70, x + w * 0.36, top + 120); g.lineBetween(x + w * 0.36, top + 120, x + w * 0.4, top + 150);
        g.fillStyle(0xffffff, 0.1 * al); g.fillEllipse(x + w * 0.42, top + 46, w * 0.42, 40);
      } else {
        // Moon pod: panel seams, a ring of portholes, hazard stripe at the base.
        g.lineStyle(2, shade(hc.body, 0.8), al);
        for (let px = x + 70; px < x + w - 50; px += 90) g.lineBetween(px, ceilAt(b, px - x + b.x) + 8, px, fl);
        for (let i = 0; i < Math.floor((w - 40) / 26); i++) { g.fillStyle(i % 2 ? 0xf2c218 : 0x1a1a1a, al); g.fillRect(x + 20 + i * 26, fl - 12, 26, 8); }
        for (let px = x + w * 0.3; px <= x + w * 0.72; px += w * 0.14) {
          g.fillStyle(hc.trim, al); g.fillCircle(px, top + 70, 17);
          g.fillStyle(h01(px + b.seed) > 0.4 ? pal.lamp : pal.window, al * 0.9); g.fillCircle(px, top + 70, 12);
          g.fillStyle(0xffffff, 0.5 * al); g.fillCircle(px - 4, top + 66, 3);
        }
        g.fillStyle(0xffffff, 0.14 * al); g.fillEllipse(x + w * 0.4, top + 30, w * 0.5, 34);
      }
      if (st !== 'pod') windows(fl, true, al); // the pod has its porthole ring instead
      for (const d of doors) {
        doorShape(d, al, true);
        if (st === 'pod') { g.fillStyle(0x9af0ff, al); g.fillRect(d + 26, fl - doorH - 20, 14, 5); }
      }
    } else if (st === 'house' || st === 'thatch') {
      // t33: small wooden house with siding and a porch / round hut on a low woven wall.
      g.fillStyle(shade(hc.body, 0.75), al); g.fillRect(x, top, w, fl - top);
      g.fillStyle(hc.body, al); g.fillRect(x + 5, top, w - 10, fl - top);
      g.lineStyle(2, shade(hc.body, 0.7), al);
      const step = st === 'house' ? 14 : 10;
      for (let py = top + step; py < fl; py += step) g.lineBetween(x + 5, py, x + w - 5, py);
      if (st === 'thatch') {
        for (let px = x + 18; px < x + w; px += 22) { g.lineStyle(2, shade(hc.body, 0.6), al); g.lineBetween(px, top, px + 6, fl); }
      } else {
        g.fillStyle(hc.trim, al); g.fillRect(x, top, 8, fl - top); g.fillRect(x + w - 8, top, 8, fl - top); // corner boards
      }
      g.fillStyle(0x000000, 0.16 * al); g.fillRect(x, top, w, 26);                                         // eave shadow
      windows(fl, false, al);
      if (st === 'house') {
        // Shutters beside each window.
        for (let wx = x + 130; wx < x + w - 160; wx += 130) {
          g.fillStyle(shade(hc.trim, 0.85), al); g.fillRect(wx - 16, fl - 129, 10, 52); g.fillRect(wx + 56, fl - 129, 10, 52);
        }
        g.fillStyle(shade(hc.trim, 0.7), al); g.fillRect(x - 14, fl - 10, w + 28, 10);                    // porch deck
      }
      for (const d of doors) doorShape(d, al, false);
    } else if (st === 'adobe') {
      // Two-story rounded sand-brick house: soft corners, a band between floors, arched openings.
      g.fillStyle(shade(pal.wall, 0.85), al); g.fillRoundedRect(x, top, w, fl - top, { tl: 40, tr: 40, bl: 0, br: 0 });
      g.fillStyle(pal.wall, al); g.fillRoundedRect(x + 8, top + 6, w - 16, fl - top - 6, { tl: 34, tr: 34, bl: 0, br: 0 });
      g.fillStyle(shade(pal.wall, 0.8), al); g.fillRect(x + 8, fl - STORY_H - 6, w - 16, 10);
      // Plaster patches and cracks.
      for (let i = 0; i < 7; i++) {
        const px = x + 30 + h01(b.seed + i) * (w - 60), py = top + 40 + h01(b.seed + i * 7) * (fl - top - 80);
        g.fillStyle(shade(pal.wall, 1.08), al * 0.7); g.fillEllipse(px, py, 40 + 30 * h01(i + b.seed), 18);
      }
      g.lineStyle(2, shade(pal.wall, 0.65), al);
      g.lineBetween(x + w * 0.62, top + 60, x + w * 0.6, top + 110); g.lineBetween(x + w * 0.6, top + 110, x + w * 0.64, top + 140);
      windows(fl, true, al); windows(fl - STORY_H, true, al);
      for (const d of doors) doorShape(d, al, true);
    } else if (st === 'cabin') {
      // Plank shack on short stilts with a porch rail.
      g.fillStyle(pal.wall, al); g.fillRect(x, top, w, fl - top - 14);
      g.lineStyle(2, pal.edge, al);
      for (let py = top + 14; py < fl - 14; py += 16) g.lineBetween(x, py, x + w, py);
      for (let px = x + 70; px < x + w; px += 140) g.lineBetween(px, top, px + 4, fl - 14);
      g.fillStyle(pal.edge, al); for (let px = x + 10; px < x + w; px += 90) g.fillRect(px, fl - 14, 8, 14); // stilts
      g.fillStyle(shade(pal.edge, 1.2), al); g.fillRect(x - 10, fl - 18, w + 20, 6);                          // porch boards
      windows(fl - 10, false, al);
      for (const d of doors) doorShape(d, al, false);
    } else if (st === 'logcabin') {
      g.fillStyle(pal.wall, al); g.fillRect(x, top, w, fl - top);
      for (let py = top + 4, r = 0; py < fl; py += 22, r++) {
        g.fillStyle(shade(pal.wall, r % 2 ? 0.9 : 1.08), al); g.fillRoundedRect(x - 8, py, w + 16, 20, 9);
        g.fillStyle(shade(pal.wall, 0.6), al); g.fillCircle(x - 2, py + 10, 7); g.fillCircle(x + w + 2, py + 10, 7); // log ends
      }
      windows(fl, false, al);
      for (const d of doors) doorShape(d, al, false);
    } else if (st === 'dome') {
      // Moon base module: panelled hull, round corners, airlocks, warning stripes.
      g.fillStyle(pal.edge, al); g.fillRoundedRect(x, top, w, fl - top, 30);
      g.fillStyle(pal.wall, al); g.fillRoundedRect(x + 6, top + 6, w - 12, fl - top - 6, 26);
      g.lineStyle(2, shade(pal.wall, 0.8), al);
      for (let px = x + 60; px < x + w - 30; px += 80) g.lineBetween(px, top + 8, px, fl);
      g.lineBetween(x + 6, top + 70, x + w - 6, top + 70);
      for (let i = 0; i < Math.floor(w / 26); i++) { g.fillStyle(i % 2 ? 0xf2c218 : 0x1a1a1a, al); g.fillRect(x + 8 + i * 26, fl - 12, 26, 8); }
      windows(fl, true, al);
      for (const d of doors) {
        doorShape(d, al, true);
        g.fillStyle(0x9af0ff, al); g.fillRect(d + 26, fl - doorH - 20, 14, 5);
      }
    } else {
      // Concrete barracks: block walls, a painted unit number, camo net over one side.
      g.fillStyle(pal.wall, al); g.fillRect(x, top, w, fl - top);
      g.lineStyle(2, shade(pal.wall, 0.8), al);
      for (let py = top + 26; py < fl; py += 26) g.lineBetween(x, py, x + w, py);
      for (let py = top, r = 0; py < fl; py += 26, r++) for (let px = x + (r % 2 ? 40 : 0); px < x + w; px += 80) g.lineBetween(px, py, px, py + 26);
      g.fillStyle(pal.edge, al); g.fillRect(x, top, 12, fl - top); g.fillRect(x + w - 12, top, 12, fl - top);
      windows(fl, false, al);
      for (const d of doors) doorShape(d, al, false);
      g.fillStyle(0x2c3a24, al * 0.85);
      for (let i = 0; i < 9; i++) g.fillTriangle(x + w * 0.55 + i * 26, top + 4, x + w * 0.55 + i * 26 + 30, top + 4, x + w * 0.55 + i * 26 + 14, top + 46 + (i % 3) * 10);
    }
    // t37: a solid base along the bottom of the outer wall, so feet, shadows and floor props
    // inside never peek out under it (the stilt cabin gets lattice skirting over the gap).
    const baseCol = st === 'cabin' ? shade(pal.edge, 0.8) : curved ? shade(st === 'pod' ? hc.trim : hc.body, 0.55)
      : st === 'house' || st === 'thatch' ? shade(hc.body, 0.5) : shade(pal.edge, 0.6);
    const bTop = st === 'cabin' ? fl - 16 : fl - 12;
    g.fillStyle(baseCol, al); g.fillRect(x - 3, bTop, w + 6, fl + 12 - bTop);
    g.fillStyle(0xffffff, 0.12 * al); g.fillRect(x - 3, bTop, w + 6, 2);
    if (st === 'cabin') {
      g.lineStyle(2, shade(pal.edge, 0.55), al);
      for (let px = x; px < x + w; px += 14) { g.lineBetween(px, bTop + 2, px + 12, fl + 10); g.lineBetween(px + 12, bTop + 2, px, fl + 10); }
    } else {
      g.lineStyle(1, shade(baseCol, 0.7), al);
      for (let px = x + 30; px < x + w; px += 60) g.lineBetween(px, bTop + 3, px, fl + 10);
    }
    for (const d of doors) { g.fillStyle(shade(baseCol, 1.25), al); g.fillRect(d - 6, fl - 4, 78, 8); } // door steps
  }
  // t38: second-floor windows and a floor band on the two-story versions of the other styles.
  if (al > 0.01 && b.upper && st !== 'adobe') {
    const bandCol = st === 'dome' ? pal.edge : shade(st === 'block' ? pal.wall : pal.edge, 0.75);
    g.fillStyle(bandCol, al); g.fillRect(x + 4, b.upper.top - 4, w - 8, 12);
    g.fillStyle(0xffffff, 0.1 * al); g.fillRect(x + 4, b.upper.top - 4, w - 8, 2);
    windows(b.upper.top + 10, st === 'dome', al);
  }
  drawRoof(roofG, b, x, pal);
}

function drawRoof(g: Phaser.GameObjects.Graphics, b: GBuilding, x: number, pal: BuildingPalette): void {
  const w = b.w, top = b.top, st = b.style;
  const hc = hutColors(st, pal);
  if (b.upper && b.shape === 'setback' && b.split !== undefined) {
    // t45: the tall part keeps its style's roof; the lower part is a roof terrace with a
    // parapet, railing, sandbags and some kit.
    const tw = b.split - b.x, low = b.upper.top;
    drawRoof(g, { ...b, w: tw, shape: 'flat' }, x, pal);
    const tx = x + tw, rw = w - tw;
    g.fillStyle(shade(pal.edge, 0.8), 1); g.fillRect(tx - 2, low - 14, rw + 4, 14);           // parapet
    g.fillStyle(0xffffff, 0.12); g.fillRect(tx - 2, low - 14, rw + 4, 3);
    g.lineStyle(3, shade(pal.edge, 0.55), 1);
    g.lineBetween(tx + 4, low - 40, tx + rw - 4, low - 40);                                     // railing
    for (let px = tx + 8; px < tx + rw - 4; px += 26) g.lineBetween(px, low - 40, px, low - 14);
    for (let i = 0; i < Math.min(4, Math.floor((rw - 30) / 24)); i++) {                          // sandbag nest
      g.fillStyle(IN.sandDark, 1); g.fillRoundedRect(tx + rw - 30 - i * 22, low - 28, 24, 14, 6);
      g.fillStyle(IN.sand, 1); g.fillRoundedRect(tx + rw - 29 - i * 22, low - 27, 22, 10, 5);
    }
    const k = h01(b.seed * 13);
    if (k > 0.5) {                                                                                // AC unit / generator
      g.fillStyle(0x8a9098, 1); g.fillRect(tx + 16, low - 36, 34, 22);
      g.fillStyle(0x4a5058, 1); g.fillCircle(tx + 33, low - 25, 8);
    } else {                                                                                       // canvas sun shade
      g.lineStyle(2, 0x5a4a3a, 1); g.lineBetween(tx + 30, low - 14, tx + 30, low - 58);
      g.fillStyle(0xc89a5a, 1); g.fillTriangle(tx + 4, low - 50, tx + 56, low - 50, tx + 30, low - 66);
    }
    return;
  }
  if (b.upper && b.shape === 'mansard') {
    // t45: the top floor sits under steep side roofs (a mansard), capped by the style's roof.
    const m = mansardInset(b), low = b.upper.top;
    const roof = st === 'logcabin' ? 0x5a3a28 : st === 'cabin' ? 0x4a4038 : shade(pal.roof, 0.85);
    for (const side of [-1, 1] as const) {
      const ex = side < 0 ? x : x + w, ix = side < 0 ? x + m : x + w - m;
      g.fillStyle(shade(roof, 0.75), 1);
      g.fillPoints(pts([{ x: ex - side * -8, y: low + 6 }, { x: ix, y: top - 4 }, { x: ix, y: low + 6 }]), true);
      g.fillStyle(roof, 1);
      g.fillPoints(pts([{ x: ex - side * -4, y: low + 2 }, { x: ix, y: top }, { x: ix, y: low + 2 }]), true);
      g.lineStyle(1.5, shade(roof, 0.65), 1);                                                     // shingle rows
      for (let r = 1; r < 6; r++) {
        const yy = low - (low - top) * (r / 6), xx = ex + (ix - ex) * (r / 6);
        g.lineBetween(xx, yy, ix, yy);
      }
      // A dormer window poking out of each slope.
      const dx = ex + (ix - ex) * 0.5 - 18, dy = low - (low - top) * 0.55;
      g.fillStyle(shade(pal.edge, 0.9), 1); g.fillRect(dx, dy - 6, 36, 40);
      g.fillStyle(roof, 1); g.fillTriangle(dx - 6, dy - 4, dx + 42, dy - 4, dx + 18, dy - 22);
      g.fillStyle(h01(b.seed + side) > 0.4 ? pal.lamp : pal.window, 0.9); g.fillRect(dx + 6, dy + 2, 24, 26);
    }
    g.fillStyle(shade(roof, 0.6), 1); g.fillRect(x - 10, low - 2, w + 20, 8);                    // eave line
    drawRoof(g, { ...b, x: b.x + m, w: w - 2 * m, shape: 'flat' }, x + m, pal);
    return;
  }
  if (curveOf(st) > 0) {
    // Rounded shells keep a crisp outline (even while you're inside) plus their roof details.
    g.lineStyle(3, shade(st === 'pod' ? hc.trim : hc.body, 0.55), 1); g.strokePoints(pts(shellPts(b, x, 0)), false);
    if (st === 'quonset') {
      g.fillStyle(shade(hc.trim, 1.1), 1); g.fillRect(x + w * 0.62, top - 18, 16, 22); g.fillRect(x + w * 0.62 - 4, top - 22, 24, 6); // vent
      if (hc.roof === 0xf0f4f8) { g.fillStyle(hc.roof, 1); g.fillEllipse(x + w / 2, top + 4, w * 0.5, 16); } // snow cap
      g.lineStyle(2, IN.metal, 1); g.lineBetween(x + w * 0.3, top + 6, x + w * 0.3, top - 70);
      g.fillStyle(IN.pinRed, 1); g.fillCircle(x + w * 0.3, top - 72, 3);
    } else if (st === 'mudhut') {
      // Beam ends poking out, a smoke hole with a clay rim.
      for (let i = 0; i < 5; i++) {
        const bx = x + w * (0.22 + i * 0.14), by = ceilAt(b, bx - x + b.x) + 18;
        g.fillStyle(hc.roof, 1); g.fillRect(bx - 5, by - 3, 18, 8);
        g.fillStyle(shade(hc.roof, 0.6), 1); g.fillRect(bx + 9, by - 3, 4, 8);
      }
      g.fillStyle(shade(hc.body, 0.8), 1); g.fillRoundedRect(x + w / 2 - 22, top - 10, 44, 16, 6);
      g.fillStyle(0x1a120c, 1); g.fillRect(x + w / 2 - 14, top - 8, 28, 6);
    } else {
      g.lineStyle(3, hc.trim, 1); g.lineBetween(x + w * 0.7, ceilAt(b, b.x + w * 0.7), x + w * 0.7, top - 60);
      g.fillStyle(0xff4a3a, 1); g.fillCircle(x + w * 0.7, top - 62, 4);
      g.fillStyle(0xff4a3a, 0.25); g.fillCircle(x + w * 0.7, top - 62, 10);
    }
    return;
  }
  if (st === 'house') {
    // Pitched shingle roof with an overhang, ridge cap, chimney.
    const peak = top - 92;
    g.fillStyle(shade(hc.roof, 0.7), 1); g.fillTriangle(x - 34, top + 6, x + w / 2, peak - 6, x + w + 34, top + 6);
    g.fillStyle(hc.roof, 1); g.fillTriangle(x - 26, top + 2, x + w / 2, peak, x + w + 26, top + 2);
    g.lineStyle(2, shade(hc.roof, 0.8), 1);
    for (let i = 1; i < 7; i++) {
      const t = i / 7, y = peak + (top + 2 - peak) * t, half = (w / 2 + 26) * t;
      g.lineBetween(x + w / 2 - half, y, x + w / 2 + half, y);
    }
    g.fillStyle(0xffffff, 0.1); g.fillTriangle(x - 26, top + 2, x + w / 2, peak, x + w / 2, top + 2);         // lit side
    g.fillStyle(0x6a3a2a, 1); g.fillRect(x + w * 0.7, peak + 20, 26, 56);
    g.fillStyle(0x4a2a1e, 1); g.fillRect(x + w * 0.7 - 4, peak + 16, 34, 8);
    g.fillStyle(hc.trim, 1); g.fillRect(x - 26, top, w + 52, 5);                                             // fascia
  } else if (st === 'thatch') {
    // Big conical straw roof with a ragged hem and a little top knot.
    const peak = top - 120;
    g.fillStyle(shade(hc.roof, 0.7), 1); g.fillTriangle(x - 50, top + 26, x + w / 2, peak, x + w + 50, top + 26);
    g.fillStyle(hc.roof, 1); g.fillTriangle(x - 40, top + 18, x + w / 2, peak + 4, x + w + 40, top + 18);
    g.lineStyle(2, shade(hc.roof, 0.75), 1);
    for (let i = 0; i < 18; i++) {
      const t = i / 17, bx = x - 40 + (w + 80) * t;
      g.lineBetween(x + w / 2 + (bx - x - w / 2) * 0.15, peak + 20, bx, top + 18);
    }
    g.fillStyle(shade(hc.roof, 0.6), 1);
    for (let px = x - 44; px < x + w + 44; px += 14) g.fillTriangle(px, top + 16, px + 14, top + 16, px + 7, top + 30);
    g.fillStyle(0xffffff, 0.1); g.fillTriangle(x - 40, top + 18, x + w / 2, peak + 4, x + w / 2, top + 18);
    g.fillStyle(shade(hc.roof, 0.55), 1); g.fillRect(x + w / 2 - 6, peak - 14, 12, 20);
  } else if (st === 'adobe') {
    // Flat roof with a soft parapet and two domes (one big, one small) and a vent pipe.
    g.fillStyle(shade(pal.wall, 0.8), 1); g.fillRoundedRect(x + 4, top - 12, w - 8, 18, 9);
    const big = Math.min(150, w * 0.26), small = big * 0.6;
    const bx = x + w * 0.34, sx = x + w * 0.74;
    g.fillStyle(shade(pal.wall, 0.75), 1); g.fillRect(bx - big * 0.55, top - 24, big * 1.1, 14);
    g.fillStyle(pal.wall, 1); g.slice(bx, top - 22, big * 0.5, Math.PI, 0, false); g.fillPath();
    g.fillStyle(shade(pal.wall, 1.1), 1); g.slice(bx - big * 0.12, top - 26, big * 0.32, Math.PI, Math.PI * 1.6, false); g.fillPath();
    g.fillStyle(pal.wall, 1); g.slice(sx, top - 12, small * 0.5, Math.PI, 0, false); g.fillPath();
    g.fillStyle(shade(pal.wall, 0.7), 1); g.fillRect(x + w - 60, top - 46, 12, 36);
    g.fillStyle(shade(pal.wall, 0.55), 1); g.fillRect(x + w - 64, top - 50, 20, 6);
    // Antenna the soldiers rigged on the roof.
    g.lineStyle(2, IN.metal, 1); g.lineBetween(x + 40, top - 12, x + 40, top - 90); g.lineBetween(x + 30, top - 70, x + 50, top - 70);
  } else if (st === 'cabin') {
    // Rusty corrugated tin, pitched.
    g.fillStyle(shade(pal.roof, 0.8), 1); g.fillTriangle(x - 26, top + 4, x + w / 2, top - 70, x + w + 26, top + 4);
    g.lineStyle(2, shade(pal.roof, 0.6), 1);
    for (let i = 1; i < 10; i++) { const t = i / 10; g.lineBetween(x - 26 + (w / 2 + 26) * t, top + 4 - 74 * t, x - 26 + (w / 2 + 26) * t + 30, top + 4); }
    g.fillStyle(IN.rust, 0.6); g.fillRect(x + w * 0.2, top - 20, 50, 8); g.fillRect(x + w * 0.7, top - 34, 34, 6);
  } else if (st === 'logcabin') {
    g.fillStyle(shade(pal.edge, 0.9), 1); g.fillTriangle(x - 30, top + 6, x + w / 2, top - 96, x + w + 30, top + 6);
    g.fillStyle(pal.roof, 1); g.fillTriangle(x - 34, top - 2, x + w / 2, top - 104, x + w + 34, top - 2); // snow
    g.fillStyle(shade(pal.edge, 0.9), 1); g.fillTriangle(x - 8, top + 6, x + w / 2, top - 76, x + w + 8, top + 6);
    g.fillStyle(0x6a5a4a, 1); g.fillRect(x + w * 0.72, top - 80, 26, 60);
    g.fillStyle(pal.roof, 1); g.fillRect(x + w * 0.72 - 3, top - 84, 32, 7);
  } else if (st === 'dome') {
    const r = Math.min(110, w * 0.2), dx = x + w * 0.5;
    g.fillStyle(pal.edge, 1); g.fillRect(dx - r - 10, top - 8, (r + 10) * 2, 12);
    g.fillStyle(IN.glass, 0.35); g.slice(dx, top - 4, r, Math.PI, 0, false); g.fillPath();
    g.lineStyle(2, pal.edge, 1); g.beginPath(); g.arc(dx, top - 4, r, Math.PI, 0, false); g.strokePath();
    for (let i = 1; i < 4; i++) { const a = Math.PI + (Math.PI * i) / 4; g.lineBetween(dx, top - 4, dx + Math.cos(a) * r, top - 4 + Math.sin(a) * r); }
    // Dish antenna.
    g.lineStyle(3, pal.edge, 1); g.lineBetween(x + w - 70, top, x + w - 70, top - 50);
    g.fillStyle(pal.roof, 1); g.slice(x + w - 70, top - 52, 26, Math.PI * 0.85, Math.PI * 1.85, false); g.fillPath();
  } else {
    // Flat concrete roof with vents and a sandbag lookout.
    g.fillStyle(pal.roof, 1); g.fillRect(x - 12, top - 16, w + 24, 18);
    g.fillStyle(shade(pal.roof, 0.7), 1); g.fillRect(x - 12, top - 2, w + 24, 4);
    g.fillStyle(shade(pal.roof, 1.3), 1); g.fillRect(x + 50, top - 34, 30, 18); g.fillRect(x + w - 120, top - 30, 24, 14);
    for (let i = 0; i < 4; i++) {
      g.fillStyle(IN.sandDark, 1); g.fillRoundedRect(x + w * 0.4 + i * 24, top - 30, 26, 14, 6);
      g.fillStyle(IN.sand, 1); g.fillRoundedRect(x + w * 0.4 + i * 24 + 1, top - 29, 24, 11, 5);
    }
  }
}
