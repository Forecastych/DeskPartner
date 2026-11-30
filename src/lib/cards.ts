// Снимок кошки и содержимое открыток. Никаких программ, файлов или заголовков окон.
import * as affection from './affection';
import * as chrono from './chrono';
import * as coat from './coat';
import * as growth from './growth';
import * as holidays from './holidays';
import * as awards from './awards';
import * as diary from './diary';
import { plural, t } from './i18n';
import { parse, type Breed, type Form } from './settings';
import { dress, fatOn, type Fat, type Frame, type Outfit } from './sprite';
import * as tally from './stats';
import type { Week } from './wrapped';

export interface Appearance { name: string; breed: Breed; form: Form; growth: growth.Growth }
export interface Snapshot {
  at: number;
  name: string;
  breed: Breed;
  stage: growth.Stage;
  age: number;
  fat: Fat;
  wear: Outfit | null;
  stats: tally.Stats;
}
export interface Card {
  tag: string;
  title: string;
  subtitle: string;
  pet: Snapshot;
  rows: { label: string; value: string }[];
  body?: string;
  note: string;
}

export function snapshot(a: Appearance, s: tally.Stats, prize: awards.Prize, now: number): Snapshot {
  return {
    at: now, name: a.name, breed: a.breed, stage: growth.shown(a.growth, s.together, a.form),
    age: growth.ageOf(a.growth, s.together), fat: fatOn(new Date(now)),
    wear: holidays.outfit(new Date(now)) ?? awards.worn(prize), stats: { ...s, hours: [...s.hours] },
  };
}

export function loadSnapshot(o: unknown): Snapshot | null {
  if (!o || typeof o !== 'object') return null;
  const r = o as Record<string, unknown>;
  if (typeof r.at !== 'number' || !Number.isFinite(r.at) || r.at <= 0 || !r.stats || typeof r.stats !== 'object') return null;
  const settings = parse(JSON.stringify({ name: r.name, breed: r.breed }));
  const wears = ['hat', 'pumpkin', 'bow', 'bandana', 'bell', 'beanie', 'crown'];
  return {
    at: r.at, name: settings.name, breed: settings.breed,
    stage: r.stage === 0 || r.stage === 1 ? r.stage : 2,
    age: typeof r.age === 'number' && Number.isFinite(r.age) ? Math.max(0, r.age) : 0,
    fat: r.fat === 1 || r.fat === 2 ? r.fat : 0,
    wear: typeof r.wear === 'string' && wears.includes(r.wear) ? r.wear as Outfit : null,
    stats: tally.load(JSON.stringify(r.stats), r.at),
  };
}

export function frame(pet: Snapshot): Frame {
  return coat.paint(dress(growth.animsFor(pet.stage, pet.fat).sit.frames[0], pet.wear), pet.breed);
}

export function stageName(stage: growth.Stage): string {
  return t(['малыш', 'подросток', 'взрослая'], ['kitten', 'teen', 'grown cat'])[stage];
}

export function breedName(b: Breed): string {
  return t({ tabby: 'серая полосатая', ginger: 'рыжая', black: 'чёрная', tuxedo: 'смокинг', calico: 'трёхцветная' },
    { tabby: 'grey tabby', ginger: 'ginger', black: 'black', tuxedo: 'tuxedo', calico: 'calico' })[b];
}

export function petCard(pet: Snapshot): Card {
  const s = pet.stats;
  const love = affection.level(s);
  return {
    tag: 'pet', title: pet.name || t('Моя кошка', 'My cat'), subtitle: `${breedName(pet.breed)} · ${t('облик: ', 'look: ')}${stageName(pet.stage)}`, pet,
    rows: [
      { label: t('Возраст · время рядом', 'Age · time on screen'), value: tally.duration(pet.age) },
      { label: t('Привязанность', 'Affection'), value: `${love}/100 · ${affection.word(love)}` },
      { label: t('Покормили', 'Meals served'), value: tally.grouped(s.fed) },
      { label: t('Погладили', 'Pets received'), value: tally.grouped(s.petted) },
      { label: t('Хронотип', 'Chronotype'), value: chrono.describe(chrono.kind(s.hours)).value },
      { label: t('Поймано мышек', 'Mice caught'), value: tally.grouped(s.caught) },
      { label: t('Клавиш нажато', 'Keys pressed'), value: tally.grouped(s.keys) },
      { label: t('Путь курсора · примерно', 'Cursor travel · approximate'), value: tally.distance(s.mouseMm) },
    ],
    note: t('Рекорды и забота — за всё знакомство. Возраст считается по времени питомца на экране.', 'Records and care count our whole friendship. Age counts time with this pet on screen.'),
  };
}

