import { compose, type Frame, type Part } from './sprite';

export type PennyPropKind =
  | 'bottle' | 'house' | 'paper' | 'treat'
  | 'icon' | 'line' | 'hammock' | 'trinket' | 'frame';

export type PennyStationKind = 'bottle' | 'house' | 'hammock';

export interface PennyPropState {
  kind: PennyPropKind;
  x: number;
  bottom: number;
  stage?: number;
  facing?: 1 | -1;
  fall?: boolean;
}

export const PENNY_PROP_PALETTE = {
  K: '#312c37',
  D: '#513a32',
  C: '#9b6546',
  B: '#c78b5b',
  G: '#e5b784',
  H: '#f6d9ab',
  F: '#7c3c5b',
  M: '#b55c7b',
  P: '#ed99a9',
  I: '#485b5b',
  X: '#75938d',
  Y: '#a5b6ae',
  J: '#b77586',
  j: '#eca3ad',
  N: '#40616e',
  S: '#7b9fa9',
  A: '#58b9ca',
  V: '#b1e6e6',
  W: '#f5ffff',
  Q: '#d0c7bd',
  U: '#a48f88',
  T: '#fbab54',
  L: '#ffe577',
  Z: '#bcd4ff',
};

const BOTTLE: Part = [
  '.........KKKKKKKKKKKK...',
  '........KWWVVVVVVVVNSK..',
  '.......KWVVVVVVVVVVNSSK.',
  '.......KWVVVVVVVVVVNSSK.',
  '.......KWVVVVVVVVVVNSSK.',
  '.......KWAVVVVVAVAVNSSK.',
  '.......KWAVAAAAAAVANSSK.',
  '.......KSAAAAAAAAAANSSK.',
  '.......KSAAAAAAAAAANSSK.',
  '.......KSVAAAAASAAANSSK.',
  '.......KSNNNNNNNNNNNSSK.',
  '.......KSAAVAAAAAAANSSK.',
  '........KAAAAAAAAANNSSK.',
  '.........KKKKKKKKKNSSK..',
  '..........KSWSWSNKSSSK..',
  '.........KSSNSNSNKSSSK..',
  '........KSNSKKKKK.SSSK..',
  '......KSSNK.......SSSK..',
  '....KSNNK.........SSSK..',
  '...WSNK...........SSSK..',
  '...KNK............SSSK..',
  '..................SSSK..',
  '..................SSSK..',
  '..................SSSK..',
  '..................SSSK..',
  '..................SSSK..',
  '..................SSSK..',
  '...........KKKKKKKKKKKK.',
  '..........KSNNNNNNNNNNNK',
  '..........KKKKKKKKKKKKKK',
];

const BUBBLES: Part[] = [
  ['.V.', 'VAV', '.V.', '..W'],
  ['.W.', 'VAV', '.V.'],
  ['.V.', 'VWV', '.V.'],
];

const HOUSE: Part = [
  '......DDDDDDDDDDDDDDDDD...',
  '....DDHHHHHHHHHHHGGGGGCDD.',
  '...DHHGGGGGGGGGGGGGGGGGBD.',
  '..DGGGGGGGGGGGGGGGGGGBBBD.',
  '.DHHHHHHHHHHHHHHHHHGGBBCCD',
  'DDDDDDDDDDDDDDDDDDDDBBBCCD',
  'DGGGGGGGGGGGGGGGGGGBDBBCCD',
  'DHHGGGGGGGGGGGGGGGGBDBCCCD',
  'DGGGGGGGGGGGGGGGGGGBDBCCCD',
  'DGGGGGCCCCCGGGGGGGGBDBCCCD',
  'DGGGCCDDDDDCCGGGGGGBDBCCCD',
  'DGGCCDKKKKKDCGGGGGGBDBCCCD',
  'DGGCDKKKKKKKDCGGGGGBDBCCCD',
  'DGCDKKKKKKKKKDCGGGGBDBCCCD',
  'DGCDKKKKKKKKKDCGGGGBDBCCCD',
  'DGCDKKKKKKKKKDCGGGGBDBCCCD',
  'DGCDKKKKKKKKKDCGGGGBDBCCCD',
  'DGCDKKKKKKKKKDCGGGGBDBCCCD',
  'DGCDKKIXXXXIKDCGGGGBDBCCCD',
  'DBCCIIXYYYYXICCGGGGBDBCCCD',
  'DDDIIIIIIIIIIIDDDDDDDDDDDD',
  '....IIIIIIIII.............',
];

