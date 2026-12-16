// Side-view guns held by the ground-assault soldier, pointing along +x in local units
// (the Xform handles aim rotation, facing and scale). Origin = the grip / hand.
// t21: more detailed: receiver, barrel, muzzle device, sights, magazine, stock, grip, trigger
// guard and a highlight edge, all from the gun's two colours (or the tint).
import type { GunId } from '../../state/armory';
import { GUN_LOOK } from '../theme/groundAssault';
import { tone, type Xform } from './shapes';

/** Muzzle position in local units (bullets start here). */
export const MUZZLE: Record<GunId, number> = {
  pistol: 6, smg: 9, shotgun: 13, rifle: 12, burst: 11, sniper: 17, lmg: 14, rocket: 12, laser: 13,
  revolver: 8, crossbow: 11, flamer: 14, gl: 11, minigun: 15, railgun: 16, pumpkin: 13, snowball: 12,
};

const shade = tone;

/** Pistol grip with a trigger guard (origin = the hand). */
function grip(t: Xform, body: number, dark: number, h = 2.6): void {
  t.poly(body, [[-0.8, -0.2], [0.8, -0.2], [0.5, h], [-1.1, h]]);
  t.line(dark, 0.35, 0.9, 0.1, 2.2, 0.1);
  t.line(dark, 0.35, 2.2, 0.1, 2.0, 1.1);
  t.line(dark, 0.3, 2.0, 1.1, 0.8, 1.2);
}

/** Picatinny rail: a strip with teeth (t28). */
function rail(t: Xform, x0: number, x1: number, y: number, c: number, dark: number): void {
  t.rect(c, x0, y - 0.5, x1 - x0, 0.5);
  for (let x = x0 + 0.2; x < x1 - 0.3; x += 0.7) t.rect(dark, x, y - 0.75, 0.35, 0.3);
}

/** Sling hanging from the stock to the front, sagging below the gun (t28). */
function sling(t: Xform, x0: number, x1: number, y: number, c: number): void {
  const mx = (x0 + x1) / 2;
  t.line(c, 0.32, x0, y, mx - 1, y + 2.2, 0.85);
  t.line(c, 0.32, mx - 1, y + 2.2, x1, y, 0.85);
}

