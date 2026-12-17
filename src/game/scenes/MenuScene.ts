import { enablePixelStyle, MENU_BANDS, pixelStyleOn } from '../effects/PixelLayer';
import { Atmosphere } from '../effects/Atmosphere';
// MenuScene — title / level select / settings backdrop.
// The menu itself is React (<MainMenu/>); this scene only scrolls the highlighted level's
// scenery behind it and starts the mission when React posts gameUi.menuRequest.
import Phaser from 'phaser';
import { gameUi } from '../../state/gameUi';
import { addCredits } from '../../state/armory';
import { missionState } from '../../state/MissionState';
import { updateSettings } from '../../state/settings';
import type { LevelId } from '../../state/levels';
import { getBiome } from '../theme/biomes';
import { Backdrop } from '../effects/Backdrop';
import { BattleLayer } from '../effects/BattleLayer';
import { MenuAirbase } from '../effects/MenuAirbase';
import { applyPostFx } from '../effects/PostFx';
import { createRng } from '../../state/rng';
import { MusicTrack } from '../audio/MusicTrack';
import { seasonOf, type Season } from '../../state/season';

/** Menu backdrop scroll speed, px/s. */
const MENU_SCROLL = 60;

export class MenuScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private shownLevel: LevelId = 'coldfront';
  private cameraX = 0;

  constructor() { super({ key: 'MenuScene' }); }

  private music = new MusicTrack('menu');
  /** t54: season the menu is dressed for (switches look and music live when the code is entered). */
  private shownSeason: Season | null = null;

  create(): void {
    gameUi.screen       = 'menu';
    gameUi.menuRequest  = null;
    gameUi.mapActive    = false;
    gameUi.progressStep = null;
    gameUi.touchLabels  = null;
    gameUi.paused       = false;
    gameUi.attackRunSecsLeft = 0;
    missionState.hudCue = '';
    if (this.scene.isActive('HudScene')) this.scene.stop('HudScene');

    this.shownLevel = gameUi.menuPreview;
    this.backdrop = new Backdrop(
      this.add.graphics().setDepth(0),
      this.add.graphics().setDepth(1),
      this.add.graphics().setDepth(2),
      getBiome(this.shownLevel),
      3,
    );
    // t56: dogfights, flak and birds in the sky; a busy airbase in front of the hills.
    this.skyGfx = this.add.graphics().setDepth(1.5);
    this.baseGfx = this.add.graphics().setDepth(2.5);
    this.buildLife();
    // Darken the bottom so the menu text stays readable over bright biomes.
    const shade = this.add.graphics().setDepth(3);
    shade.fillStyle(0x000000, 0.12);
    shade.fillRect(0, 0, 1280, 720);

    // Menu theme (waits silently until the first tap/click unlocks audio). Rebuilt here so it
    // matches the level shown (t55: the event levels have festive music).
    this.music = new MusicTrack('menu');
    this.music.start();
    this.shownSeason = seasonOf(this.shownLevel);
    this.events.once('shutdown', () => this.music.fadeOut(0.8));
    // t72: the menu backdrop uses the same pixel-art look and level atmosphere as the levels.
    if (pixelStyleOn()) {
      this.atmos = new Atmosphere(this, this.shownLevel, 'air');
      enablePixelStyle(this, this.atmos, () => this.cameraX, MENU_BANDS);
    }
  }

  private atmos: Atmosphere | null = null;

  private skyGfx!: Phaser.GameObjects.Graphics;
  private baseGfx!: Phaser.GameObjects.Graphics;
  private sky!: BattleLayer;
  private base!: MenuAirbase;

  /** t56: sky battle and airbase for the level being shown. */
  private buildLife(): void {
    const b = getBiome(this.shownLevel);
    this.sky = new BattleLayer(createRng(77), b.enemyJet, b.troops, { offset: () => 0, floorY: () => 720 }, { fill: b.ground.fill, edge: b.ground.surface });
    const moon = this.shownLevel === 'moon', night = b.body.kind === 'moon' || moon || this.shownLevel === 'volcano' || this.shownLevel === 'halloween';
    this.sky.setAmbience({ night: night && !moon, birds: !night, horizonY: 430 });
    this.base = new MenuAirbase(b, 5);
  }

  update(_time: number, delta: number): void {
    const req = gameUi.menuRequest;
    if (req) {
      gameUi.menuRequest = null;
      // The practice run is a one-off: don't remember it as the player's difficulty.
      if (req.difficulty !== 'tutorial') updateSettings(req.endless ? { lastDifficulty: req.difficulty } : { lastLevel: req.level, lastDifficulty: req.difficulty });
      missionState.startMission({
        theme: 'coldfront', level: req.endless ? undefined : req.level, difficulty: req.difficulty,
        seed: Date.now(), endless: req.endless,
      });
      gameUi.creditsEarned = 0;
      // Endless pays store credits from score (MissionState.payCredits).
      missionState.onCredits = (n) => {
        addCredits(n);
        gameUi.creditsEarned += n;
        gameUi.callout = `+${n} CREDITS`;
        gameUi.calloutExpiry = Date.now() + 1400;
      };
      gameUi.endlessStage = req.endless ? 1 : 0;
      gameUi.screen = 'game';
      this.scene.start('MapScene', { launchIndex: 0 });
      return;
    }
    const season = seasonOf(gameUi.menuPreview);
    if (season !== this.shownSeason) {
      this.shownSeason = season;
      this.music.stop();
      this.music = new MusicTrack('menu');
      this.music.start();
    }
    if (gameUi.menuPreview !== this.shownLevel) {
      this.shownLevel = gameUi.menuPreview;
      this.backdrop.setBiome(getBiome(this.shownLevel), 3);
      this.buildLife();
      this.atmos?.setLevel(this.shownLevel);
      applyPostFx(this); // t66: bright levels get a gentler finish
    }
    const dt = Math.min(0.05, delta * 0.001);
    this.sky.updateSky(dt);
    this.sky.scrollSky(MENU_SCROLL * dt);
    this.skyGfx.clear(); this.sky.drawSky(this.skyGfx, this.time.now);
    this.base.update(dt);
    this.cameraX += MENU_SCROLL * delta * 0.001;
    this.backdrop.draw(this.cameraX, this.time.now);
    this.base.draw(this.baseGfx, this.cameraX, this.time.now);
  }
}
