// Menu airbase (t56) — a busy forward airbase in front of the menu scenery: perimeter fence,
// control tower with a lit cab and beacon, arched hangars with lit doors and jets inside, radar,
// fuel tanks, floodlights, windsock and flags; an apron with parked jets, a fuel truck driving and
// ground crew walking; a runway with chasing approach lights, and a jet taking off every so often.
// Colours come from the biome (hangar walls, lamps, ground). Visual only: no game state.
import Phaser from 'phaser';
import type { Biome } from '../theme/biomes';
import { drawJet } from '../models/Vehicles';
import { basePose, drawSoldierRig } from '../models/SoldierRig';
import type { SoldierPalette } from '../theme/factions';
import { playerJet } from '../theme/loadoutTheme';
import { hash01 } from './Backdrop';

const W = 1280;
/** Ground line where the base stands, the apron, and the runway band. */
const BASE_Y = 598, APRON_Y = 624, RWY_TOP = 646, RWY_BOT = 686;
/* Hangar arch radius = half its width (220 px). */
/** The base repeats every LOOP px of its own layer. */
const LOOP = 2600;
const PARALLAX = 0.7;

function shade(c: number, f: number): number {
  const ch = (s: number): number => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * f))) << s;
  return ch(16) | ch(8) | ch(0);
}

interface Item { kind: 'tower' | 'hangar' | 'radar' | 'tanks' | 'flood' | 'sock' | 'flag' | 'jet' | 'bags' | 'crates'; x: number; v: number }

export class MenuAirbase {
  private items: Item[] = [];
  private takeoffT = 3;
  private takeoff: { t: number } | null = null;
  private flights = 0;

  constructor(private biome: Biome, seed: number) { this.layout(seed); }

  setBiome(b: Biome): void { this.biome = b; }

  private layout(seed: number): void {
    const r = (k: number): number => hash01(seed * 7.1 + k);
    const plan: Item['kind'][] = ['hangar', 'flood', 'jet', 'tower', 'sock', 'bags', 'hangar', 'jet', 'tanks', 'flood', 'radar', 'flag', 'crates', 'hangar', 'jet', 'flood'];
    let x = 80;
    plan.forEach((kind, i) => {
      this.items.push({ kind, x, v: r(i) });
      x += kind === 'hangar' ? 260 : kind === 'tower' ? 150 : kind === 'jet' ? 150 : kind === 'tanks' ? 150 : 90;
    });
  }

  update(dt: number): void {
    if (this.takeoff) { this.takeoff.t += dt; if (this.takeoff.t > 7) this.takeoff = null; }
    else if ((this.takeoffT -= dt) <= 0) { this.takeoff = { t: 0 }; this.takeoffT = 9 + hash01(++this.flights) * 6; }
  }

