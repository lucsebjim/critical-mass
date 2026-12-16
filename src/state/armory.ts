// Armory — the soldier's guns for the ground assault: which guns exist and how rare they are,
// which ones the player owns, the 4 carried in the weapon wheel, credits, and the daily store.
// Plain TypeScript (no Phaser). Saved to localStorage; every access is guarded.
//
// Daily store (t26): 4 offers that change at local midnight and differ per player. Each offer is
// a gun at a tier (common … mythic): the tier is rolled by weight, then a gun that can come in
// that tier. Higher tiers have better stats (TIER_BONUS) and cost more. Buying a higher tier of a
// gun you own upgrades it. Guns only come from the store (not from level medals).
// The player id is a random token made once per browser profile.
import { createRng } from './rng';
import { GUN_STATS, STORE, TIER_BONUS, type GunStats } from './tuning';

export type GunId = keyof typeof GUN_STATS;
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export interface GunDef {
  id: GunId;
  name: string;
  /** Lowest tier this gun can come in (stronger guns start higher). */
  rarity: Rarity;
  desc: string;
  /** t54: a seasonal reward: never sold in the store. */
  seasonal?: boolean;
}

export const GUNS: readonly GunDef[] = [
  { id: 'pistol',  name: 'Service Pistol', rarity: 'common',    desc: 'Reliable sidearm. Tap to fire.' },
  { id: 'smg',     name: 'Bullpup SMG',    rarity: 'common',    desc: 'Sprays fast, hits light. Hold to fire.' },
  { id: 'shotgun', name: 'Pump Shotgun',   rarity: 'common',    desc: 'Seven pellets. Devastating up close.' },
  { id: 'rifle',   name: 'Assault Rifle',  rarity: 'uncommon',  desc: 'Accurate automatic rifle.' },
  { id: 'burst',   name: 'Burst Carbine',  rarity: 'uncommon',  desc: 'Three-round bursts that hit hard.' },
  { id: 'sniper',  name: 'Longshot Sniper', rarity: 'rare',     desc: 'One shot, one kill. Goes through targets.' },
  { id: 'lmg',     name: 'Heavy LMG',      rarity: 'rare',      desc: 'Ninety-round belt. Long reload.' },
  { id: 'rocket',  name: 'Rocket Tube',    rarity: 'epic',      desc: 'Explosive rockets. Clears gun posts.' },
  { id: 'laser',   name: 'Photon Lance',   rarity: 'legendary', desc: 'Piercing beam rifle from the Far Side.' },
  { id: 'revolver', name: 'Hand Cannon',    rarity: 'common',    desc: 'Six heavy rounds. Slow, but every one counts.' },
  { id: 'crossbow', name: 'Silent Crossbow', rarity: 'uncommon', desc: 'Silent bolts that drop with distance. Nobody hears it.' },
  { id: 'flamer',   name: 'Flamethrower',   rarity: 'rare',      desc: 'Short-range stream of fire. Sets the ground alight.' },
  { id: 'gl',       name: 'Grenade Launcher', rarity: 'rare',    desc: 'Lobs grenades in an arc. Blows up on contact.' },
  { id: 'minigun',  name: 'Minigun',        rarity: 'epic',      desc: 'Spins up, then shreds. Slows you down.' },
  { id: 'railgun',  name: 'Railgun',        rarity: 'legendary', desc: 'A beam through everything in a line.' },
  { id: 'pumpkin',  name: 'Pumpkin Launcher', rarity: 'legendary', desc: 'Lobs exploding jack-o-lanterns. Halloween reward.', seasonal: true },
  { id: 'snowball', name: 'Snowball Cannon', rarity: 'epic',     desc: 'Rapid snowballs that freeze enemies. Christmas reward.', seasonal: true },
];

export interface Offer { id: GunId; tier: Rarity }
export const tierIndex = (r: Rarity): number => RARITIES.indexOf(r);

export const SLOT_COUNT = 4;

export function gunDef(id: GunId): GunDef { return GUNS.find(g => g.id === id)!; }

/** The tier of a gun you own (the gun's lowest tier if not owned). */
export function gunTier(id: GunId): Rarity { return armory.tiers[id] ?? gunDef(id).rarity; }

