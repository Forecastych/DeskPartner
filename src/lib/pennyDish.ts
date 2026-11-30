import { PALETTE, type Part } from './sprite';

export const PENNY_DISH: Part = [
  '.BBBBBBBB.',
  'BbbbbbbbbB',
  '.BbBBBBbB.',
  '..BBBBBB..',
];
export const PENNY_DISH_COLORS = { B: '#40574c', b: '#a9c6a9' };
export const PENNY_DISH_PALETTE = { ...PALETTE, ...PENNY_DISH_COLORS };
