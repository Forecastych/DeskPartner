import { describe, expect, it } from 'vitest';
import { PENNY_ANIMS, PENNY_CURSOR_GRIP, PENNY_DRINK_NOSE, PENNY_EXTRA_ANIMS, PENNY_PALETTE, pennyAnimations } from './pennySprite';
import { ANIMS, BOWL_AT, BOWL_X, SIZE, bowlFrame, bowlLeft, dishFrame, flip, ground, hitMask, onBowl } from './sprite';
import { PENNY_DISH } from './pennyDish';

describe('Penny sprites', () => {
  it('fills out the torso in spring and autumn and a little more in winter', () => {
    const summer = pennyAnimations(new Date(2026, 6, 1));
    const spring = pennyAnimations(new Date(2026, 3, 1));
    const winter = pennyAnimations(new Date(2026, 11, 1));
    expect(pennyAnimations(new Date(2026, 9, 1))).toBe(spring);
    for (const pose of ['stand', 'sit', 'walk', 'run', 'sleep', 'eat', 'carried'] as const) {
      for (const [i, frame] of summer.anims[pose].frames.entries()) {
        const area = (f: string[]) => f.join('').replaceAll('.', '').length;
        const middle = spring.anims[pose].frames[i];
        const full = winter.anims[pose].frames[i];
        expect([middle.length, full.length]).toEqual([SIZE, SIZE]);
        expect(area(middle)).toBeGreaterThan(area(frame));
        expect(area(full)).toBeGreaterThan(area(middle));
        expect(area(full) / area(frame)).toBeLessThan(1.25);
      }
    }
    const [x, y] = PENNY_DRINK_NOSE;
    for (const kit of [summer, spring, winter]) {
      for (const frame of kit.extra.drink.frames) expect(frame[y][x]).toBe('p');
    }
  });

  it('keeps the sleeping tail visible and still above the support line', () => {
    for (const month of [6, 3, 0]) {
      const { anims } = pennyAnimations(new Date(2026, month, 1));
      for (const pose of ['sleep', 'faceplant', 'sidePlant'] as const) {
        const tail = (frame: string[]) => frame.map((row) => row.slice(0, 9).replace(/[^Pp]/g, '.'));
        const frames = anims[pose].frames.map(tail);
        expect(frames[0].slice(ground(pose) + 1).join('')).not.toMatch(/[Pp]/);
        expect(frames[0].join('')).toMatch(/[Pp]{3}/);
        for (const visibleTail of frames) expect(visibleTail).toEqual(frames[0]);
      }
    }
  });

  it('covers the standard poses with colored 32 × 32 frames', () => {
    expect(Object.keys(PENNY_ANIMS).sort()).toEqual(Object.keys(ANIMS[0]).sort());
    for (const { frames, ms } of [...Object.values(PENNY_ANIMS), ...Object.values(PENNY_EXTRA_ANIMS)]) {
      expect(ms).toBeGreaterThan(0);
      expect(frames.length).toBeGreaterThan(0);
      for (const frame of frames) {
        expect(frame).toHaveLength(SIZE);
        for (const row of frame) {
          expect(row).toHaveLength(SIZE);
          expect([...row].every((key) => key === '.' || !!PENNY_PALETTE[key])).toBe(true);
        }
        expect(frame.join('')).not.toMatch(/[fdlE]/);
      }
    }
  });

  it('keeps the standing and sitting silhouettes steady while blinking', () => {
    for (const { frames } of [PENNY_ANIMS.stand, PENNY_ANIMS.sit]) {
      expect(new Set(frames.map((frame) => frame.join(''))).size).toBe(2);
      const mask = hitMask(frames[0]);
      for (const frame of frames) expect(hitMask(frame)).toEqual(mask);
      const outlineY = frames[0].findIndex((row) => row.includes('N'));
      const outlineX = frames[0][outlineY].indexOf('N');
      expect(mask[outlineY] & (1 << outlineX)).toBeTruthy();
    }
  });

  it('keeps the bowl clickable and treats in the paws separate', () => {
    expect(dishFrame(PENNY_DISH, 0)).not.toEqual(bowlFrame(0));
    expect(bowlLeft(dishFrame(PENNY_DISH, 0))).toBe(BOWL_X);
    for (const frame of PENNY_ANIMS.eat.frames) expect(bowlLeft(frame)).toBe(BOWL_AT);
    const frame = PENNY_EXTRA_ANIMS.nibble.frames[0];
    const y = frame.findIndex((row) => row.includes('J'));
    const x = frame[y].indexOf('J');
    expect(bowlLeft(frame)).toBeNull();
    expect(onBowl(frame, x, y)).toBe(false);
    expect(hitMask(frame)[y] & (1 << x)).toBeTruthy();
  });

  it('keeps the nose aligned with the raised tube and both rear paws on the ground', () => {
    const [x, y] = PENNY_DRINK_NOSE;
    const { drink, rear } = PENNY_EXTRA_ANIMS;
    const feet = rear.frames[0][SIZE - 1].slice(14);
    expect([x, y]).toEqual([28, 21]);
    expect(feet.match(/PP/g)).toHaveLength(2);
    for (const frame of [...drink.frames, ...rear.frames]) {
      expect(frame[y][x]).toBe('p');
      expect(frame[SIZE - 1].slice(14)).toBe(feet);
      expect(frame.slice(16, y)).toEqual(rear.frames[0].slice(16, y));
      expect(frame[y].slice(x - 4)).toEqual(rear.frames[0][y].slice(x - 4));
    }
    // Rearing changes only the forepaw position and eyelid.
    const silhouette = (frame: string[]) => frame.join('').replaceAll('.', '').length;
    const rearArea = rear.frames.map(silhouette);
    expect(Math.max(...rearArea) - Math.min(...rearArea)).toBeLessThanOrEqual(4);
    const standingArea = silhouette(PENNY_ANIMS.stand.frames[0]);
    for (const area of rearArea) expect(Math.abs(area - standingArea) / standingArea).toBeLessThan(0.1);
  });

  it('cycles through six gait frames with planted paws and a steady head', () => {
    for (const { frames } of [PENNY_ANIMS.walk, PENNY_ANIMS.run]) {
      expect(frames).toHaveLength(6);
      expect(new Set(frames.map((frame) => frame.join(''))).size).toBe(6);
      const noseRows = frames.map((frame) => frame.findIndex((row) => row[30] === 'p'));
      expect(Math.min(...noseRows)).toBeGreaterThan(0);
      expect(Math.max(...noseRows) - Math.min(...noseRows)).toBeLessThanOrEqual(1);
      for (const frame of frames) expect(frame[SIZE - 1].slice(11)).toContain('PP');
    }
  });

  it('uses a separate four-frame falling silhouette with the tail kicked up', () => {
    const { fall, jump } = PENNY_ANIMS;
    expect(fall.frames).toHaveLength(4);
    expect(new Set(fall.frames.map((frame) => hitMask(frame).join(','))).size).toBe(4);
    for (const frame of fall.frames) {
      expect(jump.frames).not.toContainEqual(frame);
      expect(frame.slice(0, 17).some((row) => /[Pp]/.test(row.slice(0, 10)))).toBe(true);
    }
  });

  it('plants the cursor hotspot in the gripping paw through the entire run', () => {
    const [x, y] = PENNY_CURSOR_GRIP;
    for (const month of [6, 3, 0]) {
      const { anims, extra } = pennyAnimations(new Date(2026, month, 1));
      const { frames, ms } = extra.cursorRun;
      expect(ms).toBe(anims.run.ms);
      expect(frames).toHaveLength(anims.run.frames.length);
      expect(new Set(frames.map((frame) => hitMask(frame).join(','))).size).toBe(frames.length);
      frames.forEach((frame, i) => {
        expect(frame).not.toEqual(anims.run.frames[i]);
        expect(frame[y][x]).toBe('P');
        expect(flip(frame)[y][SIZE - 1 - x]).toBe('P');
      });
    }
  });

  it('carries stash food at the running cadence', () => {
    const { frames, ms } = PENNY_EXTRA_ANIMS.stashCarry;
    expect(ms).toBe(PENNY_ANIMS.run.ms);
    expect(frames).toHaveLength(PENNY_ANIMS.run.frames.length);
    frames.forEach((frame, i) => {
      expect(frame.join('')).toMatch(/J/);
      expect(frame.join('')).toMatch(/K/);
      expect(frame.map((row) => row.replace(/[JK]/g, '.'))).toEqual(PENNY_ANIMS.run.frames[i]);
      expect(bowlLeft(frame)).toBeNull();
    });
  });

  it('has separate animated poses for sniffing, rearing and drinking', () => {
    const idle = PENNY_ANIMS.stand.frames[0].join('');
    const fingerprints = Object.values(PENNY_EXTRA_ANIMS).map(({ frames }) => {
      expect(new Set(frames.map((frame) => frame.join(''))).size).toBeGreaterThan(1);
      expect(frames[0].join('')).not.toBe(idle);
      return frames[0].join('');
    });
    expect(new Set(fingerprints).size).toBe(fingerprints.length);
  });
});
