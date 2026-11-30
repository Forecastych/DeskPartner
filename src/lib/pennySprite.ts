import {
  BOWL_AT, CAKE, DUST_BIG, DUST_SMALL, FLY, FLY_ORBIT, HEART, KIBBLE,
  PALETTE, SIZE, STAR, Z_BIG, Z_SMALL, compose, flip, inBed, litterFrame,
  type Anim, type Anims, type Fat, type Frame, type Part,
} from './sprite';
import { PENNY_DISH } from './pennyDish';

// Penny's original sprite artwork by makedev102, adapted with permission.
// https://github.com/makedev102/DeskRat/blob/main/src/lib/sprite.ts
export const PENNY_PALETTE: Record<string, string> = {
  ...PALETTE,
  N: '#77717b',
  F: '#faf7f2',
  L: '#dedbdc',
  D: '#aaa7ad',
  P: '#d797a6',
  J: '#c98d4b',
  K: '#8a5a2b',
};

// Position of the cursor hotspot in every right-facing cursorRun frame.
export const PENNY_CURSOR_GRIP = [29, 25] as const;

export const PENNY_SCRUFF_AT: [number, number] = [16, 5.5];

const PENNY_CAKE = CAKE.map((row) => row.replace(/[cC]/g, (key) => key === 'c' ? 'J' : 'K'));

// The reference spans 33 columns. Shorten only the tip of the tail for our 32-pixel canvas.
const PENNY_REFERENCE: Part = [
  '..........................PP.....',
  '.......................PPPppP....',
  '................NNNNNN.PppNNNN...',
  '..............NNFFFFFFNPppFFFNN..',
  '.............NFFFwwwwFFFPFFNFFFNP',
  '............NFFwwwwwwwwFFFFFFFFFN',
  '...........PwwwwwwFFwwwwFFFFNNNN.',
  '..........pPFwwwwFFFFwwwFFFN.....',
  '.......ppPPPLFwwwLLLLFFFFNN......',
  '.....pPPPP...LFFLFFFFLLFNN.......',
  '...pPP........LLP......NNP.......',
  '..pP..........p.PP.....p.PP......',
  'ppP...........pp.......pp........',
];
const pennyFur = (row: string) => row.replaceAll('w', 'F');
const PENNY_HEAD: Part = PENNY_REFERENCE.slice(0, 10).map((row) => pennyFur(row.slice(22)));
const PENNY_PATCH: Part = ['.DD.', 'DDDD', '.DD.'];
const PENNY_PAW: Part = ['Ppp', '.PP'];
const FAR_PAW: Part = ['LPp', '.LP'];
function pennyFloorTail(baseX: number, baseY: number): [Part, number, number] {
  const tail = Array.from({ length: SIZE - baseY }, () => Array<string>(16).fill('.'));
  for (let y = 6; y < PENNY_REFERENCE.length; y++)
    for (let x = 0; x < 12; x++) {
      const c = PENNY_REFERENCE[y][x];
      if (c !== 'p' && c !== 'P') continue;
      const tx = 1 + Math.round((baseX - 2) * x / 11);
      const ty = Math.round((SIZE - 1 - baseY) * (y - 6) / 6);
      tail[ty][tx] = c;
    }
  return [tail.map((row) => row.join('')), 1, baseY];
}

function pennyHead(shut: boolean): Part {
  const part = PENNY_HEAD.map((row) => [...row]);
  for (const [x, y] of [[5, 3], [6, 3], [6, 4], [7, 4], [8, 4]]) part[y][x] = 'D';
  part[4][5] = shut ? 'L' : 'k';
  part[4][10] = 'p';
  return part.map((row) => row.join(''));
}
function fullerBack(body: Part, fat: Fat): Part {
  return [...body.slice(0, 2), ...Array<string>(fat).fill(body[2]), ...body.slice(2)];
}