/** `tint` repaints the gun in one colour family (enemy guns are plain black). */
export function drawGun(t: Xform, id: GunId, time = 0, tint?: { body: number; accent: number }): void {
  const { body, accent } = tint ?? GUN_LOOK[id];
  const hi = shade(body, 0.28), dark = shade(body, -0.45), metal = shade(accent, 0.15);
  switch (id) {
    case 'pistol':
      t.rect(body, -1, -2.4, 7, 2.3);                 // slide
      t.rect(hi, -1, -2.4, 7, 0.45);                  // top edge
      t.rect(dark, 1.6, -1.9, 1.6, 0.6);              // ejection port
      for (let i = 0; i < 3; i++) t.rect(dark, -0.6 + i * 0.5, -2.0, 0.22, 1.3); // serrations
      t.rect(body, 5.6, -2.9, 0.5, 0.5); t.rect(body, -0.7, -2.9, 0.7, 0.5); // sights
      t.rect(accent, -0.8, -0.2, 6.2, 0.6);           // frame
      grip(t, body, dark, 3.2);
      t.rect(accent, -0.7, 0.6, 1.2, 1.8);            // grip panel
      break;
    case 'smg':
      t.rect(body, -3, -2.5, 11.5, 2.7);              // receiver
      t.rect(hi, -3, -2.5, 11.5, 0.45);
      t.rect(dark, 8.5, -1.9, 0.8, 1.5);              // muzzle
      t.rect(dark, 2.5, -2.0, 2.0, 0.7);              // ejection port
      t.rect(body, 1.2, 0, 1.6, 4.4); t.rect(metal, 1.2, 3.8, 1.6, 0.6); // magazine + base plate
      t.rect(body, 6.6, -3.2, 0.6, 0.8); t.rect(body, -2.2, -3.2, 1.2, 0.8); // sights
      t.rect(accent, -6, -2.0, 3.2, 0.7); t.rect(accent, -6, -0.6, 3.2, 0.7); t.rect(accent, -6.4, -2.0, 0.8, 2.1); // wire stock
      rail(t, 0.2, 6.2, -2.5, body, dark);
      t.rect(metal, -1.6, -2.2, 0.9, 0.5);            // charging handle
      t.rect(dark, 9.2, -1.7, 0.6, 1.1);              // muzzle cap
      sling(t, -5.8, 7, 0.4, dark);
      grip(t, body, dark);
      break;
    case 'shotgun':
      t.poly(accent, [[-7, -1.4], [-1, -2.1], [-0.6, 0.6], [-6.6, 1.4]]); // stock
      t.rect(dark, -7.1, -1.5, 0.6, 2.9);             // butt pad
      t.rect(body, -1, -2.4, 4.5, 2.6);               // receiver
      t.rect(hi, -1, -2.4, 4.5, 0.45);
      t.rect(body, 3.5, -2.3, 9.5, 1.3);              // barrel
      t.rect(hi, 3.5, -2.3, 9.5, 0.35);
      t.rect(dark, 3.5, -1.0, 8.5, 0.9);              // magazine tube
      t.rect(accent, 5, -1.3, 4.2, 1.7);              // pump
      for (let i = 0; i < 4; i++) t.rect(shade(accent, -0.3), 5.4 + i * 1, -1.3, 0.3, 1.7);
      t.circle(metal, 12.6, -2.6, 0.35);              // bead sight
      grip(t, body, dark, 2.2);
      break;
    case 'rifle':
      t.poly(accent, [[-7, -1.8], [-1.2, -2.2], [-1.2, 0.6], [-6.4, 1.4]]); // stock
      t.rect(dark, -7.1, -1.9, 0.6, 3.3);
      t.rect(body, -1.2, -2.6, 8.5, 2.8);             // receiver
      t.rect(hi, -1.2, -2.6, 8.5, 0.45);
      t.rect(dark, 1.5, -2.0, 2.2, 0.7);              // ejection port
      t.rect(accent, 4.6, -2.3, 4.8, 2.1);            // handguard
      for (let i = 0; i < 3; i++) t.rect(shade(accent, -0.3), 5.2 + i * 1.4, -1.8, 0.8, 0.5);
      t.rect(body, 9.4, -1.9, 2.0, 0.8);              // barrel
      t.rect(dark, 11.2, -2.1, 0.9, 1.2);             // flash hider
      t.poly(body, [[2, 0.2], [4, 0.2], [5, 4.2], [3.1, 4.4]]); // curved magazine
      t.line(dark, 0.3, 2.6, 1.4, 4.1, 1.2);
      rail(t, -0.6, 7.0, -2.6, body, dark);           // flat-top rail
      t.rect(dark, 1.0, -4.0, 2.6, 1.4); t.rect(accent, 1.2, -3.8, 2.2, 1.0); // red-dot sight
      t.circle(0xff5040, 3.1, -3.3, 0.22);
      t.rect(body, 8.6, -3.3, 0.5, 1.0);              // front sight
      t.rect(metal, -1.0, -2.3, 0.8, 0.5);            // charging handle
      t.rect(body, 7.0, 0.1, 0.9, 2.2); t.rect(dark, 6.9, 2.0, 1.1, 0.4); // angled foregrip
      sling(t, -6.6, 9.2, 0.5, dark);
      grip(t, body, dark);
      break;
    case 'burst':
      t.poly(accent, [[-5.6, -2.0], [-1.0, -2.2], [-1.0, 0.4], [-5.2, 1.0]]); // stock
      t.rect(body, -1.0, -2.6, 9.0, 2.8);
      t.rect(hi, -1.0, -2.6, 9.0, 0.45);
      t.rect(dark, 1.4, -2.0, 1.8, 0.7);
      t.rect(accent, 4.4, -2.4, 4.4, 2.2);            // handguard
      t.rect(body, 8.6, -1.9, 1.6, 0.8); t.rect(dark, 10.1, -2.1, 0.9, 1.2);
      t.rect(body, 2.4, 0.2, 1.8, 3.6); t.rect(metal, 2.4, 3.5, 1.8, 0.5); // magazine
      t.rect(dark, 0.6, -4.0, 4.4, 1.4); t.rect(accent, 0.8, -3.8, 4.0, 1.0); // optic
      t.circle(0x9ad0e8, 4.8, -3.3, 0.35);
      grip(t, body, dark);
      break;
    case 'sniper':
      t.poly(accent, [[-7.4, -1.6], [-1.2, -2.0], [-0.6, 0.4], [-3.2, 0.6], [-4.2, 1.6], [-7.0, 1.6]]); // thumbhole stock
      t.rect(dark, -7.5, -1.7, 0.6, 3.3);
      t.rect(body, -1.2, -2.2, 6.6, 2.2);             // receiver
      t.rect(hi, -1.2, -2.2, 6.6, 0.4);
      t.rect(metal, 2.4, -1.6, 1.2, 0.4); t.circle(metal, 3.8, -1.4, 0.45); // bolt handle
      t.rect(body, 5.4, -1.9, 11.0, 1.1);             // long barrel
      t.rect(hi, 5.4, -1.9, 11.0, 0.3);
      t.rect(dark, 15.8, -2.2, 1.4, 1.7);             // muzzle brake
      t.rect(body, -1, -0.2, 6, 1.4);                 // stock body under receiver
      t.rect(body, 1, -4.6, 6, 1.8); t.rect(dark, 0.2, -4.8, 1.4, 2.2); t.rect(dark, 6.4, -4.9, 1.4, 2.4); // scope
      t.rect(body, 2.6, -2.8, 0.6, 0.6); t.rect(body, 5.0, -2.8, 0.6, 0.6); // scope rings
      t.circle(0x9ad0e8, 7.6, -3.7, 0.8);
      t.rect(dark, 2.2, 0, 1.5, 1.8);                 // magazine
      t.line(body, 0.5, 12, 0, 13, 2.5); t.line(body, 0.5, 12, 0, 11, 2.5); // bipod
      sling(t, -6.8, 9.0, 0.8, dark);
      grip(t, body, dark, 2.2);
      break;
    case 'lmg':
      t.poly(accent, [[-6.4, -2.2], [-1, -2.6], [-1, 0.8], [-6.0, 1.4]]); // stock
      t.rect(dark, -6.5, -2.3, 0.6, 3.8);
      t.rect(body, -1, -2.9, 9.5, 3.4);               // receiver
      t.rect(hi, -1, -2.9, 9.5, 0.5);
      t.rect(dark, -0.2, -3.6, 6.0, 0.8);             // feed cover
      t.rect(body, 8.4, -2.2, 5.0, 1.4);              // barrel
      for (let i = 0; i < 4; i++) t.rect(dark, 8.8 + i * 1.1, -2.0, 0.5, 1.0); // cooling holes
      t.rect(dark, 13.2, -2.4, 1.0, 1.8);
      t.rect(metal, 10.0, -3.8, 1.2, 0.5);            // carry handle
      rail(t, 0.4, 5.4, -3.6, body, dark);
      sling(t, -6.0, 8.2, 0.9, dark);
      t.rect(accent, 1.8, 0.5, 4.8, 3.8); t.rect(shade(accent, -0.3), 1.8, 0.5, 4.8, 0.6); // ammo box
      for (let i = 0; i < 3; i++) t.circle(metal, 1.0 - i * 0.4, 1.0 + i * 0.6, 0.35); // belt
      t.line(body, 0.6, 11, 0.6, 12.5, 3.6); t.line(body, 0.6, 11, 0.6, 9.5, 3.6); // bipod
      grip(t, body, dark);
      break;
    case 'rocket':
      t.rect(body, -6, -3.8, 18, 4.4);                // tube
      t.rect(hi, -6, -3.8, 18, 0.6);
      t.rect(accent, 10.5, -4.2, 2, 5.2); t.rect(accent, -6.5, -4.2, 1.5, 5.2); // end caps
      t.rect(shade(accent, -0.3), 3, -3.8, 0.6, 4.4); t.rect(shade(accent, -0.3), -2, -3.8, 0.6, 4.4); // bands
      t.rect(dark, 1.6, -5.6, 3.4, 1.8); t.rect(accent, 1.8, -5.4, 3.0, 1.2); // sight
      t.rect(body, 4, 0.6, 1.4, 2.4);                 // front grip
      grip(t, body, dark, 2.8);
      break;
    case 'laser': {
      const glow = 0.6 + 0.4 * Math.sin(time * 0.012);
      t.poly(body, [[-5.2, -2.2], [-1, -2.6], [-1, 0.4], [-4.6, 0.8]]);
      t.rect(body, -1, -3.0, 13, 3.4);
      t.rect(hi, -1, -3.0, 13, 0.5);
      t.rect(dark, 2, -0.2, 6, 0.5);
      t.rect(accent, 0, -1.8, 11, 0.9, glow);         // energy channel
      for (let i = 0; i < 4; i++) t.rect(accent, 1.5 + i * 2.4, -3.4, 1.0, 0.5, glow); // vents
      t.rect(dark, 11.6, -2.4, 1.4, 2.2);
      t.circle(accent, 12.5, -1.2, 1.1, glow);
      t.rect(dark, 2.8, 0.4, 1.6, 2.2);               // cell
      grip(t, body, dark);
      break;
    }
    case 'revolver':
      t.rect(body, 3.2, -2.3, 5.2, 1.3);              // long barrel
      t.rect(hi, 3.2, -2.3, 5.2, 0.35);
      t.rect(dark, 3.2, -1.0, 4.2, 0.5);              // ejector rod
      t.rect(body, -0.8, -2.6, 4.2, 2.6);             // frame
      t.circle(dark, 1.3, -1.3, 1.45);                // cylinder
      t.circle(shade(body, 0.12), 1.3, -1.3, 1.15);
      for (let i = 0; i < 3; i++) t.rect(dark, 0.4 + i * 0.7, -2.2, 0.25, 1.8); // flutes
      t.rect(body, 7.8, -2.8, 0.5, 0.5);              // front sight
      t.poly(dark, [[-0.8, -2.6], [-1.8, -3.2], [-1.6, -2.4]]); // hammer
      t.poly(accent, [[-0.9, -0.3], [0.9, -0.3], [0.4, 3.0], [-1.9, 2.8]]); // wood grip
      t.line(shade(accent, -0.3), 0.25, -1.2, 0.6, 0.2, 2.4);
      t.line(dark, 0.35, 0.9, 0.1, 2.0, 0.1); t.line(dark, 0.35, 2.0, 0.1, 1.6, 1.0); // guard
      break;
    case 'crossbow': {
      t.poly(accent, [[-6.4, -1.4], [-1, -1.9], [-0.6, 0.4], [-6.0, 1.2]]); // stock
      t.rect(body, -1, -2.2, 11, 1.6);                // rail
      t.rect(hi, -1, -2.2, 11, 0.35);
      t.rect(dark, 8.6, -6.0, 1.0, 9.6);              // riser
      t.line(body, 0.6, 9.1, -6.0, 6.4, -9.0); t.line(body, 0.6, 9.1, 3.6, 6.4, 6.4); // limbs
      t.line(0xd8d0b8, 0.2, 6.4, -9.0, 1.6, -1.4); t.line(0xd8d0b8, 0.2, 6.4, 6.4, 1.6, -1.4); // string
      t.rect(0x8a6a3a, 1.6, -2.6, 9.4, 0.45);         // bolt shaft
      t.poly(0xb8bcc2, [[11, -2.9], [12.2, -2.4], [11, -1.9]]); // broadhead
      t.rect(0xc84a3a, 1.6, -3.0, 1.4, 0.4); t.rect(0xc84a3a, 1.6, -2.2, 1.4, 0.4); // fletching
      t.rect(dark, 2.4, -4.0, 3.2, 1.2); t.circle(0x9ad0e8, 5.4, -3.4, 0.4); // scope
      grip(t, body, dark, 2.4);
      break;
    }
    case 'flamer': {
      const fl = 0.6 + 0.4 * Math.sin(time * 0.03);
      t.poly(accent, [[-5.6, -1.6], [-1, -2.2], [-1, 0.4], [-5.2, 1.0]]); // stock
      t.rect(body, -1, -2.6, 8, 2.8);                 // body
      t.rect(hi, -1, -2.6, 8, 0.45);
      t.rect(dark, 7, -2.1, 6.6, 1.2);                // nozzle tube
      for (let i = 0; i < 4; i++) t.rect(shade(body, -0.25), 7.6 + i * 1.4, -2.3, 0.5, 1.6); // heat fins
      t.rect(metal, 13.4, -2.4, 0.8, 1.8);
      t.circle(0x4ab0ff, 14.3, -0.6, 0.45, fl);        // pilot light
      t.circle(accent, 1.8, 2.0, 2.2); t.circle(shade(accent, 0.25), 1.4, 1.5, 0.9); // fuel canister
      t.rect(dark, 1.4, -0.2, 0.8, 0.6);
      t.rect(body, 9.6, 0, 1.0, 2.4);                 // front grip
      grip(t, body, dark);
      break;
    }
    case 'gl':
      t.poly(accent, [[-6, -1.6], [-1, -2.2], [-1, 0.6], [-5.6, 1.2]]); // folding stock
      t.rect(dark, -6.1, -1.7, 0.6, 3.0);
      t.rect(body, -1, -2.8, 4, 3.0);                 // frame
      t.circle(dark, 4.6, -1.0, 2.6);                 // revolving drum
      t.circle(accent, 4.6, -1.0, 2.1);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; t.circle(dark, 4.6 + Math.cos(a) * 1.3, -1.0 + Math.sin(a) * 1.3, 0.45); }
      t.rect(body, 6.8, -2.9, 4.6, 2.4);              // fat barrel
      t.rect(hi, 6.8, -2.9, 4.6, 0.4);
      t.rect(dark, 11.0, -3.1, 0.8, 2.8);
      t.rect(dark, 1.0, -4.4, 2.6, 1.4); t.rect(metal, 1.2, -4.2, 2.2, 1.0); // ladder sight
      t.rect(body, 8.2, -0.5, 1.0, 2.4);              // front grip
      grip(t, body, dark);
      break;
    case 'minigun': {
      const spin = time * 0.04;
      t.rect(body, -3, -3.4, 7, 4.4);                 // motor housing
      t.rect(hi, -3, -3.4, 7, 0.55);
      t.rect(accent, -2.4, -2.8, 2.2, 3.2);
      t.rect(dark, 4, -3.0, 1.2, 3.6);                // front clamp
      for (let i = 0; i < 3; i++) {                   // barrel cluster, shading cycles while spinning
        const y = -2.6 + i * 1.1, k = Math.sin(spin + i * 2.1) * 0.25;
        t.rect(shade(accent, k), 5.2, y, 9.2, 0.75);
      }
      t.rect(dark, 9.0, -3.0, 0.7, 3.6); t.rect(dark, 13.8, -3.0, 0.8, 3.6); // barrel clamps
      t.rect(metal, 0, -5.2, 4.5, 0.6); t.rect(metal, 0, -5.2, 0.6, 1.8); t.rect(metal, 3.9, -5.2, 0.6, 1.8); // top handle
      t.rect(accent, -1.6, 1.0, 4.6, 3.4); t.rect(shade(accent, -0.3), -1.6, 1.0, 4.6, 0.6); // ammo box
      for (let i = 0; i < 4; i++) t.circle(0xc8a040, 3.4 + i * 0.5, 0.9 - i * 0.35, 0.33); // belt
      grip(t, body, dark, 2.6);
      break;
    }
    case 'pumpkin': {
      // t54: purple tube with a carved pumpkin on the muzzle and a glowing face.
      const glow = 0.6 + 0.4 * Math.sin(time * 0.01);
      t.poly(body, [[-6, -1.8], [-1, -2.4], [-1, 0.6], [-5.6, 1.2]]);
      t.rect(body, -1, -3.4, 10, 4.2); t.rect(hi, -1, -3.4, 10, 0.55);
      t.rect(0x2a6a2a, 2, -4.6, 0.8, 1.4); t.rect(0x2a6a2a, 6, -4.6, 0.8, 1.4); // vine wraps
      t.circle(accent, 11.2, -1.3, 3.0); t.circle(shade(accent, -0.2), 11.2, -1.3, 2.2);
      t.rect(0x3a6a2a, 10.8, -4.6, 0.8, 1.2);                                   // stem
      t.poly(0xffe060, [[10, -2.2], [10.8, -2.2], [10.4, -1.6]], glow); t.poly(0xffe060, [[11.8, -2.2], [12.6, -2.2], [12.2, -1.6]], glow); // eyes
      t.rect(0xffe060, 10, -0.8, 2.6, 0.5, glow);                               // grin
      grip(t, body, dark);
      break;
    }
    case 'snowball': {
      // t54: candy-cane striped launcher with a hopper of snowballs.
      t.poly(body, [[-6, -1.6], [-1, -2.2], [-1, 0.6], [-5.6, 1.2]]);
      t.rect(accent, -1, -2.8, 13, 2.6);
      for (let i = 0; i < 6; i++) t.poly(body, [[-0.6 + i * 2.2, -2.8], [0.4 + i * 2.2, -2.8], [-0.4 + i * 2.2, -0.2], [-1.4 + i * 2.2, -0.2]]); // stripes
      t.rect(0x2a8a3a, 11.6, -3.0, 1.0, 3.0);
      t.rect(0x2a8a3a, 2, -6.2, 4.6, 3.4); t.rect(0xffd040, 2, -6.2, 4.6, 0.6); // hopper
      t.circle(0xffffff, 3.2, -6.6, 1.0); t.circle(0xffffff, 5.2, -6.8, 1.0);
      grip(t, body, dark);
      break;
    }
    case 'railgun': {
      const glow = 0.55 + 0.45 * Math.sin(time * 0.008);
      t.poly(body, [[-6, -2.2], [-1, -2.8], [-1, 0.6], [-5.4, 1.2]]);
      t.rect(body, -1, -3.2, 7, 3.8);                 // capacitor block
      t.rect(hi, -1, -3.2, 7, 0.5);
      for (let i = 0; i < 3; i++) t.rect(accent, 0.2 + i * 1.8, -2.6, 1.0, 2.6, glow); // cells
      t.rect(dark, 6, -3.4, 10, 0.9); t.rect(dark, 6, -0.6, 10, 0.9); // twin rails
      t.rect(accent, 6.4, -2.3, 9.2, 1.4, glow * 0.6); // field between the rails
      for (let i = 0; i < 4; i++) t.rect(metal, 7 + i * 2.4, -3.6, 0.6, 4.2); // coil bands
      t.rect(dark, 1.4, -5.0, 3.6, 1.4); t.circle(accent, 4.6, -4.3, 0.5, glow); // optic
      grip(t, body, dark);
      break;
    }
  }
}
