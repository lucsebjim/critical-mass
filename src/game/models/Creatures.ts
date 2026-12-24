// Creatures (t75): Haunted Hollow and Frost Village enemies drawn as spooky / festive characters
// instead of soldiers. Gameplay (health, damage, AI, timing) is untouched: each creature is posed by
// the same soldier rig (joints from rigJoints) and only its look and its shots change.
//  Haunted Hollow: skeletons, ghosts, pumpkin dudes, a witch and a pumpkin brute, all casting glowing
//  bolts from their hands (no guns).
//  Frost Village: elves with candy-striped toy guns, a gingerbread shield and a nutcracker.
import type Phaser from 'phaser';
import type { FoeKind } from '../../state/tuning';
import type { Season } from '../../state/season';
import type { SoldierPalette } from '../theme/factions';
import { drawSoldierRig, rigJoints, rigHead, type SoldierPose } from './SoldierRig';
import { pumpkinHead, witchHat } from './Festive';

type G = Phaser.GameObjects.Graphics;
export type CreatureKind = 'skeleton' | 'ghost' | 'pumpkin' | 'witch' | 'brute' | 'elf' | 'nutcracker';

const HALLOWEEN: Partial<Record<FoeKind, CreatureKind>> = {
  rifleman: 'skeleton', gunner: 'skeleton', shield: 'skeleton', smg: 'ghost', shotgun: 'pumpkin', grenadier: 'witch', heavy: 'brute',
};

/** Which creature replaces this enemy kind in a seasonal level (null = a normal soldier). */
export function creatureFor(season: Season | null, kind: FoeKind): CreatureKind | null {
  if (season === 'halloween') return HALLOWEEN[kind] ?? null;
  if (season === 'christmas') return kind === 'heavy' ? 'nutcracker' : kind === 'dog' ? null : 'elf';
  return null;
}

/** Colour of this creature's shots. */
export function creatureBolt(kind: CreatureKind): number {
  switch (kind) {
    case 'ghost': return 0x9aff7a;
    case 'skeleton': return 0x7ae8ff;
    case 'pumpkin': case 'brute': return 0xffa030;
    case 'witch': return 0xc87aff;
    default: return 0xff5a5a;
  }
}

/** Casters fire glowing orbs from their hands; elves and the nutcracker shoot toy guns. */
export function isCaster(kind: CreatureKind): boolean {
  return kind !== 'elf' && kind !== 'nutcracker';
}

/** Palette for the limp body when it dies (Ragdoll colours). */
export function creaturePalette(kind: CreatureKind, base: SoldierPalette): SoldierPalette {
  switch (kind) {
    case 'skeleton': return { ...base, uniform: 0xe8e2d0, dark: 0xc8c0aa, camo: null, skin: 0xe8e2d0, gear: 0xb8b09a, headgear: 'hood', helmet: 0xe8e2d0 };
    case 'pumpkin': case 'brute': return { ...base, uniform: 0x2a1a30, dark: 0x1a1020, camo: null, skin: 0x3a6a2a, gear: 0x3a6a2a, headgear: 'hood', helmet: 0xff8a20 };
    case 'witch': return { ...base, uniform: 0x2a1a3a, dark: 0x180e24, camo: null, skin: 0x8ac870, gear: 0x4a2a5a, headgear: 'hood', helmet: 0x180e24 };
    case 'ghost': return { ...base, uniform: 0xe8f0f4, dark: 0xc8d4dc, camo: null, skin: 0xe8f0f4, gear: 0xe8f0f4, headgear: 'hood', helmet: 0xe8f0f4 };
    case 'elf': return { ...base, uniform: 0x2a9a4a, dark: 0x1a6a32, camo: null, skin: 0xf0c8a0, gear: 0xd83a2a, patch: 0xffd040, headgear: 'boonie', helmet: 0x2a9a4a };
    case 'nutcracker': return { ...base, uniform: 0xc8302a, dark: 0x1a1a2a, camo: null, skin: 0xf4d8c0, gear: 0xffd040, patch: 0xffd040, headgear: 'helmet', helmet: 0x1a1a2a };
  }
}

