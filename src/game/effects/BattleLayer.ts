// BattleLayer — the war going on behind the player. Visual only: nothing here can hit or be
// hit by the player.
//   Infantry: on the tree-line floor (2nd layer, parallax 0.45). The layer is split into
//     sectors; in each, a blue line holds the left and a red line holds the right with
//     no-man's-land between. Soldiers kneel, fire tracers across, fall, and are reinforced.
//   Dogfights (t28: more and busier): groups of blue / red jets in the far sky — a chase, a
//     2-on-1 furball, a target looping or diving to shake the chaser — shooting bursts; a downed
//     jet spins away trailing smoke and a fresh group arrives later. Bomber formations with
//     escorts cross high up now and then, and flak bursts dot the sky.
// Tank gunners (in AttackRunScene) use pickBlue / tracer / returnFire to join in.
import Phaser from 'phaser';
import { BATTLE } from '../../state/tuning';
import type { Rng } from '../../state/rng';
import {
  TRACER_BLUE, TRACER_RED, ALLY_JET, type SoldierPalette, type JetPalette,
} from '../theme/factions';
import { soldierLook, type Troops } from '../theme/troops';
import { trooperHead, trooperPack, trooperTorso } from '../models/Trooper';
import { drawJet } from '../models/Vehicles';
import { Xform } from '../models/shapes';
import { FX_PALETTE } from '../theme/coldFront';
import { hash01 } from './Backdrop';

/** Dark grey flak smoke. */
const FLAK_SMOKE = 0x3a3a3e;

const W = 1280;

type Side = 'blue' | 'red';

export interface Soldier {
  side: Side;
  /** Layer-world x (screen x = wx - layer offset). */
  wx: number;
  /** 0 = far edge of the strip (small, higher), 1 = near edge (bigger, lower). */
  depth: number;
  alive: boolean;
  kneel: boolean;
  /** Seconds until next shot / stance change. */
  fireT: number;
  stanceT: number;
  /** Walking toward this layer x (reinforcements, small advances). */
  targetWx: number;
  phase: number;
  /** Seconds since death (falls over, then fades). */
  deadT: number;
  sector: number;
  /** Last aim angle on screen (for drawing the rifle), radians. */
  aim: number;
  flash: number;
  /** Seed for this soldier's own look (skin, kit shade, hat, height). */
  look: number;
}

/** t40: a real round fired in the far dogfights: it travels, and can set its target on fire. */
interface SkyRound {
  x: number; y: number; vx: number; vy: number; life: number; color: number;
  /** Seconds before it leaves the gun (rounds in a burst go one after another). */
  delay: number; from: FarJet; target: FarJet | null; kill: boolean; spread: number;
}

interface Tracer { x1: number; y1: number; x2: number; y2: number; life: number; color: number; layer: 'ground' | 'sky' | 'fg' }

interface FarJet {
  side: Side; x: number; y: number; ang: number; alive: boolean;
  fallVy: number; spin: number; smokeT: number; burstT: number;
  /** t43: −1…1, eases toward the way the nose points, so turning back is a roll, not a flip. */
  roll?: number;
  /** t43: crashed behind the hills (removed). */
  down?: boolean;
}

/** t47: far-off battle life on the horizon. */
interface Arty { x: number; y: number; t: number; r: number }
interface AaRound { x: number; y: number; vx: number; vy: number; life: number; color: number }
interface AaGun { x: number; ang: number; sweep: number; t: number; dur: number; fireT: number; color: number }
interface Bird { x: number; y: number; vx: number; phase: number; dx: number; dy: number }

/** t43: smoke rising from a plane that went down behind the hills. */
interface Column { x: number; y: number; t: number; puffT: number }
interface Pair {
  chaser: FarJet; target: FarJet; wobble: number;
  /** How the target tries to escape. */
  mode: 'jink' | 'loop' | 'dive';
  /** Second chaser in a 2-on-1 furball, or null. */
  wing: FarJet | null;
  modeT: number;
}
interface Flight { jets: { j: FarJet; scale: number }[]; vx: number }
interface Puff { x: number; y: number; r: number; life: number; max: number; color: number }

export class BattleLayer {
  private soldiers: Soldier[] = [];
  private sectorsBuilt = new Set<number>();
  private reinforcements: { side: Side; sector: number; t: number }[] = [];
  private tracers: Tracer[] = [];
  private rounds: SkyRound[] = [];
  private pairs: Pair[] = [];
  private pairRespawn = 0;
  private puffs: Puff[] = [];
  private columns: Column[] = [];
  private arty: Arty[] = [];
  private artyT = 1.5;
  private aaGuns: AaGun[] = [];
  private aaRounds: AaRound[] = [];
  private aaT = 3;
  private birds: Bird[] = [];
  private birdT = 2;
  private amb = { night: false, birds: false, horizonY: 430 };
  private flights: Flight[] = [];
  private flightT = 4;
  private flakT = 1;
  private time = 0;