function pennyBody(fat: Fat): Part {
  return fullerBack([
    '.....NNNNN.......',
    '...NNFFFFFNN.....',
    '..NFFFFFFFFFNN...',
    '.NFFFFFFFFFFFFN..',
    ...Array<string>(2).fill('NFFFFFFFFFFFFFFFN'),
    '.NLLLLLLLLLLLLN..',
    '..NNN..NNNNNN....',
  ], fat);
}

function pennyStanding(shut: boolean, fat: Fat, lift = 0): Frame {
  const head = pennyHead(shut);
  head[3] = 'F' + head[3].slice(1);
  return compose(
    pennyFloorTail(11, 26),
    ...sideTorso(21, fat),
    [['N', 'F', 'F', 'F', 'F'], 20, 21 - Math.min(0, lift)],
    [['..P.', 'p.PP', 'pp..'], 12, 29],
    [['..P.', 'p.PP', 'pp..'], 21, 29],
    [head, 20, 19 - lift],
  );
}

const PENNY_SIT_REFERENCE: Part = [
  '.....FFFF...',
  '.....FFkFFp.',
  '...ppFFFFF..',
  '....FFFF....',
  '...FFFL.....',
  '..FFFFF.....',
  '..FFFFF.....',
  '.FFFFLF.....',
  '.FFFpLLP....',
  'FFFFLL......',
  'FFFFLL......',
  'FFFFLLF.....',
  'FFFLLLF.....',
  'FFppLLFPP...',
];
const PENNY_SIT_EAR: Part = ['.PP.', 'PppP', 'PppP', '.PP.'];

function pennySitting(shut: boolean, fat: Fat): Frame {
  const g = PENNY_SIT_REFERENCE.map((row) => [...row.padEnd(14, '.')]);
  for (const [x, y] of [[7, 0], [8, 0], [8, 1], [9, 1], [8, 2]]) g[y][x] = 'D';
  g[1][7] = shut ? 'L' : 'k';
  // Fill the haunches without moving the eyes, ears, paws or tail root.
  g.forEach((row) => row.unshift('.', '.', '.'));
  for (let y = 6; y <= 13; y++) {
    const row = g[y];
    const edge = row.indexOf('F');
    const width = y < 8 ? fat : y < 13 ? 1 + fat : 1 + Math.min(fat, 1);
    row.fill('F', edge - width, edge);
  }
  const outline = Array.from({ length: 15 }, () => Array<string>(19).fill('.'));
  g.forEach((row, y) => row.forEach((c, x) => {
    if (!'FLDk'.includes(c)) return;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const tx = x + dx + 1, ty = y + dy + 1;
      if (tx >= 0 && tx < 19 && ty >= 0 && ty < 15) outline[ty][tx] = 'N';
    }
  }));
  return compose(pennyFloorTail(13, 30), [outline.map((row) => row.join('')), 9, 17],
    [g.map((row) => row.join('')), 10, 18], [PENNY_PATCH, 14, 28], [PENNY_SIT_EAR, 15, 16]);
}

// Resting tails stay on the support line and keep their shape between breaths.
const REST_TAIL: Part = [
  '...........PP..',
  '.........PPpP..',
  '.......PPppP...',
  '.p....PPppP....',
  '..ppPPppP......',
  '....PPP........',
];

function restingBody(fat: Fat, breath: boolean): Part {
  const body = pennyBody(fat);
  body[body.length - 1] = '.NNNNNNNNNNNNNN..';
  if (breath) body.splice(0, 1, '......NNN........', '.....NFFFN.......');
  return body;
}

function pennySleeping(breath: boolean, fat: Fat): Frame {
  const body = restingBody(fat, breath);
  return compose(
    [REST_TAIL, 1, 28 - REST_TAIL.length],
    [body, 9, 28 - body.length],
    [PENNY_PATCH, 11, 23],
    [PENNY_PAW, 22, 26],
    [pennyHead(true), 20, 18],
    breath ? [Z_BIG, 26, 6] : [Z_SMALL, 25, 11],
  );
}

