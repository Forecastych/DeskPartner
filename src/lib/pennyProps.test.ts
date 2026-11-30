import { describe, expect, it } from 'vitest';
import { PENNY_SLEEP_FRAME_MS, pennyPropFrame, pennySleepStage } from './pennyProps';
import { flip, hitMask } from './sprite';

describe('Penny prop anchors', () => {
  it('keeps the water ball and base in place through all drink stages', () => {
    for (const stage of [0, 1, 2]) {
      const bottle = pennyPropFrame('bottle', stage);
      expect(bottle[21][7]).toBe('W');
      expect(flip(bottle)[21][24]).toBe('W');
      expect(bottle[31][20]).toBe('K');
    }
  });

  it('keeps both hammock attachments and feet in place while Penny sleeps', () => {
    for (const stage of [0, 1]) {
      const hammock = pennyPropFrame('hammock', stage);
      expect(hammock[10][3]).toBe('K');
      expect(hammock[10][28]).toBe('K');
      expect(hammock[23][16]).not.toBe('.');
      expect(hammock[31][3]).toBe('K');
      expect(hammock[31][28]).toBe('K');
      expect(hammock[31][16]).toBe('.');
    }
  });

  it('shows the sleeping tail above the cloth and keeps the front of the hammock intact', () => {
    const empty = pennyPropFrame('hammock');
    const occupied = pennyPropFrame('hammock', 1);
    expect(occupied.slice(0, 19).join('')).toMatch(/[Jj]/);
    expect(occupied.slice(19).join('')).not.toMatch(/[Jj]/);
    for (const [y, row] of empty.entries()) {
      for (const [x, pixel] of [...row].entries()) {
        if (pixel !== '.') expect(occupied[y][x]).toBe(pixel);
      }
    }
  });

  it('shows a tail only when Penny is sleeping and keeps the house mat neutral', () => {
    const tail = /[Jj]/;
    for (const prop of ['house', 'hammock'] as const) {
      expect(pennyPropFrame(prop, 0).join('')).not.toMatch(tail);
      expect(pennyPropFrame(prop, 1).join('')).toMatch(tail);
    }
    const house = pennyPropFrame('house').join('');
    expect(house).toMatch(/[IXY]/);
    expect(house).not.toMatch(/[FMP]/);
    expect(pennyPropFrame('house', 3).slice(27)).toEqual(pennyPropFrame('house', 1).slice(27));
  });

  it.each(['house', 'hammock'] as const)('raises the Zs above the %s, then pauses before repeating', (prop) => {
    const frames = Array.from({ length: 7 }, (_, i) => pennyPropFrame(prop, pennySleepStage(i * PENNY_SLEEP_FRAME_MS)));
    const top = (frame: string[]) => frame.findIndex((row) => row.includes('Z'));
    expect(top(frames[0])).toBeGreaterThan(top(frames[1]));
    expect(top(frames[1])).toBeGreaterThan(top(frames[2]));
    expect(frames.slice(3, 6).map(top)).toEqual([-1, -1, -1]);
    expect(frames[6]).toBe(frames[0]);
    const body = frames[3];
    for (const frame of frames) {
      expect(frame.map((row) => row.replaceAll('Z', '.'))).toEqual(body);
      expect(hitMask(frame, new Set(['Z']))).toEqual(hitMask(body));
    }
  });
});