const CANDY = { body: 0xe83a3a, accent: 0xf4f4f4 };
const GOLD = { body: 0xd8a830, accent: 0x8a5a20 };

/**
 * Draw a creature in the given pose. `bulk` scales it (the brute is big); `t` is in ms.
 */
export function drawCreature(
  g: G, kind: CreatureKind, x: number, y: number, face: 1 | -1, k: number, pose: SoldierPose, base: SoldierPalette, t: number,
): void {
  const al = pose.alpha;
  if (al <= 0) return;
  const pal = creaturePalette(kind, base);
  switch (kind) {
    case 'elf': {
      drawSoldierRig(g, x, y, face, k, pal, { ...pose, gunTint: CANDY, pack: false });
      const j = rigJoints(x, y, face, k, pose), h = rigHead(x, y, face, k, pose);
      // Striped stockings (red / white bands down each shin) and curly shoes with a bell.
      for (const i of [1, 0] as const) stripes(g, j.knee[i], j.foot[i], k, al);
      for (const i of [0, 1] as const) {
        g.fillStyle(0x1a6a32, al); g.fillEllipse(j.foot[i].x + face * 1.2 * k, j.foot[i].y - 0.5 * k, 3.6 * k, 1.6 * k);
        g.fillStyle(0xffd040, al); g.fillCircle(j.foot[i].x + face * 2.8 * k, j.foot[i].y - 1.4 * k, 0.6 * k);
      }
      // Pointy ears and a floppy pointed hat with a bell that swings with the walk.
      g.fillStyle(pal.skin, al); g.fillTriangle(h.x - face * 1.6 * k, h.y - 0.4 * k, h.x - face * 4.2 * k, h.y - 2.4 * k, h.x - face * 1.4 * k, h.y + 0.8 * k);
      const sway = Math.sin(pose.walk) * pose.move * 1.6 * k;
      g.fillStyle(0x2a9a4a, al);
      g.fillTriangle(h.x - 2.6 * k, h.y - 1.2 * k, h.x + 2.6 * k, h.y - 1.2 * k, h.x - face * 4 * k + sway, h.y - 7 * k);
      g.fillStyle(0xd83a2a, al); g.fillRect(h.x - 2.8 * k, h.y - 1.8 * k, 5.6 * k, 1.1 * k);
      g.fillStyle(0xffd040, al); g.fillCircle(h.x - face * 4 * k + sway, h.y - 7 * k, 0.8 * k);
      return;
    }
    case 'nutcracker': {
      drawSoldierRig(g, x, y, face, k, pal, { ...pose, gunTint: GOLD, pack: false, armor: 0 });
      const h = rigHead(x, y, face, k, pose), j = rigJoints(x, y, face, k, pose);
      // Gold buttons and sash, white beard, square jaw that clacks when firing, tall bearskin hat.
      g.lineStyle(0.8 * k, 0xffd040, al); g.lineBetween(j.neck.x - face * 1.5 * k, j.neck.y + 0.5 * k, j.hip.x + face * 1.5 * k, j.hip.y - 1 * k);
      g.fillStyle(0xf4f4f4, al); g.fillRect(h.x - 1.2 * k + face * 0.4 * k, h.y + 0.6 * k, 3 * k, 2 * k);
      const clack = pose.flash || pose.recoil > 0.5 ? 0.8 * k : 0;
      g.fillStyle(0xf4d8c0, al); g.fillRect(h.x + face * 0.6 * k - 1.2 * k, h.y + 1.6 * k + clack, 2.8 * k, 1 * k);
      g.fillStyle(0x1a1a2a, al); g.fillRect(h.x - 2.4 * k, h.y - 8 * k, 4.8 * k, 6.4 * k);
      g.fillStyle(0xffd040, al); g.fillRect(h.x - 2.6 * k, h.y - 2.6 * k, 5.2 * k, 0.9 * k); g.fillRect(h.x - 0.4 * k, h.y - 7 * k, 0.8 * k, 1.6 * k);
      g.fillStyle(0xd83a2a, al); g.fillCircle(h.x + face * 0.4 * k, h.y + 0.2 * k, 0.6 * k);
      return;
    }
    case 'ghost': { drawGhost(g, x, y, face, k, pose, t); return; }
    case 'skeleton': { drawSkeleton(g, x, y, face, k, pose, t); break; }
    case 'pumpkin': case 'brute': { drawPumpkinDude(g, x, y, face, k, pose, t, kind === 'brute'); break; }
    case 'witch': { drawWitch(g, x, y, face, k, pose, t); break; }
  }
  // Casters: a glowing orb charges in the front hand and flares when they fire.
  const j = rigJoints(x, y, face, k, pose), hand = j.hand[0], col = creatureBolt(kind);
  const pulse = 0.7 + 0.3 * Math.sin(t * 0.012 + x), fire = pose.flash ? 1.8 : 1;
  g.fillStyle(col, 0.25 * al); g.fillCircle(hand.x + face * 0.6 * k, hand.y, 1.9 * k * fire * pulse);
  g.fillStyle(col, 0.85 * al); g.fillCircle(hand.x + face * 0.6 * k, hand.y, 0.9 * k * fire);
  g.fillStyle(0xffffff, al); g.fillCircle(hand.x + face * 0.6 * k, hand.y, 0.35 * k * fire);
}