type SidePose = 'jump' | 'crouch' | 'skid' | 'bonk' | 'angry' | 'squat';
type Point = [number, number];
const turnDown = (part: Part): Part => Array.from({ length: part[0].length }, (_, x) =>
  part.map((row) => row[x]).reverse().join(''));
function stroke(points: Point[], color: string): Frame {
  const g = compose().map((row) => [...row]);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let n = 0; n <= steps; n++) {
      const t = steps ? n / steps : 0;
      const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
      if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) g[y][x] = color;
    }
  }
  return g.map((row) => row.join(''));
}
function pennyLeg(joint: Point, toe: Point, far = false): [Part, number, number][] {
  return [
    [stroke([joint, [toe[0], toe[1] - 1]], far ? 'N' : 'L'), 0, 0],
    [far ? FAR_PAW : PENNY_PAW, toe[0] - 1, toe[1] - 1],
  ];
}
function pennyExpression(shut: boolean, mouth: boolean, angry = false): Part {
  const head = pennyHead(shut).map((row) => [...row]);
  if (angry) head[3][4] = 'N';
  if (mouth) { head[6][7] = 'P'; head[6][8] = 'p'; }
  return head.map((row) => row.join(''));
}
function pennyMovingBody(fat: Fat): Part {
  const body = PENNY_REFERENCE.slice(2, 10).map((row) => pennyFur(row.slice(11, 26))
    .replace(/[pP]/g, 'F'));
  body[4] = 'F' + body[4].slice(1);
  body[5] = '.' + body[5].slice(1);
  body[6] = '..' + body[6].slice(2);
  body[7] = '...' + body[7].slice(3);
  return fullerBack(body, fat);
}
function sideTorso(y: number, fat: Fat): [Part, number, number][] {
  return [[pennyMovingBody(fat), 9, y - fat], [PENNY_PATCH, 10, y + 3]];
}

function pennyMoving(pose: SidePose, phase: boolean, fat: Fat, shut = false): Frame {
  const low = pose === 'crouch' || pose === 'skid' || pose === 'bonk' || pose === 'squat';
  const airborne = pose === 'jump';
  const dy = low ? 1 : airborne || pose === 'angry' ? -1 : 0;
  const hx = pose === 'bonk' || pose === 'skid' ? 19 : 20;
  const hy = 19 + dy;
  let back: Point = [13, 31], front: Point = [23, 31];
  if (pose === 'jump') { back = [11, phase ? 29 : 30]; front = [26, phase ? 30 : 29]; }
  if (pose === 'crouch') back = [phase ? 12 : 13, 31];
  if (pose === 'skid') front = [26, 31];
  if (pose === 'angry') front = [25, phase ? 28 : 29];
  const tailY = 26 + dy;
  const tipY = pose === 'squat' ? 24 : airborne ? 28 + Number(phase) : 31;
  return compose(
    [stroke([[11, tailY], [9, tailY + 1], [6, Math.min(30, tailY + 2)], [3, tipY], [2, tipY]], 'P'), 0, 0],
    [stroke([[10, tailY + 1], [7, Math.min(30, tailY + 2)], [3, tipY], [2, tipY]], 'p'), 0, 0],
    ...sideTorso(21 + dy, fat),
    [['N', 'F', 'F', 'F', 'F'], hx, 21 + dy],
    ...pennyLeg([14, 27 + dy], back), ...pennyLeg([23, 27 + dy], front),
    [pennyExpression(shut || pose === 'bonk', pose === 'angry', pose === 'angry'), hx, hy],
    ...(pose === 'bonk' ? [[STAR, phase ? 25 : 27, 9], [STAR, phase ? 28 : 24, 13]] as [Part, number, number][] : []),
    ...(pose === 'skid' ? [[phase ? DUST_BIG : DUST_SMALL, 26, phase ? 28 : 29]] as [Part, number, number][] : []),
  );
}
const PENNY_FALL_HEAD: Part = [
  '...PP......',
  '..PppPNN...',
  '...PNFFFFN.',
  '..NFFDDFFNN',
  '.NFFFkFFFFp',
  '.NFFFFFFFFN',
  '..NFFFFNpp.',
  '...NFFFFN..',
  '....NNNN...',
];

