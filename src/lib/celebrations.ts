// Приглашения и памятные подарки: годовщина засчитывается только после ответа человека.
import { loadSnapshot, type Snapshot } from './cards';
import { years } from './holidays';
import type { Stats } from './stats';
import type { Frame } from './sprite';

export const RETRY_MS = 24 * 60 * 60_000;
export const INVITE_MS = 30_000;
export const FIREWORK_MS = 4500;
export interface Souvenir { year: number; pet: Snapshot }
export interface Celebrations { retryAt: number; weekly: string; gifts: Souvenir[] }
export interface Invitation { id: string; kind: 'anniversary' | 'week' | 'laser' | 'iris'; value: number | string; until: number }
export interface Quiet { loaded: boolean; free: boolean; hidden: boolean; focus: boolean; film: boolean; call: boolean; game: boolean; typing: boolean; idle: boolean; quiet: string | undefined }

export const fresh = (): Celebrations => ({ retryAt: 0, weekly: '', gifts: [] });
export const save = (s: Celebrations): string => JSON.stringify(s);

export function load(raw: string | null): Celebrations {
  const s = fresh();
  try {
    const r = JSON.parse(raw ?? '{}');
    if (!r || typeof r !== 'object') return s;
    if (typeof r.retryAt === 'number' && Number.isFinite(r.retryAt)) s.retryAt = Math.max(0, r.retryAt);
    if (typeof r.weekly === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.weekly)) s.weekly = r.weekly;
    if (Array.isArray(r.gifts)) {
      for (const g of r.gifts.slice(-20)) {
        const pet = loadSnapshot(g?.pet);
        if (pet && Number.isInteger(g.year) && g.year > 0 && g.year < 200 && !s.gifts.some((x) => x.year === g.year)) s.gifts.push({ year: g.year, pet });
      }
    }
  } catch { /* повреждённое состояние не мешает остальной кошке */ }
  return s;
}

export function quiet(q: Quiet): boolean {
  return q.loaded && q.free && !q.hidden && !q.focus && !q.film && !q.call && !q.game && !q.typing && !q.idle && (q.quiet ?? 'no') === 'no';
}

export function due(s: Celebrations, stats: Stats, now: number): number | null {
  const y = years(stats.since, now);
  return now >= s.retryAt && y > stats.years && !s.gifts.some((g) => g.year === y) ? y : null;
}

export const defer = (s: Celebrations, now: number): Celebrations => ({ ...s, retryAt: now + RETRY_MS });
export const matches = (invite: Invitation | null, id: unknown, now: number): invite is Invitation => !!invite && typeof id === 'string' && invite.id === id && now < invite.until;

export function accept(s: Celebrations, stats: Stats, invite: Invitation, id: unknown, now: number, pet: Snapshot): [Celebrations, Stats] | null {
  if (!matches(invite, id, now) || invite.kind !== 'anniversary' || invite.value !== years(stats.since, now) || Number(invite.value) <= stats.years || s.gifts.some((g) => g.year === invite.value)) return null;
  const year = Number(invite.value);
  return [{ ...s, retryAt: 0, gifts: [...s.gifts, { year, pet }].slice(-20) }, { ...stats, years: year }];
}

/** Маленький прозрачный фейерверк в свободных пикселях кадра, не поверх самой кошки. */
export function fireworks(frame: Frame, elapsed: number): Frame {
  if (elapsed < 0 || elapsed >= FIREWORK_MS) return frame;
  const rows = frame.map((r) => [...r]);
  const centres = [[6, 8], [25, 5], [4, 16]];
  centres.forEach(([cx, cy], n) => {
    const phase = (elapsed + n * 450) % 1400;
    const radius = 1 + Math.floor(phase / 260);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const x = cx + dx * radius, y = cy + dy * radius;
      if (rows[y]?.[x] === '.') rows[y][x] = ['s', 'h', 'z'][n];
    }
  });
  return rows.map((r) => r.join(''));
}
