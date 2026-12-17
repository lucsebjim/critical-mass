// Gallery entries (t70): every game element the drawing code can make, with a type, an optional
// level, a numbered label (tank1, tank2…) and a draw function in local coords (origin = the cell's
// ground point, centred). Used only by gallery.html.
import type Phaser from 'phaser';
import { LEVELS, type LevelId } from '../state/levels';
import { getBiome } from '../game/theme/biomes';
import { FOES, GUN_STATS, type FoeKind } from '../state/tuning';
import type { GunId } from '../state/armory';
import { basePose, drawSoldierRig, rigHead } from '../game/models/SoldierRig';
import { drawGun } from '../game/models/Guns';
import { Xform } from '../game/models/shapes';
import { drawJet, drawTank } from '../game/models/Vehicles';
import { drawSamSite, drawTower } from '../game/models/Structures';
import { drawBuilding } from '../game/models/Buildings';
import { drawCover } from '../game/models/Cover';
import { JET_SKINS } from '../game/theme/loadoutTheme';
import { santaHat, witchHat, pumpkinHead, treat } from '../game/models/Festive';
import { Backdrop } from '../game/effects/Backdrop';

type G = Phaser.GameObjects.Graphics;

export interface Entry {
  label: string;
  type: string;
  level: LevelId | null;
  note: string;
  /** Size of the drawing (to lay out cells). */
  w: number; h: number;
  draw: (g: G, t: number) => void;
}

export const TYPES = ['soldier', 'enemy', 'gun', 'jet', 'enemyjet', 'tank', 'sam', 'tower', 'building', 'tree', 'cover', 'festive'] as const;
export const TYPE_NAMES: Record<string, string> = {
  soldier: 'Soldiers (your team)', enemy: 'Enemy soldiers', gun: 'Guns', jet: 'Your jets', enemyjet: 'Enemy jets',
  tank: 'Tanks and vehicles', sam: 'SAM sites', tower: 'Towers', building: 'Buildings (attack run)', tree: 'Trees and props',
  cover: 'Cover', festive: 'Festive',
};

const K = 4.6; // in-game soldier scale

