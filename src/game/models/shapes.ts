// Small helpers for drawing vector models in local coordinates with Phaser Graphics.
import type Phaser from 'phaser';
import { pts } from '../effects/points';

/** Mixes a colour toward white (f > 0) or black (f < 0). */
export function tone(c: number, f: number): number {
  const ch = (v: number) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f));
  return (ch((c >> 16) & 255) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255);
}

/** Outline colour used around shaded models (t31). */
export const INK = 0x0c0b0a;

/** Maps local model coordinates to screen space: translate, optional mirror, rotate, scale. */
export class Xform {
  private c: number;
  private s: number;
  constructor(
    public readonly g: Phaser.GameObjects.Graphics,
    private readonly ox: number,
    private readonly oy: number,
    rot = 0,
    private readonly flip = 1,
    private readonly scale = 1,
    /** t43: squash across the model (a plane mid-roll is seen edge-on). */
    private readonly squash = 1,
  ) {
    this.c = Math.cos(rot);
    this.s = Math.sin(rot);
  }

  p(x: number, y: number): { x: number; y: number } {
    const lx = x * this.flip * this.scale, ly = y * this.scale * this.squash;
    return { x: this.ox + lx * this.c - ly * this.s, y: this.oy + lx * this.s + ly * this.c };
  }

  poly(color: number, points: [number, number][], alpha = 1): void {
    this.g.fillStyle(color, alpha);
    this.g.fillPoints(pts(points.map(([x, y]) => this.p(x, y))), true);
  }

  rect(color: number, x: number, y: number, w: number, h: number, alpha = 1): void {
    this.poly(color, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], alpha);
  }

  circle(color: number, x: number, y: number, r: number, alpha = 1): void {
    const q = this.p(x, y);
    this.g.fillStyle(color, alpha);
    this.g.fillCircle(q.x, q.y, r * this.scale);
  }

  line(color: number, width: number, x1: number, y1: number, x2: number, y2: number, alpha = 1): void {
    const a = this.p(x1, y1), b = this.p(x2, y2);
    this.g.lineStyle(width * this.scale, color, alpha);
    this.g.lineBetween(a.x, a.y, b.x, b.y);
  }

  /** Closed outline around a polygon (t31: gives shapes a crisp edge). */
  stroke(color: number, width: number, points: [number, number][], alpha = 1): void {
    this.g.lineStyle(width * this.scale, color, alpha);
    this.g.strokePoints(pts(points.map(([x, y]) => this.p(x, y))), true, true);
  }

  /** Filled polygon with a thin dark outline. */
  inked(color: number, points: [number, number][], alpha = 1, ink = 0.5): void {
    this.stroke(INK, ink, points, 0.55 * alpha);
    this.poly(color, points, alpha);
  }

  /**
   * Shaded limb (t31): dark outline, the base colour, then a thin lit stripe on the upper side
   * (light comes from above) and a shadow stripe underneath, so arms and legs look round.
   */
  limb(color: number, width: number, x1: number, y1: number, x2: number, y2: number, alpha = 1): void {
    this.line(INK, width + 0.55, x1, y1, x2, y2, 0.5 * alpha);
    this.line(color, width, x1, y1, x2, y2, alpha);
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    // Normal pointing up in local space (y down), so the light side is always on top.
    let nx = dy / len, ny = -dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const o = width * 0.26;
    this.line(tone(color, 0.32), width * 0.3, x1 + nx * o, y1 + ny * o, x2 + nx * o, y2 + ny * o, 0.75 * alpha);
    this.line(tone(color, -0.45), width * 0.28, x1 - nx * o, y1 - ny * o, x2 - nx * o, y2 - ny * o, 0.6 * alpha);
  }

  /** Ellipse approximated by a polygon (keeps rotation/mirroring correct). */
  ellipse(color: number, cx: number, cy: number, rx: number, ry: number, alpha = 1, from = 0, to = Math.PI * 2): void {
    const n = 14;
    const ptsList: [number, number][] = [];
    const full = to - from >= Math.PI * 2 - 1e-6;
    if (!full) ptsList.push([cx, cy]);
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      ptsList.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    this.poly(color, ptsList, alpha);
  }
}
