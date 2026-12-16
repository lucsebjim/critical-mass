// Festive extras (t54) for the ground assault during a season: Santa hats, witch hats and
// pumpkin heads on soldiers, reindeer antlers on dogs, candy and presents to pick up, and
// decorations on buildings (Christmas lights and wreaths; jack-o-lanterns and cobwebs).
// Drawn with plain Graphics calls in screen space; `k` = soldier scale / base scale.
import type Phaser from 'phaser';
import type { Season } from '../../state/season';

type G = Phaser.GameObjects.Graphics;
const BULBS = [0xff4040, 0xffd040, 0x40c8ff, 0x50e060];

/** Santa hat on a head at (hx, hy), drooping back behind the face. */
export function santaHat(g: G, hx: number, hy: number, face: 1 | -1, k: number, a = 1): void {
  const b = hy - 9 * k;
  g.fillStyle(0xd8262a, a);
  g.fillTriangle(hx - 11 * k, b, hx + 10 * k, b, hx - face * 12 * k, b - 13 * k);
  g.fillStyle(0xa81a1e, a); g.fillTriangle(hx - face * 2 * k, b - 2 * k, hx + face * 8 * k, b, hx - face * 12 * k, b - 13 * k);
  g.fillStyle(0xf4f4f4, a); g.fillRoundedRect(hx - 12 * k, b - 2.5 * k, 24 * k, 5 * k, 2.5 * k);
  g.fillCircle(hx - face * 13 * k, b - 12 * k, 3.2 * k);
}

/** Pointed witch hat with a buckle band. */
export function witchHat(g: G, hx: number, hy: number, face: 1 | -1, k: number, a = 1): void {
  const b = hy - 9 * k;
  g.fillStyle(0x1e1028, a); g.fillEllipse(hx, b, 30 * k, 6 * k);
  g.fillTriangle(hx - 8 * k, b, hx + 8 * k, b, hx - face * 6 * k, b - 22 * k);
  g.fillStyle(0x7a3aa8, a); g.fillRect(hx - 8 * k, b - 4 * k, 16 * k, 3 * k);
  g.fillStyle(0xffc040, a); g.fillRect(hx - 2 * k, b - 4.5 * k, 4 * k, 4 * k);
}

/** A carved pumpkin worn over the head, its face lit from inside (flickers with time). */
export function pumpkinHead(g: G, hx: number, hy: number, face: 1 | -1, k: number, time: number, a = 1): void {
  const r = 10 * k, cy = hy - 2 * k;
  g.fillStyle(0xd86a10, a); g.fillEllipse(hx - r * 0.45, cy, r * 1.1, r * 1.7); g.fillEllipse(hx + r * 0.45, cy, r * 1.1, r * 1.7);
  g.fillStyle(0xff8a20, a); g.fillEllipse(hx, cy, r * 1.3, r * 1.85);
  g.fillStyle(0x3a6a2a, a); g.fillRect(hx - 1.5 * k, cy - r - 3 * k, 3 * k, 4 * k);
  const lit = 0.75 + 0.25 * Math.sin(time * 0.02 + hx);
  const fx = hx + face * 2.5 * k;
  g.fillStyle(0xffe060, lit * a);
  g.fillTriangle(fx - 5 * k, cy - 2 * k, fx - 1.5 * k, cy - 2 * k, fx - 3.2 * k, cy - 5.5 * k);
  g.fillTriangle(fx + 1.5 * k, cy - 2 * k, fx + 5 * k, cy - 2 * k, fx + 3.2 * k, cy - 5.5 * k);
  g.fillTriangle(fx - 5 * k, cy + 2 * k, fx + 5 * k, cy + 2 * k, fx, cy + 6 * k);
}

/** Reindeer antlers (Christmas dogs). */
export function antlers(g: G, hx: number, hy: number, face: 1 | -1, a = 1): void {
  g.lineStyle(2.5, 0x8a5a30, a);
  for (const dx of [-3, 3]) {
    const x0 = hx + dx, y0 = hy - 7;
    g.lineBetween(x0, y0, x0 - face * 4, y0 - 14);
    g.lineBetween(x0 - face * 2, y0 - 7, x0 + face * 4, y0 - 11);
    g.lineBetween(x0 - face * 3, y0 - 11, x0 - face * 9, y0 - 15);
  }
  g.fillStyle(0xff3020, a); g.fillCircle(hx + face * 15, hy - 1, 2.6); // red nose
}