type FallPose = {
  torsoY: number;
  head: Point;
  paws: [Point, Point, Point, Point];
  tail: [Point, Point];
};

const FALL_POSES: FallPose[] = [
  { torsoY: 19, head: [20, 19], paws: [[12, 28], [21, 29], [10, 31], [27, 31]], tail: [[7, 19], [5, 12]] },
  { torsoY: 18, head: [20, 21], paws: [[15, 27], [25, 31], [11, 28], [29, 29]], tail: [[7, 17], [9, 10]] },
  { torsoY: 19, head: [19, 21], paws: [[12, 30], [25, 29], [15, 28], [26, 31]], tail: [[6, 20], [3, 15]] },
  { torsoY: 20, head: [19, 19], paws: [[11, 28], [21, 31], [12, 30], [28, 30]], tail: [[5, 22], [2, 16]] },
];

function pennyFall({ torsoY, head: [hx, hy], paws, tail: [bend, tip] }: FallPose, fat: Fat): Frame {
  return compose(
    [stroke([[11, torsoY + 5], [8, torsoY + 4], bend, tip], 'P'), 0, 0],
    [stroke([[10, torsoY + 6], [7, torsoY + 4], [bend[0] - 1, bend[1] + 1], tip], 'p'), 0, 0],
    ...pennyLeg([13, torsoY + 6], paws[0], true),
    ...pennyLeg([21, torsoY + 6], paws[1], true),
    ...sideTorso(torsoY, fat),
    [['NFFFFF', '.LFFFF'], hx - 2, hy + 4],
    [PENNY_FALL_HEAD, hx, hy],
    ...pennyLeg([13, torsoY + 6], paws[2]),
    ...pennyLeg([23, hy + 7], paws[3]),
  );
}

