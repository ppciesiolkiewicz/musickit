import { localNow } from "@/features/reminders/model";
import { localDate, type Availability } from "./availability";
import { clock, dated, nextDay, times } from "./changes";
import { hoursOn, slotsFor, type Busy } from "./slots";
import { CARD, LINES } from "./words";

/** How many days the card lists one by one. */
export const CARD_DAYS = 14;
/** How many spans of days off ahead the card names before "and N more". */
const CARD_OFF_MAX = 5;
/** The lesson length the first free time is for when the teacher has no enabled offer. */
export const CARD_MINUTES_DEFAULT = 30;

const DAY_MS = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

/** How far `date` is from `today`: "today", "tomorrow", "in 3 days", "in 2 weeks", "in 3 months". */
export function fromToday(today: string, date: string): string {
  const n = daysBetween(today, date);
  if (n <= 0) return CARD.isToday;
  if (n === 1) return CARD.tomorrow;
  if (n < 14) return CARD.inDays(n);
  if (n < 60) return CARD.inWeeks(Math.round(n / 7));
  return CARD.inMonths(Math.round(n / 30));
}

export type CardHeading = "now" | "after" | "saved";
const HEADINGS: Record<CardHeading, string> = { now: CARD.headingNow, after: CARD.headingAfter, saved: CARD.headingSaved };

/**
 * The teacher's hours as plain lines an agent shows as they are: today, the first free time for the shortest lesson
 * (`slotsFor`, so notice, gap, booked lessons and times taken off all count) and how far away it is, each of the next
 * `CARD_DAYS` days with its hours, the days off ahead, and how far ahead students can book. attunr works out every
 * weekday and every "in 3 days", so the agent never counts.
 */
export function hoursCard(av: Availability, input: { now: Date; busy: Busy[]; minutes: number; heading: CardHeading }): string {
  const { now, busy, minutes } = input;
  const today = localDate(now, av.zone);
  const lines = [HEADINGS[input.heading], CARD.today(dated(today), av.zone)];

  const first = slotsFor(av, { minutes, busy, now })[0];
  if (first) {
    const at = localNow(first, av.zone);
    lines.push(CARD.firstFree(minutes, dated(at.date), clock(at.hhmm), fromToday(today, at.date)));
  } else {
    lines.push(CARD.noFree(minutes, av.horizon));
  }

  lines.push("", CARD.daysHeading(CARD_DAYS));
  for (let n = 0; n < CARD_DAYS; n++) {
    const date = nextDay(today, n);
    const off = av.off.some((o) => o.from <= date && date <= o.to);
    const hours = hoursOn(av, date);
    const label = n < 2 ? CARD.marked(dated(date), fromToday(today, date)) : dated(date);
    lines.push(CARD.dayHours(label, off ? CARD.dayOff : hours.length ? hours.map(times).join(LINES.hoursJoin) : CARD.noHours));
  }

  const ahead = av.off.filter((o) => o.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  if (ahead.length) {
    lines.push("", CARD.offHeading);
    for (const o of ahead.slice(0, CARD_OFF_MAX)) {
      const span = o.from === o.to ? LINES.spanOne(dated(o.from)) : LINES.spanJoin(dated(o.from), dated(o.to));
      lines.push(CARD.offSpan(span, fromToday(today, o.from > today ? o.from : today)));
    }
    if (ahead.length > CARD_OFF_MAX) lines.push(CARD.offMore(ahead.length - CARD_OFF_MAX));
  }

  const last = localDate(new Date(now.getTime() + av.horizon * DAY_MS), av.zone);
  lines.push("", CARD.horizon(dated(last), av.horizon), CARD.notice(av.notice));
  return lines.join("\n");
}
