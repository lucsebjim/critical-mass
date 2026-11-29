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
import type Phaser from 'phaser';
import type { BuildingKind } from '../theme/biomes';
import type { GunId } from '../../state/armory';
import { drawGun } from './Guns';
import { Xform } from './shapes';

export type PropKind =
  | 'table' | 'chair' | 'console' | 'locker' | 'rack'
  | 'ammo' | 'map' | 'radio' | 'cot' | 'pots' | 'rug' | 'banner' | 'jerry';

export interface Prop { kind: PropKind; x: number; /** Floor the prop stands on (screen y). */ y: number }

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
  return style === 'adobe' ? 310 : style === 'logcabin' ? 230 : style === 'dome' ? 240 : 250;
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
  // Back wall by style.
  const back = shade(pal.wall, st === 'dome' ? 0.55 : 0.45);
  g.fillStyle(back, 1); g.fillRect(x, top, w, fl - top);
  if (st === 'adobe') {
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
  for (const { c, f } of ceilings) {
    g.fillStyle(shade(pal.wall, 0.25), 1); g.fillRect(x, c, w, 10);
    for (let lx = x + 90; lx < x + w - 40; lx += 190) {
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
  for (const p of b.props) drawProp(g, p, cx, time, pal, b.style, rackGun, gunTint);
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
  const al = 1 - b.fade * fadeMax;
  const doors = [x + 22, x + w - 22 - 66];
  const doorShape = (dx: number, a: number, round: boolean) => {
    g.fillStyle(shade(pal.edge, 0.85), a);
    if (round) g.fillRoundedRect(dx - 7, fl - doorH - 8, 80, doorH + 8, { tl: 36, tr: 36, bl: 0, br: 0 });
    else g.fillRect(dx - 6, fl - doorH - 6, 78, doorH + 6);
    g.fillStyle(IN.doorDark, a);
    if (round) g.fillRoundedRect(dx, fl - doorH, 66, doorH, { tl: 30, tr: 30, bl: 0, br: 0 }); else g.fillRect(dx, fl - doorH, 66, doorH);
  };
  const windows = (floorY: number, round: boolean, a: number) => {
    for (let wx = x + 130; wx < x + w - 160; wx += 130) {
      const lit = h01(b.seed + wx - x + floorY) > 0.5, wy = floorY - 125;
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
    if (st === 'adobe') {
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
  }
  drawRoof(g, b, x, pal);
}

function drawRoof(g: Phaser.GameObjects.Graphics, b: GBuilding, x: number, pal: BuildingPalette): void {
  const w = b.w, top = b.top, st = b.style;
  if (st === 'adobe') {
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