function pennyWag(frame: Frame, root: Point, phase: number): Frame {
  const [rx, ry] = root;
  const offset = [0, -2, 0, 2][phase % 4];
  const clean = frame.map((row, y) => [...row].map((c, x) =>
    x < rx && y >= ry - 3 && (c === 'p' || c === 'P') ? '.' : c).join(''));
  const points: Point[] = [root, [rx - 2, ry], [rx - 5, Math.min(31, ry - 1 + offset / 2)], [rx - 8, ry - 2 + offset], [2, ry - 2 + offset]];
  return compose([stroke(points, 'P'), 0, 0], [stroke(points.slice(1), 'p'), 0, 0], [clean, 0, 0]);
}
function pennySeated(phase: boolean, action: 'petted' | 'groggy' | 'smug' | 'lick' | 'pose' | 'crunch' | 'cake' | 'groom' | 'hungry', fat: Fat, index = 0): Frame {
  const shut = ['petted', 'smug', 'lick', 'groom', 'crunch'].includes(action) || (action === 'groggy' && index > 0 && index < 5) || (action === 'hungry' && index === 4);
  let frame = pennySitting(shut, fat);
  if (action === 'petted') frame = pennyWag(frame, [12, 30], index * 2 + 1);
  const extras: [Part, number, number][] = [];
  if (action === 'petted') extras.push([HEART, 13, phase ? 4 : 5]);
  if (action === 'pose') {
    extras.push([['Pp'], 23, 21]);
    if (index === 1) extras.push([STAR, 3, 4], [STAR, 26, 6]);
  }
  if (action === 'groggy' && index === 4) extras.push([['Pp', '.P'], 23, 21]);
  if (action === 'lick') extras.push([['p'], index === 0 ? 24 : 23, index === 2 ? 20 : 21]);
  if (action === 'crunch') {
    extras.push([stroke([[21, 26], [23, 24]], 'L'), 0, 0], [PENNY_PAW, 23, 23], [['P'], 23, 22],
      [['JK', index === 1 || index === 2 ? '..' : 'KJ'], 24, 22], [['Pp'], 23, 21]);
  }
  if (action === 'groom') {
    const at: Point = index < 3 ? [24, 21 + Number(phase)] : [18, 18 + Number(phase)];
    extras.push([stroke([[21, 26], [22, 24], at], 'L'), 0, 0], [PENNY_PAW, at[0] - 1, at[1]]);
    if (index < 3 && !phase) extras.push([['p'], 24, 21]);
  }
  if (action === 'hungry') {
    if (index === 2) extras.push([stroke([[21, 26], [23, 24]], 'L'), 0, 0], [PENNY_PAW, 22, 23]);
    extras.push([PENNY_DISH, 0, SIZE - PENNY_DISH.length]);
  }
  if (action === 'cake') {
    if (index === 1 || index === 2) extras.push([stroke([[21, 26], [24, 27]], 'L'), 0, 0], [PENNY_PAW, 23, 26 + Number(phase)]);
    extras.push([PENNY_CAKE, 24, 24]);
  }
  return compose([frame, 0, 0], ...extras);
}
function pennyRest(phase: boolean, pose: 'loaf' | 'sideLoaf' | 'faceplant' | 'sidePlant', fat: Fat): Frame {
  const tucked = pose === 'faceplant' || pose === 'sidePlant';
  const body = restingBody(fat, phase && tucked);
  const head = pennyHead(tucked || phase);
  return compose(
    [REST_TAIL, 1, SIZE - REST_TAIL.length], [body, 9, SIZE - body.length], [PENNY_PATCH, 11, 27],
    [PENNY_PAW, 22, 30],
    [pose === 'faceplant' ? turnDown(head) : tucked ? head.slice(0, 8) : head, 20, pose === 'faceplant' ? 21 : tucked ? 24 : pose === 'loaf' ? 21 : 22],
    ...(tucked ? [[phase ? Z_BIG : Z_SMALL, 26, phase ? 10 : 15]] as [Part, number, number][] : []),
  );
}
function pennyEating(phase: boolean, fat: Fat): Frame {
  const body = restingBody(fat, false).map((row) => [...row].reverse().join(''));
  return compose(
    [body, 15, SIZE - body.length], [PENNY_PATCH, 26, 25],
    [stroke([[29, 27], [30, 29], [29, 30], [27, 31], [25, 31]], 'P'), 0, 0],
    [stroke([[30, 29], [28, 30], [25, 31]], 'p'), 0, 0],
    [PENNY_PAW, 23, 30],
    [flip(pennyHead(true).slice(0, 8)), 11, phase ? 22 : 21],
    [KIBBLE, BOWL_AT, SIZE - PENNY_DISH.length - KIBBLE.length], [PENNY_DISH, BOWL_AT, SIZE - PENNY_DISH.length],
  );
}
function pennyCarried(shut: boolean, sway: boolean, fat: Fat): Frame {
  const body = Array.from({ length: 11 }, (_, y) => {
    const half = y < 2 || y > 8 ? 4 : 5 + fat;
    return '.'.repeat(8 - half) + 'N' + (y > 7 ? 'L' : 'F').repeat(half * 2 - 2) + 'N' + '.'.repeat(8 - half);
  });
  const face: Part = [
    '...NNNNNN...', '..NFFFFFFN..', '.NFFFDDFFFN.', 'NFFFDDDDFFFN',
    shut ? 'NFFLFFFFLFFN' : 'NFFkFFFFkFFN', 'NFFFFFFFFFFN', '.NFFFppFFFN.', '..NNFFFFNN..', '....NNNN....',
  ];
  return compose(
    [stroke([[15, 22], [15, 27], [17, 30], [20, 31]], 'P'), 0, 0],
    [stroke([[16, 22], [16, 27], [18, 30], [20, 31]], 'p'), 0, 0],
    [body, 8, 12],
    [PENNY_SIT_EAR, 9, 3], [PENNY_SIT_EAR, 19, 3], [face, 10, 5],
    [PENNY_PAW, 10 - Number(sway), 22], [flip(compose([PENNY_PAW, 10 - Number(sway), 22])), 0, 0],
    [['L', 'P', 'p'], 10, 17], [['L', 'P', 'p'], 21, 17],
    [PENNY_PATCH, 14, 19],
  );
}