function stripes(g: G, a: { x: number; y: number }, b: { x: number; y: number }, k: number, al: number): void {
  for (let i = 0; i < 4; i++) {
    const f0 = i / 4, f1 = (i + 1) / 4;
    g.lineStyle(2.1 * k, i % 2 ? 0xf4f4f4 : 0xd83a2a, al);
    g.lineBetween(a.x + (b.x - a.x) * f0, a.y + (b.y - a.y) * f0, a.x + (b.x - a.x) * f1, a.y + (b.y - a.y) * f1);
  }
}

/** Floating sheet ghost: bobbing, wavy hem, sleeves reaching to the casting hands, hollow face. */
function drawGhost(g: G, x: number, y: number, face: 1 | -1, k: number, pose: SoldierPose, t: number): void {
  const bob = Math.sin(t * 0.004 + x * 0.01) * 1.4 * k;
  const j = rigJoints(x, y - 3 * k + bob, face, k, pose);
  const flick = 0.82 + 0.18 * Math.sin(t * 0.017 + x);
  const al = pose.alpha * flick;
  const white = 0xeef4f8, shade = 0xb8c8d4;
  const hx = j.head.x, hy = j.head.y, bot = y - 1.5 * k + bob;
  // Sheet body: wide at the hem, narrow at the head, wavy bottom.
  g.fillStyle(white, al);
  g.fillEllipse(hx, hy, 6 * k, 6 * k);
  g.fillTriangle(hx - 3 * k, hy, hx + 3 * k, hy, hx - 4.6 * k, bot);
  g.fillTriangle(hx + 3 * k, hy, hx + 4.6 * k, bot, hx - 4.6 * k, bot);
  for (let i = 0; i < 4; i++) {
    const wx = hx - 4.6 * k + (i + 0.5) * 2.3 * k, wy = bot + Math.sin(t * 0.008 + i * 1.6) * 0.8 * k;
    g.fillCircle(wx, wy, 1.2 * k);
  }
  g.fillStyle(shade, al * 0.7); g.fillTriangle(hx - face * 0.4 * k, hy + 2 * k, hx - face * 3.6 * k, bot - 1 * k, hx - face * 1.2 * k, bot - 1 * k);
  // Sleeves to both hands.
  for (const i of [1, 0] as const) {
    g.lineStyle(2 * k, i ? shade : white, al);
    g.lineBetween(j.neck.x, j.neck.y + 1 * k, j.elbow[i].x, j.elbow[i].y);
    g.lineBetween(j.elbow[i].x, j.elbow[i].y, j.hand[i].x, j.hand[i].y);
  }
  // Hollow eyes and an "O" mouth.
  const fx = hx + face * 1.2 * k;
  g.fillStyle(0x141820, al); g.fillEllipse(fx - 0.9 * k, hy - 0.6 * k, 1 * k, 1.5 * k); g.fillEllipse(fx + 0.9 * k, hy - 0.6 * k, 1 * k, 1.5 * k);
  g.fillEllipse(fx, hy + 1.6 * k, 1 * k, 1.3 * k + (pose.flash ? 0.6 * k : 0));
  const col = creatureBolt('ghost'), hand = j.hand[0];
  g.fillStyle(col, 0.3 * al); g.fillCircle(hand.x + face * 0.6 * k, hand.y, 1.8 * k * (pose.flash ? 1.8 : 1));
  g.fillStyle(col, al); g.fillCircle(hand.x + face * 0.6 * k, hand.y, 0.8 * k * (pose.flash ? 1.6 : 1));
}

