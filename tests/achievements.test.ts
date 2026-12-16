import { describe, it, expect, beforeEach } from 'vitest';
import { ACH, achState, isEarned, playedMap, record, resetAchievements, setAtLeast, stat, toasts } from '../src/state/achievements';
import { armory } from '../src/state/armory';

describe('achievements', () => {
  beforeEach(() => resetAchievements());

  it('ids are unique and every goal is positive', () => {
    expect(new Set(ACH.map(a => a.id)).size).toBe(ACH.length);
    for (const a of ACH) { expect(a.goal).toBeGreaterThan(0); expect(a.reward).toBeGreaterThan(0); }
  });

  it('record adds up and earns once, paying credits once', () => {
    const c0 = armory.credits;
    expect(record('kills').map(a => a.id)).toEqual(['first']);
    expect(record('kills')).toEqual([]);
    expect(stat('kills')).toBe(2);
    expect(isEarned('first')).toBe(true);
    expect(armory.credits).toBe(c0 + ACH.find(a => a.id === 'first')!.reward);
    expect(toasts.length).toBe(1);
  });

  it('setAtLeast keeps the best value', () => {
    setAtLeast('blastMulti', 2); setAtLeast('blastMulti', 1);
    expect(stat('blastMulti')).toBe(2);
    expect(setAtLeast('blastMulti', 3).map(a => a.id)).toEqual(['danger']);
  });

  it('World Tour counts different maps only', () => {
    playedMap('swamp'); playedMap('swamp'); playedMap('desert');
    expect(achState.maps).toEqual(['swamp', 'desert']);
    expect(stat('mapsPlayed')).toBe(2);
  });
});