// Rotate the same side-view torso to keep the upright pose at the original scale.
const PENNY_UPRIGHT_BODY = turnDown(pennyMovingBody(0)).reverse()
  .map((row) => [...row].reverse().join('')).slice(4);
const PENNY_UPRIGHT_HAUNCH: Part = [
  '..NNFFFFN...',
  '.NFFFFFFFN..',
  '.NFFFFFFFFN.',
  'NFFFFFFFFFN.',
  'NFFFFFFFFFN.',
  'NFFFFFFFFLN.',
  '.NFFFFFFLLN.',
  '..NNLLLLNN..',
];
const UPRIGHT_HEAD_AT: Point = [18, 17];

export const PENNY_DRINK_NOSE = [28, 21] as const;

function pennyUpright(shut: boolean, reach: boolean, fat: Fat): Frame {
  const wrist: Point = [reach ? 25 : 24, reach ? 24 : 25];
  const haunch = PENNY_UPRIGHT_HAUNCH.map((row, y) => {
    const edge = row.indexOf('N');
    const width = y === 0 || y === 7 ? Math.min(fat, 1) : fat;
    return '.'.repeat(fat + edge - width) + 'N' + 'F'.repeat(width) + row.slice(edge + 1);
  });
  return compose(
    [stroke([[2, 31], [5, 31], [10, 30], [15, 29], [16, 28]], 'P'), 0, 0],
    [stroke([[2, 31], [5, 31], [9, 30]], 'p'), 0, 0],
    [haunch, 12 - fat, 22],
    [PENNY_UPRIGHT_BODY, 14, 19],
    [PENNY_PATCH, 16, 26],
    [stroke([[18, 28], [17, 30]], 'L'), 0, 0],
    [stroke([[20, 28], [21, 30]], 'L'), 0, 0],
    [PENNY_PAW, 16, 30], [PENNY_PAW, 20, 30],
    [pennyHead(shut), ...UPRIGHT_HEAD_AT],
    [stroke([[21, 23], [22, 25], wrist], 'L'), 0, 0],
    [PENNY_PAW, wrist[0], wrist[1]],
  );
}

function pennySniff(phase: boolean, shut: boolean, fat: Fat): Frame {
  // Small nose dips while the feet, back and tail stay planted.
  return pennyStanding(shut, fat, phase ? -2 : -1);
}

function pennyDrink(sip: boolean, fat: Fat): Frame {
  return compose(
    [pennyUpright(false, false, fat), 0, 0],
    // The lower lip moves one pixel around a fixed nose. The tube can stay still.
    [[sip ? 'p' : 'L'], 27, 22],
  );
}

type GaitStep = [x: number, lift: number];
const WALK_STEPS: GaitStep[] = [[2, 0], [1, 0], [0, 0], [-1, 0], [-2, 0], [0, 1]];
const RUN_STEPS: GaitStep[] = [[3, 0], [1, 0], [-1, 0], [-3, 0], [-2, 1], [1, 2]];
const GAIT_FRAMES = WALK_STEPS.length;
const WALK_MS = 105;
const RUN_MS = 70;

const gaitHipsY = (index: number, running: boolean) => running && index % 3 !== 1 ? 20 : 21;

function gaitPaw(steps: GaitStep[], index: number, joint: Point, far = false): [Part, number, number][] {
  const [dx, lift] = steps[index % GAIT_FRAMES];
  return pennyLeg(joint, [joint[0] + dx, SIZE - 1 - lift - Number(far && lift > 0)], far);
}

