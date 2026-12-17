// PixelLayer (t70) — turns Graphics layers into crisp pixel art.
//
// Each frame a source Graphics (drawn as usual in 1280×720 layout coords) is rendered into a small
// texture at 1/PIXEL of the size through a zoomed-out texture camera, with no smoothing, and shown
// PIXEL× bigger with nearest-neighbour sampling, so every shape becomes hard-edged chunky pixels.
// Sprite layers (soldiers, jets, cover) also get a dark 1-pixel outline behind them (four offset
// copies of the texture filled with ink), which is what makes pixel-art sprites pop.
// The source Graphics stays in the scene but is hidden from the main camera.
import Phaser from 'phaser';
import { PIXEL } from '../../state/tuning';

const W = 1280, H = 720;
const OUTLINE = 0x0d0b10;

export class PixelLayer {
  private rt: Phaser.GameObjects.RenderTexture;
  private outline: Phaser.GameObjects.Image[] = [];
  /** Lit top edge and shaded bottom edge of every shape (cartoon pixel shading). */
  private rim: Phaser.GameObjects.RenderTexture | null = null;
  private base: Phaser.GameObjects.RenderTexture | null = null;
  private blend: number | string;
  /** Off-list image of the pixel texture, used to copy it (drawing a Texture directly fails in 4.2.1). */
  private copy: Phaser.GameObjects.Image | null = null;

  constructor(
    scene: Phaser.Scene, private readonly source: Phaser.GameObjects.GameObject & { depth: number; blendMode: number | string; setBlendMode(m: number): unknown },
    opts: { outline?: boolean; rim?: boolean; width?: number; height?: number } = {},
  ) {
    const depth = source.depth;
    const w = Math.ceil((opts.width ?? W) / PIXEL), h = Math.ceil((opts.height ?? H) / PIXEL);
    this.rt = scene.add.renderTexture(0, 0, w, h).setOrigin(0, 0).setScale(PIXEL).setDepth(depth);
    this.rt.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.blend = source.blendMode;
    this.rt.setBlendMode(this.blend);
    this.rt.camera.setOrigin(0, 0).setZoom(1 / PIXEL);
    if (opts.outline) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        this.outline.push(scene.add.image(dx * PIXEL, dy * PIXEL, this.rt.texture).setOrigin(0, 0).setScale(PIXEL)
          .setDepth(depth - 0.0001).setTint(OUTLINE).setTintMode(Phaser.TintModes.FILL).setAlpha(0.85));
      }
    }
    if (opts.rim) {
      const mk = () => {
        const r = scene.add.renderTexture(0, 0, w, h).setOrigin(0, 0).setScale(PIXEL);
        r.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        return r;
      };
      this.copy = new Phaser.GameObjects.Image(scene, 0, 0, this.rt.texture).setOrigin(0, 0);
      this.rim = mk().setDepth(depth + 0.0001).setBlendMode('ADD').setAlpha(0.32);
      this.base = mk().setDepth(depth + 0.0002).setTint(OUTLINE).setTintMode(Phaser.TintModes.FILL).setAlpha(0.3);
    }
    scene.cameras.main.ignore(source);
  }

  /** Copy the source layer into the pixel texture (after it has been drawn this frame). */
  update(): void {
    this.rt.clear();
    // Draw the raw colours into the texture; the layer's own blend mode is applied when shown.
    this.source.setBlendMode(Phaser.BlendModes.NORMAL);
    this.rt.draw(this.source, 0, 0);
    this.source.setBlendMode(this.blend as number);
    this.rt.render();
    if (this.rim && this.base && this.copy) {
      // Top edge = the layer minus itself moved one pixel down; bottom edge = minus itself moved up.
      const tex = this.copy;
      this.rim.clear(); this.rim.draw(tex, 0, 0); this.rim.erase(tex, 0, 1); this.rim.render();
      this.base.clear(); this.base.draw(tex, 0, 0); this.base.erase(tex, 0, -1); this.base.render();
    }
  }

  destroy(): void {
    this.rt.destroy();
    for (const im of this.outline) im.destroy();
    this.rim?.destroy(); this.base?.destroy(); this.copy?.destroy();
  }
}

/**
 * Pixelate every Graphics layer in a scene: each one gets its own PixelLayer (so depth order is
 * kept) and is refreshed just before the scene renders. `outlined(depth)` picks the sprite layers.
 */
export function pixelateScene(scene: Phaser.Scene, outlined: (depth: number) => boolean, rimmed: (depth: number) => boolean = outlined): () => void {
  const layers: PixelLayer[] = [];
  const sync = () => {
    for (const o of [...scene.children.list]) {
      const tag = o as unknown as { __pix?: boolean };
      if (!(o instanceof Phaser.GameObjects.Graphics) || tag.__pix) continue;
      tag.__pix = true;
      layers.push(new PixelLayer(scene, o, { outline: outlined(o.depth), rim: rimmed(o.depth) && o.blendMode === Phaser.BlendModes.NORMAL }));
    }
  };
  const tick = () => { sync(); for (const l of layers) l.update(); };
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, tick);
  const off = () => { scene.events.off(Phaser.Scenes.Events.PRE_RENDER, tick); for (const l of layers) l.destroy(); layers.length = 0; };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  return off;
}
