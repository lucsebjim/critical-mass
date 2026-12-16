import { applyPostFx } from './effects/PostFx';
import { onSettingsChange, settings } from '../state/settings';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { DebugScene } from './scenes/DebugScene';
import { MenuScene } from './scenes/MenuScene';
import { MapScene } from './scenes/MapScene';
import { HangarScene } from './scenes/HangarScene';
import { AttackRunScene } from './scenes/AttackRunScene';
import { GroundAssaultScene } from './scenes/GroundAssaultScene';
import { HudScene } from './scenes/HudScene';
import { InputScene } from './scenes/InputScene';
import { DebugOverlayScene } from './scenes/DebugOverlayScene';
import { GameOverScene } from './scenes/GameOverScene';
import { RENDER_SCALE, applyRenderScale } from './renderScale';
export { RENDER_SCALE } from './renderScale';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export function getGameConfig(): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    // t42: drawn at RENDER_SCALE × the 1280×720 layout so it stays sharp on big / high-DPI screens.
    width: CANVAS_WIDTH * RENDER_SCALE,
    height: CANVAS_HEIGHT * RENDER_SCALE,
    backgroundColor: '#000000',
    banner: false,
    callbacks: {
      // Every scene's camera zooms to the supersampled canvas each time the scene is created.
      postBoot: (game: Phaser.Game) => {
        for (const s of game.scene.scenes) {
          s.sys.events.on(Phaser.Scenes.Events.CREATE, () => { applyRenderScale(s); applyPostFx(s); });
          if (s.sys.isActive()) { applyRenderScale(s); applyPostFx(s); }
        }
        // t65: a new Graphics setting takes effect right away.
        let q = settings.graphics;
        onSettingsChange(st => { if (st.graphics === q) return; q = st.graphics; for (const s of game.scene.getScenes(true)) applyPostFx(s); });
      },
    },
    // Vector / smooth rendering: antialias on, pixel-art mode off.
    pixelArt: false,
    roundPixels: false,
    antialias: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // All audio is managed via raw Web Audio API (src/game/audio/).
    // Disabling Phaser's audio prevents it from creating its own AudioContext
    // before a user gesture, which triggers browser autoplay warnings.
    audio: {
      noAudio: true,
    },
    input: {
      gamepad: true,
      // Phaser tracks one touch by default; steer + fire + action needs three.
      activePointers: 4,
    },
    scene: [
      // BootScene auto-starts first; it generates placeholder textures then
      // routes to MapScene or DebugScene (?debug=1).
      BootScene,
      // t36: input is read first in each frame, so stage scenes see this frame's keys (it draws
      // nothing, so its place in the list doesn't change what's on top).
      InputScene,
      MenuScene,
      MapScene,
      DebugScene,
      HangarScene,
      AttackRunScene,
      GroundAssaultScene,
      GameOverScene,
      // Persistent parallel scenes (launched once, never stopped by scene.start).
      HudScene,
      DebugOverlayScene,
    ],
  };
}