function pennyGait(index: number, running: boolean, fat: Fat, shut = false): Frame {
  const steps = running ? RUN_STEPS : WALK_STEPS;
  const hipsY = gaitHipsY(index, running);
  const legY = hipsY + 6;
  return compose(
    pennyFloorTail(11, 26),
    ...gaitPaw(steps, index + 3, [13, legY], true), ...gaitPaw(steps, index, [22, legY], true),
    ...sideTorso(hipsY, fat),
    ...gaitPaw(steps, index, [14, legY]), ...gaitPaw(steps, index + 3, [23, legY]),
    [pennyHead(shut), 20, hipsY - 2],
  );
}

function pennyStashCarry(index: number, fat: Fat): Frame {
  const frame = pennyGait(index, true, fat);
  const noseY = gaitHipsY(index, true) + 2;
  return compose([frame, 0, 0], [['.K', 'J.'], 30, noseY + 1]);
}

function pennyCursorRun(index: number, fat: Fat): Frame {
  const [gripX, gripY] = PENNY_CURSOR_GRIP;
  const hipsY = gaitHipsY(index, true);
  const legY = hipsY + 6;
  const tailTipY = [26, 25, 24, 25, 26, 27][index];
  return compose(
    [stroke([[11, 26], [8, 27], [5, 27], [2, tailTipY]], 'P'), 0, 0],
    [stroke([[10, 27], [7, 28], [4, 27], [2, tailTipY]], 'p'), 0, 0],
    ...gaitPaw(RUN_STEPS, index + 3, [13, legY], true),
    ...sideTorso(hipsY, fat),
    ...gaitPaw(RUN_STEPS, index, [15, legY]),
    [stroke([[22, 26], [25, 27], [27, 25]], 'N'), 0, 0],
    [FAR_PAW, gripX - 3, gripY],
    [pennyExpression(false, false, true), gripX - 9, gripY - 5],
    [stroke([[23, 27], [26, 28], [gripX - 1, gripY]], 'L'), 0, 0],
    [PENNY_PAW, gripX - 1, gripY - 1],
  );
}

const cycle = (ms: number, count: number, make: (index: number) => Frame): Anim => ({
  ms,
  frames: Array.from({ length: count }, (_, index) => make(index)),
});

