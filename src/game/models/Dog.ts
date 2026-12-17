// Dog (t71): the attack dog's body (gallop, tail, head with a bite), shared with the gallery page.
import type Phaser from 'phaser';

const fur = 0x5a4430, dark = 0x2a2018, belly = 0x8a6a48;

/** Draws the dog standing on (x, y) facing f; returns the head centre. */
export function drawDogBody(
  a: Phaser.GameObjects.Graphics, x: number, y: number, f: 1 | -1, move: number, walk: number, recoilT: number, t: number, al = 1,
): { hx: number; hy: number } {
    const run = move, ph = walk * 2.4, bob = Math.sin(ph * 2) * 2.5 * run;
    const by = y - 28 + bob, lunge = recoilT > 0 ? Math.sin((0.25 - recoilT) / 0.25 * Math.PI) * 10 : 0;
    // Legs: gallop (front and back pairs swing opposite) or stand.
    const leg = (hx: number, ph0: number, col: number) => {
      const sw = Math.sin(ph + ph0) * 14 * run;
      const kx = x + f * (hx + sw * 0.4), ky = by + 14;
      a.lineStyle(4.5, col, al); a.lineBetween(x + f * hx, by + 4, kx, ky);
      a.lineBetween(kx, ky, x + f * (hx + sw), y - 1);
    };
    leg(-16, Math.PI, dark); leg(14, 0, dark);
    // Tail, body, chest.
    const wag = Math.sin(t * 0.02) * 6;
    a.lineStyle(4, fur, al); a.lineBetween(x - f * 24, by - 2, x - f * 36, by - 10 + wag);
    a.fillStyle(fur, al); a.fillEllipse(x + f * lunge * 0.3, by, 52, 22);
    a.fillStyle(belly, al); a.fillEllipse(x + f * (4 + lunge * 0.3), by + 6, 36, 9);
    a.fillStyle(dark, al); a.fillEllipse(x - f * 4, by - 6, 30, 9); // saddle
    leg(-10, Math.PI + 1.2, fur); leg(20, 1.2, fur);
    // Head: neck, skull, snout, ear, eye, jaw (opens on a bite), collar.
    const hx = x + f * (28 + lunge), hy = by - 12;
    a.lineStyle(10, fur, al); a.lineBetween(x + f * 16, by - 4, hx, hy + 2);
    a.fillStyle(fur, al); a.fillCircle(hx, hy, 9);
    a.fillStyle(fur, al); a.fillRect(hx + (f === 1 ? 4 : -16), hy - 2, 12, 7);
    a.fillStyle(dark, al); a.fillCircle(hx + f * 15, hy - 1, 2.2);
    a.fillStyle(dark, al); a.fillTriangle(hx - f * 3, hy - 6, hx - f * 8, hy - 18, hx + f * 2, hy - 8);
    a.fillStyle(0xffd040, al); a.fillCircle(hx + f * 4, hy - 3, 1.6);
    const open = recoilT > 0 ? 6 : 1;
    a.fillStyle(0xa03030, al); a.fillRect(hx + (f === 1 ? 4 : -16), hy + 5, 12, open);
    a.fillStyle(fur, al); a.fillRect(hx + (f === 1 ? 4 : -16), hy + 5 + open, 11, 3);
    a.lineStyle(3, 0xc03a2a, al); a.lineBetween(x + f * 18, by - 9, x + f * 22, by + 2);
    return { hx, hy };
}
