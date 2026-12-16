// Post effects (t65) — a camera-level finish on the main scenes so everything reads richer:
// a soft bloom (bright things — muzzle flashes, fire, lamps, lava, tracers, the moon — glow onto
// their surroundings), a gentle colour grade (a little more contrast and saturation), and a
// vignette that darkens the corners and pulls the eye to the middle.
// Quality comes from settings.graphics: 'high' = all three; 'low' = grade + vignette only (cheap,
// the default on touch devices); 'off' = nothing.
import Phaser from 'phaser';
import { settings } from '../../state/settings';

/** Scenes that get the finish (overlays like the HUD or input scenes don't). */
const SCENES = new Set(['MenuScene', 'HangarScene', 'AttackRunScene', 'GroundAssaultScene', 'MapScene', 'GameOverScene']);

export const POSTFX = {
  bloomThreshold: 0.45,
  bloomBlur: 4,
  bloomAmount: 0.65,
  saturation: 0.14,
  contrast: 0.08,
  vignetteRadius: 1.2,
  vignetteStrength: 0.18,
} as const;

export function applyPostFx(scene: Phaser.Scene): void {
  if (!SCENES.has(scene.sys.settings.key)) return;
  const cam = scene.cameras.main as Phaser.Cameras.Scene2D.Camera & { filters?: Phaser.Types.GameObjects.FiltersInternalExternal };
  const f = cam.filters?.external;
  if (!f || scene.sys.game.renderer.type !== Phaser.WEBGL) return;
  f.clear();
  const q = settings.graphics;
  if (q === 'off') return;
  if (q === 'high') {
    const par = f.addParallelFilters();
    par.top.addThreshold(POSTFX.bloomThreshold, 0.9);
    par.top.addBlur(2, POSTFX.bloomBlur, POSTFX.bloomBlur, 1.6, 0xffffff, 4);
    par.blend.blendMode = Phaser.BlendModes.ADD;
    par.blend.amount = POSTFX.bloomAmount;
  }
  const cm = f.addColorMatrix();
  cm.colorMatrix.saturate(POSTFX.saturation, false).contrast(POSTFX.contrast, true);
  f.addVignette(0.5, 0.5, POSTFX.vignetteRadius, POSTFX.vignetteStrength, 0x000000);
}
