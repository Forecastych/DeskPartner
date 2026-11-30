import { describe, expect, it } from 'vitest';
import { begin, clean, facts, load, loadList, saveList, type Facts } from './diary';
import { fresh } from './stats';
import { calendar, latest, monday, shift, week, weeks } from './wrapped';

const now = new Date(2026, 10, 9, 0, 0).getTime();
const page = (day: string, fields: Partial<Facts> = {}): Facts => ({ ...facts(begin(day, fresh(now)), fresh(now)), ...fields });

describe('completed calendar weeks', () => {
  it('only completes the previous Monday–Sunday at local midnight on Monday', () => {
    const pages = [page('2026-11-08', { fed: 3 }), page('2026-11-09', { fed: 90 })];
    expect(week(pages, '2026-11-02', now - 1)).toBeNull();
    expect(latest(pages, now)?.totals.fed).toBe(3);
    expect(latest(pages, now)?.end).toBe('2026-11-08');
    expect(week(pages, '2026-11-09', now)).toBeNull();
    expect(monday(new Date(2026, 10, 8, 23, 59).getTime())).toBe('2026-11-02');
  });

  it('crosses years, leap days and calendar month boundaries without millisecond-day math', () => {
    expect(shift('2024-02-28', 1)).toBe('2024-02-29');
    expect(shift('2024-02-29', 1)).toBe('2024-03-01');
    expect(shift('2026-12-31', 1)).toBe('2027-01-01');
    expect(monday(new Date(2027, 0, 1).getTime())).toBe('2026-12-28');
    expect(calendar('2026-02-29')).toBeNull();
    expect(calendar('2026-13-01')).toBeNull();
    expect(week([], '2026-11-03', now)).toBeNull();
  });

  it('deduplicates dates, rejects impossible dates and keeps missing days explicit', () => {
    const pages = [page('2026-11-03', { petted: 8, fed: 2 }), page('2026-11-03', { fed: 100 }), page('2026-11-07', { fed: 3 }), page('2026-02-30')];
    const w = week(pages, '2026-11-02', now)!;
    expect(w.days).toHaveLength(2);
    expect(w.totals.fed).toBe(5);
    expect(w.missing).toHaveLength(5);
    expect(w.best?.day).toBe('2026-11-03');
    expect(weeks(pages, now)).toHaveLength(1);
    expect(latest([], now)).toBeNull();
  });

  it('legacy advanced metrics remain unknown, and known zero is different from missing', () => {
    const old = clean({ day: '2026-11-02', fed: 2 })!;
    const zero = page('2026-11-03');
    const newDay = page('2026-11-04', { keys: 500, mouseMm: 12000000, focuses: 2, together: 1000 });
    const roundtrip = loadList(saveList([newDay, zero, old]));
    expect(roundtrip.find((p) => p.day === old.day)?.keys).toBeUndefined();
    const w = week(roundtrip, '2026-11-02', now)!;
    expect(w.extra.keys).toEqual({ total: 500, days: 2 });
    expect(w.extra.mouseMm).toEqual({ total: 12000000, days: 2 });
    expect(w.extra.focuses.total).toBe(2);
    expect(w.days).toHaveLength(3);
    expect(clean({ day: '2026-11-01', keys: -1, mouseMm: Infinity, focuses: '9' })?.keys).toBeUndefined();
  });

  it('new facts use daily counter baselines, including old incomplete baselines', () => {
    const s = { ...fresh(now), keys: 1000, focuses: 8, mouseMm: 120000, together: 1000000 };
    const day = begin('2026-11-09', s);
    const f = facts(day, { ...s, keys: 1020, focuses: 9, mouseMm: 123000, together: 1000600 });
    expect([f.keys, f.focuses, f.mouseMm, f.together]).toEqual([20, 1, 3000, 600]);
    const legacyDay = load(JSON.stringify({ key: day.key, base: { fed: 0 } }), day.key, s);
    expect(facts(legacyDay, s).keys).toBe(0);
    expect(facts(legacyDay, s).together).toBe(0);
  });
});