export function buildEntries(): Entry[] {
  const out: Entry[] = [];
  const count: Record<string, number> = {};
  const add = (e: Omit<Entry, 'label'>) => { count[e.type] = (count[e.type] ?? 0) + 1; out.push({ ...e, label: `${e.type}${count[e.type]}` }); };
  const levels = LEVELS.map(l => l.id);

  // Soldiers per level: your team, then each enemy kind.
  for (const lv of levels) {
    const b = getBiome(lv);
    add({ type: 'soldier', level: lv, note: 'rifle, aiming', w: 110, h: 90, draw: (g, t) => drawSoldierRig(g, -10, 0, 1, K, b.troops.blue, basePose('rifle', 0, t)) });
    add({ type: 'soldier', level: lv, note: 'running', w: 110, h: 90, draw: (g, t) => drawSoldierRig(g, -10, 0, 1, K, b.troops.blue, Object.assign(basePose('rifle', 0, t), { move: 1, walk: t * 9 })) });
  }
  for (const lv of levels) {
    const b = getBiome(lv);
    for (const kind of Object.keys(FOES) as FoeKind[]) {
      if (kind === 'dog') continue;
      const f = FOES[kind];
      add({ type: 'enemy', level: lv, note: kind, w: 110, h: 90, draw: (g, t) => {
        const p = Object.assign(basePose(f.gun as GunId, Math.PI, t), { gunTint: { body: 0x1c1c1e, accent: 0x2c2c30 }, armor: kind === 'heavy' ? 2 : kind === 'shield' ? 1 : 0 });
        drawSoldierRig(g, 10, 0, -1, K * (f.bulk ?? 1), b.troops.red, p as never);
        if (lv === 'halloween') { const h = rigHead(10, 0, -1, K, p as never); pumpkinHead(g, h.x, h.y, -1, 1, t * 1000); }
      } });
    }
  }
  for (const id of Object.keys(GUN_STATS) as GunId[]) {
    add({ type: 'gun', level: null, note: id, w: 90, h: 40, draw: (g, t) => drawGun(new Xform(g, -30, -12, 0, 1, K * 0.84 * 1.2), id, t * 1000) });
  }
  for (const [id, pal] of Object.entries(JET_SKINS)) {
    if (!pal) continue;
    add({ type: 'jet', level: null, note: id, w: 150, h: 70, draw: (g, t) => drawJet(g, 0, -34, pal, { facing: 1, thrust: 1, time: t * 1000 }) });
  }
  for (const lv of levels) {
    const b = getBiome(lv);
    add({ type: 'enemyjet', level: lv, note: 'interceptor', w: 150, h: 70, draw: (g, t) => drawJet(g, 0, -34, b.enemyJet, { facing: -1, thrust: 1, time: t * 1000 }) });
    add({ type: 'tank', level: lv, note: b.vehicle.kind, w: 140, h: 70, draw: (g, t) => drawTank(g, 0, 0, b.vehicle, { tilt: 0, aim: -2.6, recoil: 0, travel: t * 30, seed: 7, barrelLen: 30, recoilPx: 9 }) });
    add({ type: 'sam', level: lv, note: b.sam.kind, w: 90, h: 110, draw: (g, t) => drawSamSite(g, 0, 0, 40, 55, b, { aim: -2.2, railLen: 46, kick: 0, loaded: true, t, seed: 3 }) });
    add({ type: 'tower', level: lv, note: b.pylon.kind, w: 90, h: 200, draw: (g, t) => drawTower(g, 0, 0, 10, 180, b, t, 5) });
    add({ type: 'building', level: lv, note: 'building', w: 120, h: 160, draw: (g, t) => drawBuilding(g, 0, -140, 10, 90, 140, b, 11, t * 1000, () => 0) });
    add({ type: 'tree', level: lv, note: b.forest.kind, w: 200, h: 110, draw: (g, t) => {
      // Backdrop's own tree drawing: a small group, as in the level.
      const bd = treeDrawer(g, lv);
      for (let n = 0; n < 4; n++) bd.drawTree(g, -70 + n * 46, 0, n + 3);
      void t;
    } });
    const kit = b.hangar.local.kit;
    add({ type: 'cover', level: lv, note: 'crate', w: 80, h: 70, draw: g => drawCover(g, 'crate', -28, -56, 56, 56, kit) });
    add({ type: 'cover', level: lv, note: 'sandbags', w: 120, h: 70, draw: g => drawCover(g, 'sandbag', -50, -50, 100, 50, kit) });
    add({ type: 'cover', level: lv, note: 'barrel', w: 60, h: 80, draw: g => drawCover(g, 'barrel', -16, -60, 32, 60, kit) });
  }
  for (const s of ['halloween', 'christmas'] as const) {
    const b = getBiome(s);
    add({ type: 'festive', level: s, note: s === 'halloween' ? 'witch hat' : 'santa hat', w: 110, h: 90, draw: (g, t) => {
      const p = basePose('rifle', 0, t); drawSoldierRig(g, -10, 0, 1, K, b.troops.blue, p);
      const h = rigHead(-10, 0, 1, K, p); (s === 'halloween' ? witchHat : santaHat)(g, h.x, h.y, 1, 1);
    } });
    add({ type: 'festive', level: s, note: s === 'halloween' ? 'candy' : 'present', w: 60, h: 60, draw: (g, t) => treat(g, 0, -20, s, 3, t * 1000) });
  }
  return out;
}

// Backdrop keeps its tree drawing private; the gallery borrows it through a throwaway instance.
const drawers = new Map<string, { drawTree: (g: G, sx: number, base: number, n: number) => void }>();
function treeDrawer(g: G, lv: LevelId) {
  let d = drawers.get(lv);
  if (!d) {
    const scene = g.scene;
    const dummy = () => scene.add.graphics().setVisible(false);
    d = new Backdrop(dummy(), dummy(), dummy(), getBiome(lv), 1) as unknown as { drawTree: (g: G, sx: number, base: number, n: number) => void };
    drawers.set(lv, d);
  }
  return d;
}