  draw(g: Phaser.GameObjects.Graphics, camX: number, time: number): void {
    g.clear();
    const b = this.biome, t = time * 0.001;
    const wall = shade(b.hangar.wall, 1.35), rib = shade(b.hangar.wallRib, 1.3), dark = shade(b.hangar.wall, 0.7), lamp = b.hangar.lamp;
    const ground = b.ground.fill, surface = b.ground.surface;
    const off = camX * PARALLAX;
    const sx = (wx: number): number => {
      let x = ((wx - off) % LOOP + LOOP) % LOOP;
      if (x > W + 300) x -= LOOP;
      return x;
    };

    // Ground under the base, a lighter apron and the runway.
    g.fillStyle(ground, 1); g.fillRect(0, BASE_Y, W, 720 - BASE_Y);
    g.fillStyle(surface, 0.6); g.fillRect(0, BASE_Y, W, 3);
    g.fillStyle(shade(ground, 1.15), 1); g.fillRect(0, BASE_Y + 14, W, RWY_TOP - BASE_Y - 18);
    g.fillStyle(0x2a2c30, 1); g.fillRect(0, RWY_TOP, W, RWY_BOT - RWY_TOP);
    g.fillStyle(0x3a3c40, 1); g.fillRect(0, RWY_TOP, W, 3); g.fillRect(0, RWY_BOT - 3, W, 3);
    // Centre line dashes and tyre marks, moving with the camera.
    const rOff = camX % 90;
    g.fillStyle(0xe8e8e0, 0.85);
    for (let x = -rOff; x < W; x += 90) g.fillRect(x, (RWY_TOP + RWY_BOT) / 2 - 1.5, 46, 3);
    g.fillStyle(0x15161a, 0.5);
    for (let x = -((camX * 1.0) % 340); x < W; x += 340) { g.fillRect(x + 40, RWY_TOP + 10, 120, 2); g.fillRect(x + 60, RWY_BOT - 12, 90, 2); }
    // Edge lights: a chasing "rabbit" strobe along the near edge, steady along the far edge.
    const lOff = camX % 70;
    for (let i = 0, x = -lOff; x < W + 70; x += 70, i++) {
      g.fillStyle(0xffe8a0, 0.9); g.fillCircle(x, RWY_TOP - 2, 2);
      const chase = (Math.floor(t * 8) - i) % 12 === 0;
      g.fillStyle(chase ? 0xffffff : 0x6aa8ff, chase ? 1 : 0.8); g.fillCircle(x + 35, RWY_BOT + 3, chase ? 3.5 : 2);
      if (chase) { g.fillStyle(0xffffff, 0.25); g.fillCircle(x + 35, RWY_BOT + 3, 12); }
    }
    // Ground beyond the runway with a little grass / decor texture.
    g.fillStyle(shade(ground, 0.85), 1); g.fillRect(0, RWY_BOT + 8, W, 720 - RWY_BOT - 8);
    for (let i = 0; i < 40; i++) {
      const x = ((hash01(i * 3.1) * 2600 - camX * 1.1) % W + W) % W, y = RWY_BOT + 16 + hash01(i * 5.7) * 24;
      g.fillStyle(b.ground.decorColor, 0.7); g.fillRect(x, y, 2, 5);
    }

    // Perimeter fence behind the base.
    const fOff = (camX * 0.62) % 40;
    g.lineStyle(1.5, dark, 0.8);
    for (let x = -fOff; x < W; x += 40) g.lineBetween(x, BASE_Y, x, BASE_Y - 22);
    g.lineStyle(1, dark, 0.5);
    g.lineBetween(0, BASE_Y - 20, W, BASE_Y - 20); g.lineBetween(0, BASE_Y - 12, W, BASE_Y - 12); g.lineBetween(0, BASE_Y - 4, W, BASE_Y - 4);

    // t73: parked jets join the depth sort below (crew walk in front of or behind them).
    const parked: { y: number; draw: () => void }[] = [];
    for (const it of this.items) {
      const x = sx(it.x);
      if (x < -320 || x > W + 320) continue;
      if (it.kind === 'jet') { parked.push({ y: APRON_Y + 8, draw: () => this.drawItem(g, it, x, t, time, { wall, rib, dark, lamp }) }); continue; }
      this.drawItem(g, it, x, t, time, { wall, rib, dark, lamp });
    }

    // t69: the fuel truck and ground crew are depth-sorted by their feet, so a walker behind the truck
    // is hidden by it and one in front passes in front (no one walks "over" the truck).
    const movers: { y: number; draw: () => void }[] = [...parked];
    {
      const span = 900, ph = (t * 60) % (span * 2), dir = ph < span ? 1 : -1, wx = 300 + (ph < span ? ph : span * 2 - ph);
      const x = sx(wx), y = APRON_Y + 10;
      if (x > -100 && x < W + 100) movers.push({ y, draw: () => this.truck(g, x, y, dir, wall, dark, t) });
    }
    for (let i = 0; i < 5; i++) {
      const span = 220, ph = (t * (22 + i * 5) + i * 90) % (span * 2), dir = ph < span ? 1 : -1;
      const x = sx(400 + i * 470 + (ph < span ? ph : span * 2 - ph)), y = APRON_Y + (i % 2 ? 18 : 2);
      if (x > -20 && x < W + 20) movers.push({ y, draw: () => this.walker(g, x, y, dir, t * 6 + i, i) });
    }
    movers.sort((p, q) => p.y - q.y);
    for (const m of movers) m.draw();

    // Takeoff: rolls down the runway, rotates and climbs away to the right.
    if (this.takeoff) {
      const k = this.takeoff.t, roll = Math.min(k, 3.2);
      const x = -120 + roll * roll * 70 + Math.max(0, k - 3.2) * 460;
      const climb = Math.max(0, k - 2.4);
      const y = (RWY_TOP + RWY_BOT) / 2 - 10 - climb * climb * 70;
      const rot = -Math.min(0.32, climb * 0.25);
      if (climb > 0) { g.fillStyle(0x000000, 0.18 * Math.max(0, 1 - climb)); g.fillEllipse(x, RWY_BOT - 4, 80, 8); }
      drawJet(g, x, y, playerJet(), { facing: 1, rot, scale: 1.1, thrust: 1, time });
    }
  }

