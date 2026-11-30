import { expect, it } from 'vitest';
import { approach, duration, gap, grip, start, step } from './pennyCursor';
import { inRect, side, spawn, type Monitor, type World } from './roam';

const screen: Monitor = {
  primary: true,
  scale: 1.5,
  rect: { left: -1600, top: -300, right: 0, bottom: 600 },
  work: { left: -1600, top: -300, right: 0, bottom: 555 },
};
const other: Monitor = {
  primary: false,
  scale: 1,
  rect: { left: 0, top: 0, right: 1920, bottom: 1080 },
  work: { left: 0, top: 0, right: 1920, bottom: 1040 },
};
const world: World = { monitors: [screen, other], ledges: [] };
const pet = spawn(world);

it('grabs a nearby cursor on the same screen with the paw anchor mirrored at 150% DPI', () => {
  const right = grip(pet, 1, screen);
  const left = grip(pet, -1, screen);
  expect(right.x - pet.x).toBe(81);
  expect(pet.x - left.x).toBe(81);
  expect(pet.y - right.y).toBe(39);
  expect(start({ ...world, cursor: left }, pet, () => 0)).toMatchObject({ at: left, facing: -1 });
  expect(start({ ...world, cursor: { x: 2, y: right.y } }, pet, () => 0)).toBeNull();
  expect(start({ ...world, cursor: { x: -900, y: right.y } }, pet, () => 0)).toBeNull();
});

it('keeps the entire sprite and cursor inside the starting monitor across changes of direction', () => {
  const cursor = grip(pet, 1, screen);
  const random = () => 1;
  let route = start({ ...world, cursor }, pet, random)!.run;
  let current = pet;
  const traveled = new Set<string>();
  for (let i = 0; i < 250; i++) {
    const next = step(route, world, current, 40, random)!;
    current = next.pet;
    route = next.run;
    const size = side(screen);
    expect(current.x - size / 2).toBeGreaterThanOrEqual(screen.work.left);
    expect(current.x + size / 2).toBeLessThanOrEqual(screen.work.right);
    expect(current.y - size).toBeGreaterThanOrEqual(screen.work.top);
    expect(current.y).toBeLessThanOrEqual(screen.work.bottom);
    expect(inRect(screen.work, next.at.x, next.at.y)).toBe(true);
    traveled.add(`${current.x},${current.y}`);
  }
  expect(traveled.size).toBeGreaterThan(10);
  expect(step(route, { ...world, monitors: [other] }, current, 40, random)).toBeNull();
});

it('limits a run to 5–10 seconds and spaces out spontaneous pranks', () => {
  expect([duration(0), duration(1)]).toEqual([5000, 10000]);
  expect([gap(0), gap(1)]).toEqual([35 * 60_000, 65 * 60_000]);
});

it('runs toward a far cursor and changes direction with a new sample', () => {
  const left = { x: -1400, y: 20 };
  const moved = approach(world, pet, 40, left)!.pet;
  expect(moved).toMatchObject({ move: 'walk', facing: -1, on: null });
  expect(moved.x).toBeLessThan(pet.x);
  expect(moved.y).toBeLessThan(pet.y);
  expect(Math.hypot(moved.x - pet.x, moved.y - pet.y)).toBeLessThan(side(screen) / 4);

  const right = { x: -5, y: 300 };
  const turned = approach(world, moved, 40, right)!.pet;
  expect(turned).toMatchObject({ facing: 1 });
  expect(turned.x).toBeGreaterThan(moved.x);
  expect(approach(world, turned, 40, { x: 10, y: 300 })).toBeNull();
});

it('can finish a pursuit at a screen corner without moving any of the sprite outside the working area', () => {
  const cursor = { x: screen.work.left + 1, y: screen.work.top + 1 };
  const random = () => 0;
  let current = pet;
  expect(start(world, current, random, cursor, true)).toBeNull();
  for (let i = 0; i < 100; i++) {
    if (start(world, current, random, cursor, true)) break;
    current = approach(world, current, 40, cursor)!.pet;
  }
  const size = side(screen);
  expect(current.x - size / 2).toBeGreaterThanOrEqual(screen.work.left);
  expect(current.y - size).toBeGreaterThanOrEqual(screen.work.top);
  expect(start(world, current, random, cursor, true)).not.toBeNull();
});