/** Skeleton: bone limbs with knobbly joints, ribcage, pelvis, skull with glowing eyes and a chattering jaw. */
function drawSkeleton(g: G, x: number, y: number, face: 1 | -1, k: number, pose: SoldierPose, t: number): void {
  const j = rigJoints(x, y, face, k, pose), al = pose.alpha;
  const bone = 0xeae4d2, dim = 0xb8b09c;
  const limb = (a: { x: number; y: number }, b: { x: number; y: number }, c: number) => {
    g.lineStyle(0.9 * k, c, al); g.lineBetween(a.x, a.y, b.x, b.y);
    g.fillStyle(c, al); g.fillCircle(a.x, a.y, 0.65 * k); g.fillCircle(b.x, b.y, 0.65 * k);
  };
  limb(j.hip, j.knee[1], dim); limb(j.knee[1], j.foot[1], dim);
  limb(j.neck, j.elbow[1], dim); limb(j.elbow[1], j.hand[1], dim);
  // Spine, ribs and pelvis.
  g.lineStyle(0.8 * k, bone, al); g.lineBetween(j.hip.x, j.hip.y, j.neck.x, j.neck.y);
  for (let i = 0; i < 4; i++) {
    const f = 0.25 + i * 0.17, rx = j.hip.x + (j.neck.x - j.hip.x) * f, ry = j.hip.y + (j.neck.y - j.hip.y) * f;
    const w = (2.6 - Math.abs(i - 2) * 0.35) * k;
    g.lineStyle(0.6 * k, bone, al); g.lineBetween(rx - w, ry + 0.5 * k, rx + w, ry + 0.5 * k);
  }
  g.fillStyle(bone, al); g.fillEllipse(j.hip.x, j.hip.y, 4 * k, 1.8 * k);
  g.fillStyle(0x1a1410, al); g.fillCircle(j.hip.x - 0.8 * k, j.hip.y, 0.4 * k); g.fillCircle(j.hip.x + 0.8 * k, j.hip.y, 0.4 * k);
  limb(j.hip, j.knee[0], bone); limb(j.knee[0], j.foot[0], bone);
  g.fillStyle(bone, al); g.fillEllipse(j.foot[0].x + face * 0.8 * k, j.foot[0].y, 2.4 * k, 0.9 * k); g.fillEllipse(j.foot[1].x + face * 0.8 * k, j.foot[1].y, 2.4 * k, 0.9 * k);
  // Skull with dark sockets and glowing pinprick eyes; the jaw chatters.
  const h = j.head, fx = h.x + face * 0.6 * k;
  g.fillStyle(bone, al); g.fillCircle(h.x, h.y - 0.3 * k, 2.2 * k);
  const chat = (Math.sin(t * 0.03 + x) > 0 ? 0.5 : 0) * k + (pose.flash ? 0.6 * k : 0);
  g.fillRect(fx - 1.4 * k, h.y + 1.2 * k + chat, 2.8 * k, 1 * k);
  g.fillStyle(0x140e0a, al); g.fillCircle(fx - 0.2 * k, h.y - 0.4 * k, 0.75 * k); g.fillCircle(fx + 1.3 * k, h.y - 0.4 * k, 0.6 * k);
  g.fillTriangle(fx + 0.6 * k, h.y + 0.3 * k, fx + 1 * k, h.y + 0.9 * k, fx + 0.2 * k, h.y + 0.9 * k);
  g.fillStyle(0x7ae8ff, al); g.fillCircle(fx - 0.2 * k, h.y - 0.4 * k, 0.28 * k); g.fillCircle(fx + 1.3 * k, h.y - 0.4 * k, 0.22 * k);
  for (let i = 0; i < 3; i++) { g.fillStyle(0x140e0a, al); g.fillRect(fx - 1 * k + i * 0.9 * k, h.y + 1.2 * k, 0.3 * k, 0.6 * k); }
  // Front arm last, reaching toward the target.
  limb(j.neck, j.elbow[0], bone); limb(j.elbow[0], j.hand[0], bone);
  // A tattered scrap of cloth and a rusty helm piece, so they read as fallen soldiers.
  g.fillStyle(0x3a2a40, al * 0.9); g.fillTriangle(j.neck.x - 2 * k, j.neck.y + 0.4 * k, j.neck.x + 2 * k, j.neck.y + 0.4 * k, j.neck.x - face * 1 * k, j.neck.y + 4 * k);
  g.fillStyle(0x6a4a2a, al); g.fillEllipse(h.x - face * 0.3 * k, h.y - 2 * k, 4.6 * k, 1.8 * k);
}

