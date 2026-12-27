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
import { settings } from '../../state/settings';

const W = 1280, H = 720;
const OUTLINE = 0x0d0b10;

type Src = Phaser.GameObjects.GameObject & { depth: number; blendMode: number | string; setBlendMode(m: number): unknown };

export class PixelLayer {
  /** Raw layer colours at low resolution (not shown). */
  private raw: Phaser.GameObjects.RenderTexture;
  /** What is shown: outline + layer + edge light/shade, composed at low resolution, one quad on screen. */
  private out: Phaser.GameObjects.RenderTexture;
  private plain: Phaser.GameObjects.Image;
  private ink: Phaser.GameObjects.Image | null = null;
  private rim: { top: Phaser.GameObjects.RenderTexture; bot: Phaser.GameObjects.RenderTexture; topImg: Phaser.GameObjects.Image; botImg: Phaser.GameObjects.Image } | null = null;
  private blend: number | string;
  private readonly sources: Src[];
  private readonly scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene, source: Src | Src[],
    opts: { outline?: boolean; rim?: boolean; width?: number; height?: number; depth?: number } = {},
  ) {
    this.scene = scene;
    this.sources = Array.isArray(source) ? source : [source];
    const depth = opts.depth ?? this.sources[0].depth;
    const w = Math.ceil((opts.width ?? W) / PIXEL), h = Math.ceil((opts.height ?? H) / PIXEL);
    const hidden = () => {
      const r = new Phaser.GameObjects.RenderTexture(scene, 0, 0, w, h).setOrigin(0, 0);
      r.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      return r;
    };
    const img = (rt: Phaser.GameObjects.RenderTexture) => new Phaser.GameObjects.Image(scene, 0, 0, rt.texture).setOrigin(0, 0);
    this.raw = hidden();
    this.raw.camera.setOrigin(0, 0).setZoom(1 / PIXEL);
    this.plain = img(this.raw);
    if (opts.outline) this.ink = img(this.raw).setTint(OUTLINE).setTintMode(Phaser.TintModes.FILL).setAlpha(0.85);
    if (opts.rim) {
      const top = hidden(), bot = hidden();
      this.rim = {
        top, bot,
        topImg: img(top).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.32),
        botImg: img(bot).setTint(OUTLINE).setTintMode(Phaser.TintModes.FILL).setAlpha(0.3),
      };
    }
    this.out = scene.add.renderTexture(0, 0, w, h).setOrigin(0, 0).setScale(PIXEL).setDepth(depth);
    this.out.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.blend = this.sources[0].blendMode;
    this.out.setBlendMode(this.blend);
    for (const src of this.sources) scene.cameras.main.ignore(src);
  }

  /** Add another layer to this group (kept in depth order). */
  add(src: Src): void {
    this.sources.push(src);
    this.sources.sort((a, b) => a.depth - b.depth);
    this.scene.cameras.main.ignore(src);
  }

  get dead(): boolean { return this.sources.length === 0; }

  /** Rebuild the pixel image from the source layers (after they have been drawn this frame). */
  update(): void {
    const raw = this.raw;
    raw.clear();
    for (let i = this.sources.length - 1; i >= 0; i--) if (!this.sources[i].scene) this.sources.splice(i, 1);
    for (const src of this.sources) {
      if (!(src as unknown as { visible?: boolean }).visible) continue;
      src.setBlendMode(Phaser.BlendModes.NORMAL); // raw colours; the blend mode applies when shown
      raw.draw(src, 0, 0);
      src.setBlendMode(this.blend as number);
    }
    raw.render();
    if (this.rim) {
      // Lit top edge = the layer minus itself one pixel lower; shaded bottom edge = minus one higher.
      const { top, bot } = this.rim;
      top.clear(); top.draw(this.plain, 0, 0); top.erase(this.plain, 0, 1); top.render();
      bot.clear(); bot.draw(this.plain, 0, 0); bot.erase(this.plain, 0, -1); bot.render();
    }
    const out = this.out;
    out.clear();
    if (this.ink) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) out.draw(this.ink, dx, dy);
    out.draw(this.plain, 0, 0);
    if (this.rim) { out.draw(this.rim.topImg, 0, 0); out.draw(this.rim.botImg, 0, 0); }
    out.render();
  }

  destroy(): void {
    this.out.destroy(); this.raw.destroy(); this.plain.destroy(); this.ink?.destroy();
    if (this.rim) { this.rim.top.destroy(); this.rim.bot.destroy(); this.rim.topImg.destroy(); this.rim.botImg.destroy(); }
  }
}

