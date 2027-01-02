"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { Button } from "@/components/ui";
import { WEEKDAYS, localDate, weekdayOf } from "../model/availability";
import { DAY_SHORT, MONTH_NAMES, STUDENT_WORDS as W } from "../model/words";
import { shortDate } from "./parts";

/*
 * Times on the student's side are in the browser's zone, worked out with `Intl` from the UTC instants the server sends.
 * Wording of a time matches the booked email: "Wednesday 9 December 2026, 3:00 pm".
 */

/** The device's time zone, or UTC when the browser doesn't say. */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** A zone as a person reads it: "America/New York". */
export const zoneName = (zone: string): string => zone.replace(/_/g, " ");

/** "3:00 pm" in `zone`. */
export function clock(iso: string, zone: string): string {
  return new Intl.DateTimeFormat("en-AU", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).replace(/\s+/g, " ").toLowerCase();
}

/** "Wed 9 Dec, 3:00 pm" in `zone`. */
export const shortWhen = (iso: string, zone: string): string => `${shortDate(localDate(new Date(iso), zone))}, ${clock(iso, zone)}`;

/** "Wednesday 9 December 2026, 3:00 pm" in `zone`. */
export function longWhen(iso: string, zone: string): string {
  const date = new Intl.DateTimeFormat("en-AU", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)).replace(/,/g, "");
  return `${date}, ${clock(iso, zone)}`;
}

export type Day = { date: string; times: { start: string; label: string }[] };

/** The starts (UTC ISO, ascending) under the local days of `zone`, in order. */
export function groupByDay(starts: string[], zone: string): Day[] {
  const days: Day[] = [];
  for (const start of starts) {
    const date = localDate(new Date(start), zone);
    const last = days[days.length - 1];
    const time = { start, label: clock(start, zone) };
    if (last?.date === date) last.times.push(time);
    else days.push({ date, times: [time] });
  }
  return days;
}

/** "YYYY-MM-DD" moved by `n` days. */
const addDays = (date: string, n: number): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
/** The Monday on or before a date. */
const mondayOf = (date: string): string => addDays(date, -WEEKDAYS.indexOf(weekdayOf(date)));
const dayMonth = (date: string) => `${Number(date.slice(8, 10))} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;

/**
 * The free times as a week of days (a day with no time can't be chosen) and the times of the chosen day. Opens on the
 * day of `chosen`, or the first day with a time. The parent keys it by offer, so a new offer opens it afresh.
 */
export function SlotPickerView({ starts, zone, chosen, onChoose }: { starts: string[]; zone: string; chosen: string | null; onChoose: (start: string) => void }) {
  const days = groupByDay(starts, zone);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const first = chosen ? localDate(new Date(chosen), zone) : days[0]?.date ?? null;
  const [day, setDay] = useState<string | null>(first);
  const [week, setWeek] = useState<string | null>(first ? mondayOf(first) : null);
  if (!days.length || !week) return null;
  const firstWeek = mondayOf(days[0].date);
  const lastWeek = mondayOf(days[days.length - 1].date);
  const open = day ? byDate.get(day) : undefined;
  const dates = WEEKDAYS.map((_, i) => addDays(week, i));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button size="icon-md" className="pointer-coarse:size-10!" aria-label={W.prevWeek} title={W.prevWeek} disabled={week <= firstWeek} onClick={() => setWeek(addDays(week, -7))}><Icon name="chevron-left" size={14} /></Button>
        <span className="text-sm font-medium text-slate-200" aria-live="polite">{`${dayMonth(dates[0])} – ${dayMonth(dates[6])}`}</span>
        <Button size="icon-md" className="pointer-coarse:size-10!" aria-label={W.nextWeek} title={W.nextWeek} disabled={week >= lastWeek} onClick={() => setWeek(addDays(week, 7))}><Icon name="chevron-right" size={14} /></Button>
      </div>
      <div role="group" aria-label={W.daysLabel} className="grid grid-cols-7 gap-1">
        {dates.map((date) => {
          const has = byDate.get(date);
          const on = date === day;
          return (
            <button key={date} type="button" disabled={!has} aria-pressed={on} aria-label={W.day(shortDate(date), has?.times.length ?? 0)} onClick={() => setDay(date)}
              className={`flex min-w-0 flex-col items-center rounded-lg border px-0.5 py-1.5 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:border-transparent disabled:text-slate-600 ${on ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>
              <span>{DAY_SHORT[weekdayOf(date)]}</span>
              <span className="text-sm font-medium tabular-nums">{Number(date.slice(8, 10))}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <div role="group" aria-label={W.timesOn(shortDate(open.date))} className="flex flex-col gap-2">
          <span className="text-sm text-slate-300">{W.timesOn(shortDate(open.date))}</span>
          <div className="flex flex-wrap gap-1.5">
            {open.times.map((t) => (
              <button key={t.start} type="button" aria-pressed={t.start === chosen} onClick={() => onChoose(t.start)}
                className={`rounded-lg border px-3 py-1.5 text-sm tabular-nums transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${t.start === chosen ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>{t.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