const LETTER_Z: Part = ['ZZZ', '..Z', '.Z.', 'Z..', 'ZZZ'];
// В обеих позах сна виден только неподвижный кончик хвоста.
const HOUSE_TAIL: Part = ['Jjj......', '.Jjj.....', '..JJj....', '....Jjj..', '......jj.'];
const HAMMOCK_TAIL: Part = [
  '...j....',
  '....jj..',
  '.....jJ.',
  '.....jJ.',
  '....jjJ.',
  '...JjJ..',
  '...JJ...',
];
const HOUSE_BITE: Part = [
  '...DHHGGGGGGGGGGGGGGGDD...',
  '..DGGGGGGGGGGGGGGGGGDB....',
  '.DHHHHHHHHHHHHHHHHHD......',
  'DDDDDDDDDDDDDDDDDDDDDC....',
  'DGGGGGGGGGGGGGGGGGGBDBDD..',
];

function house(bitten: boolean, sleeping: boolean): Frame {
  const front = bitten ? [...HOUSE.slice(0, 2), ...HOUSE_BITE, ...HOUSE.slice(7)] : HOUSE;
  return sleeping
    ? compose([front, 3, 10], [HOUSE_TAIL, 13, 27])
    : compose([front, 3, 10]);
}

function sleepingFrames(frame: Frame, x: number, y: number): Frame[] {
  return [
    compose([frame, 0, 0], [LETTER_Z, x, y]),
    compose([frame, 0, 0], [LETTER_Z, x - 1, y], [LETTER_Z, x + 3, y - 3]),
    compose([frame, 0, 0], [LETTER_Z, x + 2, y - 3], [LETTER_Z, x + 6, y - 5]),
    frame,
  ];
}

export const PENNY_SLEEP_FRAME_MS = 900;
// Общие стадии домика и гамачка. Последние три такта — пауза без букв.
const SLEEP_STAGES = [1, 4, 5, 6, 6, 6];

export function pennySleepStage(elapsed: number): number {
  return SLEEP_STAGES[Math.floor(Math.max(0, elapsed) / PENNY_SLEEP_FRAME_MS) % SLEEP_STAGES.length];
}

const PAPER: Part = [
  '.....KKK.....',
  '...KKWWQKK...',
  '..KWWWWWQQK..',
  '.KWWQQWWWQQK.',
  'KWWQUQWQWWQUK',
  'KWQQWWQWWQQUK',
  'KQWQWQQQUWUK.',
  '.KUWQQQUUWK..',
  '..KKUUUUKK...',
  '....KKKK.....',
];

const PAPER_FOLDS: Part[] = [
  [''],
  ['QW.', '.UQ', '..U'],
  ['..Q', '.UQ', 'QW.'],
  ['U..', '.QU', '.WQ'],
];

const TREATS: Part[] = [
  ['...DDDD...', '.DDTTLLDD.', 'DTLTCTTTCD', 'DTTTLLTTCD', 'DCTTCTTCCD', '.DCCCCCCD.', '..DDDDDD..'],
  ['...DDD....', '.DDTTC....', 'DTLTCTD...', 'DTTTLLTDD.', 'DCTTCTTCCD', '.DCCCCCCD.', '..DDDDDD..'],
  ['.DCD..T..', 'DTTCD...C', '.DDD..DC.', '.....DCD.'],
];

const ICON: Part = [
  '..KKKKKKK..',
  '.KNVVVVVNK.',
  'KNVWVVVVVNK',
  'KNVVAAAVVNK',
  'KNVAAVAVVNK',
  'KNVAAVAVVNK',
  'KNVVAAAVVNK',
  'KNVVVVVVVNK',
  '.KNNNNNNNK.',
  '..KKKKKKK..',
];

const CRUMBS: Part[] = [
  ['...L...', '...LT..', '.LTTL..', '..TLL..'],
  ['..L...T', 'L..T...', '.T...L.', '...L..T'],
  ['L....T..L', '.........', '...T...L.', '.C.....T.'],
  ['T........L.', '...........', '...C.....T.'],
];

const LINE = [
  ['...KKKKKKKKKKK...', '..KZZZZZZZZZZZK..', 'KKZZKZZKZZKZZZZKK', '..KKKKKKKKKKKKK..'],
  ['...KKKKKK...K...', '..KZZZZZZK...K..', 'KKZZKZZKZZK..ZZK', '..KKKKKKKKK..KK.'],
  ['...KKKK........', '..KZZZZK.......', 'KKZZKZZKK....K.', '..KKKKKK.....K.'],
  ['...KKK.........', '..KZZZK........', 'KKZZKZKK.......', '..KKKKK........'],
] satisfies Part[];

