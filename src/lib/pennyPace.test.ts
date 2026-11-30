import { describe, expect, it } from 'vitest';
import { pennyPace } from './pennyPace';

describe('Penny pace', () => {
  it('runs for almost four seconds before a short look', () => {
    expect(pennyPace(0)).toEqual({ speed: 118, look: false });
    expect(pennyPace(3200)).toEqual({ speed: 135, look: false });
    expect(pennyPace(3540)).toEqual({ speed: 67.5, look: false });
    expect(pennyPace(3600)).toEqual({ speed: 0, look: true });
    expect(pennyPace(3879)).toEqual({ speed: 0, look: true });
    expect(pennyPace(3880)).toEqual({ speed: 65, look: false });
    expect(pennyPace(4199).speed).toBeGreaterThan(117);
  });

  it('repeats at 4200 ms and starts normally with an early clock', () => {
    expect(pennyPace(-1)).toEqual(pennyPace(0));
    expect(pennyPace(4200)).toEqual(pennyPace(0));
    expect(pennyPace(8050)).toEqual(pennyPace(3850));
  });
});
