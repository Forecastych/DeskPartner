export interface PennyPace {
  speed: number;
  look: boolean;
}

const CYCLE_MS = 4200;
const SLOW_AT_MS = 3480;
const LOOK_AT_MS = 3600;
const LOOK_END_MS = 3880;

export function pennyPace(elapsedMs: number): PennyPace {
  const phase = Math.max(0, elapsedMs) % CYCLE_MS;
  if (phase < SLOW_AT_MS) {
    return { speed: 118 + 17 * Math.min(1, phase / 650), look: false };
  }
  if (phase < LOOK_AT_MS) {
    return { speed: 135 * (LOOK_AT_MS - phase) / (LOOK_AT_MS - SLOW_AT_MS), look: false };
  }
  if (phase < LOOK_END_MS) return { speed: 0, look: true };
  return { speed: 65 + 53 * (phase - LOOK_END_MS) / (CYCLE_MS - LOOK_END_MS), look: false };
}
