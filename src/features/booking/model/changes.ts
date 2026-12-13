import { type Availability, cleanAvailability, type DateSpan, type DatedRange, type Range, WEEKDAYS, type Weekday } from "./availability";
import { isOfferOp, parseOfferOp, type OfferOp } from "./offerChanges";
import type { Offer, OfferLength } from "./types";
import { DAY_NAMES, LINES, MONTH_NAMES, OFFER_LINES, REASONS } from "./words";

export type AvailabilityOp =
  | { op: "set_weekly"; day: Weekday; ranges: Range[] }
  | { op: "add_hours"; date: string; from: string; to: string }
  /** The same hours on every date from start_date to end_date (both included) that falls on one of `days`; null is every date. */
  | { op: "add_hours_range"; start_date: string; end_date: string; days: Weekday[] | null; from: string; to: string }
  | { op: "remove_hours"; date: string }
  | { op: "add_days_off"; from: string; to: string }
  | { op: "remove_days_off"; from: string; to: string };
export const MAX_OPS = 50;
/** How long a link for the teacher's AI agent works, in minutes. */
export const AI_LINK_MINUTES = 20;
/** Bad changes a link takes; the last of them ends it. */
export const AI_TRIES = 10;
/** The most days one add_hours_range may cover. */
export const RANGE_DAYS_MAX = 366;
/** The most characters a change (a request body, or a pasted result) may have. */
export const AI_BODY_MAX = 20_000;
/** One change an agent sends: to the hours, or to an offer. */
export type ChangeOp = AvailabilityOp | OfferOp;
export type ParsedChange = { ok: true; ops: ChangeOp[] } | { ok: false; reason: string };
export const hourOps = (ops: ChangeOp[]): AvailabilityOp[] => ops.filter((o): o is AvailabilityOp => !isOfferOp(o));
/** The offer ops of a change, each with its number in the whole change (from 1), for the reasons. */
export const offerOps = (ops: ChangeOp[]): { i: number; op: OfferOp }[] => ops.flatMap((op, n) => (isOfferOp(op) ? [{ i: n + 1, op }] : []));

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function isDate(d: unknown): d is string {
  if (typeof d !== "string" || !DATE.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}
const isTime = (t: unknown): t is string => typeof t === "string" && TIME.test(t) && minutes(t) % 15 === 0;

/** The date `days` days after a YYYY-MM-DD date. */
export const nextDay = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** The weekday of a YYYY-MM-DD date. attunr works it out, so an agent never has to. */
export const weekdayOf = (date: string): Weekday => WEEKDAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
const daysFrom = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** The dates an add_hours_range adds hours on, in order. */
function rangeDates(o: { start_date: string; end_date: string; days: Weekday[] | null }): string[] {
  const out: string[] = [];
  for (let d = o.start_date; d <= o.end_date; d = nextDay(d, 1)) if (!o.days || o.days.includes(weekdayOf(d))) out.push(d);
  return out;
}

/**
 * The text between the first and the last Markdown code fence, without its language tag, or the text itself when it has
 * no pair of fences. An agent's printed answer often has a sentence before the code block, or the block on one line.
 */
function unfence(text: string): string {
  const t = text.trim();
  const first = t.indexOf("```");
  const last = t.lastIndexOf("```");
  if (first < 0 || last <= first) return t;
  return t.slice(first + 3, last).replace(/^[a-zA-Z]*(?=\s|[{[])/, "").trim();
}

/** The reason a pair of times is wrong, or null. */
function hoursFault(i: number, o: { from?: unknown; to?: unknown }): string | null {
  if (!isTime(o.from)) return REASONS.badTime(i, "from", o.from);
  if (!isTime(o.to)) return REASONS.badTime(i, "to", o.to);
  return minutes(o.from) < minutes(o.to) ? null : REASONS.hoursOrder(i);
}

function spanFault(i: number, o: { from?: unknown; to?: unknown }): string | null {
  if (!isDate(o.from)) return REASONS.badDate(i, "from", o.from);
  if (!isDate(o.to)) return REASONS.badDate(i, "to", o.to);
  return o.from <= o.to ? null : REASONS.spanOrder(i);
}

/** An op, or the reason it is wrong. `i` counts from 1. */
function parseOp(i: number, raw: unknown): { op: ChangeOp } | { reason: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { reason: REASONS.notObject(i) };
  const o = raw as Record<string, unknown>;
  switch (o.op) {
    case "set_weekly": {
      if (typeof o.day !== "string" || !(WEEKDAYS as readonly string[]).includes(o.day)) return { reason: REASONS.badDay(i, o.day) };
      if (!Array.isArray(o.ranges)) return { reason: REASONS.badRanges(i) };
      const ranges: Range[] = [];
      for (const r of o.ranges) {
        if (!r || typeof r !== "object") return { reason: REASONS.badRanges(i) };
        const fault = hoursFault(i, r as Record<string, unknown>);
        if (fault) return { reason: fault };
        ranges.push({ from: (r as Range).from, to: (r as Range).to });
      }
      return { op: { op: "set_weekly", day: o.day as Weekday, ranges } };
    }
    case "add_hours": {
      if (!isDate(o.date)) return { reason: REASONS.badDate(i, "date", o.date) };
      const fault = hoursFault(i, o);
      if (fault) return { reason: fault };
      return { op: { op: "add_hours", date: o.date, from: o.from as string, to: o.to as string } };
    }
    case "add_hours_range": {
      if (!isDate(o.start_date)) return { reason: REASONS.badDate(i, "start_date", o.start_date) };
      if (!isDate(o.end_date)) return { reason: REASONS.badDate(i, "end_date", o.end_date) };
      if (o.start_date > o.end_date) return { reason: REASONS.rangeOrder(i) };
      if (daysFrom(o.start_date, o.end_date) + 1 > RANGE_DAYS_MAX) return { reason: REASONS.rangeTooLong(i, RANGE_DAYS_MAX) };
      let days: Weekday[] | null = null;
      if (o.days !== undefined && o.days !== null) {
        const list = o.days;
        if (!Array.isArray(list) || list.length === 0 || !list.every((d) => typeof d === "string" && (WEEKDAYS as readonly string[]).includes(d))) return { reason: REASONS.badDays(i, list) };
        days = WEEKDAYS.filter((d) => list.includes(d));
      }
      const fault = hoursFault(i, o);
      if (fault) return { reason: fault };
      const op = { op: "add_hours_range" as const, start_date: o.start_date, end_date: o.end_date, days, from: o.from as string, to: o.to as string };
      if (rangeDates(op).length === 0) return { reason: REASONS.noDates(i) };
      return { op };
    }
    case "remove_hours":
      if (!isDate(o.date)) return { reason: REASONS.badDate(i, "date", o.date) };
      return { op: { op: "remove_hours", date: o.date } };
    case "add_days_off":
    case "remove_days_off": {
      const fault = spanFault(i, o);
      if (fault) return { reason: fault };
      return { op: { op: o.op, from: o.from as string, to: o.to as string } };
    }
    default:
      return parseOfferOp(i, o) ?? { reason: REASONS.unknownOp(i, o.op) };
  }
}

/** The ops in a request body `{ changes: [...] }` (an object, a JSON string, or JSON in a code fence), or why not. Nothing partial. */
export function parseChange(raw: unknown): ParsedChange {
  let body = raw;
  if (typeof raw === "string") {
    try {
      body = JSON.parse(unfence(raw));
    } catch {
      return { ok: false, reason: REASONS.notJson };
    }
  }
  const list = body && typeof body === "object" ? (body as Record<string, unknown>).changes : undefined;
  if (!Array.isArray(list)) return { ok: false, reason: REASONS.noList };
  if (list.length === 0) return { ok: false, reason: REASONS.empty };
  if (list.length > MAX_OPS) return { ok: false, reason: REASONS.tooMany(list.length, MAX_OPS) };
  const ops: ChangeOp[] = [];
  for (let n = 0; n < list.length; n++) {
    const r = parseOp(n + 1, list[n]);
    if ("reason" in r) return { ok: false, reason: r.reason };
    ops.push(r.op);
  }
  return { ok: true, ops };
}

/**
 * The availability with the hours ops applied in order, or null when the result is not a valid availability (too many
 * entries). Offer ops are left for `applyOfferOps`.
 */
export function applyChange(av: Availability, all: ChangeOp[]): Availability | null {
  const ops = hourOps(all);
  let weekly = { ...av.weekly };
  let extra: DatedRange[] = av.extra.map((e) => ({ ...e }));
  let off: DateSpan[] = av.off.map((o) => ({ ...o }));
  for (const o of ops) {
    if (o.op === "set_weekly") weekly = { ...weekly, [o.day]: o.ranges.map((r) => ({ ...r })) };
    else if (o.op === "add_hours") extra.push({ date: o.date, from: o.from, to: o.to });
    else if (o.op === "add_hours_range") for (const date of rangeDates(o)) extra.push({ date, from: o.from, to: o.to });
    else if (o.op === "remove_hours") extra = extra.filter((e) => e.date !== o.date);
    else if (o.op === "add_days_off") off.push({ from: o.from, to: o.to });
    else off = off.filter((s) => !(s.from >= o.from && s.to <= o.to));
  }
  return cleanAvailability({ ...av, weekly, extra, off });
}

/** "15:00" as "3pm", "09:30" as "9:30am". */
export const clock = (hhmm: string) => {
  const h = Number(hhmm.slice(0, 2));
  const m = hhmm.slice(3, 5);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m === "00" ? "" : `:${m}`}${h < 12 ? "am" : "pm"}`;
};
export const times = (r: Range) => LINES.timeTo(clock(r.from), clock(r.to));
const day = (date: string) => `${new Date(`${date}T00:00:00Z`).getUTCDate()} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
/** "2026-12-16" as "Wed 16 Dec 2026". */
export const dated = (date: string) => `${DAY_NAMES[weekdayOf(date)].slice(0, 3)} ${day(date)}`;
const span = (from: string, to: string) => (from === to ? LINES.spanOne(dated(from)) : LINES.spanJoin(dated(from), dated(to)));

type AddHours = Extract<AvailabilityOp, { op: "add_hours" }>;

/**
 * One short line per op, joined with "; ", for the teacher to read back. A run of add_hours with the same times on
 * days in a row, or on the same weekday week after week, is one line: a month of daily hours reads as one line, not 31.
 */
export function describeChange(all: ChangeOp[], offers: Pick<Offer, "id" | "name">[] = []): string {
  const ops = hourOps(all);
  const lines: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const o = ops[i];
    if (o.op === "add_hours") {
      const run = addHoursRun(ops, i);
      if (run.length > 1) {
        const first = run[0], last = run[run.length - 1];
        const s = span(first.date, last.date);
        const weekly = nextDay(first.date, 7) === run[1].date;
        lines.push(weekly ? LINES.addHoursWeekly(DAY_NAMES[weekdayOf(first.date)], s, times(o)) : LINES.addHoursDaily(s, times(o)));
        i += run.length - 1;
        continue;
      }
    }
    lines.push(describeOp(o));
  }
  for (const { op } of offerOps(all)) lines.push(describeOffer(op, offers));
  return lines.join("; ");
}

const priceWord = (cents: number) => (cents === 0 ? OFFER_LINES.free : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`);
const lengthsLine = (ls: OfferLength[]) => OFFER_LINES.lengths(ls.map((l) => OFFER_LINES.lengthPrice(l.minutes, priceWord(l.priceCents))));

/** An offer op as the teacher reads it back: the offer by its name, and what is set. */
function describeOffer(op: OfferOp, offers: Pick<Offer, "id" | "name">[]): string {
  const nameOf = (id: string) => offers.find((o) => o.id === id)?.name ?? id;
  if (op.op === "remove_offer") return OFFER_LINES.remove(nameOf(op.id));
  const f = op.fields;
  const parts: string[] = [];
  if (op.op === "update_offer" && f.name) parts.push(OFFER_LINES.renamed(f.name));
  if (f.kind) parts.push(OFFER_LINES.kind[f.kind]);
  if (f.lengths) parts.push(f.kind === "package" && f.lessons ? OFFER_LINES.packageOf(f.lessons, f.lengths[0].minutes, priceWord(f.lengths[0].priceCents)) : lengthsLine(f.lengths));
  else if (f.lessons !== undefined) parts.push(OFFER_LINES.lessons(f.lessons));
  if (f.pay) parts.push(OFFER_LINES.pay[f.pay]);
  if (f.once !== undefined) parts.push(OFFER_LINES.once[f.once ? "yes" : "no"]);
  if (f.enabled !== undefined) parts.push(OFFER_LINES.enabled[f.enabled ? "yes" : "no"]);
  if (f.description !== undefined) parts.push(OFFER_LINES.description);
  const what = parts.join(OFFER_LINES.join);
  return op.op === "add_offer" ? OFFER_LINES.add(f.name ?? "", what) : OFFER_LINES.update(nameOf(op.id), what);
}

/** The add_hours ops from `i` on with the same times, a day or a week apart (the step set by the first two). */
function addHoursRun(ops: AvailabilityOp[], i: number): AddHours[] {
  const first = ops[i] as AddHours;
  const run = [first];
  let step = 0;
  for (let j = i + 1; j < ops.length; j++) {
    const o = ops[j];
    if (o.op !== "add_hours" || o.from !== first.from || o.to !== first.to) break;
    const prev = run[run.length - 1].date;
    if (step === 0) step = nextDay(prev, 1) === o.date ? 1 : nextDay(prev, 7) === o.date ? 7 : -1;
    if (step < 0 || nextDay(prev, step) !== o.date) break;
    run.push(o);
  }
  return run;
}

function describeOp(o: AvailabilityOp): string {
  switch (o.op) {
    case "set_weekly":
      return o.ranges.length === 0 ? LINES.weeklyCleared(DAY_NAMES[o.day]) : LINES.weekly(DAY_NAMES[o.day], o.ranges.map(times).join(LINES.hoursJoin));
    case "add_hours":
      return LINES.addHours(dated(o.date), times(o));
    case "add_hours_range": {
      const s = span(o.start_date, o.end_date);
      return o.days ? LINES.addHoursWeekly(LINES.dayList(o.days.map((d) => DAY_NAMES[d])), s, times(o)) : LINES.addHoursDaily(s, times(o));
    }
    case "remove_hours":
      return LINES.removeHours(dated(o.date));
    case "add_days_off":
      return LINES.daysOff(span(o.from, o.to));
    case "remove_days_off":
      return LINES.removeDaysOff(span(o.from, o.to));
  }
}