  constructor(
    private readonly rng: Rng,
    private readonly redJet: JetPalette,
    /** Regional uniforms for both sides. */
    private readonly troops: Troops,
    /** Layer offset (screen x + offset = layer x) and floor y for the current camera. */
    private readonly layer: { offset(): number; floorY(sx: number): number },
    /** Field the infantry stand on (so they read as on the ground, not floating). */
    private readonly field: { fill: number; edge: number },
  ) {
    for (let i = 0; i < BATTLE.dogfightPairs; i++) this.pairs.push(this.newPair(i * 400));
  }

  // ── Public API for tank gunners ──────────────────────────────────────────

  /** A living blue soldier currently on screen (head position), or null. */
  pickBlue(): { s: Soldier; x: number; y: number } | null {
    const off = this.layer.offset();
    const vis = this.soldiers.filter(s => s.alive && s.side === 'blue' && s.wx - off > 20 && s.wx - off < W - 20);
    if (vis.length === 0) return null;
    const s = vis[Math.floor(this.rng.next() * vis.length)];
    const p = this.headPos(s, off);
    return { s, x: p.x, y: p.y };
  }

  kill(s: Soldier): void { if (s.alive) { s.alive = false; s.deadT = 0; this.queueReinforcement(s); } }

  /** Tracer drawn in the foreground (gunner fire). */
  tracer(x1: number, y1: number, x2: number, y2: number, side: Side): void {
    this.tracers.push({ x1, y1, x2, y2, life: 0.09, color: side === 'blue' ? TRACER_BLUE : TRACER_RED, layer: 'fg' });
  }

  /** A visible blue soldier fires at (x, y). Returns false if none can. */
  returnFire(x: number, y: number): boolean {
    const b = this.pickBlue();
    if (!b) return false;
    b.s.aim = Math.atan2(y - b.y, x - b.x); b.s.flash = 0.08; b.s.kneel = true;
    this.tracer(b.x + Math.cos(b.s.aim) * 6, b.y + 2, x, y, 'blue');
    return true;
  }

  /**
   * t43: the camera moved `dx` px. The sky is far away, so it slides a little the other way
   * (parallax); without this, planes stay pinned to the screen while you run and look frozen.
   */
  scrollSky(dx: number): void {
    // A big jump is a camera reset (scene start / respawn), not movement.
    if (dx === 0 || Math.abs(dx) > 300) return;
    const k = -dx * BATTLE.skyParallax;
    for (const pr of this.pairs) for (const j of [pr.target, pr.chaser, pr.wing]) if (j) j.x += k;
    for (const f of this.flights) for (const m of f.jets) m.j.x += k;
    for (const r of this.rounds) r.x += k;
    for (const p of this.puffs) p.x += k;
    for (const c of this.columns) c.x += k;
    for (const a of this.arty) a.x += k;
    for (const gun of this.aaGuns) gun.x += k;
    for (const r of this.aaRounds) r.x += k;
    for (const b of this.birds) b.x += k;
  }

  /**
   * t47: what the far battle looks like here: searchlights at night, birds by day, and where
   * the horizon is (artillery flashes and anti-aircraft guns sit just behind it).
   */
  setAmbience(o: { night: boolean; birds: boolean; horizonY: number }): void { this.amb = o; }

