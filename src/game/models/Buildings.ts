// Biome buildings. Every kind fills the same box (w × h above the ground) so the
// collision rules never change between levels; only the look does.
// `base` is screen-Y at or below the lowest ground under the footprint; the ground is
// drawn afterwards and buries everything below the surface.
//
// Each building is lived in: a resident walks up, goes inside, switches a light on, moves
// past the windows, switches it off again and walks away. Other windows fade on and off
// on their own slow timers, chimneys smoke, lanterns swing. All motion is a smooth function
// of time and the building's seed, so it is deterministic and costs no state.
import type Phaser from 'phaser';
import type { Biome, BuildingKind } from '../theme/biomes';
import { hash01 } from '../effects/Backdrop';

interface Win { x: number; y: number; w: number; h: number; shape: 'rect' | 'arch' | 'circle' }

/** Length of one resident visit (s), before the per-building variation. */
const VISIT_SECS = 13;
/** Seconds a window light takes to fade on or off. */
const LIGHT_FADE = 0.45;
/** Resident height, px. */
const PERSON_H = 24;

const smooth = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export function drawBuilding(
  g: Phaser.GameObjects.Graphics, sx: number, top: number, base: number,
  w: number, h: number, b: Biome, seed: number, time: number,
  /** Screen-Y of the ground surface at screen-X, so the residents walk on slopes. */
  groundAt: (x: number) => number = () => top + h,
  /** t73: draw this style instead of the level's main one (attack runs mix the level's styles). */
  style?: BuildingKind,
): void {
  const pal = style ? { ...b.building, kind: style } : b.building;
  const t = time / 1000;
  const L = sx - w / 2, R = sx + w / 2;
  const ground = top + h;

  // ── Resident's visit: walk in → light on → move around inside → light off → walk out ──
  const period = VISIT_SECS + hash01(seed * 1.7) * 6;
  const u = (((t + hash01(seed) * period) % period) + period) % period / period;
  /** 0..1 how much the resident's own light is on. */
  const ownLight = smooth((u - 0.30) * period / LIGHT_FADE) * (1 - smooth((u - 0.74) * period / LIGHT_FADE));
  const inside = u > 0.3 && u < 0.76;
  /** Fraction of the inside walk (moves back and forth past the windows). */
  const roam = 0.5 - 0.5 * Math.cos(((u - 0.3) / 0.46) * Math.PI * 2);

  /** Ambient light for window i: on/off on a slow per-window timer, faded smoothly. */
  const ambient = (i: number): number => {
    const per = 7 + hash01(seed + i * 5.1) * 9;
    const k = (t + hash01(seed + i * 2.3) * per) / per;
    const n = Math.floor(k);
    const on = (m: number) => (hash01(seed + i * 7.7 + m * 13.1) > 0.55 ? 1 : 0);
    const f = Math.min(1, ((k - n) * per) / LIGHT_FADE);
    return on(n - 1) + (on(n) - on(n - 1)) * smooth(f);
  };

  const wins: Win[] = [];
  let doorX = sx, onPorch = false, porchY = ground;
  /** Index into wins of the window the resident lights. */
  let ownWin = 0;

  const glass = (wn: Win, a: number): void => {
    const fill = (c: number, al: number, grow = 0) => {
      g.fillStyle(c, al);
      if (wn.shape === 'circle') g.fillCircle(wn.x + wn.w / 2, wn.y + wn.h / 2, wn.w / 2 + grow);
      else if (wn.shape === 'arch') {
        g.fillRect(wn.x - grow, wn.y + wn.w / 2, wn.w + grow * 2, wn.h - wn.w / 2 + grow);
        g.fillCircle(wn.x + wn.w / 2, wn.y + wn.w / 2, wn.w / 2 + grow);
      } else g.fillRect(wn.x - grow, wn.y - grow, wn.w + grow * 2, wn.h + grow * 2);
    };
    fill(0x0d1116, 0.85);
    if (a > 0.01) {
      fill(pal.lamp, a * 0.14, 5);
      fill(pal.lamp, a * Math.max(0.8, pal.windowAlpha));
    }
  };

  /** Draws all windows (light levels) plus the resident's silhouette behind their window. */
  const drawWindows = (): void => {
    wins.forEach((wn, i) => {
      const a = Math.max(ambient(i) * 0.9, i === ownWin ? ownLight : 0);
      glass(wn, a);
    });
    if (!inside || !wins.length) return;
    // Silhouette passes whichever window it is in front of (only visible against a lit one).
    const span = wins.reduce((m, wn) => ({ lo: Math.min(m.lo, wn.x), hi: Math.max(m.hi, wn.x + wn.w) }), { lo: 1e9, hi: -1e9 });
    const px = span.lo + 4 + roam * (span.hi - span.lo - 8);
    wins.forEach((wn, i) => {
      if (px < wn.x + 3 || px > wn.x + wn.w - 3 || wn.shape === 'circle') return;
      const a = Math.max(ambient(i) * 0.9, i === ownWin ? ownLight : 0);
      if (a < 0.2) return;
      const bob = Math.sin(t * 9) * 0.6;
      g.fillStyle(pal.person, 0.85 * a);
      g.fillCircle(px, wn.y + wn.h * 0.42 + bob, Math.min(3, wn.w * 0.18));
      g.fillRect(px - 4, wn.y + wn.h * 0.62 + bob, 8, wn.h * 0.38 - bob);
    });
  };

  /** Rising smoke puffs from (x, y). */
  const smoke = (x: number, y: number): void => {
    for (let k = 0; k < 5; k++) {
      const p = (t * 0.22 + k / 5 + hash01(seed + 3)) % 1;
      const r = 4 + p * 9;
      g.fillStyle(pal.smoke, 0.32 * (1 - p));
      g.fillCircle(x + p * 18 + Math.sin(t * 1.3 + k) * 3, y - p * 55, r);
    }
  };

  switch (pal.kind) {
    case 'block': {
      // Concrete office block: parapet, window grid, entrance canopy, sweeping roof searchlight.
      g.fillStyle(pal.wall, 1); g.fillRect(L, top, w, base - top);
      g.lineStyle(1.5, pal.edge, 0.9); g.strokeRect(L, top, w, base - top);
      g.fillStyle(pal.edge, 1); g.fillRect(L - 3, top - 4, w + 6, 6);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) wins.push({ x: sx - 31 + c * 24, y: top + 16 + r * 30, w: 14, h: 18, shape: 'rect' });
      ownWin = 7;
      drawWindows();
      // Entrance.
      g.fillStyle(0x0d1116, 0.9); g.fillRect(sx - 9, ground - 26, 18, 26);
      g.fillStyle(pal.lamp, 0.25 + 0.6 * ownLight); g.fillRect(sx - 7, ground - 24, 14, 22);
      g.fillStyle(pal.edge, 1); g.fillRect(sx - 14, ground - 30, 28, 4);
      // Rooftop searchlight sweeping slowly across the sky.
      const ang = -Math.PI / 2 + Math.sin(t * 0.6 + seed) * 0.9;
      const lx = R - 14, ly = top - 6;
      g.fillStyle(pal.lamp, 0.08);
      g.fillTriangle(lx, ly, lx + Math.cos(ang - 0.12) * 220, ly + Math.sin(ang - 0.12) * 220, lx + Math.cos(ang + 0.12) * 220, ly + Math.sin(ang + 0.12) * 220);
      g.fillStyle(pal.edge, 1); g.fillRect(lx - 4, ly - 2, 8, 6);
      g.fillStyle(pal.lamp, 0.9); g.fillCircle(lx, ly - 2, 2.5);
      break;
    }
    case 'cabin': {
      // Stilt cabin over the marsh: tin roof, plank walls, porch, swinging lantern, stovepipe smoke.
      const floor = top + h * 0.72;
      onPorch = true; porchY = floor; doorX = sx + 18;
      g.lineStyle(5, pal.edge, 1);
      for (const px of [L + 8, sx - 12, sx + 12, R - 8]) g.lineBetween(px, floor, px, base);
      g.lineStyle(2, pal.edge, 0.8);
      g.lineBetween(L + 8, floor + 8, sx - 12, base - 6); g.lineBetween(sx + 12, base - 6, R - 8, floor + 8);
      g.fillStyle(pal.edge, 1); g.fillRect(L - 6, floor, w + 12, 6); // porch deck
      const wallTop = top + h * 0.3;
      g.fillStyle(pal.wall, 1); g.fillRect(L + 4, wallTop, w - 8, floor - wallTop);
      g.lineStyle(1, pal.edge, 0.7);
      for (let y = wallTop + 8; y < floor; y += 8) g.lineBetween(L + 4, y, R - 4, y);
      wins.push({ x: L + 12, y: wallTop + 14, w: 18, h: 16, shape: 'rect' }, { x: sx - 10, y: wallTop + 14, w: 14, h: 16, shape: 'rect' });
      drawWindows();
      g.lineStyle(1.5, pal.edge, 1); for (const wn of wins) g.strokeRect(wn.x, wn.y, wn.w, wn.h);
      // Door swings open while the resident goes in / comes out.
      const open = Math.max(smooth((u - 0.24) / 0.04) * (1 - smooth((u - 0.31) / 0.04)), smooth((u - 0.74) / 0.04) * (1 - smooth((u - 0.81) / 0.04)));
      g.fillStyle(0x0d1116, 1); g.fillRect(sx + 10, wallTop + 22, 16, floor - wallTop - 22);
      g.fillStyle(pal.lamp, 0.5 * ownLight); g.fillRect(sx + 10, wallTop + 22, 16, floor - wallTop - 22);
      g.fillStyle(pal.edge, 1); g.fillRect(sx + 10, wallTop + 22, 16 * (1 - open * 0.8), floor - wallTop - 22);
      // Corrugated tin roof, a bit crooked.
      g.fillStyle(pal.roof, 1);
      g.fillTriangle(L - 8, wallTop + 2, R + 8, wallTop - 4, sx - 4, top);
      g.lineStyle(1, 0x000000, 0.2);
      for (let k = 1; k < 6; k++) g.lineBetween(sx - 4, top, L - 8 + ((w + 16) * k) / 6, wallTop + 2 - (6 * k) / 6);
      // Stovepipe and smoke.
      g.fillStyle(pal.edge, 1); g.fillRect(R - 22, top + 6, 6, 16);
      smoke(R - 19, top + 4);
      // Lantern swinging under the eave.
      const sw = Math.sin(t * 1.8 + seed) * 0.35;
      const hx = L + 2, hy = wallTop + 4, lx = hx + Math.sin(sw) * 14, ly = hy + Math.cos(sw) * 14;
      g.lineStyle(1, pal.edge, 1); g.lineBetween(hx, hy, lx, ly);
      g.fillStyle(pal.lamp, 0.15); g.fillCircle(lx, ly + 3, 12);
      g.fillStyle(pal.lamp, 0.95); g.fillRect(lx - 2.5, ly, 5, 7);
      break;
    }
    case 'adobe': {
      // Two-storey mud-brick house: rounded parapets, wooden vigas, arched windows, laundry line.
      const upperL = L + 6, upperW = w * 0.55, step = top + h * 0.3;
      g.fillStyle(pal.wall, 1);
      g.fillRoundedRect(upperL, top, upperW, step - top + 10, 6);
      g.fillRoundedRect(L, step, w, base - step, 6);
      g.fillStyle(pal.edge, 0.7);
      g.fillRect(upperL + 3, top + 2, upperW - 6, 3); g.fillRect(L + 3, step + 2, w - 6, 3);
      g.fillStyle(pal.roof, 1);
      for (let k = 0; k < 4; k++) g.fillRect(L + 6 + k * 22, step + 10, 8, 4);
      for (let k = 0; k < 3; k++) g.fillRect(upperL + 6 + k * 16, top + 10, 6, 4);
      wins.push(
        { x: upperL + 12, y: top + 18, w: 12, h: 20, shape: 'arch' },
        { x: L + 12, y: step + 24, w: 13, h: 22, shape: 'arch' },
        { x: R - 28, y: step + 24, w: 13, h: 22, shape: 'arch' },
      );
      ownWin = 1;
      drawWindows();
      // Doorway glows when someone is home.
      g.fillStyle(0x1a0f08, 1);
      g.fillRect(sx - 8, ground - 32, 16, 32); g.fillCircle(sx, ground - 32, 8);
      g.fillStyle(pal.lamp, 0.35 * ownLight);
      g.fillRect(sx - 8, ground - 32, 16, 32); g.fillCircle(sx, ground - 32, 8);
      // Laundry line from the upper storey to a pole, cloths swaying in the breeze.
      const ax = upperL + upperW, ay = step - 6, bx = R + 14, by = step - 2;
      g.lineStyle(2, pal.roof, 1); g.lineBetween(bx, by - 4, bx, ground);
      g.lineStyle(1, 0x2a1a10, 0.8); g.lineBetween(ax, ay, bx, by);
      const cloth = [0xd84a3a, 0xf2e6c8, 0x3a7ac8];
      for (let k = 0; k < 3; k++) {
        const f = (k + 0.7) / 3.4, cx = ax + (bx - ax) * f, cy = ay + (by - ay) * f + 2;
        const sway = Math.sin(t * 2.4 + k * 1.3 + seed) * 3;
        g.fillStyle(cloth[k], 1);
        g.fillTriangle(cx - 4, cy, cx + 4, cy, cx + 4 + sway, cy + 11);
        g.fillTriangle(cx - 4, cy, cx - 4 + sway, cy + 11, cx + 4 + sway, cy + 11);
      }
      break;
    }
    case 'logcabin': {
      // Log cabin under a thick snow-covered A-frame roof, chimney smoke, icicles.
      const wallTop = top + h * 0.38;
      g.fillStyle(pal.wall, 1); g.fillRect(L + 4, wallTop, w - 8, base - wallTop);
      for (let y = wallTop + 4; y < base; y += 9) {
        g.fillStyle(pal.edge, 1); g.fillRect(L + 4, y + 6, w - 8, 2);
        g.fillStyle(pal.wall, 1); g.fillCircle(L + 4, y + 4, 4.5); g.fillCircle(R - 4, y + 4, 4.5);
        g.fillStyle(pal.edge, 1); g.fillCircle(L + 4, y + 4, 2); g.fillCircle(R - 4, y + 4, 2);
      }
      wins.push({ x: L + 16, y: wallTop + 20, w: 18, h: 16, shape: 'rect' }, { x: R - 34, y: wallTop + 20, w: 18, h: 16, shape: 'rect' });
      ownWin = 1;
      drawWindows();
      g.lineStyle(2, pal.edge, 1); for (const wn of wins) { g.strokeRect(wn.x, wn.y, wn.w, wn.h); g.lineBetween(wn.x + wn.w / 2, wn.y, wn.x + wn.w / 2, wn.y + wn.h); }
      g.fillStyle(0x1a120c, 1); g.fillRect(sx - 8, ground - 34, 16, 34);
      g.fillStyle(pal.lamp, 0.4 * ownLight); g.fillRect(sx - 8, ground - 34, 16, 34);
      g.fillStyle(0x6a5a50, 1); g.fillRect(R - 26, top + 4, 12, 30); // chimney
      g.fillStyle(pal.edge, 1); g.fillTriangle(L - 10, wallTop + 4, R + 10, wallTop + 4, sx, top + 8);
      g.fillStyle(pal.roof, 1); g.fillTriangle(L - 12, wallTop, R + 12, wallTop, sx, top);
      g.fillStyle(pal.roof, 1); g.fillRect(R - 28, top, 16, 6); // snow on chimney
      smoke(R - 20, top - 2);
      g.fillStyle(0xdff0ff, 0.9);
      for (let k = 0; k < 7; k++) { const ix = L - 8 + k * 16; g.fillTriangle(ix, wallTop, ix + 4, wallTop, ix + 2, wallTop + 6 + hash01(seed + k) * 6); }
      break;
    }
    case 'dome': {
      // Pressurised dome on a module, airlock, comms mast with pulsing beacon.
      const modTop = top + h * 0.55;
      g.fillStyle(pal.edge, 1); g.fillRect(L, modTop, w, base - modTop);
      g.fillStyle(pal.wall, 1); g.fillRect(L + 2, modTop + 2, w - 4, base - modTop);
      g.fillStyle(pal.roof, 1);
      g.beginPath(); g.slice(sx, modTop + 2, w * 0.46, Math.PI, 0, false); g.closePath(); g.fillPath();
      g.lineStyle(1.5, pal.edge, 0.8);
      const rr = w * 0.46;
      for (let k = 1; k < 4; k++) {
        const dy = (rr * k) / 4, half = Math.sqrt(rr * rr - dy * dy);
        g.lineBetween(sx - half, modTop + 2 - dy, sx + half, modTop + 2 - dy);
      }
      g.lineBetween(sx, modTop + 2 - rr, sx, modTop + 2);
      for (let k = 0; k < 4; k++) wins.push({ x: L + 9 + k * 21, y: modTop + 13, w: 10, h: 10, shape: 'circle' });
      ownWin = 2;
      drawWindows();
      // Airlock: light turns green while cycling.
      g.fillStyle(pal.edge, 1); g.fillRoundedRect(sx - 10, ground - 40, 20, 40, 6);
      const cycling = Math.max(smooth((u - 0.22) / 0.03) * (1 - smooth((u - 0.32) / 0.03)), smooth((u - 0.72) / 0.03) * (1 - smooth((u - 0.82) / 0.03)));
      g.fillStyle(cycling > 0.5 ? 0x44ff88 : 0xff5533, 0.9); g.fillCircle(sx, ground - 44, 2.5);
      g.lineStyle(2, pal.edge, 1); g.lineBetween(R - 12, modTop, R - 12, top);
      g.lineBetween(R - 20, top + 12, R - 4, top + 12);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + seed);
      g.fillStyle(0xff3322, 0.15 * pulse); g.fillCircle(R - 12, top, 9);
      g.fillStyle(0xff3322, 0.35 + 0.65 * pulse); g.fillCircle(R - 12, top, 3);
      break;
    }

    case 'thatch': {
      // t73: jungle longhouse on stilts: bamboo walls, steep layered thatch roof, rope ladder.
      const floor = top + h * 0.62, wallTop = top + h * 0.36;
      onPorch = true; porchY = floor; doorX = sx;
      g.lineStyle(4, pal.edge, 1);
      for (const px of [L + 6, sx - 16, sx + 16, R - 6]) g.lineBetween(px, floor, px, base);
      g.fillStyle(pal.edge, 1); g.fillRect(L - 4, floor, w + 8, 5);
      g.fillStyle(pal.wall, 1); g.fillRect(L + 4, wallTop, w - 8, floor - wallTop);
      g.lineStyle(1.5, pal.edge, 0.8);
      for (let x = L + 9; x < R - 4; x += 7) g.lineBetween(x, wallTop, x, floor);
      wins.push({ x: L + 12, y: wallTop + 10, w: 16, h: 14, shape: 'rect' }, { x: R - 28, y: wallTop + 10, w: 16, h: 14, shape: 'rect' });
      ownWin = 1;
      drawWindows();
      g.fillStyle(0x140c06, 1); g.fillRect(sx - 7, wallTop + 12, 14, floor - wallTop - 12);
      g.fillStyle(pal.lamp, 0.45 * ownLight); g.fillRect(sx - 7, wallTop + 12, 14, floor - wallTop - 12);
      g.lineStyle(1.5, 0x8a6a3a, 1); g.lineBetween(sx - 5, floor, sx - 5, base); g.lineBetween(sx + 5, floor, sx + 5, base);
      for (let y = floor + 6; y < base; y += 8) g.lineBetween(sx - 5, y, sx + 5, y);
      for (let k = 0; k < 3; k++) {
        const yb = wallTop + 4 - k * ((wallTop - top) / 3), ext = 16 - k * 4;
        g.fillStyle(k % 2 ? pal.roof : shadeC(pal.roof, 0.85), 1);
        g.fillTriangle(L - ext, yb, R + ext, yb, sx, yb - (wallTop - top) * 0.75);
      }
      g.fillStyle(shadeC(pal.roof, 1.2), 1); g.fillRect(sx - 3, top - 4, 6, 6);
      smoke(sx + 10, top + 6);
      break;
    }
    case 'quonset': {
      // t73: half-round corrugated hut with a big sliding door and a vent.
      const hy = top + h * 0.35;
      g.fillStyle(pal.edge, 1); g.fillRect(L, hy + (base - hy) * 0.5, w, (base - hy) * 0.5);
      g.fillStyle(pal.wall, 1);
      g.beginPath(); g.slice(sx, base, w / 2, Math.PI, 0, false); g.closePath(); g.fillPath();
      g.lineStyle(1, 0x000000, 0.18);
      for (let k = 1; k < 7; k++) { const x = L + (w * k) / 7, dy = Math.sqrt(Math.max(0, (w / 2) ** 2 - (x - sx) ** 2)); g.lineBetween(x, base - dy, x, base); }
      wins.push({ x: L + 10, y: base - 44, w: 10, h: 10, shape: 'circle' }, { x: R - 20, y: base - 44, w: 10, h: 10, shape: 'circle' });
      drawWindows();
      g.fillStyle(0x10141a, 1); g.fillRect(sx - 16, ground - 38, 32, 38);
      g.fillStyle(pal.lamp, 0.3 * ownLight); g.fillRect(sx - 16, ground - 38, 32, 38);
      g.fillStyle(pal.edge, 1); g.fillRect(sx - 18, ground - 40, 36, 3); g.fillRect(sx - 1, ground - 38, 2, 38);
      g.fillStyle(pal.roof, 1); g.fillRect(sx - 5, base - w / 2 - 6, 10, 8);
      break;
    }
    case 'house': {
      // t73: two-storey house with a pitched roof, porch light, chimney and a fence.
      const wallTop = top + h * 0.3;
      g.fillStyle(pal.wall, 1); g.fillRect(L + 4, wallTop, w - 8, base - wallTop);
      g.fillStyle(pal.edge, 0.5); g.fillRect(L + 4, wallTop + (base - wallTop) * 0.45, w - 8, 3);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) wins.push({ x: L + 14 + c * (w - 46), y: wallTop + 12 + r * 44, w: 18, h: 20, shape: 'rect' });
      ownWin = 2;
      drawWindows();
      g.lineStyle(2, pal.edge, 1); for (const wn of wins) { g.strokeRect(wn.x, wn.y, wn.w, wn.h); g.lineBetween(wn.x, wn.y + wn.h / 2, wn.x + wn.w, wn.y + wn.h / 2); }
      g.fillStyle(0x1a120c, 1); g.fillRect(sx - 8, ground - 30, 16, 30);
      g.fillStyle(pal.lamp, 0.35 * ownLight); g.fillRect(sx - 8, ground - 30, 16, 30);
      g.fillStyle(pal.lamp, 0.9); g.fillCircle(sx + 13, ground - 30, 2.5);
      g.fillStyle(0x5a4a44, 1); g.fillRect(R - 24, top + 4, 10, 26);
      g.fillStyle(pal.roof, 1); g.fillTriangle(L - 8, wallTop + 2, R + 8, wallTop + 2, sx, top + 2);
      g.fillStyle(shadeC(pal.roof, 0.8), 1); g.fillTriangle(sx, top + 2, R + 8, wallTop + 2, sx + 6, wallTop + 2);
      smoke(R - 19, top + 2);
      g.lineStyle(2, pal.edge, 0.9); for (let x = R + 4; x < R + 34; x += 7) g.lineBetween(x, ground, x, ground - 12);
      g.lineBetween(R + 2, ground - 9, R + 34, ground - 9);
      break;
    }
    case 'mudhut': {
      // t73: round mud hut cluster with conical straw roofs.
      for (const [dx, sc] of [[-24, 0.75], [16, 1]] as [number, number][]) {
        const cx = sx + dx, rw = w * 0.42 * sc, wallTop = base - h * 0.45 * sc;
        g.fillStyle(pal.wall, 1); g.fillRoundedRect(cx - rw, wallTop, rw * 2, base - wallTop, 8);
        g.fillStyle(pal.edge, 0.6); g.fillRect(cx - rw, base - 8, rw * 2, 4);
        g.fillStyle(0x1a0f08, 1); g.fillRect(cx - 6 * sc, ground - 26 * sc, 12 * sc, 26 * sc); g.fillCircle(cx, ground - 26 * sc, 6 * sc);
        g.fillStyle(pal.roof, 1); g.fillTriangle(cx - rw - 8, wallTop + 4, cx + rw + 8, wallTop + 4, cx, wallTop - h * 0.4 * sc);
        g.lineStyle(1, 0x000000, 0.2);
        for (let k = -2; k <= 2; k++) g.lineBetween(cx, wallTop - h * 0.4 * sc, cx + k * rw * 0.45, wallTop + 4);
      }
      wins.push({ x: sx + 30, y: base - h * 0.3, w: 8, h: 8, shape: 'circle' });
      drawWindows();
      smoke(sx + 16, base - h * 0.85);
      break;
    }
    case 'pod': {
      // t73: moon habitat pod on legs, porthole row, solar panel wing.
      const podTop = top + h * 0.35, podBot = base - 22;
      g.lineStyle(3, pal.edge, 1); g.lineBetween(L + 12, podBot, L + 4, base); g.lineBetween(R - 12, podBot, R - 4, base);
      g.fillStyle(pal.wall, 1); g.fillRoundedRect(L + 2, podTop, w - 4, podBot - podTop, 22);
      g.fillStyle(pal.roof, 0.6); g.fillRoundedRect(L + 6, podTop + 4, w - 12, 10, 5);
      for (let k = 0; k < 3; k++) wins.push({ x: L + 16 + k * 22, y: podTop + 22, w: 12, h: 12, shape: 'circle' });
      ownWin = 1;
      drawWindows();
      g.fillStyle(0x1a2840, 1); g.fillRect(R + 4, podTop + 6, 30, 16);
      g.lineStyle(1, 0x5a8ac8, 1); for (let x = R + 10; x < R + 34; x += 6) g.lineBetween(x, podTop + 6, x, podTop + 22);
      g.lineStyle(2, pal.edge, 1); g.lineBetween(R - 2, podTop + 14, R + 4, podTop + 14);
      break;
    }
    case 'chalet': {
      // t73 (Frost Village): festive chalet: timber frame, deep snowy roof, string lights, wreath, lit tree.
      const wallTop = top + h * 0.42;
      g.fillStyle(pal.wall, 1); g.fillRect(L + 6, wallTop, w - 12, base - wallTop);
      g.lineStyle(3, pal.edge, 1);
      g.strokeRect(L + 6, wallTop, w - 12, base - wallTop);
      g.lineBetween(L + 6, wallTop, sx, base); g.lineBetween(R - 6, wallTop, sx, base);
      wins.push({ x: L + 14, y: wallTop + 16, w: 16, h: 16, shape: 'rect' }, { x: R - 30, y: wallTop + 16, w: 16, h: 16, shape: 'rect' }, { x: sx - 7, y: top + h * 0.22, w: 14, h: 14, shape: 'circle' });
      ownWin = 0;
      drawWindows();
      g.fillStyle(0x3a1e10, 1); g.fillRect(sx - 9, ground - 32, 18, 32);
      g.lineStyle(3, 0x2a8a3a, 1); g.strokeCircle(sx, ground - 22, 6);
      g.fillStyle(0xd83a2a, 1); g.fillRect(sx - 2, ground - 17, 4, 4);
      g.fillStyle(pal.edge, 1); g.fillTriangle(L - 14, wallTop + 4, R + 14, wallTop + 4, sx, top + 6);
      g.fillStyle(0xf4f8fc, 1); g.fillTriangle(L - 16, wallTop, R + 16, wallTop, sx, top);
      g.fillStyle(0xdfe9f2, 1); g.fillTriangle(sx, top, R + 16, wallTop, sx + 8, wallTop);
      const cols = [0xff4a3a, 0x4ad86a, 0xffd040, 0x4aa8ff];
      for (let k = 0; k <= 8; k++) {
        const f = k / 8, x = L - 14 + (sx - (L - 14)) * Math.min(1, f * 2), y = f <= 0.5 ? wallTop + 2 - (wallTop - top) * f * 2 : top + (wallTop - top) * (f - 0.5) * 2;
        const xx = f <= 0.5 ? x : sx + (R + 14 - sx) * (f - 0.5) * 2;
        const on = Math.sin(t * 4 + k * 1.7) > -0.3;
        g.fillStyle(cols[k % 4], on ? 1 : 0.35); g.fillCircle(xx, y + 4, 2.2);
      }
      const tx = R + 22;
      g.fillStyle(0x1e5a32, 1); g.fillTriangle(tx - 12, ground - 2, tx + 12, ground - 2, tx, ground - 40);
      g.fillStyle(0x5a3a20, 1); g.fillRect(tx - 2, ground - 4, 4, 4);
      for (let k = 0; k < 5; k++) { g.fillStyle(cols[k % 4], 1); g.fillCircle(tx - 7 + k * 3.5, ground - 10 - (k % 3) * 8, 1.6); }
      g.fillStyle(0xffe060, 1); g.fillCircle(tx, ground - 41, 2.6);
      smoke(R - 18, top + 10);
      break;
    }
  }

  // ── The resident outside: walks in from the left to the door, later out to the right ──
  let wx: number | null = null, facing = 1, alpha = 1;
  const startX = onPorch ? L - 2 : L - 46, endX = onPorch ? R + 2 : R + 46;
  if (u < 0.26) {
    const f = u / 0.26; wx = startX + (doorX - startX) * f; alpha = smooth(f * 5) * (1 - smooth((f - 0.9) * 10));
  } else if (u > 0.78) {
    const f = (u - 0.78) / 0.22; wx = doorX + (endX - doorX) * f; alpha = smooth((f - 0.02) * 10) * (1 - smooth((f - 0.8) * 5));
  }
  if (wx !== null && alpha > 0.02) drawPerson(g, wx, onPorch ? porchY : groundAt(wx) - 1, facing, t * 7 + seed, pal.person, alpha, pal.kind === 'dome');
}

