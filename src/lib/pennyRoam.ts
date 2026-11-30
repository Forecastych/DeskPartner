import { EDGE_GAP, MAX_DT_MS, RUN, arcY, inRect, jumpMs, monitorOf, side, surfaces, type Dot, type Ledge, type Monitor, type Pet, type Rect, type World } from './roam';
import { SIZE, type Frame } from './sprite';

type Turn = 0 | 1 | 2 | 3;

export interface EdgeRun {
  monitor: string;
  distance: number;
  direction: 1 | -1;
  returning?: true;
  following?: true;
}

export function edgeWorld(world: World): World {
  return { ...world, ledges: [], strips: [] };
}

type Direction = 1 | -1;

interface WindowTrack {
  ledge: Ledge;
  monitor: Monitor;
  surface: string;
  across: Direction;
  x: number;
  top: number;
  bottom: number;
  half: number;
  height: number;
  length: number;
  goal: { surface: string; x: number; y: number };
}

export interface WindowRun {
  track: WindowTrack;
  phase: 'approach' | 'jump' | 'edge';
  from: Dot;
  x: number;
  elapsed: number;
  distance: number;
  direction: Direction;
  following: boolean;
  initialTreat: Dot | null;
}

interface WindowStep {
  run: WindowRun;
  x: number;
  bottom: number;
  turn: Turn;
  facing: Direction;
  move: 'walk' | 'jump' | 'still';
  finished: boolean;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const windowGap = (frame: Rect, p: Dot) =>
  Math.hypot(p.x - clamp(p.x, frame.left, frame.right), p.y - clamp(p.y, frame.top, frame.bottom));

function nearWindow(monitor: Monitor, frame: Rect, dot: Dot) {
  const { work } = monitor;
  if (!inRect(monitor.rect, dot.x, dot.y)) return false;
  const screenGap = Math.min(...[
    dot.x - work.left, work.right - dot.x, dot.y - work.top, work.bottom - dot.y,
  ].map(Math.abs));
  return windowGap(frame, dot) <= screenGap;
}

function openSide(world: World, ledge: Ledge, across: Direction) {
  const { frame } = ledge;
  const x = across === 1 ? frame.left - 1 : frame.right;
  const first = world.ledges.findIndex((l) => l.hwnd === ledge.hwnd);
  return !world.ledges.slice(0, first).some(({ frame: front }) =>
    front.left <= x && x < front.right && front.top < frame.bottom && frame.top < front.bottom);
}

/** На боковую рамку можно попасть только к тому углу, где видна и верхняя кромка. */
function windowTracks(world: World, monitor: Monitor): WindowTrack[] {
  const half = side(monitor) / 2;
  const margin = half + EDGE_GAP;
  const { work } = monitor;
  const tracks: WindowTrack[] = [];
  for (const surface of surfaces(world)) {
    if (surface.kind !== 'ledge' || surface.strip || world.monitors[surface.monitor] !== monitor) continue;
    if (surface.right - surface.left < 2 * margin) continue;
    const ledge = world.ledges.find((l) => l.hwnd === surface.hwnd && l.y === surface.y &&
      l.left <= surface.left && l.right >= surface.right);
    if (!ledge) continue;
    const { frame } = ledge;
    const top = frame.top - half;
    const bottom = Math.min(frame.bottom, work.bottom) - half;
    const height = bottom - top;
    if (height < half) continue;

    for (const across of [1, -1] as const) {
      const corner = across === 1 ? frame.left : frame.right;
      if (corner !== (across === 1 ? surface.left : surface.right)) continue;
      const x = corner - across * half;
      if (x - half < work.left || x + half > work.right || !openSide(world, ledge, across)) continue;
      const end = across === 1 ? surface.right - margin : surface.left + margin;
      const goal = { surface: surface.id, x: end, y: surface.y };
      tracks.push({ ledge, monitor, surface: surface.id, across, x, top, bottom, half,
        height, length: height + Math.abs(end - x), goal });
    }
  }
  return tracks;
}

function aimOnWindow(track: WindowTrack, dot: Dot) {
  const sideY = clamp(dot.y, track.top + track.half, track.bottom);
  const corner = track.x + track.across * track.half;
  const alongTop = clamp((dot.x - track.x) * track.across, track.half, track.length - track.height);
  const topX = track.x + track.across * alongTop;
  const sideGap = Math.hypot(dot.x - corner, dot.y - sideY);
  const topGap = Math.hypot(dot.x - topX, dot.y - track.ledge.y);
  return sideGap < topGap
    ? { distance: track.bottom - sideY, gap: sideGap }
    : { distance: track.height + alongTop, gap: topGap };
}

function distanceOnTop(track: WindowTrack, pet: Pet): number | null {
  if (pet.on !== track.surface) return null;
  const distance = track.height + (pet.x - track.x) * track.across;
  return distance >= track.height && distance <= track.length ? distance : null;
}

export function startWindowRun(world: World, pet: Pet, treat: Dot | null = null): WindowRun | null {
  const monitor = monitorOf(world, pet);
  if (!monitor) return null;
  const from = { x: pet.x, y: pet.y - side(monitor) / 2 };
  let best: WindowTrack | null = null;
  let bestCost = Infinity;
  for (const candidate of windowTracks(world, monitor)) {
    if (treat && !nearWindow(monitor, candidate.ledge.frame, treat)) continue;
    const aim = treat ? aimOnWindow(candidate, treat) : { distance: candidate.length, gap: 0 };
    const onTop = distanceOnTop(candidate, pet);
    const travel = onTop === null
      ? Math.hypot(from.x - candidate.x, from.y - candidate.bottom) + aim.distance
      : Math.abs(onTop - aim.distance);
    // Стоимость включает путь до окна и по нему, а также расстояние от рамки до вкусняшки.
    const cost = travel + 3 * aim.gap;
    if (cost < bestCost) {
      best = candidate;
      bestCost = cost;
    }
  }
  if (!best) return null;

  const onTop = distanceOnTop(best, pet);
  const onFloor = pet.on?.startsWith('floor:') && pet.y === monitor.work.bottom;
  const approach = onFloor && pet.x !== best.x;
  const attached = onTop !== null || from.x === best.x && from.y === best.bottom;
  return {
    track: best, phase: attached ? 'edge' : approach ? 'approach' : 'jump',
    from: approach ? { ...from, x: best.x } : from, x: pet.x, elapsed: 0,
    distance: onTop ?? 0, direction: 1, following: treat !== null, initialTreat: treat,
  };
}

function trackStillOpen(track: WindowTrack, world: World): boolean {
  const { ledge } = track;
  return world.ledges.some((l) =>
    l.hwnd === ledge.hwnd && l.left === ledge.left && l.right === ledge.right && l.y === ledge.y &&
    l.frame.left === ledge.frame.left && l.frame.right === ledge.frame.right && l.frame.bottom === ledge.frame.bottom) &&
    openSide(world, ledge, track.across);
}

function approachTo(x: number, destination: number, stride: number) {
  const delta = destination - x;
  return Math.abs(delta) <= stride ? destination : x + Math.sign(delta) * stride;
}

export function stepWindowRun(run: WindowRun, world: World, dt: number, treat: Dot | null): WindowStep | null {
  const { track } = run;
  const monitor = world.monitors.find((m) => key(m) === key(track.monitor));
  if (!monitor || !trackStillOpen(track, world)) return null;
  const { x, top, bottom, half, height, length, across } = track;
  const stepMs = Math.min(Math.max(dt, 0), MAX_DT_MS) || 0;
  const stride = 2 * RUN * monitor.scale * stepMs / 1000;
  const initialTreat = run.initialTreat ?? treat;
  const movedTreat = treat && initialTreat && Math.hypot(treat.x - initialTreat.x, treat.y - initialTreat.y) > half;
  const gap = treat ? windowGap(track.ledge.frame, treat) : 0;
  const nearerWindow = treat && movedTreat && gap > half && windowTracks(world, monitor).some((other) =>
    other.ledge.hwnd !== track.ledge.hwnd && windowGap(other.ledge.frame, treat) + half < gap);
  const toward = treat && nearWindow(monitor, track.ledge.frame, treat) && !nearerWindow ? treat : null;
  const following = run.following || toward !== null;
  const turn: Turn = across === 1 ? 3 : 1;

  if (run.phase === 'approach') {
    const nextX = approachTo(run.x, x, stride);
    const phase = nextX !== x ? 'approach' : run.from.y === bottom ? 'edge' : 'jump';
    const next: WindowRun = { ...run, x: nextX, phase, following, initialTreat };
    const facing = nextX === x ? across : x > nextX ? 1 : -1;
    return { run: next, x: nextX, bottom: run.from.y + half, turn: phase === 'edge' ? turn : 0,
      facing, move: 'walk', finished: false };
  }

  if (run.phase === 'jump') {
    const { from } = run;
    const duration = jumpMs(Math.hypot(x - from.x, bottom - from.y) / monitor.scale);
    const elapsed = Math.min(run.elapsed + stepMs, duration);
    const u = elapsed / duration;
    const phase = u === 1 ? 'edge' : 'jump';
    const lift = Math.min(half, Math.max(1, Math.min(from.y, bottom) - monitor.work.top - half));
    const next: WindowRun = { ...run, elapsed, phase, following, initialTreat };
    return { run: next, x: from.x + (x - from.x) * u, bottom: arcY(from.y, bottom, lift, u) + half,
      turn: phase === 'edge' ? turn : 0, facing: phase === 'edge' || x === from.x ? across : x > from.x ? 1 : -1,
      move: phase === 'edge' ? 'walk' : 'jump', finished: false };
  }

  // Отпустили Ctrl — встать сверху на опору, чтобы дальше можно было жить на окне.
  const parking = Math.min(length, height + 2 * half + EDGE_GAP);
  const target = toward ? aimOnWindow(track, toward).distance : following ? Math.max(run.distance, parking) : length;
  const distance = approachTo(run.distance, target, stride);
  const direction = distance === run.distance ? run.direction : distance > run.distance ? 1 : -1;
  const onTop = distance >= height;
  const next: WindowRun = { ...run, distance, direction, following, initialTreat };
  return {
    run: next, x: x + across * Math.max(0, distance - height), bottom: Math.max(top, bottom - distance) + half,
    turn: onTop ? 0 : turn, facing: across === direction ? 1 : -1,
    move: distance === target ? 'still' : 'walk', finished: !toward && distance === target,
  };
}

function track(m: Monitor) {
  const half = side(m) / 2;
  const left = m.work.left + half, right = m.work.right - half;
  const bottom = m.work.bottom - half, top = m.work.top + half;
  const w = right - left, h = bottom - top;
  return { left, right, bottom, top, w, h, length: 2 * (w + h), half };
}

// Keep the route on the same monitor when the OS changes the order of the monitors.
const key = (m: Monitor) => JSON.stringify([m.rect, m.work, side(m)]);
function wrap(distance: number, length: number): number {
  const offset = distance % length;
  return offset < 0 ? offset + length : offset;
}

export function startEdgeRun(world: World, pet: Pet, direction: 1 | -1): EdgeRun | null {
  const m = world.monitors.find((m) => inRect(m.work, pet.x, pet.y - 1));
  if (!m || pet.y !== m.work.bottom) return null;
  const t = track(m);
  if (t.w <= 0 || t.h <= 0 || pet.x < t.left || pet.x > t.right) return null;
  return { monitor: key(m), distance: pet.x - t.left, direction };
}

export function stepEdgeRun(run: EdgeRun, world: World, dt: number, returnToFloor: boolean) {
  const monitor = world.monitors.findIndex((m) => key(m) === run.monitor);
  if (monitor < 0) return null;
  const m = world.monitors[monitor];
  const t = track(m);
  const { w, h, length } = t;
  const { distance } = run;
  let end = run.direction === 1 ? length : w - length;
  const returning = run.returning || run.following || returnToFloor;
  if (returning) {
    const offset = wrap(distance, length);
    if (offset <= w) end = distance;
    else {
      // From a wall or the ceiling, take the shorter way down, keeping the pending goal.
      const floor = offset - w < length - offset ? w : length;
      end = floor + (distance - offset);
    }
  }
  return advance({ ...run, following: undefined, returning: returning ? true : undefined }, t, monitor, end, m.scale, dt);
}

/** Follow the projection of the treat onto the nearest edge of its monitor. */
export function followEdge(run: EdgeRun, world: World, dot: Dot, dt: number) {
  const monitor = world.monitors.findIndex((m) => inRect(m.rect, dot.x, dot.y));
  if (monitor < 0) return null;
  const m = world.monitors[monitor];
  if (key(m) !== run.monitor) return null;
  const t = track(m);
  const x = Math.min(t.right, Math.max(t.left, dot.x));
  const y = Math.min(t.bottom, Math.max(t.top, dot.y));
  const gaps = [m.work.bottom - dot.y, m.work.right - dot.x, dot.y - m.work.top, dot.x - m.work.left].map(Math.abs);
  const offsets = [x - t.left, t.w + t.bottom - y, t.w + t.h + t.right - x, 2 * t.w + t.h + y - t.top];
  const aim = offsets[gaps.indexOf(Math.min(...gaps))];
  const distance = wrap(run.distance, t.length);
  const half = t.length / 2;
  const delta = wrap(aim - distance + half, t.length) - half;
  const end = Math.abs(delta) < 8 * m.scale ? distance : distance + delta;
  const next = advance({ ...run, distance, following: true, returning: undefined }, t, monitor, end, m.scale, dt);
  return { ...next, run: { ...next.run, distance: wrap(next.run.distance, t.length) } };
}

function advance(run: EdgeRun, t: ReturnType<typeof track>, monitor: number, end: number, scale: number, dt: number) {
  const { w, h, length } = t;
  const stride = 2 * RUN * scale * (Math.min(Math.max(dt, 0), MAX_DT_MS) || 0) / 1000;
  const delta = end - run.distance;
  const direction = delta === 0 ? run.direction : delta > 0 ? 1 : -1;
  const distance = Math.abs(delta) <= stride ? end : run.distance + direction * stride;
  const finished = distance === end;
  const at = wrap(distance, length);
  const point: [x: number, y: number, turn: Turn] = at <= w ? [t.left + at, t.bottom, 0]
    : at < w + h ? [t.right, t.bottom - (at - w), 3]
    : at <= 2 * w + h ? [t.right - (at - w - h), t.top, 2]
    : [t.left, t.top + (at - 2 * w - h), 1];
  return {
    run: { ...run, distance, direction }, finished, monitor,
    x: point[0], bottom: point[1] + t.half, turn: point[2],
  };
}

/** Rotate the pixels themselves so the hit mask follows the paws around the corners. */
export function turnFrame(frame: Frame, turn: Turn): Frame {
  if (turn === 0) return frame;
  if (turn === 2) return [...frame].reverse().map((row) => [...row].reverse().join(''));
  return Array.from({ length: SIZE }, (_, y) => turn === 1
    ? frame.map((row) => row[y]).reverse().join('')
    : frame.map((row) => row[SIZE - 1 - y]).join(''));
}
