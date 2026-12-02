import { localNow } from "@/features/reminders/model";
import { cleanAvailability, weekdayOf, type Availability } from "../model/availability";
import { slotsFor } from "../model/slots";
import { DAY_SHORT, MONTH_NAMES, PAGE_WORDS as W } from "../model/words";

/** Days the preview shows. */
export const PREVIEW_DAYS = 28;

/** "Wed 9 Dec" for a "YYYY-MM-DD". */
export function shortDate(date: string): string {
  return `${DAY_SHORT[weekdayOf(date)]} ${Number(date.slice(8, 10))} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;
}

/** The free starts of the next 4 weeks from `av`, by local date in its zone. Null when `av` has a fault. */
export function previewDays(av: Availability, minutes: number, now: Date): { date: string; times: string[] }[] | null {
  const clean = cleanAvailability(av);
  if (!clean) return null;
  const starts = slotsFor({ ...clean, horizon: Math.min(clean.horizon, PREVIEW_DAYS) }, { minutes, busy: [], now });
  const days: { date: string; times: string[] }[] = [];
  for (const s of starts) {
    const l = localNow(s, clean.zone);
    const last = days[days.length - 1];
    if (last?.date === l.date) last.times.push(l.hhmm);
    else days.push({ date: l.date, times: [l.hhmm] });
  }
  return days;
}

/** A read-only list of the free times a student would see in the next 4 weeks, worked out from the draft (no lessons booked). */
export function AvailabilityPreview({ av, minutes, now }: { av: Availability; minutes: number; now: Date }) {
  const days = previewDays(av, minutes, now);
  if (!days) return <p className="text-sm text-amber-300">{W.previewBroken}</p>;
  if (days.length === 0) return <p className="text-sm text-slate-400">{W.previewNone}</p>;
  return (
    <ul className="flex max-h-96 flex-col overflow-y-auto rounded-lg border border-slate-800">
      {days.map((d) => (
        <li key={d.date} className="flex flex-col gap-1 border-t border-slate-800 px-3 py-2 first:border-t-0 sm:flex-row sm:gap-3">
          <span className="w-24 shrink-0 text-sm font-medium text-slate-200">{shortDate(d.date)}</span>
          <span className="flex flex-wrap gap-1.5">
            {d.times.map((t) => <span key={t} className="rounded border border-slate-700 px-1.5 py-0.5 text-xs tabular-nums text-slate-300">{t}</span>)}
          </span>
        </li>
      ))}
    </ul>
  );
}
