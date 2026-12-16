import { describe, it, expect, beforeEach } from 'vitest';
import { activeSeason, resetSeason, seasonByDate, seasonState, setSeasonPick, typeSeasonKey, SEASON_CODE } from '../src/state/season';
import { dailyOffers, GUNS } from '../src/state/armory';

describe('seasons', () => {
  beforeEach(() => resetSeason());

  it('dates: Halloween Oct 24–31, Christmas Dec 1–25, nothing otherwise', () => {
    expect(seasonByDate(new Date(2026, 9, 23))).toBe(null);
    expect(seasonByDate(new Date(2026, 9, 24))).toBe('halloween');
    expect(seasonByDate(new Date(2026, 9, 31))).toBe('halloween');
    expect(seasonByDate(new Date(2026, 10, 1))).toBe(null);
    expect(seasonByDate(new Date(2026, 11, 1))).toBe('christmas');
    expect(seasonByDate(new Date(2026, 11, 25))).toBe('christmas');
    expect(seasonByDate(new Date(2026, 11, 26))).toBe(null);
  });

  it('the picker is locked until the code is typed', () => {
    setSeasonPick('christmas');
    expect(seasonState.pick).toBe('auto');
    let done = false;
    for (const ch of ('xx' + SEASON_CODE.toUpperCase())) done = typeSeasonKey(ch) || done;
    expect(done).toBe(true);
    expect(seasonState.unlocked).toBe(true);
    setSeasonPick('christmas');
    expect(activeSeason(new Date(2026, 5, 1))).toBe('christmas');
    setSeasonPick('off');
    expect(activeSeason(new Date(2026, 9, 30))).toBe(null);
  });

  it('seasonal reward guns are never in the store', () => {
    const seasonal = GUNS.filter(g => g.seasonal).map(g => g.id);
    expect(seasonal.length).toBe(2);
    for (let d = 0; d < 60; d++) for (const o of dailyOffers('p' + d, `2026-01-${d}`)) expect(seasonal).not.toContain(o.id);
  });
});