/** Small walking figure, feet at (x, y). `phase` drives the stride; astronauts bounce. */
function drawPerson(
  g: Phaser.GameObjects.Graphics, x: number, y: number, facing: number, phase: number,
  color: number, alpha: number, astronaut: boolean,
): void {
  const k = PERSON_H / 24;
  const stride = Math.sin(phase);
  const bounce = astronaut ? Math.abs(Math.sin(phase * 0.5)) * 5 * k : Math.abs(stride) * 1.2 * k;
  const hipY = y - 10 * k - bounce, hipX = x;
  g.lineStyle(2.6 * k, color, alpha);
  // Legs swing from the hip.
  g.lineBetween(hipX, hipY, hipX + stride * 4 * k, y - bounce);
  g.lineBetween(hipX, hipY, hipX - stride * 4 * k, y - bounce);
  // Body, arms counter-swinging.
  const neckY = hipY - 9 * k;
  g.lineStyle(4 * k, color, alpha); g.lineBetween(hipX, hipY, hipX + facing * 0.6 * k, neckY);
  g.lineStyle(2 * k, color, alpha);
  g.lineBetween(hipX, neckY + 2 * k, hipX - stride * 3.5 * k, neckY + 8 * k);
  g.lineBetween(hipX, neckY + 2 * k, hipX + stride * 3.5 * k, neckY + 8 * k);
  g.fillStyle(color, alpha); g.fillCircle(hipX + facing * k, neckY - 3 * k, (astronaut ? 3.6 : 2.8) * k);
  if (astronaut) { g.fillStyle(0x2a3a55, alpha); g.fillCircle(hipX + facing * 2 * k, neckY - 3 * k, 1.8 * k); }
}

/** t73: scale a colour's brightness. */
function shadeC(c: number, f: number): number {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (ch((c >> 16) & 255) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255);
}