/** Pumpkin dude: dark cloak, vine limbs, carved glowing pumpkin head. Brute = giant pumpkin body. */
function drawPumpkinDude(g: G, x: number, y: number, face: 1 | -1, k: number, pose: SoldierPose, t: number, brute: boolean): void {
  const j = rigJoints(x, y, face, k, pose), al = pose.alpha;
  const vine = 0x3a6a2a, vineD = 0x2a4a1e, cloak = 0x2a1a30;
  const curly = (a: { x: number; y: number }, b: { x: number; y: number }, c: number, w: number) => {
    const mx = (a.x + b.x) / 2 + Math.sin(t * 0.006 + a.x) * 0.5 * k, my = (a.y + b.y) / 2;
    g.lineStyle(w * k, c, al); g.lineBetween(a.x, a.y, mx, my); g.lineBetween(mx, my, b.x, b.y);
  };
  curly(j.hip, j.knee[1], vineD, 1.4); curly(j.knee[1], j.foot[1], vineD, 1.2);
  curly(j.neck, j.elbow[1], vineD, 1.1); curly(j.elbow[1], j.hand[1], vineD, 1);
  if (brute) {
    // Giant ribbed pumpkin body with a carved grin on the belly.
    const cx = (j.hip.x + j.neck.x) / 2, cy = (j.hip.y + j.neck.y) / 2, r = 4.6 * k;
    g.fillStyle(0xc85a10, al); g.fillEllipse(cx - r * 0.5, cy, r * 1.2, r * 1.8); g.fillEllipse(cx + r * 0.5, cy, r * 1.2, r * 1.8);
    g.fillStyle(0xff8a20, al); g.fillEllipse(cx, cy, r * 1.4, r * 1.95);
    const lit = 0.7 + 0.3 * Math.sin(t * 0.02 + x);
    g.fillStyle(0xffe060, lit * al);
    g.fillTriangle(cx - 2.6 * k, cy + 0.6 * k, cx + 2.6 * k, cy + 0.6 * k, cx, cy + 2.8 * k);
  } else {
    g.fillStyle(cloak, al);
    g.fillTriangle(j.neck.x - 2.2 * k, j.neck.y, j.neck.x + 2.2 * k, j.neck.y, j.hip.x + face * 3 * k, j.hip.y + 2.4 * k);
    g.fillTriangle(j.neck.x - 2.2 * k, j.neck.y, j.hip.x - face * 3.4 * k, j.hip.y + 3 * k, j.hip.x + face * 3 * k, j.hip.y + 2.4 * k);
  }
  curly(j.hip, j.knee[0], vine, 1.5); curly(j.knee[0], j.foot[0], vine, 1.3);
  for (const i of [0, 1] as const) { g.fillStyle(vineD, al); g.fillEllipse(j.foot[i].x + face * 0.8 * k, j.foot[i].y, 2.6 * k, 1 * k); }
  pumpkinHead(g, j.head.x, j.head.y, face, (brute ? 1.35 : 1) * k / 4.6, t, al);
  curly(j.neck, j.elbow[0], vine, 1.2); curly(j.elbow[0], j.hand[0], vine, 1.1);
  // Little leaves on the vines.
  g.fillStyle(0x5a9a3a, al); g.fillEllipse(j.elbow[0].x, j.elbow[0].y - 0.6 * k, 1.6 * k, 0.8 * k);
}

