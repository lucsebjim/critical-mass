// Small side-view soldier parts shared by the background infantry and vehicle gunners:
// a torso in regional camo with webbing and a tiny team patch, and a head with the
// region's headgear (helmet, boonie hat, shemagh, parka hood, or space helmet).
import type { SoldierPalette } from '../theme/factions';
import { INK, tone, type Xform } from './shapes';

/** Torso (t28: more realistic): camo jacket with a shaded back, collar, chest rig with three
 *  magazine pouches and a shoulder strap, belt with buckle, and a tiny team patch on the arm. */
export function trooperTorso(t: Xform, pal: SoldierPalette, x: number, y: number, w: number, h: number, alpha = 1): void {
  // Slightly tapered jacket (wider at the chest), with a dark outline (t31).
  t.inked(pal.uniform, [[x + w * 0.05, y], [x + w, y + h * 0.04], [x + w * 0.96, y + h], [x, y + h]], alpha, 0.55);
  if (pal.camo !== null) {
    t.ellipse(pal.camo, x + w * 0.3, y + h * 0.3, w * 0.24, h * 0.1, 0.9 * alpha);
    t.ellipse(pal.camo, x + w * 0.72, y + h * 0.72, w * 0.2, h * 0.09, 0.9 * alpha);
    t.ellipse(pal.camo, x + w * 0.2, y + h * 0.8, w * 0.14, h * 0.07, 0.8 * alpha);
  }
  t.rect(pal.dark, x, y, w * 0.28, h, 0.22 * alpha);                      // back half in shadow
  // t31 shading: lit chest and shoulder facing the light, shadow pooling toward the belt.
  t.poly(tone(pal.uniform, 0.3), [[x + w * 0.7, y + h * 0.03], [x + w, y + h * 0.04], [x + w * 0.97, y + h * 0.55], [x + w * 0.78, y + h * 0.5]], 0.45 * alpha);
  t.ellipse(tone(pal.uniform, 0.4), x + w * 0.5, y + h * 0.06, w * 0.38, h * 0.06, 0.35 * alpha);
  t.rect(pal.dark, x, y + h * 0.66, w * 0.97, h * 0.22, 0.22 * alpha);
  t.rect(pal.dark, x + w * 0.45, y - h * 0.02, w * 0.5, h * 0.08, alpha);  // collar
  // Chest rig: carrier panel, shoulder strap, three mag pouches with flaps.
  t.rect(pal.gear, x + w * 0.2, y + h * 0.2, w * 0.82, h * 0.42, alpha);
  t.rect(tone(pal.gear, 0.28), x + w * 0.2, y + h * 0.2, w * 0.82, h * 0.06, 0.6 * alpha);   // lit top edge
  t.rect(tone(pal.gear, -0.4), x + w * 0.2, y + h * 0.58, w * 0.82, h * 0.05, 0.6 * alpha);  // shadow under
  t.line(pal.gear, w * 0.16, x + w * 0.55, y, x + w * 0.4, y + h * 0.22, alpha);
  for (let i = 0; i < 3; i++) {
    const px = x + w * (0.34 + i * 0.22);
    t.rect(pal.dark, px, y + h * 0.36, w * 0.18, h * 0.24, 0.55 * alpha);
    t.rect(pal.gear, px - w * 0.01, y + h * 0.34, w * 0.2, h * 0.06, alpha);
  }
  // Belt and buckle.
  t.rect(pal.dark, x, y + h - h * 0.13, w * 0.97, h * 0.13, alpha);
  t.rect(pal.gear, x + w * 0.7, y + h - h * 0.12, w * 0.16, h * 0.1, alpha);
  // Team patch: a speck on the upper arm, the only team colour on the soldier.
  const p = Math.max(0.9, w * 0.26);
  t.rect(pal.patch, x + w * 0.62, y + h * 0.06, p, p * 0.8, alpha);
}

