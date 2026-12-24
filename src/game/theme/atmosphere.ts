// t70: HD-2D atmosphere per level — light colour and strength of the beams, the particles that
// fit the place, top/bottom shading, and the dark foreground framing. Read by effects/Atmosphere.
import type { LevelId } from '../../state/levels';

export interface AtmosLook {
  light: number;
  /** Beam strength (additive alpha); kept low on bright levels so nothing washes out. */
  rays: number;
  /** Beam direction offset from straight down (radians, + = toward the right). */
  rayLean: number;
  motes: { kind: 'firefly' | 'snow' | 'dust' | 'ember' | 'ash'; color: number; count: number; glow: boolean };
  shadeColor: number;
  shadeTop: number;
  shadeBottom: number;
  frame: { kind: 'leaves' | 'pines' | 'rocks' | 'rubble' | 'none'; color: number; edge: number };
  /** t74: colour grade multiplied over the scene (warm / cool tint, also tames brightness). */
  grade: number;
  /** t74: little life: flying critters, things drifting down, flowers and mushrooms on the ground. */
  critters: 'birds' | 'butterflies' | 'bats' | 'none';
  fall: number[] | null;
  flowers: number[];
  mushrooms: boolean;
}

export const ATMOS: Record<LevelId, AtmosLook> = {
  swamp:     { light: 0xd8f0a0, rays: 0.07, rayLean: -0.35, motes: { kind: 'firefly', color: 0xc8ff6a, count: 40, glow: true }, shadeColor: 0x050a06, shadeTop: 0.35, shadeBottom: 0.4, frame: { kind: 'leaves', color: 0x070f09, edge: 0x14261a }, grade: 0xe6f0d8, critters: 'butterflies', fall: [0x6a8a3a, 0x8a9a4a], flowers: [0xf0f0e0, 0xd8a0e0], mushrooms: true },
  desert:    { light: 0xffd89a, rays: 0.08, rayLean: -0.5,  motes: { kind: 'dust', color: 0xfff0c8, count: 36, glow: false }, shadeColor: 0x3a1608, shadeTop: 0.12, shadeBottom: 0.35, frame: { kind: 'rocks', color: 0x3a1a10, edge: 0x6a3420 }, grade: 0xffe8cc, critters: 'birds', fall: null, flowers: [0xff6a4a, 0xffd040], mushrooms: false },
  coldfront: { light: 0xb0ccff, rays: 0.06, rayLean: -0.4,  motes: { kind: 'snow', color: 0xe8f0ff, count: 60, glow: false }, shadeColor: 0x02060e, shadeTop: 0.3, shadeBottom: 0.45, frame: { kind: 'pines', color: 0x030912, edge: 0x10203a }, grade: 0xd8e4ff, critters: 'bats', fall: null, flowers: [0xc8d8ff], mushrooms: false },
  snow:      { light: 0xffffff, rays: 0.04, rayLean: -0.3,  motes: { kind: 'snow', color: 0xffffff, count: 90, glow: false }, shadeColor: 0x1a2838, shadeTop: 0.18, shadeBottom: 0.35, frame: { kind: 'pines', color: 0x1c2a36, edge: 0x3a4e60 }, grade: 0xe4eefa, critters: 'birds', fall: null, flowers: [0xff5a5a], mushrooms: false },
  moon:      { light: 0xd8e4ff, rays: 0.04, rayLean: -0.6,  motes: { kind: 'dust', color: 0xc8d4ff, count: 30, glow: true }, shadeColor: 0x000002, shadeTop: 0.2, shadeBottom: 0.45, frame: { kind: 'rocks', color: 0x0c0d12, edge: 0x2a2c34 }, grade: 0xe0e4f4, critters: 'none', fall: null, flowers: [], mushrooms: false },
  jungle:    { light: 0xe8ffb8, rays: 0.1,  rayLean: -0.3,  motes: { kind: 'firefly', color: 0xd8ff80, count: 46, glow: true }, shadeColor: 0x030a04, shadeTop: 0.45, shadeBottom: 0.4, frame: { kind: 'leaves', color: 0x05100a, edge: 0x12301a }, grade: 0xe2f2d6, critters: 'butterflies', fall: [0x5aa040, 0x9ac850, 0xd8c040], flowers: [0xff4a6a, 0xffd040, 0xff8ad8], mushrooms: true },
  ruins:     { light: 0xffb878, rays: 0.07, rayLean: 0.4,   motes: { kind: 'ash', color: 0xc8beb6, count: 60, glow: false }, shadeColor: 0x0a0606, shadeTop: 0.3, shadeBottom: 0.45, frame: { kind: 'rubble', color: 0x0e0a0c, edge: 0x2a2024 }, grade: 0xf2e2d6, critters: 'birds', fall: [0x9a8a7a, 0x6a5a50], flowers: [0xe8d8a0], mushrooms: false },
  volcano:   { light: 0xff8040, rays: 0.06, rayLean: 0.3,   motes: { kind: 'ember', color: 0xffa040, count: 50, glow: true }, shadeColor: 0x0a0200, shadeTop: 0.35, shadeBottom: 0.5, frame: { kind: 'rocks', color: 0x0a0504, edge: 0x5a1a08 }, grade: 0xffd8c0, critters: 'bats', fall: null, flowers: [], mushrooms: false },
  halloween: { light: 0xffa850, rays: 0.07, rayLean: 0.35,  motes: { kind: 'firefly', color: 0xa8ff60, count: 40, glow: true }, shadeColor: 0x0a0410, shadeTop: 0.4, shadeBottom: 0.45, frame: { kind: 'leaves', color: 0x0a0610, edge: 0x24142e }, grade: 0xe8d8f0, critters: 'bats', fall: [0xd86a20, 0xa84a18, 0xe8a030], flowers: [0x9a5ad8], mushrooms: true },
  christmas: { light: 0xfff0c8, rays: 0.05, rayLean: -0.3,  motes: { kind: 'snow', color: 0xffffff, count: 80, glow: false }, shadeColor: 0x0a1222, shadeTop: 0.25, shadeBottom: 0.35, frame: { kind: 'pines', color: 0x0a1424, edge: 0x24365a }, grade: 0xe8eefc, critters: 'birds', fall: null, flowers: [0xff3a3a, 0x3ac86a], mushrooms: false },
};
