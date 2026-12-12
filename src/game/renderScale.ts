import type Phaser from 'phaser';

/**
 * Supersampling (t42, first tried in t30): the game is laid out in 1280×720 units, but the canvas is drawn at
 * RENDER_SCALE times that, and every camera zooms by it, so shapes and lines stay crisp when the
 * canvas is shown bigger than 1280×720 (large or high-DPI screens) instead of being stretched.
 * Picked once at start from the screen's pixel density and how big the game will appear, in
 * 0.5 steps, between 1 and 2.5. Pointer coordinates must be divided by it (see TouchControls).
 */
export const RENDER_SCALE: number = (() => {
  if (typeof window === 'undefined') return 1;
  const fit = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const want = (window.devicePixelRatio || 1) * fit;
  // Phones get at most 2× so the GPU isn't pushed too hard.
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return Math.max(1, Math.min(touch ? 2 : 2.5, Math.ceil(want * 2) / 2));
})();

/** Zoom a scene's main camera so its 1280×720 world fills the larger canvas. */
export function applyRenderScale(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
}