/** Eye, brow and nose on a face whose centre is (fx, fy) at head radius r (front = +x). */
function face(t: Xform, pal: SoldierPalette, fx: number, fy: number, r: number, alpha: number): void {
  // t69: a readable face: shaded nose, eye white with a dark pupil, brow, cheekbone, mouth and chin.
  const shadow = 0x1a1410;
  t.ellipse(tone(pal.skin, -0.25), fx + r * 0.35, fy + r * 0.45, r * 0.5, r * 0.32, 0.5 * alpha);                    // cheek/jaw shade
  t.poly(pal.skin, [[fx + r * 0.6, fy - r * 0.15], [fx + r * 1.08, fy + r * 0.28], [fx + r * 0.62, fy + r * 0.38]], alpha); // nose
  t.line(tone(pal.skin, -0.4), r * 0.07, fx + r * 0.66, fy + r * 0.36, fx + r * 0.95, fy + r * 0.3, 0.7 * alpha);    // nostril line
  t.ellipse(0xf2ece2, fx + r * 0.5, fy - r * 0.1, r * 0.2, r * 0.13, 0.95 * alpha);                                    // eye white
  t.circle(shadow, fx + r * 0.6, fy - r * 0.1, r * 0.1, alpha);                                                         // pupil
  t.line(shadow, r * 0.14, fx + r * 0.28, fy - r * 0.36, fx + r * 0.72, fy - r * 0.32, 0.75 * alpha);                 // brow
  t.line(tone(pal.skin, 0.3), r * 0.1, fx + r * 0.2, fy + r * 0.18, fx + r * 0.45, fy + r * 0.12, 0.5 * alpha);       // cheekbone light
  t.line(shadow, r * 0.1, fx + r * 0.45, fy + r * 0.64, fx + r * 0.78, fy + r * 0.6, 0.6 * alpha);                    // mouth
  t.ellipse(tone(pal.skin, 0.12), fx + r * 0.62, fy + r * 0.86, r * 0.22, r * 0.12, 0.8 * alpha);                     // chin
}