export function diaryCard(pet: Snapshot, page: diary.Facts, includeApp = false): Card {
  const safe = { ...page };
  if (!includeApp) delete safe.app;
  return {
    tag: `diary-${page.day}`, title: t('Из моего дневника', 'From my diary'), subtitle: diary.title(page.day, ''), pet, rows: [],
    body: diary.write(safe), note: `${pet.name || t('кошка', 'the cat')} · ${t('Запись за', 'Entry for')} ${page.day}`,
  };
}

export function weekCard(pet: Snapshot, w: Week): Card {
  const s = w.totals;
  const advanced = (key: keyof Week['extra'], format: (n: number) => string): string => {
    const d = w.extra[key];
    return d.days ? `${format(d.total)} · ${t(`за ${d.days}/7 дн`, `${d.days}/7 days`)}` : t('Нет данных', 'No data');
  };
  return {
    tag: `week-${w.start}`, title: t('Наша неделя', 'Our week'), subtitle: `${w.start} — ${w.end}`, pet,
    rows: [
      { label: t('За компьютером', 'At the computer'), value: tally.duration(s.desk) },
      { label: t('Кошка спала', 'Cat naps'), value: tally.duration(s.sleep) },
      { label: t('Покормили', 'Meals served'), value: tally.grouped(s.fed) },
      { label: t('Погладили', 'Pets received'), value: tally.grouped(s.petted) },
      { label: t('Игры · мышь, клубок, лазер', 'Games · mouse, yarn, laser'), value: tally.grouped(s.mice + s.yarns + s.lasers) },
      { label: t('Кино вместе', 'Films together'), value: `${s.films} · ${tally.duration(s.filmMs)}` },
      { label: t('Клавиш нажато', 'Keys pressed'), value: advanced('keys', tally.grouped) },
      { label: t('Путь курсора · примерно', 'Cursor travel · approximate'), value: advanced('mouseMm', tally.distance) },
      { label: t('Завершили фокус', 'Focus sessions completed'), value: advanced('focuses', tally.grouped) },
      { label: t('Время рядом', 'Time together'), value: advanced('together', tally.duration) },
    ],
    body: s.petted > 0 && w.best ? t(`Самый ласковый день — ${w.best.day}. Спасибо, что были рядом!`, `The cuddliest day was ${w.best.day}. Thanks for keeping me company!`) : t('Семь дней нашей истории, собранных из дневника.', 'Seven days of our story, gathered from the diary.'),
    note: t(`Есть записи за ${w.days.length} из 7 дней. ${w.missing.length ? `Без записей: ${w.missing.join(', ')}. Эти дни не посчитаны.` : 'Все семь дней учтены.'} Новые метрики подписаны числом известных дней; в старых записях их нет.`, `Entries for ${w.days.length} of 7 days. ${w.missing.length ? `No entries: ${w.missing.join(', ')}. Those days are not counted.` : 'All seven days are included.'} New metrics show their known-day count; old entries do not have them.`),
  };
}

export function anniversaryCard(pet: Snapshot, year: number): Card {
  const c = petCard(pet);
  return {
    ...c, tag: `anniversary-${year}`, title: t('Спасибо, что ты рядом', 'Thank you for being here'),
    subtitle: t(`${year} ${plural(year, ['год', 'года', 'лет'])} со дня знакомства · ${tally.date(pet.at)}`, `${year} ${year === 1 ? 'year' : 'years'} since we met · ${tally.date(pet.at)}`),
    body: t('Мой подарок тебе — маленькая память о нас. Мур. Сохрани её, если захочешь.', 'My gift to you: a little memory of us. Purr. Keep it if you like.'),
    note: t('Снимок в день принятия подарка. Показатели — за всё знакомство, не только за последний год.', 'A snapshot from the day you accepted this gift. Counts cover our whole friendship, not just the last year.'),
  };
}