/** Witch: long ragged robe, green skin, pointed hat, a broom on her back. */
function drawWitch(g: G, x: number, y: number, face: 1 | -1, k: number, pose: SoldierPose, t: number): void {
  const j = rigJoints(x, y, face, k, pose), al = pose.alpha;
  const robe = 0x2a1a3a, robeD = 0x180e24, skin = 0x8ac870;
  // Broom across the back.
  g.lineStyle(0.7 * k, 0x8a5a30, al); g.lineBetween(j.neck.x - face * 3 * k, j.neck.y - 2 * k, j.hip.x + face * 2 * k, j.hip.y + 3 * k);
  g.fillStyle(0xc8a050, al); g.fillTriangle(j.hip.x + face * 1.6 * k, j.hip.y + 2.4 * k, j.hip.x + face * 4 * k, j.hip.y + 5 * k, j.hip.x + face * 0.4 * k, j.hip.y + 5.4 * k);
  g.lineStyle(1.1 * k, robeD, al); g.lineBetween(j.neck.x, j.neck.y, j.elbow[1].x, j.elbow[1].y); g.lineBetween(j.elbow[1].x, j.elbow[1].y, j.hand[1].x, j.hand[1].y);
  // Robe from shoulders to the feet, ragged hem that sways.
  const fy = Math.max(j.foot[0].y, j.foot[1].y), sway = Math.sin(pose.walk) * pose.move * 1.2 * k;
  g.fillStyle(robe, al);
  g.fillTriangle(j.neck.x - 1.8 * k, j.neck.y, j.neck.x + 1.8 * k, j.neck.y, j.hip.x + 4.2 * k + sway, fy - 0.6 * k);
  g.fillTriangle(j.neck.x - 1.8 * k, j.neck.y, j.hip.x - 4.2 * k + sway, fy - 0.6 * k, j.hip.x + 4.2 * k + sway, fy - 0.6 * k);
  for (let i = 0; i < 4; i++) { g.fillTriangle(j.hip.x - 4.2 * k + sway + i * 2.1 * k, fy - 0.8 * k, j.hip.x - 2.1 * k + sway + i * 2.1 * k, fy - 0.8 * k, j.hip.x - 3.2 * k + sway + i * 2.1 * k, fy + 0.6 * k); }
  g.fillStyle(0x1a1010, al); for (const i of [0, 1] as const) g.fillEllipse(j.foot[i].x + face * 1 * k, j.foot[i].y, 2.4 * k, 0.9 * k);
  // Green face with a hooked nose, then the hat.
  const h = j.head, fx = h.x + face * 0.8 * k;
  g.fillStyle(skin, al); g.fillCircle(h.x, h.y, 2 * k);
  g.fillTriangle(fx + face * 0.8 * k, h.y - 0.4 * k, fx + face * 2.8 * k, h.y + 1 * k, fx + face * 0.8 * k, h.y + 1 * k);
  g.fillStyle(0xffe040, al); g.fillCircle(fx, h.y - 0.4 * k, 0.4 * k);
  g.fillStyle(0x6a3a2a, al); g.fillRect(h.x - face * 2.2 * k, h.y - 1 * k, face * -0.8 * k, 3.4 * k);
  witchHat(g, h.x, h.y, face, k / 4.6, al);
  g.lineStyle(1.2 * k, robe, al); g.lineBetween(j.neck.x, j.neck.y, j.elbow[0].x, j.elbow[0].y); g.lineBetween(j.elbow[0].x, j.elbow[0].y, j.hand[0].x, j.hand[0].y);
  g.fillStyle(skin, al); g.fillCircle(j.hand[0].x, j.hand[0].y, 0.6 * k);
  void t;
}
