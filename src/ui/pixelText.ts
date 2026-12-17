// t72: pixel lettering per level. Titles, buttons and big numbers use a fat pixel font with a
// stepped three-tone fill (light top, mid, darker bottom), a dark pixel outline and a drop shadow,
// in colours that fit the level. Read as CSS variables by the .px-fat / .px-body classes (index.html).
import type { CSSProperties } from 'react';
import type { LevelId } from '../state/levels';

interface PxText { hi: number; mid: number; lo: number; ink: number; body: number }

export const PX_TEXT: Record<LevelId, PxText> = {
  swamp:     { hi: 0xe8ff9a, mid: 0xb8e05a, lo: 0x6fa83a, ink: 0x0c1408, body: 0xe4f0d0 },
  desert:    { hi: 0xffe89a, mid: 0xffc040, lo: 0xe87a20, ink: 0x2a1006, body: 0xfff0d8 },
  coldfront: { hi: 0xc8ecff, mid: 0x6ec0ff, lo: 0x2e7ae0, ink: 0x060c1c, body: 0xe0eeff },
  snow:      { hi: 0xffffff, mid: 0xc8e4ff, lo: 0x7aa8d8, ink: 0x162438, body: 0xffffff },
  moon:      { hi: 0xd8fcff, mid: 0x7ae8ff, lo: 0x3a9ac8, ink: 0x04060e, body: 0xe8f4ff },
  jungle:    { hi: 0xf0ffb0, mid: 0x9ee060, lo: 0x4aa040, ink: 0x06120a, body: 0xe8f6d8 },
  ruins:     { hi: 0xffd8b0, mid: 0xf09a60, lo: 0xb85a3a, ink: 0x140a0a, body: 0xf4e4dc },
  volcano:   { hi: 0xfff0a0, mid: 0xff9a30, lo: 0xd8401a, ink: 0x140402, body: 0xffe8d8 },
  halloween: { hi: 0xffe0a0, mid: 0xff9a30, lo: 0xa84ad8, ink: 0x10061a, body: 0xf4e4ff },
  christmas: { hi: 0xffffff, mid: 0xff6a6a, lo: 0x2aa05a, ink: 0x0a1222, body: 0xffffff },
};

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function pxVars(level: LevelId): CSSProperties {
  const p = PX_TEXT[level] ?? PX_TEXT.coldfront;
  return {
    '--px-hi': hex(p.hi), '--px-mid': hex(p.mid), '--px-lo': hex(p.lo), '--px-ink': hex(p.ink), '--px-body': hex(p.body),
  } as CSSProperties;
}