  private updateAmbience(dt: number): void {
    const hy = this.amb.horizonY;
    // Artillery: flashes behind the hills, sometimes a salvo of three, smoke rising after.
    this.artyT -= dt;
    if (this.artyT <= 0) {
      this.artyT = BATTLE.artyMin + this.rng.next() * (BATTLE.artyMax - BATTLE.artyMin);
      const x = 40 + this.rng.next() * (W - 80), n = this.rng.chance(0.35) ? 3 : 1;
      for (let k = 0; k < n; k++) this.arty.push({ x: x + k * (18 + this.rng.next() * 30), y: hy - this.rng.next() * 14, t: -k * 0.22, r: 22 + this.rng.next() * 26 });
    }
    for (const a of this.arty) {
      const was = a.t; a.t += dt;
      if (was < 0.15 && a.t >= 0.15) {
        for (let k = 0; k < 3; k++) this.puffs.push({ x: a.x + (this.rng.next() - 0.5) * 10, y: a.y - 6 - k * 9, r: 6 + k * 3, life: 3 + k, max: 3 + k, color: FLAK_SMOKE });
      }
    }
    this.arty = this.arty.filter(a => a.t < 0.6);
    // Anti-aircraft guns on the horizon hose the sky with tracer streams.
    this.aaT -= dt;
    if (this.aaT <= 0) {
      this.aaT = BATTLE.aaMin + this.rng.next() * (BATTLE.aaMax - BATTLE.aaMin);
      const x = 60 + this.rng.next() * (W - 120);
      this.aaGuns.push({ x, ang: -Math.PI / 2 + (this.rng.next() - 0.5) * 1.1, sweep: (this.rng.chance(0.5) ? 1 : -1) * (0.3 + this.rng.next() * 0.4), t: 0, dur: 1.4 + this.rng.next() * 1.4, fireT: 0, color: this.rng.chance(0.5) ? 0xffb050 : 0x8aff7a });
    }
    for (const gun of this.aaGuns) {
      gun.t += dt; gun.fireT -= dt; gun.ang += gun.sweep * dt;
      if (gun.fireT <= 0 && gun.t < gun.dur) {
        gun.fireT = 0.06;
        const sp = BATTLE.aaSpeed;
        this.aaRounds.push({ x: gun.x, y: hy, vx: Math.cos(gun.ang) * sp, vy: Math.sin(gun.ang) * sp, life: 1.3, color: gun.color });
        this.puffs.push({ x: gun.x, y: hy, r: 3, life: 0.06, max: 0.06, color: 0xfff0c0 });
      }
    }
    this.aaGuns = this.aaGuns.filter(gun => gun.t < gun.dur);
    for (const r of this.aaRounds) {
      r.life -= dt; r.vy += 60 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.life <= 0 && this.rng.chance(0.25)) { this.puffs.push({ x: r.x, y: r.y, r: 7, life: 0.08, max: 0.08, color: 0xffd890 }); this.puffs.push({ x: r.x, y: r.y, r: 5, life: 1.6, max: 1.6, color: 0x55555a }); } // airburst: flash, then a lighter puff
    }
    this.aaRounds = this.aaRounds.filter(r => r.life > 0);
    // Birds (daytime): a loose V that flaps across slowly.
    if (this.amb.birds) {
      this.birdT -= dt;
      if (this.birdT <= 0) {
        this.birdT = BATTLE.birdsEvery * (0.6 + this.rng.next() * 0.8);
        const dir = this.rng.chance(0.5) ? 1 : -1, x0 = dir > 0 ? -40 : W + 40, y0 = 120 + this.rng.next() * 140, n = 4 + this.rng.nextInt(4);
        for (let k = 0; k < n; k++) {
          const side = k % 2 === 0 ? 1 : -1, rank = Math.ceil(k / 2);
          this.birds.push({ x: x0, y: y0, vx: dir * (38 + this.rng.next() * 6), phase: this.rng.next() * 6, dx: -dir * rank * 16, dy: side * rank * 9 });
        }
      }
      for (const b of this.birds) { b.x += b.vx * dt; b.phase += dt * 9; }
      this.birds = this.birds.filter(b => b.x > -120 && b.x < W + 120);
    }
  }

  private drawAmbience(g: Phaser.GameObjects.Graphics, time: number): void {
    // Searchlights sweeping the night sky from behind the hills.
    if (this.amb.night) {
      for (let k = 0; k < BATTLE.searchlights; k++) {
        const bx = W * (0.18 + k * 0.32), by = this.amb.horizonY + 10;
        const a = -Math.PI / 2 + Math.sin(time * 0.00035 * (1 + k * 0.37) + k * 2.1) * 0.6, len = 520;
        const w = 0.05, tip = { x: bx + Math.cos(a) * len, y: by + Math.sin(a) * len };
        for (const [ww, al] of [[w * 1.8, 0.035], [w, 0.06], [w * 0.4, 0.07]] as const) {
          g.fillStyle(0xdfe8ff, al);
          g.fillTriangle(bx, by, bx + Math.cos(a - ww) * len, by + Math.sin(a - ww) * len, bx + Math.cos(a + ww) * len, by + Math.sin(a + ww) * len);
        }
        g.fillStyle(0xdfe8ff, 0.05); g.fillCircle(tip.x, tip.y, 26);
      }
    }
    // Artillery flashes: a bright bloom that lights the cloud base, fading fast.
    for (const a of this.arty) {
      if (a.t < 0) continue;
      const k = Math.max(0, 1 - a.t / 0.6), r = a.r * (1 + a.t * 1.4);
      g.fillStyle(0xff9a40, 0.22 * k); g.fillCircle(a.x, a.y, r * 1.8);
      g.fillStyle(0xffd08a, 0.35 * k); g.fillCircle(a.x, a.y, r);
      if (a.t < 0.1) { g.fillStyle(0xfffbe8, 0.9 * (1 - a.t / 0.1)); g.fillCircle(a.x, a.y, r * 0.35); }
    }
    for (const r of this.aaRounds) {
      const tx = r.x - r.vx * 0.03, ty = r.y - r.vy * 0.03;
      g.lineStyle(2.6, r.color, 0.25); g.lineBetween(tx, ty, r.x, r.y);
      g.lineStyle(1.2, r.color, 0.9); g.lineBetween(tx, ty, r.x, r.y);
    }
    for (const b of this.birds) {
      const x = b.x + b.dx, y = b.y + b.dy + Math.sin(b.phase * 0.3) * 2, f = Math.sin(b.phase) * 4;
      g.lineStyle(1.6, 0x1c2228, 0.8);
      g.lineBetween(x - 6, y - f, x, y); g.lineBetween(x, y, x + 6, y - f);
    }
  }

  // ── Simulation ───────────────────────────────────────────────────────────

  update(dt: number): void {
    this.time += dt;
    const off = this.layer.offset();
    this.buildSectors(off);

    for (const s of this.soldiers) {
      if (!s.alive) { s.deadT += dt; continue; }
      s.phase += dt * 8;
      s.flash = Math.max(0, s.flash - dt);
      // Walk toward the target spot (reinforcements running up, small advances).
      const dx = s.targetWx - s.wx;
      if (Math.abs(dx) > 1.5) { s.wx += Math.sign(dx) * Math.min(Math.abs(dx), BATTLE.walkSpeed * dt); s.kneel = false; continue; }
      s.stanceT -= dt;
      if (s.stanceT <= 0) {
        s.stanceT = 2 + this.rng.next() * 4;
        if (this.rng.chance(0.25)) s.targetWx = s.wx + (s.side === 'blue' ? 1 : -1) * (6 + this.rng.next() * 18);
        else s.kneel = this.rng.chance(0.6);
      }
      s.fireT -= dt;
      if (s.fireT <= 0) {
        s.fireT = BATTLE.fireMin + this.rng.next() * (BATTLE.fireMax - BATTLE.fireMin);
        this.soldierShoots(s, off);
      }
    }
    // Remove long-dead bodies and soldiers far behind the camera.
    this.soldiers = this.soldiers.filter(s => (s.alive || s.deadT < 12) && s.wx - off > -300);

    for (const r of this.reinforcements) r.t -= dt;
    for (const r of this.reinforcements.filter(q => q.t <= 0)) this.spawnSoldier(r.side, r.sector, true);
    this.reinforcements = this.reinforcements.filter(r => r.t > 0 && this.sectorsBuilt.has(r.sector));

    this.updateSky(dt);
  }

  /** Sky only (dogfights, formations, flak, tracers, smoke). The ground assault uses just this. */
  updateSky(dt: number): void {
    this.updateAmbience(dt);
    for (const c of this.columns) {
      c.t -= dt; c.puffT -= dt;
      if (c.puffT <= 0 && c.t > 0) {
        c.puffT = 0.16;
        const age = BATTLE.skyColumnSecs - c.t;
        this.puffs.push({ x: c.x + Math.sin(age * 2) * 3, y: c.y - 6 - age * 4, r: 6 + age * 0.8, life: 2.6, max: 2.6, color: FX_PALETTE.smoke });
      }
    }
    this.columns = this.columns.filter(c => c.t > 0);
    const rollRate = BATTLE.rollRate * dt;
    const roll = (j: FarJet | null) => {
      if (!j) return;
      const want = Math.cos(j.ang) >= 0 ? 1 : -1;
      j.roll = Phaser.Math.Clamp((j.roll ?? want) + Phaser.Math.Clamp(want - (j.roll ?? want), -rollRate, rollRate), -1, 1);
    };
    for (const pr of this.pairs) { roll(pr.target); roll(pr.chaser); roll(pr.wing); }
    this.updateDogfights(dt);
    this.updateRounds(dt);
    this.updateFlights(dt);
    this.flakT -= dt;
    if (this.flakT <= 0) {
      this.flakT = BATTLE.flakMin + this.rng.next() * (BATTLE.flakMax - BATTLE.flakMin);
      const x = 60 + this.rng.next() * (W - 120), y = 60 + this.rng.next() * 220;
      this.puffs.push({ x, y, r: 3, life: 0.18, max: 0.18, color: FX_PALETTE.fire });
      this.puffs.push({ x, y, r: 7 + this.rng.next() * 5, life: 2.2, max: 2.2, color: FLAK_SMOKE });
    }
    for (const t of this.tracers) t.life -= dt;
    this.tracers = this.tracers.filter(t => t.life > 0);
    for (const p of this.puffs) p.life -= dt;
    this.puffs = this.puffs.filter(p => p.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  /** Far sky: dogfighting jets, their tracers and smoke. */
  drawSky(g: Phaser.GameObjects.Graphics, time: number): void {
    g.clear();
    this.drawAmbience(g, time);
    for (const p of this.puffs) {
      const k = p.life / p.max;
      g.fillStyle(p.color, 0.45 * k); g.fillCircle(p.x, p.y, p.r * (1.6 - k * 0.6));
    }
    for (const t of this.tracers) if (t.layer === 'sky') this.drawTracer(g, t, 1.5);
    // t40: rounds in flight: a short glowing streak behind a bright tip.
    for (const r of this.rounds) {
      if (r.delay > 0) continue;
      const tx = r.x - r.vx * 0.025, ty = r.y - r.vy * 0.025;
      g.lineStyle(3.2, r.color, 0.22); g.lineBetween(tx, ty, r.x, r.y);
      g.lineStyle(1.4, r.color, 0.95); g.lineBetween(tx, ty, r.x, r.y);
      g.fillStyle(0xffffff, 0.9); g.fillCircle(r.x, r.y, 1.2);
    }
    const jet = (j: FarJet, scale: number) => {
      if (j.down) return;
      // t43: which side we see follows the roll, so a turn-around reads as a barrel roll.
      const r = j.roll ?? (Math.cos(j.ang) >= 0 ? 1 : -1);
      const left = r < 0;
      drawJet(g, j.x, j.y, j.side === 'blue' ? ALLY_JET : this.redJet, {
        facing: left ? -1 : 1, rot: left ? j.ang - Math.PI : j.ang,
        scale, thrust: j.alive ? 0.7 : 0, time, squash: Math.max(0.15, Math.abs(r)),
      });
      if (!j.alive) { g.fillStyle(FX_PALETTE.fire, 0.8); g.fillCircle(j.x, j.y, 4 + Math.sin(time * 0.04) * 1.5); }
    };
    for (const f of this.flights) for (const m of f.jets) jet(m.j, m.scale);
    for (const pr of this.pairs) for (const j of [pr.target, pr.chaser, pr.wing]) if (j) jet(j, BATTLE.farJetScale);
  }

  /** Infantry on the tree-line floor. */
  drawGround(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    const off = this.layer.offset();
    this.drawField(g);
    this.drawEarthworks(g, off);
    // Far soldiers first so nearer ones overlap them.
    const vis = this.soldiers.filter(s => s.wx - off > -30 && s.wx - off < W + 30).sort((a, b) => a.depth - b.depth);
    for (const s of vis) this.drawSoldier(g, s, off);
    for (const t of this.tracers) if (t.layer === 'ground') this.drawTracer(g, t, 1);
  }

  /** Foreground tracers (tank gunners and the blue fire that answers them). */
  drawForeground(g: Phaser.GameObjects.Graphics): void {
    for (const t of this.tracers) if (t.layer === 'fg') this.drawTracer(g, t, 2);
  }

  // ── Internals: infantry ──────────────────────────────────────────────────

  private height(s: Soldier): number { return BATTLE.soldierHeightFar + (BATTLE.soldierHeightNear - BATTLE.soldierHeightFar) * s.depth; }

  private footY(s: Soldier, off: number): number {
    return this.layer.floorY(s.wx - off) + 3 + s.depth * BATTLE.stripDepth;
  }

  private headPos(s: Soldier, off: number): { x: number; y: number } {
    const h = this.height(s);
    return { x: s.wx - off, y: this.footY(s, off) - h * (s.kneel ? 0.72 : 0.95) };
  }

  private sectorFront(n: number): number {
    return n * BATTLE.sectorWidth + BATTLE.sectorWidth * (0.45 + hash01(n * 3.7 + 11) * 0.1);
  }

  private buildSectors(off: number): void {
    const first = Math.floor((off - 200) / BATTLE.sectorWidth), last = Math.floor((off + W + 600) / BATTLE.sectorWidth);
    for (let n = first; n <= last; n++) {
      if (this.sectorsBuilt.has(n)) continue;
      this.sectorsBuilt.add(n);
      for (const side of ['blue', 'red'] as const) {
        const count = BATTLE.soldiersMin + Math.floor(this.rng.next() * (BATTLE.soldiersMax - BATTLE.soldiersMin + 1));
        for (let i = 0; i < count; i++) this.spawnSoldier(side, n, false);
      }
    }
    for (const n of [...this.sectorsBuilt]) if ((n + 1) * BATTLE.sectorWidth < off - 400) this.sectorsBuilt.delete(n);
  }

  private spawnSoldier(side: Side, sector: number, running: boolean): void {
    const front = this.sectorFront(sector);
    const dir = side === 'blue' ? -1 : 1;
    const spot = front + dir * (70 + this.rng.next() * 380);
    this.soldiers.push({
      side, sector, depth: this.rng.next(), alive: true, kneel: this.rng.chance(0.5),
      wx: running ? front + dir * 520 : spot, targetWx: spot,
      fireT: this.rng.next() * BATTLE.fireMax, stanceT: 1 + this.rng.next() * 3,
      phase: this.rng.next() * 6, deadT: 0, aim: side === 'blue' ? 0 : Math.PI, flash: 0,
      look: this.rng.nextInt(100000),
    });
  }

  private queueReinforcement(s: Soldier): void {
    this.reinforcements.push({ side: s.side, sector: s.sector, t: BATTLE.reinforceDelay + this.rng.next() * 3 });
  }

  private soldierShoots(s: Soldier, off: number): void {
    const foes = this.soldiers.filter(o => o.alive && o.side !== s.side && o.sector === s.sector);
    if (foes.length === 0) return;
    const t = foes[Math.floor(this.rng.next() * foes.length)];
    const a = this.headPos(s, off), b = this.headPos(t, off);
    s.aim = Math.atan2(b.y - a.y, b.x - a.x); s.flash = 0.07;
    const mx = a.x + Math.cos(s.aim) * this.height(s) * 0.6, my = a.y + this.height(s) * 0.15;
    if (mx > -50 && mx < W + 50) {
      this.tracers.push({ x1: mx, y1: my, x2: b.x, y2: b.y + 2, life: 0.07, color: s.side === 'blue' ? TRACER_BLUE : TRACER_RED, layer: 'ground' });
    }
    if (this.rng.chance(BATTLE.hitChance)) this.kill(t);
  }

  /** Trodden field strip along the tree line: the ground the infantry stand on. */
  private drawField(g: Phaser.GameObjects.Graphics): void {
    const top: { x: number; y: number }[] = [];
    for (let sx = -20; sx <= W + 20; sx += 20) top.push({ x: sx, y: this.layer.floorY(sx) - 1 });
    const bot = BATTLE.stripDepth + 12;
    g.fillStyle(this.field.fill, 1);
    g.beginPath(); g.moveTo(top[0].x, top[0].y);
    for (const p of top) g.lineTo(p.x, p.y);
    for (let i = top.length - 1; i >= 0; i--) g.lineTo(top[i].x, top[i].y + bot);
    g.closePath(); g.fillPath();
    g.lineStyle(2, this.field.edge, 0.8);
    g.beginPath(); g.moveTo(top[0].x, top[0].y);
    for (const p of top) g.lineTo(p.x, p.y);
    g.strokePath();
  }

  private drawEarthworks(g: Phaser.GameObjects.Graphics, off: number): void {
    // Sandbag line in front of each side's position and a couple of shell craters in no-man's-land.
    for (const n of this.sectorsBuilt) {
      const front = this.sectorFront(n);
      for (const [x0, x1] of [[front - 470, front - 60], [front + 60, front + 470]]) {
        const sx0 = x0 - off, sx1 = x1 - off;
        if (sx1 < -20 || sx0 > W + 20) continue;
        for (let x = sx0; x < sx1; x += 9) {
          const y = this.layer.floorY(x) + BATTLE.stripDepth + 6;
          g.fillStyle(0x6a5c3e, 1); g.fillEllipse(x, y, 10, 5);
          g.fillStyle(0x8a7a56, 1); g.fillEllipse(x - 1, y - 1, 8, 3.5);
        }
      }
      for (let k = 0; k < 3; k++) {
        const x = front - 40 + k * 40 + hash01(n * 5 + k) * 20 - off;
        if (x < -30 || x > W + 30) continue;
        const y = this.layer.floorY(x) + 8 + k * 4;
        g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y, 26, 6);
      }
    }
  }

  private drawSoldier(g: Phaser.GameObjects.Graphics, s: Soldier, off: number): void {
    const look = soldierLook(s.side === 'blue' ? this.troops.blue : this.troops.red, s.look);
    const pal: SoldierPalette = look.pal;
    const x = s.wx - off, fy = this.footY(s, off), h = this.height(s) * look.scale, k = h / 16;
    const face = s.side === 'blue' ? 1 : -1;
    if (!s.alive) {
      // Fallen: topples backwards over ~0.4 s, then lies still and fades.
      const tip = Math.min(1, s.deadT / 0.4) * (Math.PI / 2) * -face;
      const a = s.deadT > 9 ? Math.max(0, 1 - (s.deadT - 9) / 3) : 1;
      const t = new Xform(g, x, fy, tip, face, k);
      t.rect(pal.dark, -1.5, -8, 3, 8, a); trooperTorso(t, pal, -2.5, -14, 5, 7, a); trooperHead(t, pal, 0, -15.5, 2, a);
      return;
    }
    const walking = Math.abs(s.targetWx - s.wx) > 1.5;
    const sw = walking ? Math.sin(s.phase) * 2.5 : 0;
    const t = new Xform(g, x, fy, 0, face, k);
    g.fillStyle(0x000000, 0.2); g.fillEllipse(x, fy, 9 * k, 2.5 * k);
    if (s.kneel) {
      t.line(pal.dark, 2.4, 0, -5, 3, -1); t.line(pal.dark, 2.4, 3, -1, 3, 0); // front leg
      t.line(pal.dark, 2.4, 0, -5, -4, 0);                                       // knee down
      if (look.pack) trooperPack(t, pal, -4, -10.5, 2, 4.5);
      trooperTorso(t, pal, -2.5, -11, 5, 7);
      this.arms(t, pal, -9, s, face);
      trooperHead(t, pal, 0.5, -12.8, 2);
    } else {
      t.line(pal.dark, 2.4, 0, -7, sw, 0); t.line(pal.dark, 2.4, 0, -7, -sw, 0);
      if (look.pack) trooperPack(t, pal, -4, -13.5, 2, 5);
      trooperTorso(t, pal, -2.5, -14, 5, 8);
      this.arms(t, pal, -12, s, face);
      trooperHead(t, pal, 0.5, -15.8, 2);
    }
    if (s.flash > 0) {
      const sh = s.kneel ? -9 : -12;
      t.circle(0xfff2a8, 9.5, sh, 1.8);
    }
  }

  /** Arms + rifle pointing roughly along the soldier's aim (limited to ±25° from level). */
  private arms(t: Xform, pal: SoldierPalette, shoulder: number, s: Soldier, face: number): void {
    const lean = Phaser.Math.Clamp(face === 1 ? s.aim : Math.PI - s.aim, -0.45, 0.45);
    const c = Math.cos(lean), sn = Math.sin(lean);
    t.line(pal.gun, 1.6, 1 - c * 2, shoulder - sn * 2, 1 + c * 9, shoulder + sn * 9);
    t.line(pal.uniform, 1.8, 0, shoulder, 1 + c * 4, shoulder + sn * 4);
  }

  // ── Internals: dogfights ─────────────────────────────────────────────────

  private newPair(delayX = 0): Pair {
    const fromLeft = this.rng.chance(0.5);
    const blueChases = this.rng.chance(0.5);
    const y = 90 + this.rng.next() * 170;
    const x = fromLeft ? -60 - delayX : W + 60 + delayX;
    const ang = fromLeft ? 0 : Math.PI;
    const mk = (side: Side, dx: number): FarJet => ({ side, x: x + dx, y: y + this.rng.next() * 20, ang, alive: true, fallVy: 0, spin: 0, smokeT: 0, burstT: 1 + this.rng.next() * 2 });
    const behind = fromLeft ? -90 : 90;
    const r = this.rng.next();
    return {
      target: mk(blueChases ? 'red' : 'blue', 0),
      chaser: mk(blueChases ? 'blue' : 'red', behind),
      wing: r < 0.3 ? mk(blueChases ? 'blue' : 'red', behind * 1.7) : null,
      wobble: this.rng.next() * 10,
      mode: r < 0.3 ? 'jink' : r < 0.65 ? 'loop' : r < 0.85 ? 'dive' : 'jink',
      modeT: 1.5 + this.rng.next() * 3,
    };
  }

  /** Bombers in a V with two escorts, crossing high and slow. */
  private newFlight(): Flight {
    const fromLeft = this.rng.chance(0.5), side: Side = this.rng.chance(0.6) ? 'blue' : 'red';
    const x0 = fromLeft ? -80 : W + 80, y0 = 55 + this.rng.next() * 50, dir = fromLeft ? 1 : -1, ang = fromLeft ? 0 : Math.PI;
    const mk = (dx: number, dy: number, s: Side): FarJet => ({ side: s, x: x0 - dir * dx, y: y0 + dy, ang, alive: true, fallVy: 0, spin: 0, smokeT: 0, burstT: 0 });
    const jets = [
      { j: mk(0, 0, side), scale: BATTLE.formationScale },
      { j: mk(60, -22, side), scale: BATTLE.formationScale },
      { j: mk(60, 22, side), scale: BATTLE.formationScale },
      { j: mk(120, -44, side), scale: BATTLE.farJetScale },
      { j: mk(120, 44, side), scale: BATTLE.farJetScale },
    ];
    return { jets, vx: dir * BATTLE.formationSpeed };
  }

  private updateFlights(dt: number): void {
    this.flightT -= dt;
    if (this.flightT <= 0) { this.flightT = BATTLE.formationEvery * (0.7 + this.rng.next() * 0.6); this.flights.push(this.newFlight()); }
    for (const f of this.flights) for (const m of f.jets) { m.j.x += f.vx * dt; m.j.y += Math.sin(this.time * 0.8 + m.j.x * 0.01) * 4 * dt; }
    this.flights = this.flights.filter(f => f.jets.some(m => m.j.x > -250 && m.j.x < W + 250));
  }

  private updateDogfights(dt: number): void {
    const sp = BATTLE.farJetSpeed, turn = BATTLE.farJetTurn * dt;
    for (const pr of this.pairs) {
      const { target: tg, chaser: ch } = pr;
      pr.wobble += dt;
      // Target escapes: jinks (wandering heading), loops (a full circle now and then) or dives
      // toward the hills and pulls up; always pulled back toward the sky box when it strays.
      if (tg.alive) {
        pr.modeT -= dt;
        const right = Math.cos(tg.ang) >= 0;
        if (pr.mode === 'loop' && pr.modeT < 0 && pr.modeT > -Math.PI * 2 / BATTLE.farJetTurn && tg.y > 90 && tg.y < 280) {
          tg.ang += (right ? -1 : 1) * turn; // pull a loop
        } else {
          if (pr.modeT < -6) pr.modeT = 2 + this.rng.next() * 3;
          let want = tg.ang + Math.sin(pr.wobble * 0.9) * 0.9 * dt * 2;
          if (pr.mode === 'dive' && pr.modeT < 0 && pr.modeT > -2.2) want = right ? 0.7 : Math.PI - 0.7;
          if (tg.y < 70) want = right ? 0.5 : Math.PI - 0.5;          // too high: nose down
          else if (tg.y > 300) want = right ? -0.5 : -(Math.PI - 0.5); // too low: pull up
          tg.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - tg.ang), -turn, turn);
        }
      }
      // Wingman follows the lead chaser, offset, and fires too.
      if (pr.wing?.alive) {
        const wgo = Math.atan2(ch.y + 26 - pr.wing.y, ch.x - pr.wing.x);
        pr.wing.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(wgo - pr.wing.ang), -turn, turn);
        pr.wing.burstT -= dt;
        if (pr.wing.burstT <= 0 && tg.alive) {
          pr.wing.burstT = 1.2 + this.rng.next() * 1.5;
          this.burst(pr.wing, tg, false);
        }
      }
      for (const j of [tg, ch, pr.wing]) if (j) this.moveJet(j, dt, sp);
      // Chaser pursues and fires bursts when lined up.
      if (ch.alive) {
        const toT = Math.atan2(tg.y - ch.y, tg.x - ch.x);
        if (tg.alive) ch.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(toT - ch.ang), -turn * 1.1, turn * 1.1);
        ch.burstT -= dt;
        const d = Math.hypot(tg.x - ch.x, tg.y - ch.y);
        if (tg.alive && ch.burstT <= 0 && d < 260 && Math.abs(Phaser.Math.Angle.Wrap(toT - ch.ang)) < 0.35) {
          ch.burstT = 0.9 + this.rng.next() * 1.4;
          // The rounds fly to the target; if this burst is a kill, the plane catches fire when they arrive.
          this.burst(ch, tg, this.rng.chance(BATTLE.farKillChance));
        }
      }
    }
    // Retire pairs that left the screen or crashed; send in new ones after a pause.
    // t43: a pair (wingman included) is only retired once every jet in it is off screen or down,
    // so nothing vanishes mid-sky.
    const gone = (j: FarJet | null): boolean => !j || j.down === true || j.x < -200 || j.x > W + 200;
    const before = this.pairs.length;
    this.pairs = this.pairs.filter(pr => !(gone(pr.target) && gone(pr.chaser) && gone(pr.wing)));
    if (this.pairs.length < before) this.pairRespawn = BATTLE.farRespawn;
    if (this.pairs.length < BATTLE.dogfightPairs) {
      this.pairRespawn -= dt;
      if (this.pairRespawn <= 0) { this.pairs.push(this.newPair()); this.pairRespawn = BATTLE.farRespawn; }
    }
  }

  /** t40: a burst of real rounds from `from`, aimed along its nose. */
  private burst(from: FarJet, target: FarJet, kill: boolean): void {
    const n = 4 + this.rng.nextInt(3);
    for (let k = 0; k < n; k++) {
      this.rounds.push({
        x: 0, y: 0, vx: 0, vy: 0, life: BATTLE.roundLife, color: from.side === 'blue' ? TRACER_BLUE : TRACER_RED,
        delay: k * BATTLE.roundGap, from, target, kill, spread: (this.rng.next() - 0.5) * 0.06,
      });
    }
  }

  private updateRounds(dt: number): void {
    for (const r of this.rounds) {
      if (r.delay > 0) {
        r.delay -= dt;
        if (r.delay <= 0) {
          // Leaves the gun now: muzzle position and the shooter's current heading.
          const j = r.from, a = j.ang + r.spread, sp = BATTLE.roundSpeed;
          if (!j.alive) { r.life = 0; continue; }
          r.x = j.x + Math.cos(j.ang) * 14; r.y = j.y + Math.sin(j.ang) * 14;
          r.vx = Math.cos(a) * sp + Math.cos(j.ang) * BATTLE.farJetSpeed; r.vy = Math.sin(a) * sp + Math.sin(j.ang) * BATTLE.farJetSpeed;
          this.puffs.push({ x: r.x, y: r.y, r: 2.5, life: 0.07, max: 0.07, color: FX_PALETTE.fire });
        }
        continue;
      }
      r.life -= dt;
      r.x += r.vx * dt; r.y += r.vy * dt;
      const t = r.target;
      if (t && t.alive && Math.hypot(t.x - r.x, t.y - r.y) < 16) {
        r.life = 0;
        this.puffs.push({ x: t.x, y: t.y, r: 4, life: 0.15, max: 0.15, color: FX_PALETTE.fire });
        if (r.kill) {
          t.alive = false; t.spin = (this.rng.chance(0.5) ? 1 : -1) * 3;
          this.puffs.push({ x: t.x, y: t.y, r: 10, life: 0.4, max: 0.4, color: FX_PALETTE.fire });
        }
      }
    }
    this.rounds = this.rounds.filter(r => r.life > 0);
  }

  private moveJet(j: FarJet, dt: number, sp: number): void {
    if (!j.alive) {
      if (j.down) return;
      // t43: shot down: keeps its speed, nose drops toward the ground with a slow wobble, burning.
      const right = Math.cos(j.ang) >= 0;
      const want = right ? 1.2 : Math.PI - 1.2;
      j.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - j.ang), -0.9 * dt, 0.9 * dt) + Math.sin(this.time * 7 + j.x) * 0.6 * dt * Math.sign(j.spin);
      j.fallVy += 60 * dt;
      j.x += Math.cos(j.ang) * sp * 0.9 * dt; j.y += (Math.sin(j.ang) * sp * 0.9 + j.fallVy) * dt;
      j.smokeT -= dt;
      if (j.smokeT <= 0) { j.smokeT = 0.05; this.puffs.push({ x: j.x, y: j.y, r: 4, life: 1.4, max: 1.4, color: FX_PALETTE.smoke }); }
      if (j.y > BATTLE.skyCrashY) {
        // Goes down behind the hills: a far-off flash and a column of smoke.
        j.down = true;
        this.puffs.push({ x: j.x, y: j.y, r: 16, life: 0.5, max: 0.5, color: FX_PALETTE.fire });
        this.puffs.push({ x: j.x, y: j.y - 4, r: 9, life: 0.25, max: 0.25, color: 0xffffff });
        this.columns.push({ x: j.x, y: j.y, t: BATTLE.skyColumnSecs, puffT: 0 });
      }
      return;
    }
    j.x += Math.cos(j.ang) * sp * dt; j.y += Math.sin(j.ang) * sp * dt;
  }

  private drawTracer(g: Phaser.GameObjects.Graphics, t: Tracer, width: number): void {
    g.lineStyle(width * 2.2, t.color, 0.25); g.lineBetween(t.x1, t.y1, t.x2, t.y2);
    g.lineStyle(width, t.color, 0.95); g.lineBetween(t.x1, t.y1, t.x2, t.y2);
  }
}
