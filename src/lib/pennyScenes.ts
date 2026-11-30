import * as roam from './roam';
import { PENNY_BOTTLE_SPOUT } from './pennyProps';
import { PENNY_DRINK_NOSE } from './pennySprite';
import type { PennyPlay } from './settings';
import { SIZE } from './sprite';

export const SCENES = ['paper', 'treat', 'icon', 'line', 'frame', 'drink', 'house', 'hammock', 'stash', 'trinket'] as const;
export type SceneKind = (typeof SCENES)[number];
export type SceneStatus = 'queued' | 'running' | 'done' | 'no-place' | 'interrupted' | 'quiet' | 'busy';

export interface Stash {
  treats: number;
  trinkets: number;
  giftGiven: boolean;
}

export function readStash(raw: string | null): Stash {
  const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0;
  try {
    const data = JSON.parse(raw ?? 'null');
    return { treats: count(data?.treats), trinkets: count(data?.trinkets), giftGiven: data?.giftGiven === true };
  } catch {
    return { treats: 0, trinkets: 0, giftGiven: false };
  }
}

export function playAt(now: number, frequency: PennyPlay, random: number): number {
  if (frequency === 'manual') return Infinity;
  const minutes = frequency === 'rare' ? 35 + 25 * random : 15 + 20 * random;
  return now + minutes * 60_000;
}

export const DECOR = ['house', 'bottle', 'hammock'] as const;
export type Decor = (typeof DECOR)[number];
export type DecorPlaces = Partial<Record<Decor, roam.Place>>;

export function readDecor(raw: string | null): DecorPlaces {
  try {
    const data = JSON.parse(raw ?? 'null');
    const places: DecorPlaces = {};
    for (const kind of DECOR) {
      const p = data?.[kind];
      if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) places[kind] = { x: p.x, y: p.y };
    }
    return places;
  } catch {
    return {};
  }
}

/** Заносим вещи на пол или ближайшую рамку, по тем же правилам, что обычный лежак. */
export function home(world: roam.World, places: DecorPlaces = {}) {
  const base = roam.bedAt(world);
  if (!base) return null;
  const side = roam.side(world.monitors[0]);
  const placed = (kind: Decor, offset: number) =>
    roam.bedAt(world, places[kind] ?? { x: base.x + side * offset, y: base.y }) ?? base;
  const house = placed('house', 0);
  const bottle = placed('bottle', 1.65);
  const hammock = placed('hammock', 3);
  const surfaces = roam.surfaces(world);
  const surface = surfaces.find((s) => s.id === bottle.surface);
  if (!surface) return { house, bottle, hammock, drink: null, bottleFacing: 1 as const };
  const span = roam.side(world.monitors[surface.monitor]);
  // Совмещаем нос и шарик поилки. У зеркальных кадров разница меняет знак.
  const distance = (PENNY_DRINK_NOSE[0] - PENNY_BOTTLE_SPOUT[0]) * span / SIZE;
  const left = bottle.x - distance;
  const right = bottle.x + distance;
  const facing: 1 | -1 = left >= surface.left + span / 2 ? 1 : -1;
  const x = facing === 1 ? left : right;
  const drink = x <= surface.right - span / 2 ? { ...bottle, x, facing } : null;
  return { house, bottle, hammock, drink, bottleFacing: drink?.facing ?? 1 };
}

export function edgeTarget(world: roam.World, pet: roam.Pet, distance: number, ledge = false): (roam.Goal & { y: number }) | null {
  const surfaces = roam.surfaces(world);
  const from = surfaces.find((s) => s.id === pet.on);
  const surface = ledge
    ? surfaces.find((s) => s.kind === 'ledge' && !s.strip && s.hwnd === world.active) ?? from
    : from;
  if (!surface || surface.strip) return null;
  const side = roam.side(world.monitors[surface.monitor]);
  const min = surface.left + side * 0.55;
  const max = surface.right - side * 0.55;
  if (max < min) return null;
  const start = Math.max(min, Math.min(pet.x, max));
  const dir = start + distance * side > max ? -1 : 1;
  return { surface: surface.id, x: Math.max(min, Math.min(start + dir * distance * side, max)), y: surface.y };
}

export function stashTarget(world: roam.World, pet: roam.Pet): (roam.Goal & { y: number }) | null {
  const monitor = roam.monitorOf(world, pet);
  const surface = roam.surfaces(world).find((s) => s.kind === 'floor' && world.monitors[s.monitor] === monitor);
  if (!surface) return null;
  const gap = roam.side(world.monitors[surface.monitor]) * 0.55;
  const left = surface.left + gap;
  const right = surface.right - gap;
  if (right < left) return null;
  return { surface: surface.id, x: Math.abs(pet.x - left) <= Math.abs(pet.x - right) ? left : right, y: surface.y };
}
