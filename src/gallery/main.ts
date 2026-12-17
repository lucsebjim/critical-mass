// Art gallery (t70): every game element on one page, grouped by type with numbered labels, with
// filters for type and level and a pixel-style toggle so the old and new looks can be compared.
import Phaser from 'phaser';
import { LEVELS } from '../state/levels';
import { PixelLayer } from '../game/effects/PixelLayer';
import { buildEntries, TYPES, TYPE_NAMES, type Entry } from './entries';

const CW = 200, CH = 230, HEAD = 40;
const zoomSel = document.getElementById('zoom') as HTMLSelectElement;
const wrap = document.getElementById('wrap') as HTMLDivElement;
let COLS = 6, WIDTH = COLS * CW;
const typeSel = document.getElementById('type') as HTMLSelectElement;
const levelSel = document.getElementById('level') as HTMLSelectElement;
const pixBtn = document.getElementById('pix') as HTMLButtonElement;
const labels = document.getElementById('labels') as HTMLDivElement;
const countEl = document.getElementById('count') as HTMLSpanElement;

typeSel.innerHTML = `<option value="">All types</option>` + TYPES.map(t => `<option value="${t}">${TYPE_NAMES[t]}</option>`).join('');
levelSel.innerHTML = `<option value="">All levels</option>` + LEVELS.map(l => `<option value="${l.id}">${l.name}</option>`).join('');
const q = new URLSearchParams(location.search);
typeSel.value = q.get('type') ?? '';
levelSel.value = q.get('level') ?? '';
let pixel = q.get('pixel') !== '0';
zoomSel.value = q.get('zoom') ?? '1';
function applyZoom(): void {
  const z = Number(zoomSel.value) || 1;
  COLS = Math.max(1, Math.min(6, Math.floor((window.innerWidth - 40) / (CW * z))));
  WIDTH = COLS * CW;
  wrap.style.width = `${WIDTH}px`;
  wrap.style.transform = `scale(${z})`;
  wrap.style.marginLeft = `${Math.max(20, (window.innerWidth - WIDTH * z) / 2)}px`;
}
applyZoom();

class GalleryScene extends Phaser.Scene {
  private items: { e: Entry; g: Phaser.GameObjects.Graphics }[] = [];
  private pix: PixelLayer | null = null;
  private height = 400;
  constructor() { super('Gallery'); }

  create(): void { this.layout(); }

  layout(): void {
    this.children.removeAll(true);
    this.pix?.destroy(); this.pix = null;
    this.items = [];
    labels.innerHTML = '';
    const all = buildEntries().filter(e => (!typeSel.value || e.type === typeSel.value) && (!levelSel.value || e.level === levelSel.value || e.level === null));
    countEl.textContent = `${all.length} items`;
    const bg = this.add.graphics();
    const box = this.add.container(0, 0);
    let y = 0;
    for (const type of TYPES) {
      const group = all.filter(e => e.type === type);
      if (!group.length) continue;
      const h2 = document.createElement('h2'); h2.style.top = `${y + 10}px`; h2.textContent = `${TYPE_NAMES[type]} (${group.length})`; labels.appendChild(h2);
      y += HEAD;
      group.forEach((e, i) => {
        const cx = (i % COLS) * CW, cy = y + Math.floor(i / COLS) * CH;
        bg.fillStyle(0x1b2128, 1); bg.fillRoundedRect(cx + 4, cy + 4, CW - 8, CH - 8, 8);
        bg.fillStyle(0x26303a, 1); bg.fillRect(cx + 14, cy + 168, CW - 28, 2);
        const s = Math.min(1, 150 / e.h, (CW - 20) / e.w);
        const g = this.add.graphics({ x: cx + CW / 2, y: cy + 168 }).setScale(s);
        box.add(g);
        this.items.push({ e, g });
        const lab = document.createElement('div'); lab.className = 'lbl';
        lab.style.left = `${cx}px`; lab.style.top = `${cy + 176}px`;
        const lv = e.level ? LEVELS.find(l => l.id === e.level)?.name : 'all levels';
        lab.innerHTML = `<b>${e.label}</b><span>${e.note} · ${lv}</span>`;
        labels.appendChild(lab);
      });
      y += Math.ceil(group.length / COLS) * CH + 10;
    }
    this.height = Math.max(200, y);
    wrap.style.height = `${this.height}px`;
    document.body.style.minHeight = `${this.height * (Number(zoomSel.value) || 1) + 120}px`;
    this.scale.resize(WIDTH, this.height);
    box.setDepth(1);
    if (pixel) this.pix = new PixelLayer(this, box as never, { outline: true, rim: true, width: WIDTH, height: this.height });
  }

  update(time: number): void {
    const t = time / 1000;
    for (const { e, g } of this.items) { g.clear(); e.draw(g, t); }
    this.pix?.update();
  }
}

const game = new Phaser.Game({
  type: Phaser.WEBGL, parent: 'game', width: WIDTH, height: 400, transparent: true,
  scale: { mode: Phaser.Scale.NONE }, antialias: true, scene: [GalleryScene],
});
const relayout = () => {
  const s = game.scene.getScene('Gallery') as GalleryScene;
  applyZoom();
  const p = new URLSearchParams({ type: typeSel.value, level: levelSel.value, zoom: zoomSel.value, pixel: pixel ? '1' : '0' });
  history.replaceState(null, '', `?${p}`);
  s.layout();
};
typeSel.onchange = relayout;
levelSel.onchange = relayout;
zoomSel.onchange = relayout;
pixBtn.textContent = `Pixel style: ${pixel ? 'on' : 'off'}`; pixBtn.classList.toggle('on', pixel);
pixBtn.onclick = () => { pixel = !pixel; pixBtn.textContent = `Pixel style: ${pixel ? 'on' : 'off'}`; pixBtn.classList.toggle('on', pixel); relayout(); };