/** Wrapped candy or a gift box sitting on the ground at (x, y), bobbing and glinting. */
export function treat(g: G, x: number, y: number, season: Season, seed: number, time: number): void {
  const bob = Math.sin(time * 0.006 + seed) * 2, by = y - 10 + bob;
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y, 22, 5);
  if (season === 'halloween') {
    const c = [0xff8a20, 0x9a4ad8, 0x50d060][seed % 3];
    g.fillStyle(c, 1); g.fillEllipse(x, by, 16, 11);
    g.fillTriangle(x - 8, by, x - 15, by - 6, x - 15, by + 6); g.fillTriangle(x + 8, by, x + 15, by - 6, x + 15, by + 6);
    g.fillStyle(0xffffff, 0.6); g.fillEllipse(x - 3, by - 2.5, 6, 3);
  } else {
    const c = [0xd82a2a, 0x2a6ad8, 0x2a9a4a][seed % 3];
    g.fillStyle(c, 1); g.fillRect(x - 10, by - 9, 20, 17);
    g.fillStyle(0xffd040, 1); g.fillRect(x - 2, by - 9, 4, 17); g.fillRect(x - 10, by - 2, 20, 4);
    g.fillEllipse(x - 4, by - 11, 8, 5); g.fillEllipse(x + 4, by - 11, 8, 5);
  }
  if (Math.sin(time * 0.01 + seed) > 0.85) { g.fillStyle(0xffffff, 0.9); g.fillCircle(x + 6, by - 7, 1.8); }
}

/** Decorations on a building front: x0 = screen left, w = width, top = roof line y, floor = ground,
 *  doors = screen x of each door's left edge (66 px wide). */
export function buildingFestive(g: G, season: Season, x0: number, w: number, roofY: (sx: number) => number, floor: number, doors: number[], doorH: number, time: number, a = 1): void {
  if (season === 'christmas') {
    // Light string sagging along the flat top of the roof line only (t58: never across slopes,
    // dormers or a lower terrace), bulbs blinking in two groups.
    const n = Math.max(4, Math.floor(w / 34));
    let top = Infinity;
    for (let i = 0; i <= n; i++) top = Math.min(top, roofY(x0 + (w * i) / n));
    g.lineStyle(2, 0x1e3a22, a);
    for (let i = 0; i < n; i++) {
      const xa = x0 + (w * i) / n, xb = x0 + (w * (i + 1)) / n;
      const ya = roofY(xa), yb = roofY(xb), mid = (ya + yb) / 2;
      if (ya > top + 2 || yb > top + 2) continue;
      g.lineBetween(xa, ya + 4, (xa + xb) / 2, mid + 12); g.lineBetween((xa + xb) / 2, mid + 12, xb, yb + 4);
      const on = (Math.floor(time / 600) + i) % 2 === 0, c = BULBS[i % 4], bx = (xa + xb) / 2, by = mid + 17;
      if (on) { g.fillStyle(c, 0.3 * a); g.fillCircle(bx, by, 8); }
      g.fillStyle(c, (on ? 1 : 0.45) * a); g.fillEllipse(bx, by, 6, 9);
    }
    // Wreath with a red bow above each door.
    for (const d of doors) {
      const cx = d + 33, cy = floor - doorH - 32;
      g.lineStyle(6, 0x1e7a34, a); g.strokeCircle(cx, cy, 11);
      g.fillStyle(0xe02a2a, a); g.fillCircle(cx - 6, cy - 7, 2.2); g.fillCircle(cx + 7, cy - 4, 2.2); g.fillCircle(cx + 2, cy + 9, 2.2);
      g.fillTriangle(cx, cy + 10, cx - 8, cy + 6, cx - 8, cy + 15); g.fillTriangle(cx, cy + 10, cx + 8, cy + 6, cx + 8, cy + 15);
    }
    return;
  }
  // Halloween: cobwebs in the top corners, a jack-o-lantern beside each door.
  g.lineStyle(1.2, 0xe8e0f0, 0.7 * a);
  for (const [cx, dir] of [[x0, 1], [x0 + w, -1]] as [number, number][]) {
    const cy = roofY(cx + dir * 2);
    for (const ang of [0, 0.4, 0.8, 1.2, 1.57]) g.lineBetween(cx, cy, cx + dir * Math.cos(ang) * 40, cy + Math.sin(ang) * 40);
    for (const r of [14, 26, 38]) {
      let px = cx + dir * r, py = cy;
      for (const ang of [0.4, 0.8, 1.2, 1.57]) { const nx = cx + dir * Math.cos(ang) * r, ny = cy + Math.sin(ang) * r; g.lineBetween(px, py, nx, ny); px = nx; py = ny; }
    }
  }
  for (const d of doors) {
    const px = d - 18, py = floor - 2, lit = 0.7 + 0.3 * Math.sin(time * 0.015 + d);
    g.fillStyle(0xff9a30, 0.15 * lit * a); g.fillCircle(px, py - 10, 26);
    g.fillStyle(0xd86a10, a); g.fillEllipse(px - 5, py - 9, 12, 17); g.fillEllipse(px + 5, py - 9, 12, 17);
    g.fillStyle(0xff8a20, a); g.fillEllipse(px, py - 9, 14, 18);
    g.fillStyle(0x3a6a2a, a); g.fillRect(px - 1.5, py - 21, 3, 4);
    g.fillStyle(0xffe060, lit * a);
    g.fillTriangle(px - 5, py - 11, px - 1, py - 11, px - 3, py - 15); g.fillTriangle(px + 1, py - 11, px + 5, py - 11, px + 3, py - 15);
    g.fillTriangle(px - 5, py - 7, px + 5, py - 7, px, py - 3);
  }
}

