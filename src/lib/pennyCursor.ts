import { MAX_DT_MS, inRect, monitorKey, monitorOf, side, type Monitor, type Pet, type World } from './roam';
import { PENNY_CURSOR_GRIP } from './pennySprite';
import { SIZE } from './sprite';

type Point = { x: number; y: number };
type Facing = Pet['facing'];
export type Run = { monitor: string; target: Point };

export const gap = (random: number): number => (35 + 30 * random) * 60_000;
export const duration = (random: number): number => Math.round(5000 + 5000 * random);
export const APPROACH_WAIT_MS = 2400;
export const APPROACH_MAX_MS = 12_000;
const APPROACH_SPEED = 540;
const reach = (monitor: Monitor): number => side(monitor) * 0.6;

function fits(pet: Point, monitor: Monitor): boolean {
  const size = side(monitor);
  const { left, right, top, bottom } = monitor.work;
  return pet.x >= left + size / 2 && pet.x <= right - size / 2 &&
    pet.y >= top + size && pet.y <= bottom;
}

export function grip(pet: Point, facing: Facing, monitor: Monitor): Point {
  const [x, y] = PENNY_CURSOR_GRIP;
  const cell = side(monitor) / SIZE;
  return {
    x: Math.round(pet.x + facing * (x + 0.5 - SIZE / 2) * cell),
    y: Math.round(pet.y + (y + 0.5 - SIZE) * cell),
  };
}

function target(m: Monitor, pet: Point, random: () => number): Point {
  const span = 320 * m.scale;
  const size = side(m);
  const left = Math.max(m.work.left + size / 2, pet.x - span);
  const right = Math.min(m.work.right - size / 2, pet.x + span);
  const top = Math.max(m.work.top + size, pet.y - span);
  const bottom = Math.min(m.work.bottom, pet.y + span);
  const next = { x: left + (right - left) * random(), y: top + (bottom - top) * random() };
  if (Math.hypot(next.x - pet.x, next.y - pet.y) >= 90 * m.scale) return next;
  return {
    x: pet.x - left > right - pet.x ? left : right,
    y: pet.y - top > bottom - pet.y ? top : bottom,
  };
}

function cursorOnScreen(world: World, pet: Pet, cursor: World['cursor']) {
  const m = monitorOf(world, pet);
  if (!m || !cursor || !inRect(m.work, cursor.x, cursor.y) || !fits(pet, m)) return null;
  const facing: Facing = cursor.x >= pet.x ? 1 : -1;
  const at = grip(pet, facing, m);
  const size = side(m);
  const { left, right, top, bottom } = m.work;
  const destination = {
    x: Math.min(right - size / 2, Math.max(left + size / 2, pet.x + cursor.x - at.x)),
    y: Math.min(bottom, Math.max(top + size, pet.y + cursor.y - at.y)),
  };
  return { m, cursor, facing, at, destination };
}

export function start(world: World, pet: Pet, random: () => number, cursor = world.cursor, afterApproach = false) {
  const spot = cursorOnScreen(world, pet, cursor);
  if (!spot) return null;
  const { m, facing, at, destination, cursor: mouse } = spot;
  // У самой верхней кромки Пенни тянется по вертикали, не выводя спрайт за пределы монитора.
  const nearest = grip(destination, facing, m);
  const edgeReach = afterApproach ? Math.hypot(mouse.x - nearest.x, mouse.y - nearest.y) + side(m) / SIZE : 0;
  const radius = Math.round(Math.max(reach(m), edgeReach));
  if (Math.hypot(mouse.x - at.x, mouse.y - at.y) > radius) return null;
  return { run: { monitor: monitorKey(m), target: target(m, pet, random) }, at, facing, reach: radius };
}

/** Пока курсор свободен, Пенни бежит к нему в пределах рабочей области. */
export function approach(world: World, pet: Pet, dt: number, cursor = world.cursor) {
  const spot = cursorOnScreen(world, pet, cursor);
  if (!spot) return null;
  const { m, facing, destination: { x, y } } = spot;
  const travel = APPROACH_SPEED * m.scale * Math.min(Math.max(0, dt), MAX_DT_MS) / 1000;
  const distance = Math.hypot(x - pet.x, y - pet.y);
  const fraction = distance <= travel ? 1 : travel / distance;
  return {
    monitor: monitorKey(m),
    pet: {
      ...pet, x: pet.x + (x - pet.x) * fraction, y: pet.y + (y - pet.y) * fraction,
      facing, move: 'walk' as const, goal: null, on: null, hwnd: null, dx: 0,
    },
  };
}

export function step(run: Run, world: World, pet: Pet, dt: number, random: () => number) {
  const m = monitorOf(world, pet);
  if (!m || monitorKey(m) !== run.monitor) return null;
  const destination = run.target;
  // A changed work area (for example, a moved taskbar) ends the run.
  if (!fits(pet, m) || !fits(destination, m)) return null;
  const dx = destination.x - pet.x;
  const dy = destination.y - pet.y;
  const distance = Math.hypot(dx, dy);
  const travel = 360 * m.scale * Math.min(Math.max(0, dt), MAX_DT_MS) / 1000;
  const next = distance <= travel ? destination : {
    x: pet.x + dx * travel / distance,
    y: pet.y + dy * travel / distance,
  };
  const facing: Facing = dx === 0 ? pet.facing : dx < 0 ? -1 : 1;
  return {
    run: distance <= travel ? { ...run, target: target(m, next, random) } : run,
    pet: { ...pet, ...next, facing },
    at: grip(next, facing, m),
  };
}
