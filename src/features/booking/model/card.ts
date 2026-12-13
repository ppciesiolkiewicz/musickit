import { localNow } from "@/features/reminders/model";
import { localDate, type Availability } from "./availability";
import { clock, dated, nextDay, times } from "./changes";
import { hoursOn, slotsFor, type Busy } from "./slots";
import type { Offer } from "./types";
import { CARD, LINES, PAGE_WORDS } from "./words";

/** How many days the card lists one by one. */
export const CARD_DAYS = 14;
/** How many spans of days off ahead the card names before "and N more". */
const CARD_OFF_MAX = 5;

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

/** What the card needs besides the hours: the offers, the lessons in the way and the parts of the page only the teacher sets. */
export type CardInput = {
  now: Date;
  busy: Busy[];
  heading: CardHeading;
  offers: Pick<Offer, "kind" | "name" | "lengths" | "lessons" | "pay" | "enabled">[];
  page: { enabled: boolean; profile: boolean };
};

const price = (cents: number) => (cents === 0 ? CARD.free : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`);
/** A table cell: no pipe or line break of a name can break the table. */
const cell = (s: string) => s.replace(/[|\n\r]/g, " ").trim();
const table = (head: readonly string[], rows: string[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => " --- ").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)];

/** Whether any hours are open from `today` on: weekly hours, or extra hours on a date ahead. */
const hasHours = (av: Availability, today: string) => Object.values(av.weekly).some((r) => r.length > 0) || av.extra.some((e) => e.date >= today);

/**
 * The teacher's booking page as Markdown an agent shows as it is (chat apps draw its tables): today; the steps before
 * students can book, as the Booking page settings tab lists them; the offers with their lengths and prices; the first
 * free time for each length offered (`slotsFor`, so notice, gap, booked lessons and times taken off all count) and how
 * far away it is; each of the next `CARD_DAYS` days with its hours; the days off ahead; how far ahead students can book.
 * attunr works out every weekday and every "in 3 days", so the agent never counts.
 */
export function hoursCard(av: Availability, input: CardInput): string {
  const { now, busy, offers, page } = input;
  const today = localDate(now, av.zone);
  const on = offers.filter((o) => o.enabled);
  const lines = [`**${HEADINGS[input.heading]}**`, "", CARD.today(dated(today), av.zone), ""];

  const step = (done: boolean, s: { done: string; todo: string }) => `- ${done ? PAGE_WORDS.stepDone : PAGE_WORDS.stepToDo} ${done ? s.done : s.todo}`;
  lines.push(`**${CARD.stepsHeading}**`, "",
    step(on.length > 0, CARD.stepOffer), step(hasHours(av, today), CARD.stepHours), step(page.enabled, CARD.stepPage), step(page.profile, CARD.stepProfile), "");

  lines.push(`**${CARD.offersHeading}**`, "");
  if (offers.length === 0) lines.push(CARD.noOffers);
  else {
    lines.push(...table(CARD.offerColumns, offers.map((o) => [
      `${o.name} (${CARD.offerKind[o.kind]})`,
      o.kind === "package" ? CARD.packageOf(o.lessons, o.lengths[0]?.minutes ?? 0, price(o.lengths[0]?.priceCents ?? 0)) : o.lengths.map((l) => CARD.lengthPrice(l.minutes, price(l.priceCents))).join(", "),
      CARD.paid[o.pay],
      o.enabled ? CARD.on.yes : CARD.on.no,
    ])));
  }
  lines.push("");

  const lengths = [...new Set(on.flatMap((o) => o.lengths.map((l) => l.minutes)))].sort((a, b) => a - b);
  const first = (minutes: number) => {
    const s = slotsFor(av, { minutes, busy, now })[0];
    return s ? localNow(s, av.zone) : null;
  };
  if (lengths.length) {
    for (const m of lengths) {
      const at = first(m);
      lines.push(`- ${at ? CARD.firstFree(m, dated(at.date), clock(at.hhmm), fromToday(today, at.date)) : CARD.noFree(m, av.horizon)}`);
    }
  } else {
    const at = first(av.step);
    lines.push(`- ${at ? CARD.firstOpen(dated(at.date), clock(at.hhmm), fromToday(today, at.date)) : CARD.noOpen(av.horizon)}`);
  }
  lines.push("");

  lines.push(`**${CARD.daysHeading(CARD_DAYS)}**`, "");
  const days: string[][] = [];
  for (let n = 0; n < CARD_DAYS; n++) {
    const date = nextDay(today, n);
    const off = av.off.some((o) => o.from <= date && date <= o.to);
    const hours = hoursOn(av, date);
    days.push([n < 2 ? CARD.marked(dated(date), fromToday(today, date)) : dated(date), off ? CARD.dayOff : hours.length ? hours.map(times).join(LINES.hoursJoin) : CARD.noHours]);
  }
  lines.push(...table(CARD.dayColumns, days), "");

  const ahead = av.off.filter((o) => o.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  if (ahead.length) {
    lines.push(`**${CARD.offHeading}**`, "");
    for (const o of ahead.slice(0, CARD_OFF_MAX)) {
      const span = o.from === o.to ? LINES.spanOne(dated(o.from)) : LINES.spanJoin(dated(o.from), dated(o.to));
      lines.push(`- ${CARD.offSpan(span, fromToday(today, o.from > today ? o.from : today))}`);
    }
    if (ahead.length > CARD_OFF_MAX) lines.push(`- ${CARD.offMore(ahead.length - CARD_OFF_MAX)}`);
    lines.push("");
  }

  const last = localDate(new Date(now.getTime() + av.horizon * DAY_MS), av.zone);
  lines.push(CARD.horizon(dated(last), av.horizon), CARD.notice(av.notice));
  return lines.join("\n");
}
