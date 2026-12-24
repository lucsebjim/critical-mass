// GroundDetail (t71) — extra texture for the playable ground in both play scenes, so it reads as
// pixel-art terrain instead of a flat fill: a lit lip along the surface, specks and pebbles in the
// soil, a darker band of dirt lower down, and grass clumps or stones with lit tips on top.
// World-anchored (hashed by world x) so it scrolls with the ground. Visual only.
import type Phaser from 'phaser';

const W = 1280, H = 720;

function hash(n: number): number {
  const s = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}
function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

export interface GroundLook { fill: number; surface: number; band: number; decorColor: number; decor: string }

export function drawGroundDetail(
  g: Phaser.GameObjects.Graphics, camX: number, groundY: (worldX: number) => number, gr: GroundLook,
  extras: { flowers: number[]; mushrooms: boolean } = { flowers: [], mushrooms: false },
): void {
  const light = mix(gr.surface, 0xffffff, 0.3), dark = mix(gr.fill, 0x000000, 0.28), speck = mix(gr.fill, 0xffffff, 0.12);
  // Lit lip just under the surface line.
  for (let sx = -((camX % 6) + 6) % 6; sx < W; sx += 6) {
    const y = groundY(sx + camX);
    g.fillStyle(light, 0.55); g.fillRect(sx, y - 1, 6, 3);
  }
  // Soil specks and pebbles, denser near the top.
  const GAP = 14;
  for (let n = Math.floor(camX / GAP) - 1; n <= Math.floor((camX + W) / GAP) + 1; n++) {
    const wx = n * GAP, sx = wx - camX, top = groundY(wx);
    for (let k = 0; k < 3; k++) {
      const r = hash(n * 3.1 + k), r2 = hash(n * 7.7 + k * 1.3);
      const y = top + 10 + Math.pow(r2, 1.6) * (H - top);
      if (y > H) continue;
      const x = sx + r * GAP;
      if (r > 0.82) { // pebble with a lit top
        g.fillStyle(dark, 0.9); g.fillRect(x, y, 6, 3);
        g.fillStyle(speck, 0.9); g.fillRect(x, y - 1, 4, 1.5);
      } else {
        g.fillStyle(r > 0.5 ? speck : dark, 0.45); g.fillRect(x, y, 3, 3);
      }
    }
  }
  // Grass clumps / stones on top, lit at the tips.
  const CG = 22;
  for (let n = Math.floor(camX / CG) - 1; n <= Math.floor((camX + W) / CG) + 1; n++) {
    const r = hash(n * 5.3 + 2);
    if (r < 0.4) continue;
    const wx = n * CG + hash(n * 1.9) * CG, sx = wx - camX, y = groundY(wx) + 1;
    if (gr.decor === 'grass' || gr.decor === 'reeds') {
      const blades = 3 + Math.floor(r * 3);
      for (let b = 0; b < blades; b++) {
        const bx = sx + (b - blades / 2) * 3, h = 6 + hash(n + b) * 10;
        g.fillStyle(gr.decorColor, 1); g.fillRect(bx, y - h, 2, h);
        g.fillStyle(mix(gr.decorColor, 0xffffff, 0.35), 1); g.fillRect(bx, y - h, 2, 2);
      }
    } else {
      g.fillStyle(dark, 1); g.fillRect(sx - 5, y - 4, 10, 5);
      g.fillStyle(light, 0.8); g.fillRect(sx - 4, y - 5, 6, 2);
    }
  }
  // t74: little details: flowers between the grass and mushrooms in damp places.
  const FG = 37;
  for (let n = Math.floor(camX / FG) - 1; n <= Math.floor((camX + W) / FG) + 1; n++) {
    const r = hash(n * 8.17 + 5);
    const wx = n * FG + hash(n * 2.9) * FG, sx = wx - camX, y = groundY(wx);
    if (extras.flowers.length && r > 0.55) {
      const c = extras.flowers[n % extras.flowers.length], h = 5 + hash(n * 4.4) * 7;
      g.fillStyle(gr.decorColor, 1); g.fillRect(sx, y - h, 2, h);
      g.fillStyle(c, 1); g.fillRect(sx - 2, y - h - 3, 6, 3); g.fillRect(sx, y - h - 5, 2, 7);
      g.fillStyle(0xffe880, 1); g.fillRect(sx, y - h - 3, 2, 3);
    } else if (extras.mushrooms && r < 0.12) {
      g.fillStyle(0xe8dcc8, 1); g.fillRect(sx - 1, y - 6, 3, 6);
      g.fillStyle(r < 0.06 ? 0xd83a2a : 0xb88a5a, 1); g.fillRect(sx - 4, y - 9, 9, 4);
      g.fillStyle(0xffffff, 0.9); g.fillRect(sx - 2, y - 9, 2, 2);
    }
  }
}
