// Atmosphere (t70) — the HD-2D finish for each level, drawn as crisp pixel layers (no blur):
// light beams from the sun / moon, glowing particles that fit the level (fireflies, snow, dust,
// embers, ash, moon dust), soft shading at the top and bottom of the screen, and dark foreground
// framing (leaves, pines, rocks, rubble) that scrolls faster than the world for depth.
// Visual only: uses hashed noise, never the game rng.
import Phaser from 'phaser';
import type { LevelId } from '../../state/levels';
import { getBiome } from '../theme/biomes';
import { ATMOS, type AtmosLook } from '../theme/atmosphere';

const W = 1280, H = 720;

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class Atmosphere {
  private light: Phaser.GameObjects.Graphics;
  private shade: Phaser.GameObjects.Graphics;
  private frame: Phaser.GameObjects.Graphics;
  /** t74: colour grade (multiply) and little life (critters, falling leaves / petals). */
  private grade: Phaser.GameObjects.Graphics;
  private life: Phaser.GameObjects.Graphics;
  private look: AtmosLook;
  private sun: { x: number; y: number };

  constructor(scene: Phaser.Scene, level: LevelId, private readonly mode: 'air' | 'ground') {
    this.look = ATMOS[level];
    const b = getBiome(level).body;
    this.sun = { x: b.x, y: b.y };
    this.shade = scene.add.graphics().setDepth(4.25);
    this.light = scene.add.graphics().setDepth(4.3).setBlendMode(Phaser.BlendModes.ADD);
    this.frame = scene.add.graphics().setDepth(4.35);
    this.life = scene.add.graphics().setDepth(4.36);
    this.grade = scene.add.graphics().setDepth(4.24).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  /** t72: switch to another level's look (the menu shows the level being browsed). */
  setLevel(level: LevelId): void {
    this.look = ATMOS[level];
    const b = getBiome(level).body;
    this.sun = { x: b.x, y: b.y };
  }

  draw(time: number, camX: number): void {
    const t = time / 1000, L = this.look;
    // Shading: darker toward the top (canopy / sky depth) and the bottom (foreground ground).
    const s = this.shade;
    s.clear();
    for (let i = 0; i < 8; i++) {
      s.fillStyle(L.shadeColor, L.shadeTop * (1 - i / 8)); s.fillRect(0, i * 18, W, 18);
      s.fillStyle(L.shadeColor, L.shadeBottom * (1 - i / 8)); s.fillRect(0, H - (i + 1) * 14, W, 14);
      // t74: soft side vignette in steps.
      s.fillStyle(L.shadeColor, 0.22 * (1 - i / 8)); s.fillRect(i * 16, 0, 16, H); s.fillRect(W - (i + 1) * 16, 0, 16, H);
    }
    // t74: colour grade, multiplied over everything below (warm in the desert, cool in the snow...).
    this.grade.clear(); this.grade.fillStyle(L.grade, 1); this.grade.fillRect(0, 0, W, H);
    this.drawLife(t, camX);

    // Light beams fanning out from the sun / moon, slowly breathing.
    const g = this.light;
    g.clear();
    if (L.rays > 0) {
      // t71: a few wide, soft sunbeams (each built from nested layers so the edges fade in steps)
      // that sway and breathe slowly, instead of thin searchlight streaks.
      const ox = this.sun.x, oy = Math.min(this.sun.y, 120);
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + L.rayLean + (i - 1) * 0.3 + Math.sin(t * 0.12 + i * 2.1) * 0.05;
        const len = 1100, k = L.rays * (0.6 + 0.4 * Math.sin(t * 0.35 + i * 1.9));
        const nx = -Math.sin(a), ny = Math.cos(a);
        const ex = ox + Math.cos(a) * len, ey = oy + Math.sin(a) * len;
        for (const [wTop, wBot, f] of [[40, 260, 0.35], [26, 170, 0.45], [12, 90, 0.6]] as const) {
          const bw = wBot * (0.8 + 0.3 * hash(i + 7));
          g.fillStyle(L.light, k * f);
          g.fillTriangle(ox + nx * wTop, oy + ny * wTop, ex + nx * bw, ey + ny * bw, ex - nx * bw, ey - ny * bw);
          g.fillTriangle(ox + nx * wTop, oy + ny * wTop, ox - nx * wTop, oy - ny * wTop, ex - nx * bw, ey - ny * bw);
        }
      }
    }
    // Particles that fit the level; each is a 1–2 art-pixel square with a faint glow.
    const m = L.motes;
    for (let i = 0; i < m.count; i++) {
      const h1 = hash(i + 1), h2 = hash(i + 50), h3 = hash(i + 99);
      const par = 0.4 + h3 * 0.8;
      let x = ((h1 * (W + 200) - camX * par * 0.3) % (W + 200) + W + 200) % (W + 200) - 100;
      let y: number, a = 1;
      switch (m.kind) {
        case 'firefly':
          x += Math.sin(t * (0.6 + h2) + i) * 30;
          y = 330 + h2 * 330 + Math.sin(t * (0.9 + h1) + i * 2) * 24;
          a = Math.max(0, Math.sin(t * (1.2 + h3 * 1.5) + i * 3)) ** 2;
          break;
        case 'snow': case 'ash':
          y = ((h2 * H + t * (m.kind === 'snow' ? 40 + h3 * 50 : 14 + h3 * 16)) % (H + 20)) - 10;
          x += Math.sin(t * 0.8 + i) * 18 + t * (m.kind === 'ash' ? 10 : 4);
          x = ((x % (W + 40)) + W + 40) % (W + 40) - 20;
          a = 0.6 + 0.4 * h3;
          break;
        case 'ember':
          y = H - ((h2 * H + t * (30 + h3 * 40)) % (H + 20));
          x += Math.sin(t * 1.3 + i) * 22;
          a = Math.max(0, 1 - (H - y) / H) * (0.5 + 0.5 * Math.sin(t * 6 + i));
          break;
        default: // dust: lazy drift in the light
          y = 200 + h2 * 460 + Math.sin(t * 0.4 + i) * 20;
          x += t * 6 * (h3 - 0.3);
          x = ((x % (W + 40)) + W + 40) % (W + 40) - 20;
          a = 0.35 + 0.35 * Math.sin(t * 0.7 + i * 1.3);
      }
      const sz = 3;
      if (m.glow) { g.fillStyle(m.color, 0.22 * a); g.fillRect(x - 3, y, 9, 3); g.fillRect(x, y - 3, 3, 9); }
      g.fillStyle(m.color, a); g.fillRect(x, y, sz, sz);
    }

    // Foreground framing: dark silhouettes that scroll faster than the world (closest layer).
    const f = this.frame;
    f.clear();
    if (L.frame.kind === 'none') return;
    const fx = -camX * 1.4;
    const span = 1700;
    for (let n = Math.floor(-fx / span) - 1; n <= Math.floor((W - fx) / span) + 1; n++) {
      const bx = fx + n * span;
      const r = hash(n * 7.3);
      this.frameBottom(f, bx + 60 + r * 120, L);
      this.frameBottom(f, bx + 900 + r * 200, L);
      if (this.mode === 'ground') this.frameTop(f, bx + 300 + r * 300, L);
    }
  }

  /** t74: birds / butterflies / bats flying about, and leaves or petals drifting down. */
  private drawLife(t: number, camX: number): void {
    const g = this.life, L = this.look;
    g.clear();
    const n = L.critters === 'butterflies' ? 7 : L.critters === 'none' ? 0 : 5;
    for (let i = 0; i < n; i++) {
      const h1 = hash(i * 3.7 + 11), h2 = hash(i * 5.1 + 3), h3 = hash(i * 9.3 + 7);
      const span = W + 400;
      if (L.critters === 'birds') {
        // Small flock gliding across the sky with flapping wings.
        let x = ((h1 * span + t * (40 + h3 * 30) - camX * 0.15) % span + span) % span - 200;
        const y = 120 + h2 * 160 + Math.sin(t * 0.7 + i) * 10;
        const flap = Math.sin(t * 8 + i * 2) * 4;
        g.lineStyle(3, 0x1a1a22, 1);
        g.lineBetween(x - 9, y - flap, x, y); g.lineBetween(x, y, x + 9, y - flap);
        x += 0;
      } else if (L.critters === 'bats') {
        const x = ((h1 * span - t * (60 + h3 * 40) - camX * 0.2) % span + span) % span - 200;
        const y = 110 + h2 * 200 + Math.sin(t * 3 + i * 1.7) * 26;
        const flap = Math.sin(t * 14 + i) > 0 ? 6 : -2;
        g.fillStyle(0x0c0a10, 1);
        g.fillTriangle(x - 12, y - flap, x, y + 2, x - 3, y - 3); g.fillTriangle(x + 12, y - flap, x, y + 2, x + 3, y - 3);
        g.fillRect(x - 2, y - 3, 4, 5);
      } else if (L.critters === 'butterflies') {
        const x = ((h1 * span + Math.sin(t * 0.5 + i) * 80 - camX * 0.9) % span + span) % span - 200;
        const y = 430 + h2 * 180 + Math.sin(t * 2.3 + i * 2) * 20;
        const open = Math.abs(Math.sin(t * 12 + i * 3));
        const col = [0xffd040, 0xff6ad8, 0x6ad8ff, 0xffffff][i % 4];
        g.fillStyle(col, 1);
        g.fillRect(x - 3 - open * 3, y - 3, 3 + open * 3, 4); g.fillRect(x + 1, y - 3, 3 + open * 3, 4);
        g.fillStyle(0x1a1410, 1); g.fillRect(x - 1, y - 4, 2, 6);
      }
    }
    if (L.fall) {
      for (let i = 0; i < 22; i++) {
        const h1 = hash(i * 2.3 + 40), h2 = hash(i * 7.9 + 41), h3 = hash(i * 4.1 + 42);
        const y = ((h2 * H + t * (22 + h3 * 22)) % (H + 40)) - 20;
        let x = h1 * (W + 100) - 50 + Math.sin(t * 1.4 + i * 2.1) * 30 + t * 12 - camX * 0.4;
        x = ((x % (W + 100)) + W + 100) % (W + 100) - 50;
        const tilt = Math.sin(t * 3 + i) > 0;
        g.fillStyle(L.fall[i % L.fall.length], 1);
        if (tilt) g.fillRect(x, y, 6, 3); else g.fillRect(x, y, 3, 6);
      }
    }
  }

  private frameBottom(g: Phaser.GameObjects.Graphics, x: number, L: AtmosLook): void {
    if (x < -300 || x > W + 300) return;
    const c = L.frame.color, base = H + 6;
    g.fillStyle(c, 1);
    switch (L.frame.kind) {
      case 'leaves':
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * 0.32, len = 90 + hash(x + i) * 60;
          const tx = x + Math.cos(a) * len, ty = base + Math.sin(a) * len;
          g.fillTriangle(x - 10, base, x + 10, base, tx, ty);
          g.fillEllipse((x + tx) / 2 + Math.cos(a + 1.2) * 10, (base + ty) / 2 + Math.sin(a + 1.2) * 10, 34, 14);
        }
        break;
      case 'pines':
        for (let i = 0; i < 4; i++) g.fillTriangle(x - 70 + i * 12, base - i * 40, x + 70 - i * 12, base - i * 40, x, base - 80 - i * 40);
        break;
      case 'rocks':
        g.fillEllipse(x, base, 260, 120); g.fillEllipse(x + 110, base + 10, 160, 90);
        g.fillStyle(L.frame.edge, 1); g.fillEllipse(x - 20, base - 52, 140, 14);
        break;
      case 'rubble':
        g.fillRect(x - 120, base - 50, 90, 60); g.fillTriangle(x - 40, base, x + 20, base - 110, x + 80, base);
        g.fillRect(x + 60, base - 30, 120, 40);
        g.fillStyle(L.frame.edge, 1); g.fillRect(x + 6, base - 100, 6, 70);
        break;
    }
  }

  private frameTop(g: Phaser.GameObjects.Graphics, x: number, L: AtmosLook): void {
    if (x < -300 || x > W + 300) return;
    const c = L.frame.color;
    g.fillStyle(c, 1);
    if (L.frame.kind === 'leaves') {
      for (let i = 0; i < 9; i++) {
        const lx = x - 160 + i * 40, ly = -10 + Math.abs(i - 4) * -6;
        g.fillEllipse(lx, ly + 40, 70, 46);
        g.fillRect(lx - 1, ly + 50, 3, 40 + hash(lx) * 70); // hanging vine
      }
    } else if (L.frame.kind === 'pines') {
      g.fillRect(x - 6, 0, 12, 70);
      for (let i = 0; i < 3; i++) g.fillTriangle(x - 60 + i * 10, 20 + i * 24, x + 60 - i * 10, 20 + i * 24, x, 70 + i * 24);
    } else if (L.frame.kind === 'rubble') {
      g.fillRect(x - 200, 0, 260, 26); g.fillTriangle(x - 200, 26, x - 120, 26, x - 170, 70); // broken overpass
    }
  }

  destroy(): void { this.light.destroy(); this.shade.destroy(); this.frame.destroy(); this.grade.destroy(); this.life.destroy(); }
}