/** Head at (cx, cy) with radius r, wearing the region's headgear. */
export function trooperHead(t: Xform, pal: SoldierPalette, cx: number, cy: number, r: number, alpha = 1): void {
  // t31: a dark rim behind the head so it reads against any background.
  t.circle(INK, cx - r * 0.05, cy - r * 0.05, r * (pal.headgear === 'helmet' ? 1.5 : 1.32), 0.35 * alpha);
  switch (pal.headgear) {
    case 'helmet':
      t.circle(pal.skin, cx, cy, r, alpha);
      t.ellipse(pal.dark, cx - r * 0.3, cy + r * 0.2, r * 0.6, r * 0.75, 0.25 * alpha);             // jaw / cheek shadow
      t.circle(pal.skin, cx - r * 0.35, cy + r * 0.05, r * 0.28, alpha);                             // ear
      t.circle(pal.dark, cx - r * 0.35, cy + r * 0.05, r * 0.12, 0.4 * alpha);
      face(t, pal, cx, cy, r, alpha);
      // Helmet shell with a cloth cover band, a slight brim and a chin strap.
      t.line(pal.dark, r * 0.14, cx - r * 0.55, cy - r * 0.2, cx + r * 0.2, cy + r * 0.85, 0.8 * alpha);
      t.ellipse(pal.helmet, cx - r * 0.12, cy - r * 0.42, r * 1.42, r * 0.98, alpha, Math.PI, Math.PI * 2);
      t.ellipse(pal.dark, cx - r * 0.12, cy - r * 0.42, r * 1.42, r * 0.98, 0.18 * alpha, Math.PI, Math.PI * 1.45);
      t.line(pal.gear, r * 0.22, cx - r * 1.2, cy - r * 0.78, cx + r * 1.15, cy - r * 0.78, 0.9 * alpha);
      t.line(pal.dark, r * 0.32, cx - r * 1.45, cy - r * 0.42, cx + r * 1.55, cy - r * 0.38, alpha);
      // t31: soft highlight on the dome where the light hits, plus a face shadow under the brim.
      t.ellipse(tone(pal.helmet, 0.45), cx + r * 0.15, cy - r * 1.0, r * 0.62, r * 0.26, 0.55 * alpha);
      t.ellipse(0xffffff, cx + r * 0.3, cy - r * 1.08, r * 0.22, r * 0.09, 0.35 * alpha);
      t.rect(INK, cx - r * 0.3, cy - r * 0.3, r * 1.25, r * 0.22, 0.25 * alpha);
      break;
    case 'boonie':
      t.circle(pal.skin, cx, cy, r, alpha);
      face(t, pal, cx, cy, r, alpha);
      t.ellipse(pal.helmet, cx, cy - r * 0.6, r * 1.9, r * 0.38, alpha);
      t.ellipse(pal.helmet, cx - r * 0.1, cy - r * 0.9, r * 1.05, r * 0.75, alpha, Math.PI, Math.PI * 2);
      t.ellipse(tone(pal.helmet, 0.35), cx + r * 0.1, cy - r * 1.3, r * 0.55, r * 0.2, 0.5 * alpha);
      t.ellipse(INK, cx + r * 0.3, cy - r * 0.35, r * 0.8, r * 0.15, 0.3 * alpha);
      break;
    case 'shemagh':
      // Wrapped head scarf with the face showing at the front and a tail hanging behind.
      t.poly(pal.helmet, [[cx - r * 0.6, cy], [cx - r * 1.5, cy + r * 1.6], [cx - r * 0.2, cy + r * 1.2]], alpha);
      t.circle(pal.helmet, cx - r * 0.1, cy - r * 0.1, r * 1.18, alpha);
      t.ellipse(pal.skin, cx + r * 0.55, cy + r * 0.1, r * 0.55, r * 0.5, alpha);
      t.circle(0x1a1410, cx + r * 0.75, cy - r * 0.02, r * 0.12, 0.85 * alpha);
      t.line(pal.dark, r * 0.25, cx - r * 1.1, cy - r * 0.55, cx + r * 0.9, cy - r * 0.55, 0.6 * alpha);
      break;
    case 'hood':
      t.circle(pal.helmet, cx - r * 0.1, cy, r * 1.25, alpha);
      t.ellipse(pal.gear, cx + r * 0.5, cy + r * 0.05, r * 0.75, r * 0.85, alpha);
      t.ellipse(pal.skin, cx + r * 0.6, cy + r * 0.1, r * 0.48, r * 0.55, alpha);
      t.circle(0x1a1410, cx + r * 0.78, cy - r * 0.02, r * 0.11, 0.85 * alpha);
      t.rect(pal.gear, cx + r * 0.2, cy - r * 0.55, r * 0.9, r * 0.28, 0.9 * alpha); // goggles band
      break;
    case 'spacesuit':
      t.circle(pal.uniform, cx, cy, r * 1.4, alpha);
      t.ellipse(pal.helmet, cx + r * 0.5, cy, r * 0.75, r * 0.85, alpha);
      t.circle(0xffffff, cx + r * 0.75, cy - r * 0.35, r * 0.22, 0.7 * alpha);
      t.ellipse(tone(pal.uniform, 0.4), cx - r * 0.2, cy - r * 0.9, r * 0.7, r * 0.3, 0.45 * alpha);
      break;
  }
}

/** Life-support pack on the back for spacesuits; a small pack otherwise. */
export function trooperPack(t: Xform, pal: SoldierPalette, x: number, y: number, w: number, h: number, alpha = 1): void {
  const c = pal.headgear === 'spacesuit' ? pal.gear : pal.dark;
  t.inked(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], alpha, 0.45);
  t.rect(tone(c, 0.3), x, y, w, h * 0.14, 0.6 * alpha);
  t.rect(tone(c, -0.4), x, y + h * 0.8, w, h * 0.2, 0.5 * alpha);
}
