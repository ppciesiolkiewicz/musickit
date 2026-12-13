"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Checkbox } from "@/components/ui";
import { localNow } from "@/features/reminders/model";
import { LIMITS, cleanAvailability, localDate, weekdayOf, type Availability, type DateSpan } from "../model/availability";
import { slotsFor } from "../model/slots";
import { DAY_NAMES, PAGE_WORDS as W } from "../model/words";
import { MonthCalendar } from "./MonthCalendar";
import { errorLine, help, input, shortDate } from "./parts";
import { rangeError } from "./ranges";

/** The free starts from `av` as far ahead as it takes bookings (`horizon`), by local date in its zone. Null when `av` has a fault. */
export function previewDays(av: Availability, minutes: number, now: Date): { date: string; times: string[] }[] | null {
  const clean = cleanAvailability(av);
  if (!clean) return null;
  const starts = slotsFor(clean, { minutes, busy: [], now });
  const days: { date: string; times: string[] }[] = [];
  for (const s of starts) {
    const l = localNow(s, clean.zone);
    const last = days[days.length - 1];
    if (last?.date === l.date) last.times.push(l.hhmm);
    else days.push({ date: l.date, times: [l.hhmm] });
  }
  return days;
}

/** The "YYYY-MM-DD" `by` days from `date`. */
export function addDays(date: string, by: number): string {
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + by);
  return t.toISOString().slice(0, 10);
}

export const isDayOff = (off: DateSpan[], date: string) => off.some((o) => o.from <= date && date <= o.to);

/** `off` with `date` made a day off, or taken out of every span that holds it (a span around it is split in two). */
export function setDayOff(off: DateSpan[], date: string, on: boolean): DateSpan[] {
  if (on) return isDayOff(off, date) ? off : [...off, { from: date, to: date }].sort((a, b) => a.from.localeCompare(b.from));
  return off.flatMap((o) => {
    if (date < o.from || date > o.to) return [o];
    return [...(o.from < date ? [{ from: o.from, to: addDays(date, -1) }] : []), ...(date < o.to ? [{ from: addDays(date, 1), to: o.to }] : [])];
  });
}

