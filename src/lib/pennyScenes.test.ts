import { describe, expect, it } from 'vitest';
import { edgeTarget, home, playAt, readDecor, readStash, stashTarget } from './pennyScenes';
import { spawn, type World } from './roam';

const rect = { left: 0, top: 0, right: 1200, bottom: 900 };
const work = { ...rect, bottom: 860 };
const world: World = { monitors: [{ rect, work, scale: 1, primary: true }], ledges: [] };

describe('Penny scenes', () => {
  it('keeps the drinking spot to the left of the bottle', () => {
    const room = home(world)!;
    expect(room.drink?.surface).toBe(room.bottle.surface);
    expect(room.bottle.x - room.drink!.x).toBe(84);
    expect(room.bottle.y).toBe(work.bottom);
    expect(room.hammock.x).not.toBe(room.house.x);
    expect(room.hammock.y).toBe(work.bottom);
  });

  it('uses the active window edge and leaves clearance from its buttons', () => {
    const frame = { left: 240, top: 220, right: 900, bottom: 800 };
    const active: World = {
      ...world,
      active: 7,
      ledges: [{ hwnd: 7, left: frame.left, right: frame.right, y: frame.top, frame }],
    };
    const room = home(active, readDecor('{"hammock":{"x":490,"y":199},"bottle":{"x":80,"y":700}}'))!;
    expect(room.hammock).toMatchObject({ x: 490, y: frame.top, hwnd: 7 });
    expect(room.house.y).toBe(work.bottom);
    expect(room.drink?.facing).toBe(-1);
    expect(room.drink!.x - room.bottle.x).toBe(84);
    expect(home(world, { hammock: room.hammock })?.hammock.y).toBe(work.bottom);
    const mark = edgeTarget(active, spawn(active), 0.36, true)!;
    expect(mark.y).toBe(frame.top);
    expect(mark.x).toBeGreaterThan(frame.left);
    expect(mark.x).toBeLessThan(frame.right);
    expect(stashTarget(active, spawn(active))?.y).toBe(work.bottom);
  });

  it('keeps manual play and saved rewards independent', () => {
    expect(playAt(7, 'manual', 0)).toBe(Infinity);
    expect(playAt(7, 'rare', 0)).toBeGreaterThan(playAt(7, 'sometimes', 0));
    expect(readStash('{"treats":2,"trinkets":-1,"giftGiven":true}')).toEqual({ treats: 2, trinkets: 0, giftGiven: true });
  });
});
