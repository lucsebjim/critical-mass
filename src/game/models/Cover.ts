// Cover (t70): crates, sandbags and barrels for the ground assault, shared with the gallery page.
import type Phaser from 'phaser';
import type { Biome } from '../theme/biomes';

export type CoverKind = 'crate' | 'sandbag' | 'barrel' | 'slab';

export function drawCover(
  g: Phaser.GameObjects.Graphics, kind: CoverKind | string, x: number, top: number, w: number, h: number,
  kit: Biome['hangar']['local']['kit'],
): void {
  if (kind === 'crate') {
    g.fillStyle(kit.crateDark, 1); g.fillRect(x, top, w, h);
    g.fillStyle(kit.crate, 1); g.fillRect(x + 4, top + 4, w - 8, h - 8);
    g.lineStyle(4, kit.crateDark, 1);
    g.lineBetween(x + 4, top + 4, x + w - 4, top + h - 4); g.lineBetween(x + w - 4, top + 4, x + 4, top + h - 4);
    g.fillStyle(kit.strap, 1); g.fillRect(x + w * 0.2, top, 6, h); g.fillRect(x + w * 0.8 - 6, top, 6, h);
  } else if (kind === 'sandbag') {
    const rows = Math.max(2, Math.round(h / 18));
    for (let r = 0; r < rows; r++) {
      const y = top + h - (r + 1) * (h / rows) + 2, off = r % 2 ? 14 : 0;
      for (let bx = x - off; bx < x + w; bx += 28) {
        const l = Math.max(x, bx), rr = Math.min(x + w, bx + 28);
        if (rr - l < 6) continue;
        g.fillStyle(kit.sandbagDark, 1); g.fillRoundedRect(l, y, rr - l, h / rows + 2, 6);
        g.fillStyle(kit.sandbag, 1); g.fillRoundedRect(l + 2, y + 1, rr - l - 4, h / rows - 3, 5);
      }
    }
  } else {
    g.fillStyle(kit.barrel, 1); g.fillRect(x, top, w, h);
    g.fillStyle(kit.barrelTop, 1); g.fillRect(x, top, w, 6);
    g.fillStyle(kit.barrelRed, 1); g.fillRect(x, top + h * 0.3, w, 7); g.fillRect(x, top + h * 0.7, w, 7);
  }
}
