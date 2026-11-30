/**
 * OpenCV lite: while recording, a single dot says whether the OpenCV reader will be able to use this footage. The full reader
 * runs in a worker a few times a second (`client/cvLite.worker.ts`), never in the drawing loop. Pure: what a read says and
 * how the dot holds still.
 */

/** How often a frame is sent to be read (ms); one at a time, so a slow read only makes it rarer. */
export const LITE_EVERY_MS = 250;
/** How many reads in a row must agree before the dot changes, so it doesn't flicker. */
export const LITE_HOLD = 2;

/** found: the frets are found (green); markers: fret markers seen but no frets (amber); none: no fret markers (red). */
export type LiteState = "found" | "markers" | "none";

/** What one read says: the frets found, else fret markers seen, else none. */
export const liteState = (read: { neck: boolean; markers: number }): LiteState =>
  read.neck ? "found" : read.markers > 0 ? "markers" : "none";

/** The dot after a read: it moves to the latest state once the last `LITE_HOLD` reads agree on it, else stays (the first
 * read shows at once). */
export function holdLite(shown: LiteState | null, recent: LiteState[]): LiteState | null {
  const last = recent.at(-1);
  if (!last) return shown;
  if (shown === null) return last;
  const tail = recent.slice(-LITE_HOLD);
  return tail.length === LITE_HOLD && tail.every((s) => s === last) ? last : shown;
}
