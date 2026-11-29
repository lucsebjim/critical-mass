import { describe, it, expect, beforeEach } from 'vitest';
import {
  startingLoadout,
  armory, buy, carried, dailyOffers, GUNS, gunPrice, gunStats, gunTier, rarityChance, RARITIES, resetArmory, setSlot,
  addCredits, SLOT_COUNT, msUntilRefresh, dayKey, tierIndex,
} from '../src/state/armory';
import { GUN_STATS, STORE } from '../src/state/tuning';

describe('armory', () => {
  beforeEach(() => resetArmory());

  it('every gun has stats and a rarity', () => {
    for (const g of GUNS) {
      expect(GUN_STATS[g.id]).toBeDefined();
      expect(RARITIES).toContain(g.rarity);
    }
  });

  it('starts with only the Service Pistol, three empty slots and starting credits', () => {
    expect(armory.owned).toEqual(['pistol']);
    expect(armory.slots).toEqual(['pistol', null, null, null]);
    expect(armory.slots).toHaveLength(SLOT_COUNT);
    expect(armory.credits).toBe(STORE.startingCredits);
    expect(carried()).toEqual(['pistol']);
  });

  it('the store offers the Service Pistol only as an upgrade (above common)', () => {
    for (let i = 0; i < 300; i++) for (const o of dailyOffers(`p${i}`, '2026-11-27')) {
      if (o.id === 'pistol') expect(o.tier).not.toBe('common');
    }
  });

  it('a gun never rolls below its lowest tier', () => {
    for (let i = 0; i < 500; i++) for (const o of dailyOffers(`p${i}`, '2026-11-27')) {
      expect(tierIndex(o.tier)).toBeGreaterThanOrEqual(tierIndex(GUNS.find(g => g.id === o.id)!.rarity));
    }
  });

  it('higher tiers have better stats and cost more', () => {
    const c = gunStats('rifle', 'uncommon'), m = gunStats('rifle', 'mythic');
    expect(m.damage).toBeGreaterThan(c.damage);
    expect(m.fireInterval).toBeLessThan(c.fireInterval);
    expect(m.mag).toBeGreaterThan(c.mag);
    expect(m.reload).toBeLessThan(c.reload);
    expect(gunPrice('rifle', 'mythic')).toBeGreaterThan(gunPrice('rifle', 'uncommon'));
  });

  it('daily offers are the same for the same player and day', () => {
    expect(dailyOffers('abc', '2026-11-27')).toEqual(dailyOffers('abc', '2026-11-27'));
  });

  it('daily offers are distinct guns and change between players and days', () => {
    const a = dailyOffers('abc', '2026-11-27');
    expect(new Set(a.map(o => o.id)).size).toBe(STORE.offers);
    const key = (os: { id: string; tier: string }[]) => os.map(o => `${o.id}:${o.tier}`).join();
    const variants = new Set<string>();
    for (let i = 0; i < 20; i++) variants.add(key(dailyOffers(`p${i}`, '2026-11-27')));
    for (let d = 1; d <= 20; d++) variants.add(key(dailyOffers('abc', `2026-12-${String(d).padStart(2, '0')}`)));
    expect(variants.size).toBeGreaterThan(20);
  });

  it('higher tiers show up less often; mythic is the rarest', () => {
    const count: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) for (const o of dailyOffers(`player${i}`, '2026-11-27')) count[o.tier] = (count[o.tier] ?? 0) + 1;
    expect(count.common).toBeGreaterThan(count.rare);
    expect(count.rare).toBeGreaterThan(count.legendary);
    expect(count.legendary).toBeGreaterThan(count.mythic ?? 0);
    expect(count.mythic ?? 0).toBeGreaterThan(0);
    expect(rarityChance('common')).toBeGreaterThan(rarityChance('mythic'));
    expect(RARITIES).toHaveLength(6);
  });

  it('buying spends credits, adds the gun and fills an empty slot', () => {
    addCredits(1000);
    const before = armory.credits;
    const lmg = { id: 'lmg' as const, tier: 'rare' as const };
    expect(buy(lmg, [lmg], '2026-11-27')).toBe('ok');
    expect(armory.credits).toBe(before - gunPrice('lmg', 'rare'));
    expect(armory.owned).toContain('lmg');
    expect(gunTier('lmg')).toBe('rare');
    expect(armory.slots[1]).toBe('lmg');
    expect(buy(lmg, [lmg], '2026-11-27')).toBe('owned');
  });

  it('buying a higher tier of a gun you own upgrades it', () => {
    addCredits(5000);
    const a = { id: 'smg' as const, tier: 'common' as const }, b = { id: 'smg' as const, tier: 'epic' as const };
    expect(buy(a, [a])).toBe('ok');
    expect(buy(b, [b])).toBe('upgraded');
    expect(gunTier('smg')).toBe('epic');
    expect(armory.owned.filter(g => g === 'smg')).toHaveLength(1);
    expect(buy(a, [a])).toBe('owned'); // lower tier than owned
  });

  it('refuses guns that are not on offer or too expensive', () => {
    const laser = { id: 'laser' as const, tier: 'legendary' as const };
    expect(buy(laser, [{ id: 'shotgun', tier: 'common' }])).toBe('unavailable');
    expect(buy(laser, [laser])).toBe('poor');
    expect(armory.owned).not.toContain('laser');
  });

  it('moving a gun to another slot swaps it', () => {
    setSlot(3, 'pistol');
    expect(armory.slots).toEqual([null, null, null, 'pistol']);
    setSlot(0, 'laser'); // not owned
    expect(armory.slots[0]).toBeNull();
  });

  it('store refreshes at local midnight', () => {
    const d = new Date(2026, 10, 27, 23, 0, 0);
    expect(msUntilRefresh(d)).toBe(60 * 60 * 1000);
    expect(dayKey(d)).toBe('2026-11-27');
  });

  it('every ground assault starts with the Service Pistol in hand', () => {
    expect(startingLoadout(['smg', 'pistol', null, null])).toEqual({ slots: ['smg', 'pistol', null, null], start: 1 });
    expect(startingLoadout(['smg', null, 'rifle', null])).toEqual({ slots: ['smg', 'pistol', 'rifle', null], start: 1 });
    expect(startingLoadout(['smg', 'rifle', 'shotgun', 'lmg'])).toEqual({ slots: ['smg', 'rifle', 'shotgun', 'pistol'], start: 3 });
    expect(startingLoadout([null, null, null, null]).start).toBe(0);
  });
});
