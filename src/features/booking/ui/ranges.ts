import { PAGE_WORDS as W } from "../model/words";

export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** What is wrong with a from–to range, in words, or null. */
export function rangeError(r: { from: string; to: string }): string | null {
  if (!TIME.test(r.from) || !TIME.test(r.to) || toMinutes(r.from) % 15 !== 0 || toMinutes(r.to) % 15 !== 0) return W.rangeQuarter;
  return toMinutes(r.from) < toMinutes(r.to) ? null : W.rangeOrder;
}