function buildAnimations(fat: Fat) {
  const extra = {
    sniff: cycle(180, 4, (i) => pennySniff(i % 2 === 1, i === 3, fat)),
    rear: cycle(300, 4, (i) => pennyUpright(i === 3, i === 1 || i === 2, fat)),
    drink: cycle(230, 4, (i) => pennyDrink(i % 2 === 1, fat)),
    stashCarry: cycle(RUN_MS, GAIT_FRAMES, (i) => pennyStashCarry(i, fat)),
    cursorRun: cycle(RUN_MS, GAIT_FRAMES, (i) => pennyCursorRun(i, fat)),
    nibble: cycle(220, 4, (i) => pennySeated(i % 2 === 1, 'crunch', fat, i)),
  } satisfies Record<string, Anim>;

  const sleep = cycle(1500, 2, (i) => pennySleeping(i === 1, fat));
  const litterFront = litterFrame().slice(27);
  const inLitter = (frame: Frame): Frame => compose([frame, 0, -2], [litterFront, 0, 27]);

  const anims: Anims = {
    stand: cycle(500, 4, (i) => pennyStanding(i === 3, fat)),
    walk: cycle(WALK_MS, GAIT_FRAMES, (i) => pennyGait(i, false, fat)),
    jump: cycle(200, 2, (i) => pennyMoving('jump', i === 1, fat)),
    run: cycle(RUN_MS, GAIT_FRAMES, (i) => pennyGait(i, true, fat)),
    crouch: cycle(220, 2, (i) => pennyMoving('crouch', i === 1, fat)),
    skid: cycle(100, 2, (i) => pennyMoving('skid', i === 1, fat)),
    bonk: cycle(200, 2, (i) => pennyMoving('bonk', i === 1, fat)),
    fall: cycle(90, FALL_POSES.length, (i) => pennyFall(FALL_POSES[i], fat)),
    sit: cycle(600, 5, (i) => pennySitting(i === 4, fat)),
    loaf: cycle(1000, 5, (i) => pennyRest(i === 4, 'loaf', fat)),
    sideLoaf: cycle(1000, 5, (i) => pennyRest(i === 4, 'sideLoaf', fat)),
    sleep,
    bed: { ms: sleep.ms, frames: sleep.frames.map(inBed) },
    stretch: cycle(900, 3, (i) => pennyUpright(i === 2, i < 2, fat)),
    carried: cycle(450, 4, (i) => pennyCarried(i === 3, i === 1, fat)),
    faceplant: cycle(1500, 2, (i) => pennyRest(i === 1, 'faceplant', fat)),
    sidePlant: cycle(1500, 2, (i) => pennyRest(i === 1, 'sidePlant', fat)),
    hungry: cycle(600, 5, (i) => pennySeated(i === 2, 'hungry', fat, i)),
    eat: cycle(300, 4, (i) => pennyEating(i % 2 === 1, fat)),
    groom: cycle(350, 6, (i) => pennySeated(i % 2 === 1, 'groom', fat, i)),
    petted: cycle(400, 2, (i) => pennySeated(i === 1, 'petted', fat, i)),
    groggy: cycle(700, 6, (i) => pennySeated(i % 2 === 1, 'groggy', fat, i)),
    angry: cycle(250, 4, (i) => pennyMoving('angry', i % 2 === 1, fat, i === 3)),
    squat: cycle(500, 3, (i) => pennyMoving('squat', i > 0, fat, i === 2)),
    smug: cycle(600, 4, (i) => pennySeated(i === 3, 'smug', fat, i)),
    potty: cycle(700, 5, (i) => inLitter(pennyMoving('squat', false, fat, i === 4))),
    dig: cycle(200, 4, (i) => compose(
      [inLitter(pennyMoving('crouch', i % 2 === 1, fat)), 0, 0],
      [PENNY_PAW, 24 + i % 2, 25],
      ...(i >= 2 ? [[i === 2 ? ['v.V', '.v.'] : ['.V.', 'v.v'], 27, 22]] satisfies [Part, number, number][] : []),
    )),
    strut: cycle(WALK_MS, GAIT_FRAMES, (i) => pennyWag(pennyGait(i, false, fat, true), [10, 26], i)),
    lick: cycle(180, 4, (i) => pennySeated(i % 2 === 1, 'lick', fat, i)),
    pose: cycle(500, 4, (i) => pennySeated(false, 'pose', fat, i)),
    crunch: extra.nibble,
    cake: cycle(450, 4, (i) => pennySeated(i === 2, 'cake', fat, i)),
    flyWatch: { ms: 250, frames: FLY_ORBIT.map(([x, y]) => compose([pennySitting(false, fat), 0, 0], [FLY, x, y])) },
    snap: { ms: 200, frames: [compose([pennyUpright(false, true, fat), 0, 0], [FLY, 28, 13]), pennyUpright(true, true, fat), pennyUpright(true, false, fat)] },
    chew: cycle(200, 4, (i) => compose([pennySitting(true, fat), 0, 0], [i % 2 === 0 ? ['Pp'] : ['p'], 23, 20])),
    announce: cycle(300, 4, (i) => compose([pennySitting(false, fat), 0, 0], [i % 2 === 0 ? ['Pp'] : ['p'], 23, 20])),
    squint: cycle(700, 4, (i) => pennySitting(i === 3, fat)),
    zzz: { ms: 1100, frames: [compose([Z_SMALL, 14, 27]), compose([Z_SMALL, 15, 21]), compose([Z_BIG, 16, 14]), compose(), compose(), compose()] },
  };
  return { anims, extra };
}

const kits = [buildAnimations(0), buildAnimations(1), buildAnimations(2)] as const;
export const { anims: PENNY_ANIMS, extra: PENNY_EXTRA_ANIMS } = kits[0];

export function pennyAnimations(date: Date): (typeof kits)[number] {
  const month = date.getMonth();
  if (month === 11 || month < 2) return kits[2];
  return month >= 5 && month <= 7 ? kits[0] : kits[1];
}