const HAMMOCK: Part = [
  'KK......................KK',
  'DKK....................KKD',
  '.CHK..................KHC.',
  '..BDK................KDB..',
  '...BDK..............KDB...',
  '....BDK............KDB....',
  '.....BDK..........KDB.....',
  '....FHHMF........FMHHF....',
  '....FPPMFF......FFMPPF....',
  '....FPMPMMFFFFFMMMMPPF....',
  '.....FPHPPPPMPPPHPPPF.....',
  '.....FPPMMMPPMMMPMPPF.....',
  '......FMMMMPMMMPMMMF......',
  '......FMPPPMMPPPMMMF......',
  '.......FMPHPMMPPMMF.......',
  '........FMMMMPMMMF........',
  '.........FFMMMMFF.........',
  '...........FFFF...........',
];

const HAMMOCK_STAND: Part = [
  '..DD......................DD..',
  ...Array<string>(18).fill('..DC......................CD..'),
  '..DD......................DD..',
  '.KDKK....................KKDK.',
  'KKKKKK..................KKKKKK',
];

const ENTER_KEY: Part = [
  '..KKKKKKKKKKKK..',
  '.KWWWWWWWWWWWWK.',
  'KWVVVVVVVVVVVVNK',
  'KWVVVVVVVNVVVVNK',
  'KWVVNVVVVNVVVVNK',
  'KWVNNNNNNNVVVVNK',
  'KWVVNVVVVVVVVVNK',
  'KNSSSSSSSSSSSSNK',
  '.KNNNNNNNNNNNNK.',
  '..KKKKKKKKKKKK..',
];

const SPARKLE: Part = ['..L..', '..L..', 'LLWLL', '..L..', '..L..'];

const FRAME_NICKS: Part[] = [
  ['....T.....T....', '...KCT...TCK...', 'KKKDDCKKKCDDKKK', 'SSSDDDSSSDDDSSS', 'NNNSNNNNNNNSNNN'],
  ['...T..........T', '..KCT.....T..TC', 'KKDDCKKKKCDKKDD', 'SDDDSSSSDDDSSDD', 'NSNNNNNNNSNNNNS'],
  ['.....C.........', '.....TC.....T..', 'KKKKCDKKKKKCDKK', 'SSSDDDSSSSSDDSS', 'NNNSNNNNNNNSNNN'],
  ['...............', '......C........', 'KKKKKDDKKKKKKKK', 'SSSSSDDSSSSSSSS', 'NNNNNNSNNNNNNNN'],
];

const [houseNap, ...houseAscent] = sleepingFrames(house(false, true), 13, 5);
// Передний край гамака закрывает основание хвоста.
const [hammockNap, ...hammockAscent] = sleepingFrames(
  compose([HAMMOCK_STAND, 1, 10], [HAMMOCK_TAIL, 14, 14], [HAMMOCK, 3, 10]), 12, 8,
);

const FRAMES: Record<PennyPropKind, Frame[]> = {
  bottle: BUBBLES.map((bubble, stage) => compose([BOTTLE, 4, 2], [bubble, 16, 8 - stage])),
  house: [house(false, false), houseNap, house(true, false), compose([house(true, true), 0, 0], [LETTER_Z, 13, 5]), ...houseAscent],
  paper: PAPER_FOLDS.map((folds) => compose([PAPER, 10, 22], [folds, 15, 25])),
  treat: TREATS.map((treat) => compose([treat, 11, 32 - treat.length])),
  icon: CRUMBS.map((crumbs, stage) => compose(
    [ICON.map((row) => row.slice(0, 11 - stage * 2)), 7, 12],
    [crumbs, 16, 12 - stage],
  )),
  line: LINE.map((line, stage) => compose([line, 7, 15], [CRUMBS[stage], 17, 12 - stage])),
  hammock: [
    compose([HAMMOCK_STAND, 1, 10], [HAMMOCK, 3, 10]),
    hammockNap, hammockNap, hammockNap, ...hammockAscent,
  ],
  trinket: [
    compose([ENTER_KEY, 8, 22]),
    compose([ENTER_KEY, 8, 22], [SPARKLE, 19, 18]),
  ],
  frame: FRAME_NICKS.map((nicks, stage) => compose([nicks, 9, 14], [CRUMBS[stage], 14, 11 - stage])),
};

/** Stages are discrete poses. Keep the last pose when the caller advances past it. */
export function pennyPropFrame(kind: PennyPropKind, stage = 0): Frame {
  const frames = FRAMES[kind];
  const index = Number.isFinite(stage) ? Math.max(0, Math.min(Math.floor(stage), frames.length - 1)) : 0;
  return frames[index];
}

export const PENNY_BOTTLE_SPOUT = [7, 21] as const;