/** A chosen day: its free times, Day off, and its hours (weekly ones read-only, date-only ones with Remove, Add hours). */
function DayPanel({ av, date, times, today, onChange }: { av: Availability; date: string; times: string[]; today: string; onChange: (av: Availability) => void }) {
  const [add, setAdd] = useState({ from: "15:00", to: "19:00" });
  const [error, setError] = useState<string | null>(null);
  const short = shortDate(date);
  const off = isDayOff(av.off, date);
  const dayName = DAY_NAMES[weekdayOf(date)];
  const weekly = av.weekly[weekdayOf(date)];
  const extra = av.extra.map((e, i) => ({ e, i })).filter(({ e }) => e.date === date);
  const lastBookable = addDays(today, av.horizon);
  const offFull = !off && av.off.length >= LIMITS.off;

  const addHours = () => {
    const bad = rangeError(add);
    setError(bad);
    if (bad) return;
    onChange({ ...av, extra: [...av.extra, { date, ...add }].sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from)) });
  };

  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-slate-100">{W.previewOn(short)}</h3>
        {times.length === 0 ? <p className="text-sm text-slate-400">{W.previewNoneOnDay}</p> : (
          <span className="flex flex-wrap gap-1.5">
            {times.map((t) => <span key={t} className="rounded border border-slate-700 px-1.5 py-0.5 text-xs tabular-nums text-slate-300">{t}</span>)}
          </span>
        )}
      </div>
      {date < today ? <p className={help}>{W.dayPassed}</p> : (
        <>
          {date > lastBookable && <p className={help}>{W.pastHorizon(av.horizon)}</p>}
          <Checkbox checked={off} disabled={offFull} onChange={(on) => onChange({ ...av, off: setDayOff(av.off, date, on) })}><span className="text-sm text-slate-200">{W.dayOffLabel}</span></Checkbox>
          {off ? <p className="text-sm text-slate-400">{W.dayOffNote}</p> : (
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-medium text-slate-300">{W.dayHoursHeading}</h4>
              {weekly.length === 0 && extra.length === 0 && <p className="text-sm text-slate-500">{W.noHoursOnDay}</p>}
              {(weekly.length > 0 || extra.length > 0) && (
                <ul className="flex flex-col rounded-lg border border-slate-800">
                  {weekly.map((r, i) => (
                    <li key={`w${i}`} className="flex min-h-10 items-center border-t border-slate-800 px-3 py-1.5 text-sm text-slate-300 first:border-t-0">{W.weeklyOnDay(r.from, r.to, dayName)}</li>
                  ))}
                  {extra.map(({ e, i }) => {
                    const line = W.extraLine(short, e.from, e.to);
                    return (
                      <li key={`e${i}`} className="flex min-h-10 items-center justify-between gap-2 border-t border-slate-800 px-3 py-1.5 text-sm text-slate-200 first:border-t-0">
                        <span>{W.dateOnly(e.from, e.to)}</span>
                        <Button size="icon-sm" aria-label={W.removeExtra(line)} title={W.removeExtra(line)} onClick={() => onChange({ ...av, extra: av.extra.filter((_, j) => j !== i) })}><Icon name="x" size={12} /></Button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {weekly.length > 0 && <p className={help}>{W.weeklyOnDayHelp}</p>}
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  {W.fromLabel}
                  <input type="time" step={900} className={`${input} w-34`} aria-label={W.from(short)} value={add.from} onChange={(e) => setAdd({ ...add, from: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  {W.untilLabel}
                  <input type="time" step={900} className={`${input} w-34`} aria-label={W.until(short)} value={add.to} onChange={(e) => setAdd({ ...add, to: e.target.value })} />
                </label>
                <Button aria-label={W.addHoursOn(short)} disabled={av.extra.length >= LIMITS.extra} onClick={addHours}><Icon name="plus" size={12} />{W.addHours}</Button>
              </div>
              {error && <span role="alert" className={errorLine}>{error}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * The free times a student would see, worked out from the draft (no lessons booked), as a month calendar in the
 * draft's zone: days with free times marked, days off faded. It opens on the first day with a free time (today when
 * there is none); the chosen day's times and hours are under it, where its date-only hours and day off are changed.
 */
export function AvailabilityCalendar({ av, minutes, now, onChange }: { av: Availability; minutes: number; now: Date; onChange: (av: Availability) => void }) {
  const days = useMemo(() => previewDays(av, minutes, now), [av, minutes, now]);
  const today = localDate(now, av.zone);
  const [month, setMonth] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const byDay = useMemo(() => new Map((days ?? []).map((d) => [d.date, d.times])), [days]);

  if (!days) return <p className="text-sm text-amber-300">{W.previewBroken}</p>;

  // until the teacher picks a day, the calendar follows the first free day as the hours change
  const day = chosen === undefined ? days[0]?.date ?? today : chosen;
  const shown = month ?? (day ?? today).slice(0, 7);
  const off = (date: string) => isDayOff(av.off, date);
  return (
    <div className="flex flex-col gap-4">
      {days.length === 0 && <p className="text-sm text-slate-400">{W.calendarNone(av.horizon)}</p>}
      <MonthCalendar month={shown} days={byDay} today={today} chosen={day} onMonth={setMonth} onChoose={setChosen} faded={off}
        label={(date, n, isToday) => W.calendarDay(shortDate(date), n, isToday, off(date))} />
      {day && <DayPanel key={day} av={av} date={day} times={byDay.get(day) ?? []} today={today} onChange={(next) => {
        // an edit keeps this day chosen, even when it stops being the first free day
        setChosen(day);
        onChange(next);
      }} />}
    </div>
  );
}
