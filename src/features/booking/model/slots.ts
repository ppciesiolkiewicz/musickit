import { type Availability, type Range, type Weekday, mergeRanges, weekdayOf, zonedToUtc, localDate } from "./availability";

export type Busy = { start: Date; end: Date };

const MIN = 60_000;
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * The hours open on a date: the weekly ones and the extra ones, sorted, with touching and overlapping ranges made one
 * (weekly 15:00 to 16:00 and an extra 16:00 to 17:00 are 15:00 to 17:00), or none when the date is in an off span.
 */
export function hoursOn(av: Availability, date: string): Range[] {
  if (av.off.some((o) => o.from <= date && date <= o.to)) return [];
  const weekly = av.weekly[weekdayOf(date) as Weekday];
  const extra = av.extra.filter((e) => e.date === date).map((e) => ({ from: e.from, to: e.to }));
  return mergeRanges([...weekly, ...extra]);
}

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Free lesson starts, ascending UTC. A start is on the step from its range's start, ends inside the range, is at
 * least `notice` hours and at most `horizon` days from now, and keeps `gap` minutes clear on both sides of every lesson
 * already in the way: a start `s` of a lesson of length `l` is refused when `s < end + gap && s + l + gap > start`, the
 * bounds `insertBooking` uses, so every start offered is one the insert accepts. A local time that does not exist
 * (clocks forward) gives no slot, and neither does a start the teacher took off that date (`closed`).
 */
export function slotsFor(av: Availability, input: { minutes: number; busy: Busy[]; now: Date }): Date[] {
  const { now, busy } = input;
  const earliest = now.getTime() + av.notice * 60 * MIN;
  const latest = now.getTime() + av.horizon * 24 * 60 * MIN;
  const length = input.minutes * MIN;
  const starts = new Set<number>();
  const last = localDate(new Date(latest), av.zone);
  const closed = new Set((av.closed ?? []).map((c) => `${c.date} ${c.at}`));
  for (let date = addDays(localDate(now, av.zone), -1); date <= last; date = addDays(date, 1)) {
    for (const r of hoursOn(av, date)) {
      for (let m = minutes(r.from); m + input.minutes <= minutes(r.to); m += av.step) {
        const hhmm = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
        if (closed.has(`${date} ${hhmm}`)) continue;
        const at = zonedToUtc(date, hhmm, av.zone);
        if (!at) continue;
        const s = at.getTime();
        if (s < earliest || s > latest) continue;
        if (busy.some((b) => s < b.end.getTime() + av.gap * MIN && s + length + av.gap * MIN > b.start.getTime())) continue;
        starts.add(s);
      }
    }
  }
  return [...starts].sort((a, b) => a - b).map((s) => new Date(s));
}
