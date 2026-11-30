import { describe, expect, it } from 'vitest';
import { accept, defer, due, fireworks, fresh, INVITE_MS, load, matches, quiet, RETRY_MS, save, type Invitation, type Quiet } from './celebrations';
import { snapshot } from './cards';
import { fresh as freshStats } from './stats';
import { fresh as freshGrowth } from './growth';
import { load as loadPrize } from './awards';
import { years, celebrate } from './holidays';

const since = new Date(2025, 10, 13, 12).getTime();
const now = new Date(2026, 10, 13, 14).getTime();
const stats = { ...freshStats(since), fed: 100, petted: 200 };
const pet = snapshot({ name: 'Мурка', breed: 'calico', form: 'adult', growth: freshGrowth() }, stats, loadPrize(null), now);
const invitation: Invitation = { id: 'anniversary-1', kind: 'anniversary', value: 1, until: now + INVITE_MS };
const calm: Quiet = { loaded: true, free: true, hidden: false, focus: false, film: false, call: false, game: false, typing: false, idle: false, quiet: 'no' };

describe('consensual anniversaries', () => {
  it('asks when due, but gives no credit before a valid answer', () => {
    const s = fresh();
    expect(due(s, stats, now)).toBe(1);
    expect(stats.years).toBe(0);
    expect(s.gifts).toEqual([]);
    expect(celebrate(stats, now, false)).toBeNull();
    const accepted = accept(s, stats, invitation, invitation.id, now + 100, pet)!;
    expect(accepted[1].years).toBe(1);
    expect(accepted[0].gifts).toHaveLength(1);
    expect(due(accepted[0], accepted[1], now)).toBeNull();
    expect(accept(accepted[0], accepted[1], invitation, invitation.id, now + 101, pet)).toBeNull();
  });

  it('silence/refusal postpones without touching affection counters and survives restart', () => {
    const deferred = load(save(defer(fresh(), now)));
    expect(deferred.retryAt).toBe(now + RETRY_MS);
    expect(due(deferred, stats, now + RETRY_MS - 1)).toBeNull();
    expect(due(deferred, stats, now + RETRY_MS)).toBe(1);
    expect(stats.petted).toBe(200);
    expect(stats.fed).toBe(100);
    expect(stats.years).toBe(0);
  });

  it('rejects expired, stale, laser and previous-year actions', () => {
    expect(matches(invitation, 'old-id', now)).toBe(false);
    expect(matches(invitation, invitation.id, invitation.until)).toBe(false);
    expect(matches(null, invitation.id, now)).toBe(false);
    expect(accept(fresh(), stats, invitation, 'old-id', now, pet)).toBeNull();
    expect(accept(fresh(), stats, { ...invitation, kind: 'laser' }, invitation.id, now, pet)).toBeNull();
    expect(accept(fresh(), stats, { ...invitation, value: 2 }, invitation.id, now, pet)).toBeNull();
  });

  it('waits through work, focus, film, games, calls, hiding and no free pet', () => {
    expect(quiet(calm)).toBe(true);
    for (const flag of ['hidden', 'focus', 'film', 'game', 'call', 'typing', 'idle'] as const) expect(quiet({ ...calm, [flag]: true }), flag).toBe(false);
    expect(quiet({ ...calm, loaded: false })).toBe(false);
    expect(quiet({ ...calm, free: false })).toBe(false);
    expect(quiet({ ...calm, quiet: 'work' })).toBe(false);
  });

  it('uses calendar anniversaries and leap-day threshold', () => {
    const leap = new Date(2024, 1, 29).getTime();
    expect(years(leap, new Date(2025, 1, 28).getTime())).toBe(0);
    expect(years(leap, new Date(2025, 2, 1).getTime())).toBe(1);
    expect(due(fresh(), { ...stats, since: now }, now)).toBeNull();
  });

  it('persists immutable gift data and tolerates corrupt state', () => {
    const s = accept(fresh(), stats, invitation, invitation.id, now, pet)![0];
    expect(load(save(s))).toEqual(s);
    expect(load('{bad')).toEqual(fresh());
    expect(load(JSON.stringify({ gifts: [null, {}, { year: -1, pet }, ...s.gifts, ...s.gifts] })).gifts).toHaveLength(1);
  });

  it('draws transient fireworks only into empty pixels without mutating source', () => {
    const base = Array(32).fill('.'.repeat(32)); base[8] = 'k'.repeat(32);
    const before = [...base];
    expect(fireworks(base, 100)).not.toEqual(base);
    expect(fireworks(base, 100)[8]).toBe(base[8]);
    expect(base).toEqual(before);
    expect(fireworks(base, 4500)).toBe(base);
  });
});