/** Stats of a gun at a tier (default: the tier you own it at). */
export function gunStats(id: GunId, tier: Rarity = gunTier(id)): GunStats {
  const b = GUN_STATS[id], n = tierIndex(tier);
  return {
    ...b,
    damage: Math.round(b.damage * (1 + TIER_BONUS.damage * n) * 10) / 10,
    fireInterval: b.fireInterval * (1 - TIER_BONUS.fireInterval * n),
    reload: b.reload * (1 - TIER_BONUS.reload * n),
    mag: Math.round(b.mag * (1 + TIER_BONUS.mag * n)),
  };
}

export function gunPrice(id: GunId, tier: Rarity = gunDef(id).rarity): number {
  return Math.round(STORE.price[tier] * (1 + STORE.classPrice * tierIndex(gunDef(id).rarity)) / 10) * 10;
}

/** Chance (percent) that a single store slot rolls this tier. */
export function rarityChance(r: Rarity): number {
  const total = RARITIES.reduce((s, x) => s + STORE.weight[x], 0);
  return Math.round((STORE.weight[r] / total) * 1000) / 10;
}

export interface Armory {
  owned: GunId[];
  /** Tier each owned gun is at. */
  tiers: Partial<Record<GunId, Rarity>>;
  /** Guns carried into battle (weapon wheel); null = empty slot. */
  slots: (GunId | null)[];
  credits: number;
  /** Store offers already bought, keyed by date ("2026-11-27:shotgun"). */
  bought: string[];
}

const KEY = 'cm_armory_v1';
const ID_KEY = 'cm_player_id';
/** Everyone starts with only the Service Pistol (common); other guns come from the store. */
export const STARTER_GUN: GunId = 'pistol';
const START_OWNED: GunId[] = [STARTER_GUN];
/** Save format: v3 (t26) = tiered guns. Older saves lose every gun except the Service Pistol,
 *  with no refund (Lucas's call); credits are kept. */
const SAVE_VERSION = 3;

function fresh(): Armory {
  return { owned: [...START_OWNED], tiers: { pistol: 'common' }, slots: [STARTER_GUN, null, null, null], credits: STORE.startingCredits, bought: [] };
}

const isRarity = (r: unknown): r is Rarity => typeof r === 'string' && (RARITIES as readonly string[]).includes(r);

function isGun(id: unknown): id is GunId { return typeof id === 'string' && id in GUN_STATS; }

function load(): Armory {
  const a = fresh();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return a;
    const p = JSON.parse(raw) as Partial<Armory> & { v?: number };
    if (typeof p.credits === 'number' && p.credits >= 0) a.credits = Math.floor(p.credits);
    // Older saves: back to just the Service Pistol (credits kept, no refund).
    if ((p.v ?? 1) < SAVE_VERSION) return a;
    if (Array.isArray(p.bought)) a.bought = p.bought.filter(b => typeof b === 'string').slice(-40);
    if (Array.isArray(p.owned)) a.owned = [...new Set([...START_OWNED, ...p.owned.filter(isGun)])];
    if (p.tiers && typeof p.tiers === 'object') {
      for (const g of a.owned) { const t = (p.tiers as Record<string, unknown>)[g]; a.tiers[g] = isRarity(t) ? t : gunDef(g).rarity; }
    }
    if (Array.isArray(p.slots)) {
      a.slots = Array.from({ length: SLOT_COUNT }, (_, i) => {
        const g = p.slots![i];
        return isGun(g) && a.owned.includes(g) ? g : null;
      });
    }
    if (!a.slots.some(g => g !== null)) a.slots[0] = STARTER_GUN;
  } catch { /* storage unavailable: defaults */ }
  return a;
}

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...armory, v: SAVE_VERSION })); } catch { /* ignore */ }
}

export const armory: Armory = load();

/** Spends store credits if there are enough. */
export function spendCredits(n: number): boolean {
  const c = Math.max(0, Math.floor(n));
  if (armory.credits < c) return false;
  armory.credits -= c;
  save();
  return true;
}

export function addCredits(n: number): void {
  armory.credits += Math.max(0, Math.floor(n));
  save();
}

/** Puts an owned gun in a slot (moving it if it was in another one). */
export function setSlot(slot: number, id: GunId | null): void {
  if (slot < 0 || slot >= SLOT_COUNT) return;
  if (id !== null && !armory.owned.includes(id)) return;
  if (id !== null) {
    const was = armory.slots.indexOf(id);
    if (was >= 0) armory.slots[was] = armory.slots[slot];
  }
  armory.slots[slot] = id;
  save();
}

