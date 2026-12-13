import { localNow, validZone } from "@/features/reminders/model";

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
/** "HH:MM" on quarter hours, from < to. */
export type Range = { from: string; to: string };
/** A range on one date, "YYYY-MM-DD". */
export type DatedRange = { date: string; from: string; to: string };
/** A start time taken off one date: no lesson starts at `at` ("HH:MM") on `date`, whatever the hours say. */
export type ClosedStart = { date: string; at: string };
/** Dates, both ends included, from <= to. */
export type DateSpan = { from: string; to: string };
export type Availability = {
  zone: string;
  weekly: Record<Weekday, Range[]>;
  extra: DatedRange[];
  off: DateSpan[];
  /** Start times the teacher took off single dates. Missing on hours saved before there were any. */
  closed?: ClosedStart[];
  step: 15 | 30 | 60;
  /** Hours before a lesson that it can still be booked. */
  notice: number;
  /** Days ahead that lessons can be booked. */
  horizon: number;
  /** Minutes kept free after a lesson. */
  gap: number;
};

export const LIMITS = { rangesPerDay: 6, extra: 200, off: 100, closed: 500, noticeMax: 168, horizonMax: 365, gapMax: 120 };

export function defaultAvailability(zone: string): Availability {
  const weekly = Object.fromEntries(WEEKDAYS.map((d) => [d, []])) as unknown as Record<Weekday, Range[]>;
  return { zone, weekly, extra: [], off: [], step: 30, notice: 12, horizon: 60, gap: 0 };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function validDate(d: unknown): d is string {
  if (typeof d !== "string" || !DATE.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

function validRange(r: unknown): r is Range {
  if (!r || typeof r !== "object") return false;
  const { from, to } = r as Record<string, unknown>;
  if (typeof from !== "string" || typeof to !== "string" || !TIME.test(from) || !TIME.test(to)) return false;
  const a = toMinutes(from);
  const b = toMinutes(to);
  return a < b && a % 15 === 0 && b % 15 === 0;
}

/** Sorted, with overlapping and touching ranges made one. */
export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => toMinutes(a.from) - toMinutes(b.from));
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && toMinutes(r.from) <= toMinutes(last.to)) {
      if (toMinutes(r.to) > toMinutes(last.to)) last.to = r.to;
    } else out.push({ from: r.from, to: r.to });
  }
  return out;
}

const intIn = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** A config from a request body or the database, or null when any part is wrong. Ranges are sorted and merged. */
export function cleanAvailability(raw: unknown): Availability | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!validZone(r.zone)) return null;
  if (r.step !== 15 && r.step !== 30 && r.step !== 60) return null;
  if (!intIn(r.notice, 0, LIMITS.noticeMax) || !intIn(r.horizon, 1, LIMITS.horizonMax) || !intIn(r.gap, 0, LIMITS.gapMax)) return null;
  if (!r.weekly || typeof r.weekly !== "object") return null;
  const w = r.weekly as Record<string, unknown>;
  const weekly = {} as Record<Weekday, Range[]>;
  for (const d of WEEKDAYS) {
    const day = w[d];
    if (!Array.isArray(day) || day.length > LIMITS.rangesPerDay || !day.every(validRange)) return null;
    weekly[d] = mergeRanges(day);
  }
  if (!Array.isArray(r.extra) || r.extra.length > LIMITS.extra) return null;
  const extra: DatedRange[] = [];
  for (const e of r.extra) {
    if (!e || typeof e !== "object" || !validDate((e as DatedRange).date) || !validRange(e)) return null;
    extra.push({ date: (e as DatedRange).date, from: (e as Range).from, to: (e as Range).to });
  }
  extra.sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from));
  if (!Array.isArray(r.off) || r.off.length > LIMITS.off) return null;
  const off: DateSpan[] = [];
  for (const o of r.off) {
    if (!o || typeof o !== "object") return null;
    const { from, to } = o as DateSpan;
    if (!validDate(from) || !validDate(to) || from > to) return null;
    off.push({ from, to });
  }
  off.sort((a, b) => a.from.localeCompare(b.from));
  const closed: ClosedStart[] = [];
  if (r.closed !== undefined) {
    if (!Array.isArray(r.closed) || r.closed.length > LIMITS.closed) return null;
    const seen = new Set<string>();
    for (const c of r.closed) {
      if (!c || typeof c !== "object") return null;
      const { date, at } = c as ClosedStart;
      if (!validDate(date) || typeof at !== "string" || !TIME.test(at)) return null;
      if (seen.has(`${date} ${at}`)) continue;
      seen.add(`${date} ${at}`);
      closed.push({ date, at });
    }
    closed.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  }
  return { zone: r.zone, weekly, extra, off, ...(closed.length ? { closed } : {}), step: r.step, notice: r.notice, horizon: r.horizon, gap: r.gap };
}

/** The UTC instant of a local date and time in a zone, or null when that local time does not exist (the hour skipped when clocks go forward). */
export function zonedToUtc(date: string, hhmm: string, zone: string): Date | null {
  if (!validDate(date) || !TIME.test(hhmm) || !validZone(zone)) return null;
  const asUtc = Date.parse(`${date}T${hhmm}:00Z`);
  const offsetAt = (ms: number) => {
    const l = localNow(new Date(ms), zone);
    return Date.parse(`${l.date}T${l.hhmm}:00Z`) - ms;
  };
  let guess = asUtc;
  for (let i = 0; i < 2; i++) guess = asUtc - offsetAt(guess);
  const back = localNow(new Date(guess), zone);
  return back.date === date && back.hhmm === hhmm ? new Date(guess) : null;
}

/** The zone's local date at an instant, "YYYY-MM-DD". */
export function localDate(at: Date, zone: string): string {
  return localNow(at, zone).date;
}

export function weekdayOf(date: string): Weekday {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return WEEKDAYS[(d + 6) % 7];
}

