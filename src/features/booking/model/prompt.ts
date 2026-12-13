import type { Availability } from "./availability";
import type { Offer } from "./types";
import { AI_LINK_MINUTES, AI_TRIES, MAX_OPS, nextDay, weekdayOf } from "./changes";
import { DAY_NAMES, PROMPT } from "./words";

/** The calendar covers at least this many days from today, or the teacher's booking horizon when that is longer. */
export const CALENDAR_DAYS_MIN = 62;

/**
 * The dates from today on, each with its weekday, one week (Monday to Sunday) to a line: "Mon 2026-12-14, Tue 2026-12-15, …".
 * It runs to the Sunday after `days` days. An agent reads weekdays from here instead of working them out, which it gets wrong.
 */
export function calendar(today: string, days: number): string[] {
  const lines: string[] = [];
  let week: string[] = [];
  for (let n = 0; ; n++) {
    const d = nextDay(today, n);
    const wd = weekdayOf(d);
    week.push(`${DAY_NAMES[wd].slice(0, 3)} ${d}`);
    if (wd === "sun") {
      lines.push(week.join(", "));
      week = [];
      if (n >= days) return lines;
    }
  }
}

/** The calendar for a teacher's hours: at least `CALENDAR_DAYS_MIN` days, or as far ahead as lessons can be booked. */
export const calendarFor = (today: string, av: Availability): string[] => calendar(today, Math.max(av.horizon, CALENDAR_DAYS_MIN));

/** The change format: every op with an example, and the limit. The prompt carries it, and a GET on the link answers it. */
export function changeFormat(): string {
  return [PROMPT.opsHeading(MAX_OPS), ...PROMPT.ops.map((o) => `- ${o}`), PROMPT.rangeNote].join("\n");
}

/**
 * The text a teacher copies into their AI agent: the ask, today, the zone, the link and when it stops working (`expires`,
 * worded by `PROMPT.until`), the calendar of the dates ahead with their weekdays, the hours card (`hoursCard`, when the
 * link's answer carried one), the current availability, the steps and the change format. Nothing else about the teacher.
 */
export function buildPrompt(input: { ask: string; today: string; av: Availability; link: string; expires: string; card?: string; offers?: Offer[]; canTakePayment?: boolean }): string {
  const { ask, today, av, link, expires, card, offers = [], canTakePayment = false } = input;
  return [
    PROMPT.intro,
    "",
    PROMPT.askHeading,
    ask || PROMPT.askEmpty,
    "",
    PROMPT.contextHeading,
    PROMPT.today(today, DAY_NAMES[weekdayOf(today)]),
    PROMPT.zone(av.zone),
    PROMPT.link(link, AI_LINK_MINUTES, expires),
    PROMPT.get,
    "",
    PROMPT.calendarHeading,
    ...calendarFor(today, av),
    "",
    ...(card ? [PROMPT.cardHeading, "", card, "", "---", ""] : []),
    PROMPT.offersHeading,
    JSON.stringify(offers.map((o) => ({ id: o.id, kind: o.kind, name: o.name, description: o.description, lengths: o.lengths, lessons: o.lessons, pay: o.pay, once: o.once, enabled: o.enabled }))),
    PROMPT.payHere(canTakePayment),
    "",
    PROMPT.currentHeading,
    JSON.stringify(av),
    "",
    PROMPT.guideHeading,
    ...PROMPT.guide.map((s) => `- ${s}`),
    PROMPT.guideNote,
    "",
    PROMPT.cannot,
    "",
    PROMPT.stepsHeading,
    ...PROMPT.steps(link, AI_TRIES).map((s, i) => `${i + 1}. ${s}`),
    "",
    changeFormat(),
  ].join("\n");
}
