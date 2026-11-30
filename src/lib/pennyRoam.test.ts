import { describe, expect, it } from 'vitest';
import { edgeWorld, followEdge, startEdgeRun, startWindowRun, stepEdgeRun, stepWindowRun, turnFrame } from './pennyRoam';
import { RUN, goTo, restore, side, spawn, step, type Monitor, type World } from './roam';
import { SIZE, compose } from './sprite';

const screen: Monitor = {
  rect: { left: -1000, top: -600, right: 0, bottom: 0 },
  work: { left: -1000, top: -600, right: 0, bottom: -30 },
  scale: 1.25,
  primary: true,
};
const world: World = { monitors: [screen], ledges: [] };

describe('Penny at the screen edges', () => {
  it('restores an old position on a window to the floor without starting a fall', () => {
    const window = { hwnd: 1, y: -250, left: -800, right: -200, frame: screen.work };
    const w = edgeWorld({ ...world, ledges: [window], strips: [window] });
    const pet = restore(w, { x: -600, y: window.y, exit: 0 }, false);
    expect(pet).toMatchObject({ x: -600, y: screen.work.bottom, on: 'floor:0', move: 'still' });
  });

  it.each([[1, [0, 3, 2, 1, 0]], [-1, [0, 1, 2, 3, 0]]] as const)(
    'runs a full circuit in direction %s without leaving the work area', (direction, turns) => {
      let run = startEdgeRun(world, spawn(world), direction)!;
      const visited: number[] = [];
      const span = side(screen);
      for (let i = 0; i < 100; i++) {
        const next = stepEdgeRun(run, world, 200, false)!;
        if (visited.at(-1) !== next.turn) visited.push(next.turn);
        expect(next.x - span / 2).toBeGreaterThanOrEqual(screen.work.left);
        expect(next.x + span / 2).toBeLessThanOrEqual(screen.work.right);
        expect(next.bottom - span).toBeGreaterThanOrEqual(screen.work.top);
        expect(next.bottom).toBeLessThanOrEqual(screen.work.bottom);
        if (next.finished) {
          expect(next.bottom).toBe(screen.work.bottom);
          break;
        }
        run = next.run;
      }
      expect(visited).toEqual(turns);
    },
  );

  it('turns back towards the floor and keeps returning if the interruption ends', () => {
    let run = startEdgeRun(world, spawn(world), 1)!;
    while (true) {
      const next = stepEdgeRun(run, world, 200, false)!;
      run = next.run;
      if (next.turn === 3) break;
      expect(next.finished).toBe(false);
    }
    const next = stepEdgeRun(run, world, 1, true)!;
    expect(next.run.direction).toBe(-1);
    const floor = stepEdgeRun(next.run, world, 200, false)!;
    expect(floor.finished).toBe(true);
    expect(floor.turn).toBe(0);
    expect(floor.bottom).toBe(screen.work.bottom);
    expect(stepEdgeRun(next.run, { ...world, monitors: [] }, 200, false)).toBeNull();
  });

  it('puts the same pixels on each edge, including the hit area at the ceiling', () => {
    const sprite = compose([['P'], 11, SIZE - 1]);
    expect(turnFrame(sprite, 3)[SIZE - 1 - 11][SIZE - 1]).toBe('P');
    expect(turnFrame(sprite, 2)[0][SIZE - 1 - 11]).toBe('P');
    expect(turnFrame(sprite, 1)[11][0]).toBe('P');
  });

  it('follows a treat up the wall, across the ceiling and down to the floor when released', () => {
    let run = startEdgeRun(world, spawn(world), 1)!;
    const aim = { x: -350, y: screen.work.top + 5 };
    const visited = new Set<number>();
    let remaining = 100;
    while (remaining-- > 0) {
      const next = followEdge(run, world, aim, 100)!;
      visited.add(next.turn);
      run = next.run;
      if (next.finished) {
        expect(next.turn).toBe(2);
        expect(next.x).toBeCloseTo(aim.x, 0);
        expect(next.bottom - side(screen)).toBe(screen.work.top);
        break;
      }
    }
    expect(remaining).toBeGreaterThan(0);
    expect([...visited]).toEqual([0, 3, 2]);
    for (let i = 0; i < 100; i++) {
      const next = stepEdgeRun(run, world, 100, false)!;
      if (next.finished) {
        expect(next.turn).toBe(0);
        expect(next.bottom).toBe(screen.work.bottom);
        return;
      }
      run = next.run;
    }
    throw new Error('Penny did not come back down');
  });

  it('crosses uneven work areas without entering a jump or fall', () => {
    const other: Monitor = {
      rect: { left: 0, top: -600, right: 1000, bottom: -50 },
      work: { left: 0, top: -600, right: 1000, bottom: -80 },
      scale: 1,
      primary: false,
    };
    const wide = { ...world, monitors: [screen, other] };
    let pet = goTo(spawn(wide), wide, { surface: 'floor:1', x: 180 });
    for (let i = 0; i < 30; i++) {
      [pet] = step(pet, wide, 200, RUN, true);
      expect(['still', 'walk']).toContain(pet.move);
    }
    expect(pet).toMatchObject({ x: 180, y: -80, on: 'floor:1', move: 'still' });
  });
});