/** t54: hangar (top-down) decorations: Christmas light strings along the walls, a tree with
 *  presents; Halloween cobweb corners, jack-o-lanterns and a purple-orange glow. */
export function hangarFestive(g: G, season: Season, time: number, W: number, H: number, margin: number): void {
  g.clear();
  if (season === 'christmas') {
    for (const wx of [margin + 6, W - margin - 6]) {
      for (let i = 0; i < 18; i++) {
        const y = 60 + i * ((H - 120) / 17), on = (Math.floor(time / 500) + i) % 2 === 0, c = BULBS[i % 4];
        if (on) { g.fillStyle(c, 0.25); g.fillCircle(wx, y, 9); }
        g.fillStyle(c, on ? 1 : 0.45); g.fillCircle(wx, y, 3.2);
      }
    }
    // Tree from above: layered star of greens, a gold star, presents around it.
    const tx = 120, ty = 150;
    for (const [r, c] of [[46, 0x1a6a2e], [34, 0x1e7a34], [22, 0x2a8a3a]] as const) {
      g.fillStyle(c, 1);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + r; g.fillTriangle(tx, ty, tx + Math.cos(a) * r, ty + Math.sin(a) * r, tx + Math.cos(a + 0.5) * r * 0.7, ty + Math.sin(a + 0.5) * r * 0.7); }
    }
    for (let k = 0; k < 7; k++) { const a = k * 0.9, on = (Math.floor(time / 400) + k) % 2 === 0; g.fillStyle(BULBS[k % 4], on ? 1 : 0.4); g.fillCircle(tx + Math.cos(a) * 28, ty + Math.sin(a) * 28, 3); }
    g.fillStyle(0xffd040, 1); g.fillCircle(tx, ty, 6);
    for (const [px, py, c] of [[170, 190, 0xd82a2a], [80, 205, 0x2a6ad8], [150, 92, 0x2a9a4a]] as const) {
      g.fillStyle(c, 1); g.fillRect(px - 10, py - 10, 20, 20); g.fillStyle(0xffd040, 1); g.fillRect(px - 2, py - 10, 4, 20); g.fillRect(px - 10, py - 2, 20, 4);
    }
    return;
  }
  g.fillStyle(0x7a3aa8, 0.08); g.fillRect(0, 0, W, H);
  g.lineStyle(1.2, 0xe8e0f0, 0.55);
  for (const [cx, cy, dx, dy] of [[margin, 0, 1, 1], [W - margin, 0, -1, 1]] as [number, number, number, number][]) {
    for (const ang of [0, 0.4, 0.8, 1.2, 1.57]) g.lineBetween(cx, cy, cx + dx * Math.cos(ang) * 70, cy + dy * Math.sin(ang) * 70);
    for (const r of [22, 44, 66]) {
      let px = cx + dx * r, py = cy;
      for (const ang of [0.4, 0.8, 1.2, 1.57]) { const nx = cx + dx * Math.cos(ang) * r, ny = cy + dy * Math.sin(ang) * r; g.lineBetween(px, py, nx, ny); px = nx; py = ny; }
    }
  }
  for (const [px, py] of [[110, 120], [W - 110, 140], [140, H - 160], [W - 150, H - 180]] as const) {
    const lit = 0.7 + 0.3 * Math.sin(time * 0.012 + px);
    g.fillStyle(0xff9a30, 0.18 * lit); g.fillCircle(px, py, 40);
    g.fillStyle(0xd86a10, 1); g.fillCircle(px, py, 15);
    g.fillStyle(0xff8a20, 1); for (let k = 0; k < 6; k++) g.fillEllipse(px + Math.cos(k) * 6, py + Math.sin(k) * 6, 10, 10);
    g.fillStyle(0x3a6a2a, 1); g.fillCircle(px, py, 3.5);
    g.fillStyle(0xffe060, lit); g.fillCircle(px - 5, py + 8, 1.5); g.fillCircle(px + 5, py + 8, 1.5);
  }
}
