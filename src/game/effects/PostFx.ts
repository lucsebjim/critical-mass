// Post effects (t65) — a camera-level finish on the main scenes so everything reads richer:
// a soft bloom (bright things — muzzle flashes, fire, lamps, lava, tracers, the moon — glow onto
// their surroundings), a gentle colour grade (a little more contrast and saturation), and a
// vignette that darkens the corners and pulls the eye to the middle.
// Quality comes from settings.graphics: 'high' = all three; 'low' = grade + vignette only (cheap,
// the default on touch devices); 'off' = nothing.
import Phaser from 'phaser';
import { settings } from '../../state/settings';
import { gameUi } from '../../state/gameUi';
import { missionState } from '../../state/MissionState';
import { getBiome } from '../theme/biomes';

/** Scenes that get the finish (overlays like the HUD or input scenes don't). */
const SCENES = new Set(['MenuScene', 'HangarScene', 'AttackRunScene', 'GroundAssaultScene', 'MapScene', 'GameOverScene']);

export const POSTFX = {
  /** t66: only genuinely bright things bloom (lamps, fire, lava, the moon), never snow or sky. */
  bloomThreshold: 0.78,
  bloomBlur: 4,
  bloomAmount: 0.5,
  /** On bright levels (snow, desert, day skies) bloom is cut to this fraction and the picture is
   *  toned down a little so shapes keep their shading instead of washing out. */
  brightBloom: 0.15,
  brightDim: 0.1,
  saturation: 0.14,
  contrast: 0.08,
  vignetteRadius: 1.2,
  vignetteStrength: 0.18,
} as const;

/** t74: finish for the pixel-art scenes (kept gentle; see applyPostFx). */
export const PIXEL_FINISH = { glowThreshold: 0.86, glowAmount: 0.35, saturation: 0.12, contrast: 0.06 } as const;

export function applyPostFx(scene: Phaser.Scene): void {
  if (!SCENES.has(scene.sys.settings.key)) return;
  const cam = scene.cameras.main as Phaser.Cameras.Scene2D.Camera & { filters?: Phaser.Types.GameObjects.FiltersInternalExternal };
  const f = cam.filters?.external;
  if (!f || scene.sys.game.renderer.type !== Phaser.WEBGL) return;
  f.clear();
  const q = settings.graphics;
  if (q === 'off') return;
  const bright = brightLevel(scene.sys.settings.key === 'MenuScene' ? gameUi.menuPreview : missionState.level);
  // t74: pixel scenes get the HD-2D finish: a glow only on the very brightest pixels (lamps, windows,
  // muzzle flashes, sun), slightly richer colour; the picture itself stays sharp (no blur, no wash-out).
  if (scene.sys.settings.key === 'AttackRunScene' || scene.sys.settings.key === 'GroundAssaultScene' || scene.sys.settings.key === 'MenuScene' || scene.sys.settings.key === 'HangarScene') {
    if (q === 'high' && !bright) {
      const par = f.addParallelFilters();
      par.top.addThreshold(PIXEL_FINISH.glowThreshold, 1);
      par.top.addBlur(1, 3, 3, 1.2, 0xffffff, 3);
      par.blend.blendMode = Phaser.BlendModes.ADD;
      par.blend.amount = PIXEL_FINISH.glowAmount;
    }
    f.addColorMatrix().colorMatrix.saturate(PIXEL_FINISH.saturation, false).contrast(PIXEL_FINISH.contrast, true);
    return;
  }
  if (q === 'high') {
    const par = f.addParallelFilters();
    par.top.addThreshold(POSTFX.bloomThreshold, 1);
    par.top.addBlur(2, POSTFX.bloomBlur, POSTFX.bloomBlur, 1.6, 0xffffff, 4);
    par.blend.blendMode = Phaser.BlendModes.ADD;
    par.blend.amount = POSTFX.bloomAmount * (bright ? POSTFX.brightBloom : 1);
  }
  const cm = f.addColorMatrix();
  cm.colorMatrix.saturate(POSTFX.saturation, false).contrast(POSTFX.contrast, true);
  if (bright) cm.colorMatrix.brightness(1 - POSTFX.brightDim, true);
  f.addVignette(0.5, 0.5, POSTFX.vignetteRadius, POSTFX.vignetteStrength, 0x000000);
}

/** A level whose sky and ground are light (snow, desert, daytime): bloom would wash it out. */
function brightLevel(level: Parameters<typeof getBiome>[0]): boolean {
  const b = getBiome(level);
  const lum = (c: number): number => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
  return (lum(b.sky.bottom) + lum(b.ground.fill)) / 2 > 0.5;
}
