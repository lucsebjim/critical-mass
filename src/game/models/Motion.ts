// Motion (t59) — secondary animation for soldiers, after the principles in Alan Becker's
// "12 Principles of Animation" walkthroughs: follow-through and overlapping action (the head and
// gun lag a moment behind the body), anticipation and squash / stretch (a squash on landing that
// springs back past neutral, a stretch on take-off), slow-in / slow-out (aim eases onto a target
// instead of snapping), and arcs. Each soldier owns one Motion; the scene feeds it the body's
// motion every step and Motion writes its springy values into the pose. Visual only.
import type { SoldierPose } from './SoldierRig';
import { strideUnits } from './SoldierRig';

/** One damped spring: under-damped so it overshoots a little and settles (follow-through). */
class Spring {
  x = 0; v = 0;
  constructor(private readonly k: number, private readonly damp: number) {}
  step(target: number, dt: number): number {
    const a = -this.k * (this.x - target) - this.damp * this.v;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
  kick(dv: number): void { this.v += dv; }
}

export class Motion {
  private lean = new Spring(90, 11);      // leans into acceleration, back when stopping
  private head = new Spring(160, 9);      // head / gear trail behind the lean
  private hit = new Spring(170, 9);       // snaps back from a hit, rocks forward past neutral
  private land = new Spring(260, 15);     // squashes on landing, rebounds slightly
  private stretchT = 0;
  private aimS: number | null = null;
  private prevVx = 0;
  private air = false;

  /** Call every step. vx = horizontal px/s, face = facing, aim = where the gun should point. */
  step(dt: number, vx: number, face: 1 | -1, aim: number, onGround: boolean): void {
    const acc = (vx - this.prevVx) / Math.max(dt, 1e-3);
    this.prevVx = vx;
    const fwd = Math.max(-1, Math.min(1, (acc * face) / 2200));
    const l = this.lean.step(fwd, dt);
    this.head.step(l, dt);
    this.hit.step(0, dt);
    this.land.step(0, dt);
    this.stretchT = Math.max(0, this.stretchT - dt);
    // Aim eases toward the target angle (shortest way round): fast but never a snap.
    if (this.aimS === null) this.aimS = aim;
    let d = aim - this.aimS;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.aimS += d * (1 - Math.exp(-22 * dt));
    if (onGround && this.air) this.air = false;
    if (!onGround) this.air = true;
  }

  /** Hit from `fromX` side: rocks the body back (positive = backward). */
  hitKick(strength = 1): void { this.hit.kick(9 * strength); }
  /** Landing: squash scaled by fall speed (px/s). */
  landKick(fallSpeed: number): void { this.land.kick(Math.min(14, 3 + fallSpeed / 90)); }
  /** Take-off: a short stretch. */
  jump(): void { this.stretchT = 0.16; }
  /** Snap the aim (respawn / teleport). */
  reset(aim: number): void { this.aimS = aim; }

  /** Writes the springy values into a pose built by the scene. */
  apply(p: SoldierPose): void {
    if (this.aimS !== null && p.dead === null) p.aim = this.aimS;
    p.accLean = this.lean.x;
    p.headLag = this.lean.x - this.head.x;
    p.hitBack = this.hit.x;
    p.land = Math.max(p.land, 0) + Math.max(-0.35, Math.min(1.3, this.land.x));
    p.stretch = this.stretchT / 0.16;
  }
}

/** Walk-cycle phase advance so a planted foot moves exactly with the ground (no foot sliding):
 *  speed px/s, scale px per rig unit, move 0…1, crouch 0…1. */
export function walkAdvance(speed: number, dt: number, scale: number, move: number, crouch: number): number {
  return (speed * dt) / (strideUnits(move, crouch) * scale);
}
