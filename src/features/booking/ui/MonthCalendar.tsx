"use client";

import { useRef } from "react";
import Icon from "@/components/Icon";
import { WEEKDAYS, localDate, weekdayOf } from "../model/availability";
import type { BookingView } from "../model/types";
import { BOOKINGS_WORDS as W, DAY_SHORT } from "../model/words";
import { shortDate } from "./parts";

/** The bookings under the local days of `zone` ("YYYY-MM-DD"), soonest first. Never the browser's zone: 23:30 in Sydney is that Sydney day. */
export function bookingsByDay(bookings: BookingView[], zone: string): Map<string, BookingView[]> {
  const days = new Map<string, BookingView[]>();
  for (const b of [...bookings].sort((a, c) => Date.parse(a.start) - Date.parse(c.start))) {
    const date = localDate(new Date(b.start), zone);
    days.set(date, [...(days.get(date) ?? []), b]);
  }
  return days;
}

/** The weeks of a "YYYY-MM" month, Monday first, each day a "YYYY-MM-DD" and the days outside the month null. */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = WEEKDAYS.indexOf(weekdayOf(`${month}-01`));
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** The month `by` months from a "YYYY-MM". */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}`;
}

const bookingsLabel = (date: string, n: number, today: boolean) => W.day(shortDate(date), n, today);

const nav = "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400";

/**
 * A month of days in the teacher's zone: a mark on each day with something in `days` (bookings, or free times in the
 * availability preview), today ringed, the chosen day pressed. Controlled: `month` ("YYYY-MM"), `chosen` and `today` ("YYYY-MM-DD", both in the zone) come from the caller.
 * Keyboard: Tab reaches the month's one day stop; the arrow keys move by a day or a week, Home and End to the ends of the month.
 */
export function MonthCalendar({ month, days, today, chosen, onMonth, onChoose, label = bookingsLabel, faded }: {
  month: string; days: Map<string, readonly unknown[]>; today: string; chosen: string | null; onMonth: (m: string) => void; onChoose: (date: string | null) => void;
  /** A day's name for a screen reader, from its "YYYY-MM-DD", its count and whether it is today. Bookings by default. */
  label?: (date: string, n: number, today: boolean) => string;
  /** Days drawn faded and struck through (the availability calendar's days off). */
  faded?: (date: string) => boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const weeks = monthGrid(month);
  const [y, m] = month.split("-").map(Number);
  const inMonth = (d: string | null) => !!d && d.startsWith(month);
  // the one day Tab stops on: the chosen day, else today, else the first
  const stop = inMonth(chosen) ? chosen : inMonth(today) ? today : `${month}-01`;

  const move = (e: React.KeyboardEvent, date: string) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" ? -7 : e.key === "ArrowDown" ? 7 : e.key === "Home" ? -99 : e.key === "End" ? 99 : 0;
    if (!by) return;
    e.preventDefault();
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Number(date.slice(8, 10));
    const next = Math.min(count, Math.max(1, by === -99 ? 1 : by === 99 ? count : day + by));
    box.current?.querySelector<HTMLButtonElement>(`[data-date="${month}-${String(next).padStart(2, "0")}"]`)?.focus();
  };

  return (
    <div ref={box} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button type="button" aria-label={W.prevMonth} onClick={() => onMonth(shiftMonth(month, -1))} className={nav}><Icon name="chevron-left" size={16} /></button>
        <h3 className="min-w-0 flex-1 text-center text-sm font-medium text-slate-100" aria-live="polite">{W.month(W.monthNames[m - 1], y)}</h3>
        <button type="button" aria-label={W.nextMonth} onClick={() => onMonth(shiftMonth(month, 1))} className={nav}><Icon name="chevron-right" size={16} /></button>
      </div>
      <div role="group" aria-label={W.weekdaysLabel} className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
        {WEEKDAYS.map((d) => <span key={d}>{DAY_SHORT[d]}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((date, i) => {
          if (!date) return <span key={i} aria-hidden="true" />;
          const n = days.get(date)?.length ?? 0;
          const on = date === chosen;
          const dim = !on && !!faded?.(date);
          return (
            <button key={date} type="button" data-date={date} tabIndex={date === stop ? 0 : -1} aria-label={label(date, n, date === today)} aria-pressed={on}
              onClick={() => onChoose(on ? null : date)} onKeyDown={(e) => move(e, date)}
              className={`relative flex h-11 min-w-0 flex-col items-center justify-center rounded-lg border text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${on ? "border-sky-500 bg-sky-500/20 text-sky-50" : date === today ? "border-sky-400/70 text-sky-200 hover:bg-slate-800" : "border-slate-800 text-slate-300 hover:bg-slate-800"}`}>
              <span className={dim ? "text-slate-600 line-through" : undefined}>{Number(date.slice(8, 10))}</span>
              {n > 0 ? <span aria-hidden="true" className="mt-0.5 h-1.5 min-w-1.5 rounded-full bg-sky-400" /> : <span aria-hidden="true" className="mt-0.5 h-1.5" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