  private drawItem(g: Phaser.GameObjects.Graphics, it: Item, x: number, t: number, time: number, c: { wall: number; rib: number; dark: number; lamp: number }): void {
    const y = BASE_Y, blink = Math.sin(t * 3 + it.x) > 0.6;
    switch (it.kind) {
      case 'hangar': {
        // Arched hangar with ribs, an open lit door and a jet's nose peeking out.
        const w = 220, h = 96;
        g.fillStyle(c.wall, 1); g.slice(x + w / 2, y, w / 2, Math.PI, 0, false); g.fillPath();
        g.fillStyle(c.wall, 1); g.fillRect(x, y - h * 0.3, w, h * 0.3);
        g.lineStyle(2, c.rib, 1);
        for (let k = 1; k < 7; k++) { const xk = x + (w * k) / 7, u = (xk - x - w / 2) / (w / 2); g.lineBetween(xk, y, xk, y - Math.sqrt(Math.max(0, 1 - u * u)) * (w / 2) + 2); }
        g.fillStyle(0x000000, 0.18); g.slice(x + w / 2, y, w / 2, Math.PI * 1.5, 0, false); g.fillPath();
        const dw = 120, dh = 58, dx = x + (w - dw) / 2;
        g.fillStyle(c.lamp, 0.12); g.fillTriangle(dx, y, dx + dw, y, dx + dw / 2 + 140, y + 40);
        g.fillStyle(shade(c.lamp, 0.55), 1); g.fillRect(dx, y - dh, dw, dh);
        g.fillStyle(c.lamp, 0.4); g.fillRect(dx, y - dh, dw, 8);
        for (let k = 0; k < 3; k++) { g.fillStyle(0xfff6d8, 0.9); g.fillRect(dx + 16 + k * 38, y - dh + 2, 12, 3); }
        drawJet(g, dx + dw / 2 + 6, y - 18, playerJet(), { facing: 1, scale: 0.75, thrust: 0, time });
        g.fillStyle(shade(c.wall, 0.8), 1); g.fillRect(dx - 10, y - dh, 10, dh); g.fillRect(dx + dw, y - dh, 10, dh); // slid-back doors
        g.fillStyle(0xffd040, 1); g.fillRect(x + w / 2 - 18, y - h + 8, 36, 10);
        g.fillStyle(0x1a1a1a, 1); for (let k = 0; k < 3; k++) g.fillRect(x + w / 2 - 14 + k * 10, y - h + 10, 6, 6);
        break;
      }
      case 'tower': {
        // Control tower: tapering shaft, gallery, glass cab with lit windows, roof antennas, beacon.
        g.fillStyle(c.wall, 1); g.fillPoints([new Phaser.Math.Vector2(x - 16, y), new Phaser.Math.Vector2(x + 16, y), new Phaser.Math.Vector2(x + 11, y - 120), new Phaser.Math.Vector2(x - 11, y - 120)], true);
        g.fillStyle(0x000000, 0.2); g.fillRect(x + 2, y - 120, 10, 120);
        for (let k = 0; k < 4; k++) { g.fillStyle(c.lamp, 0.8); g.fillRect(x - 5, y - 30 - k * 24, 6, 8); }
        g.fillStyle(c.dark, 1); g.fillRect(x - 30, y - 128, 60, 8);
        g.fillStyle(c.dark, 1); g.fillRect(x - 26, y - 158, 52, 30);
        g.fillStyle(0x8ad0ff, 0.75); g.fillRect(x - 23, y - 154, 46, 20);
        g.fillStyle(c.lamp, 0.5); g.fillRect(x - 23, y - 140, 46, 6);
        g.fillStyle(0x10141a, 0.8); g.fillRect(x - 8, y - 150, 4, 10); g.fillRect(x + 6, y - 148, 4, 8); // controllers
        g.fillStyle(c.wall, 1); g.fillRect(x - 30, y - 164, 60, 6);
        g.lineStyle(2, c.dark, 1); g.lineBetween(x + 16, y - 164, x + 16, y - 196); g.lineBetween(x - 12, y - 164, x - 12, y - 182);
        const sw = Math.sin(t * 1.6) * 10;
        g.lineStyle(3, c.dark, 1); g.lineBetween(x - 4 - sw, y - 172, x - 4 + sw, y - 168);
        if (blink) { g.fillStyle(0xff3a2a, 0.35); g.fillCircle(x + 16, y - 198, 8); }
        g.fillStyle(0xff3a2a, blink ? 1 : 0.4); g.fillCircle(x + 16, y - 198, 2.6);
        break;
      }
      case 'radar': {
        g.lineStyle(2, c.dark, 1);
        g.lineBetween(x - 16, y, x, y - 70); g.lineBetween(x + 16, y, x, y - 70);
        for (let k = 1; k < 5; k++) g.lineBetween(x - 16 + k * 3, y - k * 14, x + 16 - k * 3, y - k * 14 - 8);
        const a = t * 1.8, w = Math.cos(a) * 32;
        g.fillStyle(c.wall, 1); g.fillEllipse(x, y - 78, Math.abs(w) * 2 + 4, 16);
        g.fillStyle(Math.cos(a) > 0 ? shade(c.wall, 1.2) : shade(c.wall, 0.75), 1); g.fillEllipse(x, y - 78, Math.abs(w) * 1.6 + 2, 11);
        g.lineStyle(2, c.dark, 1); g.lineBetween(x, y - 78, x + Math.sin(a) * 14, y - 90);
        break;
      }
      case 'tanks': {
        for (let k = 0; k < 2; k++) {
          const tx = x + k * 64, r = 26;
          g.fillStyle(c.wall, 1); g.fillRect(tx - r, y - 54, r * 2, 54); g.fillEllipse(tx, y - 54, r * 2, 12);
          g.fillStyle(0x000000, 0.18); g.fillRect(tx + 4, y - 54, r - 4, 54);
          g.fillStyle(0xd84a2a, 1); g.fillRect(tx - r, y - 34, r * 2, 6);
          g.lineStyle(1.5, c.dark, 1); g.lineBetween(tx - r + 4, y - 54, tx - r + 4, y);
        }
        g.lineStyle(3, c.dark, 1); g.lineBetween(x + 26, y - 12, x + 38, y - 12);
        break;
      }
      case 'flood': {
        // Floodlight pole with a soft cone down onto the apron.
        g.lineStyle(3, c.dark, 1); g.lineBetween(x, y + 4, x, y - 110);
        g.fillStyle(c.dark, 1); g.fillRect(x - 14, y - 116, 28, 8);
        for (let k = 0; k < 3; k++) { g.fillStyle(0xfff6d8, 1); g.fillRect(x - 12 + k * 9, y - 108, 6, 4); }
        g.fillStyle(c.lamp, 0.06); g.fillTriangle(x - 12, y - 104, x + 12, y - 104, x + 70, y + 40);
        g.fillStyle(c.lamp, 0.06); g.fillTriangle(x - 12, y - 104, x + 12, y - 104, x - 60, y + 40);
        g.fillStyle(c.lamp, 0.08); g.fillEllipse(x + 4, APRON_Y + 8, 150, 18);
        break;
      }
      case 'sock': {
        g.lineStyle(2, c.dark, 1); g.lineBetween(x, y, x, y - 60);
        const flap = Math.sin(t * 4) * 4;
        g.fillStyle(0xff6a20, 1); g.fillTriangle(x, y - 60, x, y - 50, x + 34, y - 56 + flap);
        g.fillStyle(0xffffff, 1); g.fillTriangle(x + 10, y - 59 + flap * 0.3, x + 10, y - 52 + flap * 0.3, x + 20, y - 56 + flap * 0.6);
        break;
      }
      case 'flag': {
        g.lineStyle(2, 0xc8ccd0, 1); g.lineBetween(x, y, x, y - 80);
        for (let k = 0; k < 6; k++) {
          const wv = Math.sin(t * 5 - k * 0.8) * 3;
          g.fillStyle(k % 2 ? 0x3a8fe0 : 0x2a6ac0, 1); g.fillRect(x + k * 6, y - 80 + wv, 6, 22);
        }
        g.fillStyle(0xffffff, 0.9); g.fillCircle(x + 12, y - 70 + Math.sin(t * 5 - 1.6) * 3, 4);
        break;
      }
      case 'jet': {
        // Parked jet on the apron with wheel chocks and a crew ladder; canopy open on some.
        // t73: sits on its landing gear (struts and wheels down to the apron) instead of floating.
        const f = it.v > 0.5 ? 1 : -1, jy = APRON_Y - 14;
        g.fillStyle(0x000000, 0.3); g.fillEllipse(x, APRON_Y + 9, 96, 8);
        g.lineStyle(3, 0x5a5e64, 1);
        for (const gx of [x + f * 24, x - f * 8, x - f * 16]) g.lineBetween(gx, jy + 4, gx, APRON_Y + 4);
        drawJet(g, x, jy, playerJet(), { facing: f, scale: 1.05, thrust: 0, time });
        for (const gx of [x + f * 24, x - f * 8, x - f * 16]) { g.fillStyle(0x16181c, 1); g.fillCircle(gx, APRON_Y + 5, 4.5); g.fillStyle(0x7a7e84, 1); g.fillCircle(gx, APRON_Y + 5, 1.8); }
        g.fillStyle(0xffd040, 1); g.fillRect(x - 6, APRON_Y + 6, 5, 4); g.fillRect(x + 22, APRON_Y + 6, 5, 4);
        g.lineStyle(2, 0xc8ccd0, 1); g.lineBetween(x + 14, APRON_Y + 8, x + 22, APRON_Y - 18);
        if (it.v > 0.3) { g.fillStyle(0x30343a, 1); g.fillRect(x - 70, APRON_Y - 4, 22, 12); g.fillStyle(0x7a7e84, 1); g.fillCircle(x - 66, APRON_Y + 9, 3); g.fillCircle(x - 52, APRON_Y + 9, 3); }
        break;
      }
      case 'bags': {
        for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - r; k++) {
          g.fillStyle(r % 2 ? 0x9a8a62 : 0xa8986e, 1); g.fillRoundedRect(x + k * 16 + r * 8, y - 10 - r * 9, 15, 10, 4);
        }
        break;
      }
      case 'crates': {
        for (const [dx, dy, s] of [[0, 0, 26], [28, 0, 22], [8, -26, 22]] as [number, number, number][]) {
          g.fillStyle(0x6b5a36, 1); g.fillRect(x + dx, y + dy - s, s, s);
          g.lineStyle(1.5, 0x4c3f24, 1); g.strokeRect(x + dx, y + dy - s, s, s); g.lineBetween(x + dx, y + dy - s, x + dx + s, y + dy);
        }
        break;
      }
    }
  }

  private truck(g: Phaser.GameObjects.Graphics, x: number, y: number, dir: number, body: number, dark: number, t: number): void {
    g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + 2, 92, 7);
    g.fillStyle(0xc8ccd0, 1); g.fillRoundedRect(x - 40, y - 26, 56, 20, 8);         // tank
    g.fillStyle(0xd84a2a, 1); g.fillRect(x - 40, y - 18, 56, 4);
    g.fillStyle(body, 1); g.fillRect(x + (dir > 0 ? 16 : -56), y - 30, 40, 24);      // cab
    g.fillStyle(0x8ad0ff, 0.8); g.fillRect(x + (dir > 0 ? 34 : -54), y - 27, 18, 10);
    g.fillStyle(dark, 1); g.fillRect(x - 44, y - 8, 96, 4);
    for (const wx of [-30, -6, 34]) { g.fillStyle(0x1a1a1a, 1); g.fillCircle(x + wx * dir, y - 2, 7); g.fillStyle(0x6a6e74, 1); g.fillCircle(x + wx * dir, y - 2, 3); }
    if (Math.sin(t * 6) > 0) { g.fillStyle(0xffb030, 1); g.fillCircle(x + (dir > 0 ? 30 : -30), y - 32, 2.5); }
    g.fillStyle(0xfff6d8, 0.9); g.fillRect(x + (dir > 0 ? 54 : -58), y - 14, 4, 4);
  }

  /** t73: ground crew drawn with the soldier rig (layered limbs, face, cap, hi-vis vest). */
  private walker(g: Phaser.GameObjects.Graphics, x: number, y: number, dir: number, ph: number, i: number): void {
    const pal: SoldierPalette = {
      uniform: i % 2 ? 0xff8a1e : 0xe8c830, dark: 0x2a2e34, camo: null, helmet: 0x3a3e46, headgear: 'boonie',
      gear: 0xe8ecf0, patch: 0x3a8fe0, skin: [0xd9a77c, 0xb98a62, 0x8a5a3a][i % 3], gun: 0x1a1a1a,
    };
    const pose = Object.assign(basePose('pistol', 0, ph / 6), { armed: false, move: 0.55, walk: ph * 0.9, pack: false });
    g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + 1, 18, 4);
    drawSoldierRig(g, x, y, dir > 0 ? 1 : -1, 2.2, pal, pose);
    if (i === 2) { g.fillStyle(0xff3a2a, 1); g.fillRect(x + dir * 8, y - 26, 3, 10); } // marshalling wand
  }
}
