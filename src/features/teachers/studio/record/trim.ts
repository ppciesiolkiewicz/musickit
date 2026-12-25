/** The part of a clip that is kept, in seconds from its start. Pure, so it is tested. */
export interface Trim {
  start: number;
  end: number;
}

/** The shortest part a trim keeps. */
export const MIN_KEPT = 0.5;

const round = (v: number) => Math.round(v * 100) / 100;

/** `trim` with one end moved to `at`: inside the clip, and never closer to the other end than `MIN_KEPT`. */
export function moveTrim(trim: Trim, end: keyof Trim, at: number, duration: number): Trim {
  const gap = Math.min(MIN_KEPT, duration);
  return end === "start"
    ? { start: round(Math.max(0, Math.min(at, trim.end - gap))), end: trim.end }
    : { start: trim.start, end: round(Math.min(duration, Math.max(at, trim.start + gap))) };
}

/** Whether anything is cut off. */
export const isTrimmed = (trim: Trim, duration: number): boolean => trim.start > 0.01 || trim.end < duration - 0.01;
