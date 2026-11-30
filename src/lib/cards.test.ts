import { afterEach, describe, expect, it } from 'vitest';
import * as cards from './cards';
import { frame, petCard, snapshot } from './cards';
import { fresh as freshStats } from './stats';
import * as growth from './growth';
import * as awards from './awards';
import { dress, fatOn } from './sprite';
import * as coat from './coat';
import { clean } from './diary';
import { setLang } from './i18n';
import { lines } from './cardCanvas';
import { week } from './wrapped';

const now = new Date(2026, 10, 13, 12).getTime();
const stats = { ...freshStats(now), together: 1000 * 3_600_000, fed: 200, petted: 999, keys: 120000 };
const prize = awards.load(null);

afterEach(() => setLang('ru'));
describe('shareable cards', () => {
  it('uses actual kitten/grown appearance, coat, age since replacement and outfit', () => {
    const a: cards.Appearance = { name: 'Мурка', breed: 'calico', form: 'adult', growth: growth.fresh(stats.together - 1000) };
    const pet = snapshot(a, stats, prize, now);
    expect(pet.age).toBe(1000);
    expect(pet.stage).toBe(0);
    expect(frame(pet)).toEqual(coat.paint(dress(growth.animsFor(0, fatOn(new Date(now))).sit.frames[0], null), 'calico'));
    const smallAdult = snapshot({ ...a, form: 'kitten', growth: { ...a.growth, grown: true, seen: 2, power: true } }, stats, prize, now);
    expect(smallAdult.stage).toBe(0);
    const holiday = snapshot({ ...a, breed: 'ginger' }, stats, prize, new Date(2026, 11, 31).getTime());
    expect(holiday.wear).toBe('hat');
    expect(cards.loadSnapshot(holiday)).toEqual(holiday);
  });

  it('snapshots counters and describes only cumulative numbers as lifetime records', () => {
    const pet = snapshot({ name: 'Луна', breed: 'black', form: 'adult', growth: growth.legacy() }, stats, prize, now);
    expect(pet.stats).not.toBe(stats);
    expect(pet.stats.hours).not.toBe(stats.hours);
    expect(petCard(pet).note).toContain('за всё знакомство');
    expect(petCard(pet).rows.some((r) => r.value === '999')).toBe(true);
    expect(cards.anniversaryCard(pet, 1).subtitle).toContain('1 год ');
    setLang('en');
    expect(cards.anniversaryCard(pet, 1).subtitle).toContain('1 year since');
  });

  it('diary export omits app unless explicitly selected; weekly never includes app names', () => {
    const pet = snapshot({ name: 'Луна', breed: 'tabby', form: 'adult', growth: growth.legacy() }, stats, prize, now);
    const page = clean({ day: '2026-11-03', desk: 8 * 3_600_000, app: 'Excel', fed: 2, petted: 4 })!;
    expect(cards.diaryCard(pet, page).body).not.toContain('Excel');
    expect(cards.diaryCard(pet, page, true).body).toContain('Excel');
    expect(page.app).toBe('Excel');
    const w = week([page], '2026-11-02', now)!;
    expect(JSON.stringify(cards.weekCard(pet, w))).not.toContain('Excel');
    expect(cards.weekCard(pet, w).rows.find((r) => r.label === 'Клавиш нажато')?.value).toBe('Нет данных');
  });

  it('wraps long RU/EN names and unbroken strings without losing characters', () => {
    const ctx = { measureText: (s: string) => ({ width: [...s].length * 10 }) as TextMetrics };
    for (const value of ['Оченьдлинноеимякошкибезпробелов', 'A very long English name for a lovely cat']) {
      const wrapped = lines(ctx, value, 100);
      expect(wrapped.every((s) => ctx.measureText(s.trim()).width <= 100)).toBe(true);
      expect(wrapped.join('').replace(/\s/g, '')).toBe(value.replace(/\s/g, ''));
    }
  });
});