describe('Penny on window frames', () => {
  const frame = { left: -810, top: -410, right: -250, bottom: -160 };
  const ledge = { hwnd: 7, y: frame.top, left: frame.left, right: frame.right, frame };
  const w: World = { ...world, ledges: [ledge] };

  it.each([[-920, 3], [-100, 1]] as const)(
    'jumps to the lower corner from x=%s, climbs vertically and turns onto the top', (x, turn) => {
      const pet = restore(w, { x, y: screen.work.bottom, exit: 0 }, false);
      let run = startWindowRun(w, pet)!;
      const steps = [];
      for (let i = 0; i < 120; i++) {
        const next = stepWindowRun(run, w, 40, null)!;
        steps.push(next);
        run = next.run;
        if (next.finished) break;
      }
      const firstGrip = steps.findIndex((next) => next.turn === turn);
      expect(firstGrip).toBeGreaterThan(0);
      expect(steps[firstGrip - 1].move).toBe('jump');
      expect(steps[firstGrip].bottom).toBe(frame.bottom);
      const side = steps.filter((next) => next.turn === turn);
      expect(side.length).toBeGreaterThan(3);
      expect(side.every((next) => next.x === side[0].x && next.facing === (turn === 3 ? 1 : -1))).toBe(true);
      expect(side.at(-1)!.bottom).toBeLessThan(side[0].bottom);
      expect(steps.at(-1)).toMatchObject({ turn: 0, bottom: frame.top, x: run.track.goal.x, finished: true });
    },
  );

  it('leaves the monitor ceiling, follows a treat up the side and then across the top', () => {
    const ceiling = { ...spawn(w), x: -875, y: screen.work.top + side(screen), on: null };
    let treat = { x: frame.left, y: -275 };
    let run = startWindowRun(w, ceiling, treat)!;
    expect(run.phase).toBe('jump');
    for (let i = 0; i < 120; i++) {
      const next = stepWindowRun(run, w, 40, treat)!;
      run = next.run;
      if (next.move !== 'still') continue;
      expect(next).toMatchObject({ x: frame.left - side(screen) / 2, bottom: treat.y + side(screen) / 2, turn: 3 });
      break;
    }
    expect(run.distance).toBeCloseTo(frame.bottom - side(screen) / 2 - treat.y);
    treat = { x: -545, y: frame.top };
    let last = stepWindowRun(run, w, 40, treat)!;
    for (let i = 0; i < 120 && last.move !== 'still'; i++) last = stepWindowRun(last.run, w, 40, treat)!;
    expect(last).toMatchObject({ x: treat.x, bottom: frame.top, turn: 0, move: 'still' });
    expect(stepWindowRun(last.run, w, 40, null)).toMatchObject({ x: treat.x, bottom: frame.top, finished: true });
  });

  it('chooses a closer window on the cursor route and leaves the outer screen edge available', () => {
    const near = { left: -840, top: -390, right: -545, bottom: -170 };
    const far = { left: -435, top: -390, right: -138, bottom: -170 };
    const two = { ...world, ledges: [
      { hwnd: 1, y: near.top, left: near.left, right: near.right, frame: near },
      { hwnd: 2, y: far.top, left: far.left, right: far.right, frame: far },
    ], active: 1 };
    const pet = restore(two, { x: -850, y: screen.work.bottom, exit: 0 }, false);
    const moved = { x: -380, y: -320 };
    expect(startWindowRun(two, pet, moved)?.track.ledge.hwnd).toBe(2);
    expect(startWindowRun(two, pet, { x: -998, y: -330 })).toBeNull();

    const atFirst = restore(two, { x: -685, y: near.top, exit: 0 }, false);
    let run = startWindowRun(two, atFirst, { x: atFirst.x, y: atFirst.y })!;
    expect(run.phase).toBe('edge');
    expect(run.track.ledge.hwnd).toBe(1);
    for (let i = 0; i < 80; i++) {
      const next = stepWindowRun(run, two, 40, moved)!;
      run = next.run;
      if (next.finished) {
        const perched = restore(two, { x: next.x, y: next.bottom, exit: 0 }, false);
        expect(perched.hwnd).toBe(1);
        expect(startWindowRun(two, perched, moved)?.track.ledge.hwnd).toBe(2);
        return;
      }
    }
    throw new Error('Penny did not switch windows');
  });

  it('runs straight up if the window reaches the taskbar, and detaches if it closes', () => {
    const bottomFrame = { ...frame, bottom: screen.work.bottom };
    const live = { ...world, ledges: [{ ...ledge, frame: bottomFrame }] };
    const pet = restore(live, { x: frame.left - side(screen) / 2, y: screen.work.bottom, exit: 0 }, false);
    const run = startWindowRun(live, pet)!;
    expect(run.phase).toBe('edge');
    const next = stepWindowRun(run, live, 40, null)!;
    expect(next).toMatchObject({ turn: 3, move: 'walk' });
    expect(next.bottom).toBeLessThan(screen.work.bottom);
    expect(stepWindowRun(next.run, world, 40, null)).toBeNull();
  });
});
