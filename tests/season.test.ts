import { describe, it, expect, beforeEach } from 'vitest';
import { resetSeason, seasonAvailable, seasonByDate, seasonOf, seasonState, typeSeasonKey, SEASON_CODE } from '../src/state/season';
import { availableLevels, LEVELS } from '../src/state/levels';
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

  it('seasons are levels: only the event levels are festive', () => {
    expect(seasonOf('halloween')).toBe('halloween');
    expect(seasonOf('christmas')).toBe('christmas');
    expect(seasonOf('coldfront')).toBe(null);
  });

  it('event levels show up in their dates, or always after the code', () => {
    const june = new Date(2026, 5, 1), dec = new Date(2026, 11, 10);
    const ids = (d: Date) => availableLevels(id => { const s = seasonOf(id); return !s || seasonAvailable(s, d); }).map(l => l.id);
    expect(ids(june)).not.toContain('halloween');
    expect(ids(june)).not.toContain('christmas');
    expect(ids(dec)).toContain('christmas');
    expect(ids(dec)).not.toContain('halloween');
    let done = false;
    for (const ch of ('xx' + SEASON_CODE.toUpperCase())) done = typeSeasonKey(ch) || done;
    expect(done).toBe(true);
    expect(seasonState.unlocked).toBe(true);
    expect(ids(june)).toEqual(LEVELS.map(l => l.id));
  });

  it('seasonal reward guns are never in the store', () => {
    const seasonal = GUNS.filter(g => g.seasonal).map(g => g.id);
    expect(seasonal.length).toBe(2);
    for (let d = 0; d < 60; d++) for (const o of dailyOffers('p' + d, `2026-01-${d}`)) expect(seasonal).not.toContain(o.id);
  });
});
