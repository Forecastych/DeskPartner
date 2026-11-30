// Завершённые календарные недели. Отсутствующий день — пробел в данных, не ноль активности.
import { dayKey } from './chatter';
import { clean, type Facts } from './diary';

export interface Week {
  start: string;
  end: string;
  days: Facts[];
  missing: string[];
  totals: Pick<Facts, 'desk' | 'sleep' | 'fed' | 'petted' | 'mice' | 'caught' | 'yarns' | 'lasers' | 'films' | 'filmMs'>;
  best: Facts | null;
  extra: Record<'keys' | 'mouseMm' | 'focuses' | 'together', { total: number; days: number }>;
}

/** Местные календарные дни через setDate, а не 24 часа: переход DST не сдвигает неделю. */
export function calendar(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  return dayKey(date) === day ? date : null;
}

export function shift(day: string, n: number): string {
  const d = calendar(day);
  if (!d) throw new Error('Invalid calendar day');
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function monday(now: number): string {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return dayKey(d);
}

export function week(pages: readonly Facts[], start: string, now: number): Week | null {
  const date = calendar(start);
  if (!date || date.getDay() !== 1 || shift(start, 7) > dayKey(new Date(now))) return null;
  const keys = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const byDay = new Map<string, Facts>();
  for (const page of pages) {
    const f = clean(page);
    // Входной список — свежие сверху. Первая запись даты побеждает дубликат.
    if (f && keys.includes(f.day) && !byDay.has(f.day)) byDay.set(f.day, f);
  }
  const days = keys.flatMap((key) => byDay.has(key) ? [byDay.get(key)!] : []);
  const totals: Week['totals'] = { desk: 0, sleep: 0, fed: 0, petted: 0, mice: 0, caught: 0, yarns: 0, lasers: 0, films: 0, filmMs: 0 };
  for (const d of days) for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += d[k];
  const extra: Week['extra'] = { keys: { total: 0, days: 0 }, mouseMm: { total: 0, days: 0 }, focuses: { total: 0, days: 0 }, together: { total: 0, days: 0 } };
  for (const d of days) for (const k of Object.keys(extra) as (keyof typeof extra)[]) {
    if (d[k] !== undefined) { extra[k].total += d[k]!; extra[k].days++; }
  }
  return { start, end: keys[6], days, missing: keys.filter((k) => !byDay.has(k)), totals, extra, best: days.reduce<Facts | null>((a, b) => !a || b.petted > a.petted ? b : a, null) };
}

/** Только недели с хотя бы одной записью и не старше сохранённого дневника. */
export function weeks(pages: readonly Facts[], now: number): Week[] {
  const starts = new Set<string>();
  for (const p of pages) {
    const d = calendar(p.day);
    if (d) starts.add(monday(d.getTime()));
  }
  return [...starts].sort().reverse().flatMap((s) => {
    const w = week(pages, s, now);
    return w?.days.length ? [w] : [];
  });
}

/** Для приглашения — последняя неделя, а не очередь пропущенных недель после отпуска. */
export function latest(pages: readonly Facts[], now: number): Week | null {
  const w = week(pages, shift(monday(now), -7), now);
  return w?.days.length ? w : null;
}