/**
 * Pixelate the Graphics layers of a scene, grouped into a few depth bands (each band is one pixel
 * texture, outlined and edge-shaded once, so the cost stays low on phones). Additive layers (light)
 * get their own group. `bands` lists [from, to, outline, rim] in depth order; layers outside every
 * band are left as they are.
 */
export function pixelateScene(scene: Phaser.Scene, bands: readonly [number, number, boolean, boolean][]): () => void {
  const groups = new Map<string, PixelLayer>();
  const sync = () => {
    for (const o of [...scene.children.list]) {
      const tag = o as unknown as { __pix?: boolean };
      // Graphics layers, plus (t76) containers and filled shapes such as the hangar's jet and bay doors.
      const ok = o instanceof Phaser.GameObjects.Graphics || o instanceof Phaser.GameObjects.Container || o instanceof Phaser.GameObjects.Rectangle;
      if (!ok || tag.__pix) continue;
      tag.__pix = true;
      const d = (o as unknown as { depth: number }).depth;
      const bi = bands.findIndex(([a, b]) => d >= a && d < b);
      if (bi < 0) continue;
      const src = o as unknown as Src;
      const add = src.blendMode !== Phaser.BlendModes.NORMAL;
      const key = `${bi}${add ? 'a' : ''}`;
      const g = groups.get(key);
      if (g) g.add(src);
      else groups.set(key, new PixelLayer(scene, src, { outline: !add && bands[bi][2], rim: !add && bands[bi][3], depth: add ? d : bands[bi][1] - 0.001 }));
    }
  };
  const tick = () => { sync(); for (const l of groups.values()) l.update(); };
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, tick);
  const off = () => { scene.events.off(Phaser.Scenes.Events.PRE_RENDER, tick); for (const l of groups.values()) l.destroy(); groups.clear(); };
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  return off;
}

/** t70: the pixel-art look is on unless Graphics is set to Off. */
export function pixelStyleOn(): boolean {
  return settings.graphics !== 'off';
}

/** Depth bands: backdrop, world + soldiers / enemies, shots and effects, foreground framing, the jet. */
const BANDS: readonly [number, number, boolean, boolean][] = [
  [0.05, 0.7, true, true], [0.7, 3.75, true, true], [3.75, 4.2, true, false], [4.28, 4.32, false, false], [4.35, 4.4, true, false], [4.45, 5.5, true, true],
];

/** Turn on the pixel-art look and the level atmosphere for a play scene (call at the end of create). */
export function enablePixelStyle(
  scene: Phaser.Scene, atmos: { draw(time: number, camX: number): void; destroy(): void }, camX: () => number,
  bands: readonly [number, number, boolean, boolean][] = BANDS,
): void {
  const draw = () => atmos.draw(scene.time.now, camX());
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, draw);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { scene.events.off(Phaser.Scenes.Events.PRE_RENDER, draw); atmos.destroy(); });
  pixelateScene(scene, bands);
}

/** t72: menu scene bands: far backdrop, sky battle, hills + airbase, then the atmosphere layers. */
export const MENU_BANDS: readonly [number, number, boolean, boolean][] = [
  [0.05, 1.4, true, true], [1.4, 1.6, true, false], [1.9, 2.9, true, true], [4.28, 4.32, false, false], [4.35, 4.4, true, false],
];

/** t76: hangar bands: the top-down hangar (floor, crew, doors), the jet, then the take-off cutscene. */
export const HANGAR_BANDS: readonly [number, number, boolean, boolean][] = [
  [-0.5, 3.5, true, true], [3.5, 4.5, true, true], [20.05, 20.25, true, true], [20.25, 20.4, true, true],
];