/** Carried guns in slot order; always at least the pistol. */
export function carried(): GunId[] {
  const c = armory.slots.filter((g): g is GunId => g !== null);
  return c.length ? c : [STARTER_GUN];
}

/** Guns for one ground assault: the wheel slots, always including the Service Pistol (it takes
 *  the first empty slot, or the last slot for this run if all are full), and the slot of the
 *  pistol, which is the gun you start with. Does not change the saved loadout. */
export function startingLoadout(slots: readonly (GunId | null)[]): { slots: (GunId | null)[]; start: number } {
  const out = Array.from({ length: SLOT_COUNT }, (_, i) => slots[i] ?? null);
  let start = out.indexOf('pistol');
  if (start < 0) {
    start = out.indexOf(null);
    if (start < 0) start = SLOT_COUNT - 1;
    out[start] = 'pistol';
  }
  return { slots: out, start };
}

// ── Daily store ─────────────────────────────────────────────────────────────

/** Local calendar day, e.g. "2026-11-27". */
export function dayKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Milliseconds until the store refreshes (next local midnight). */
export function msUntilRefresh(d: Date = new Date()): number {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return next.getTime() - d.getTime();
}

/** FNV-1a 32-bit hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** This browser profile's random player id (made once). */
export function playerId(): string {
  try {
    const have = localStorage.getItem(ID_KEY);
    if (have) return have;
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    return 'guest';
  }
}

/**
 * Today's offers for a player: STORE.offers different guns, each at a tier. Each slot rolls a
 * tier (weighted), then a gun that can come in that tier and isn't offered yet (the Service
 * Pistol only as an upgrade, above common). Pure: same inputs, same offers.
 */
export function dailyOffers(player: string, day: string): Offer[] {
  const rng = createRng(hashString(`${player}|${day}`));
  const picked: Offer[] = [];
  const total = RARITIES.reduce((s, r) => s + STORE.weight[r], 0);
  let guard = 0;
  while (picked.length < STORE.offers && guard++ < 200) {
    let roll = rng.next() * total, tier: Rarity = 'common';
    for (const r of RARITIES) { roll -= STORE.weight[r]; if (roll < 0) { tier = r; break; } }
    const pool = GUNS.filter(g => !g.seasonal && tierIndex(g.rarity) <= tierIndex(tier) && !(g.id === STARTER_GUN && tier === 'common') && !picked.some(o => o.id === g.id));
    if (pool.length) picked.push({ id: rng.pick(pool).id, tier });
  }
  return picked;
}

export function todaysOffers(): Offer[] { return dailyOffers(playerId(), dayKey()); }

export type BuyResult = 'ok' | 'upgraded' | 'owned' | 'poor' | 'unavailable';

/** You already own this gun at this tier or better. */
export function ownsAtLeast(o: Offer): boolean {
  return armory.owned.includes(o.id) && tierIndex(gunTier(o.id)) >= tierIndex(o.tier);
}

/** Buys one of today's offers (a new gun, or an upgrade of one you own at a lower tier). */
export function buy(o: Offer, offers: readonly Offer[] = todaysOffers(), day = dayKey()): BuyResult {
  if (!offers.some(x => x.id === o.id && x.tier === o.tier)) return 'unavailable';
  if (ownsAtLeast(o)) return 'owned';
  const price = gunPrice(o.id, o.tier);
  if (armory.credits < price) return 'poor';
  armory.credits -= price;
  const had = armory.owned.includes(o.id);
  if (!had) armory.owned.push(o.id);
  armory.tiers[o.id] = o.tier;
  armory.bought.push(`${day}:${o.id}:${o.tier}`);
  if (!had) {
    const empty = armory.slots.indexOf(null);
    if (empty >= 0) armory.slots[empty] = o.id;
  }
  save();
  return had ? 'upgraded' : 'ok';
}

/** t54: gives a gun as a reward (or raises its tier); puts it in an empty slot if there is one. */
export function grantGun(id: GunId, tier: Rarity = gunDef(id).rarity): void {
  const had = armory.owned.includes(id);
  if (!had) armory.owned.push(id);
  if (!had || tierIndex(tier) > tierIndex(gunTier(id))) armory.tiers[id] = tier;
  if (!had) { const empty = armory.slots.indexOf(null); if (empty >= 0) armory.slots[empty] = id; }
  save();
}

/** Test helper: back to a fresh armory. */
export function resetArmory(): void {
  const f = fresh();
  Object.assign(armory, f);
  armory.tiers = f.tiers;
  save();
}
