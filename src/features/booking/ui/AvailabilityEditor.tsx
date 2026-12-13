"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/Icon";
import { Button, Checkbox, Modal, Notice, NumberField, Select } from "@/components/ui";
import { LIMITS, WEEKDAYS, localDate, type Availability, type Range, type Weekday } from "../model/availability";
import { DAY_NAMES, PAGE_WORDS as W } from "../model/words";
import { AvailabilityCalendar } from "./AvailabilityCalendar";
import { TIME, rangeError, toMinutes } from "./ranges";
import { Heading, SaveBar, errorLine, help, input, panel, primary, shortDate } from "./parts";

/** A time box wide enough for "03:00 PM" where the browser shows 12-hour times, and sharing a phone's width in a row of two. */
const timeWidth = "min-w-0 flex-1 px-2 sm:w-[8.5rem] sm:flex-none";


/** JSON with every object's keys sorted, so the same value always gives the same text (Postgres `jsonb` hands keys back in its own order). */
const sortedJson = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x));

/** The same config, field by field, whatever order the keys come in: what the Save bar compares. */
export const sameAvailability = (a: Availability, b: Availability): boolean => sortedJson(a) === sortedJson(b);

/** A day switched on with no hours of its own gets these. */
const DEFAULT_RANGE: Range = { from: "09:00", to: "17:00" };

/** The next range after a day's last one: an hour after it ends, an hour long, or the default when it doesn't fit. */
function nextRange(ranges: Range[]): Range {
  const last = ranges[ranges.length - 1];
  if (!last || !TIME.test(last.to)) return DEFAULT_RANGE;
  const start = toMinutes(last.to) + 60;
  if (start + 60 > 24 * 60 - 15) return DEFAULT_RANGE;
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { from: hhmm(start), to: hhmm(start + 60) };
}

const STEPS = [15, 30, 60] as const;
const GAPS = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120];

/** Every zone the browser knows, grouped by region, with the current one kept even when the list lacks it (UTC). */
function zoneGroups(current: string) {
  let zones: string[] = [];
  try {
    zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    zones = [];
  }
  if (!zones.includes(current)) zones = [current, ...zones];
  const groups = new Map<string, { value: string; label: string }[]>();
  for (const z of zones) {
    const region = z.includes("/") ? z.slice(0, z.indexOf("/")) : "Other";
    groups.set(region, [...(groups.get(region) ?? []), { value: z, label: z.replace(/_/g, " ") }]);
  }
  return [...groups.entries()].map(([label, options]) => ({ label, options }));
}

function DayRow({ day, ranges, onRanges, onToggle, onCopy }: { day: Weekday; ranges: Range[]; onRanges: (r: Range[]) => void; onToggle: (on: boolean) => void; onCopy: () => void }) {
  const name = DAY_NAMES[day];
  const on = ranges.length > 0;
  return (
    <li className="flex flex-col gap-2 border-t border-slate-800 py-3 first:border-t-0 sm:flex-row sm:items-start sm:gap-4">
      <div className="w-32 shrink-0 pt-1.5"><Checkbox checked={on} onChange={onToggle}><span className="text-sm text-slate-200">{name}</span></Checkbox></div>
      {!on ? (
        <span className="pt-1.5 text-sm text-slate-500">{W.notTeaching}</span>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {ranges.map((r, i) => {
            const error = rangeError(r);
            return (
              <div key={i} className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <input type="time" step={900} className={`${input} ${timeWidth}`} aria-label={W.from(name)} aria-invalid={!!error || undefined} value={r.from} onChange={(e) => onRanges(ranges.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} />
                  <span className="text-xs text-slate-400">{W.to}</span>
                  <input type="time" step={900} className={`${input} ${timeWidth}`} aria-label={W.until(name)} aria-invalid={!!error || undefined} value={r.to} onChange={(e) => onRanges(ranges.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} />
                  <Button size="icon-md" aria-label={W.removeRange(name, r.from, r.to)} title={W.removeRange(name, r.from, r.to)} onClick={() => onRanges(ranges.filter((_, j) => j !== i))}><Icon name="x" size={14} /></Button>
                </div>
                {error && <span className={errorLine}>{error}</span>}
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" aria-label={W.addHoursOn(name)} disabled={ranges.length >= LIMITS.rangesPerDay} onClick={() => onRanges([...ranges, nextRange(ranges)])}><Icon name="plus" size={12} />{W.addHours}</Button>
            <Button size="sm" aria-label={W.copyDayOf(name)} onClick={onCopy}><Icon name="copy" size={12} />{W.copyDay}</Button>
          </div>
          {ranges.length >= LIMITS.rangesPerDay && <span className={help}>{W.tooManyRanges}</span>}
        </div>
      )}
    </li>
  );
}

function CopyDay({ from, onCopy, onClose }: { from: Weekday; onCopy: (days: Weekday[]) => void; onClose: () => void }) {
  const [days, setDays] = useState<Weekday[]>([]);
  return (
    <Modal title={W.copyTitle(DAY_NAMES[from])} narrow onClose={onClose}>
      <p className="mb-3 text-sm text-slate-300">{W.copyBody}</p>
      <div className="mb-4 flex flex-col gap-2">
        {WEEKDAYS.filter((d) => d !== from).map((d) => (
          <Checkbox key={d} checked={days.includes(d)} onChange={(on) => setDays(on ? [...days, d] : days.filter((x) => x !== d))}><span className="text-sm">{DAY_NAMES[d]}</span></Checkbox>
        ))}
      </div>
      <Button className={primary} disabled={days.length === 0} onClick={() => onCopy(days)}>{W.copyHours}</Button>
    </Modal>
  );
}

export type HoursMode = "hand" | "ai";

/** Any hours at all, weekly or on a date: a teacher with none is asked how they want to set them. */
export const hasHours = (av: Availability): boolean => av.extra.length > 0 || WEEKDAYS.some((d) => av.weekly[d].length > 0);

/** The two ways to set hours as cards to choose from (`big`, on a first visit with no hours), else as a switch of two buttons. */
function HowToSet({ mode, onMode, big }: { mode: HoursMode | null; onMode: (m: HoursMode) => void; big: boolean }) {
  const ways = [
    { m: "hand" as const, icon: "pencil" as const, label: W.byHand, helpText: W.byHandHelp },
    { m: "ai" as const, icon: "sparkles" as const, label: W.withAi, helpText: W.withAiHelp },
  ];
  if (big)
    return (
      <section className={panel}>
        <Heading>{W.howHeading}</Heading>
        <div className="grid gap-3 sm:grid-cols-2">
          {ways.map((w) => (
            <button key={w.m} type="button" onClick={() => onMode(w.m)} className="flex flex-col items-start gap-1 rounded-xl border border-slate-700 bg-slate-950/40 p-4 text-left transition-colors hover:border-sky-500">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-100"><Icon name={w.icon} size={14} />{w.label}</span>
              <span className={help}>{w.helpText}</span>
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <div role="group" aria-label={W.howLabel} className="flex flex-wrap gap-2">
      {ways.map((w) => (
        <Button key={w.m} aria-pressed={mode === w.m} className={mode === w.m ? primary : ""} onClick={() => onMode(w.m)}><Icon name={w.icon} size={12} />{w.label}</Button>
      ))}
    </div>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {label}
      {children}
    </label>
  );
}

/** Extra hours on single dates, and days off as a span of dates: a list of each with Remove, and a small form to add one. */
function Dates({ draft, onChange, today }: { draft: Availability; onChange: (av: Availability) => void; today: string }) {
  const [extra, setExtra] = useState({ date: "", from: "15:00", to: "19:00" });
  const [extraError, setExtraError] = useState<string | null>(null);
  const [off, setOff] = useState({ from: "", to: "" });
  const [offError, setOffError] = useState<string | null>(null);

  const addExtra = () => {
    const error = !extra.date ? W.dateMissing : rangeError(extra);
    setExtraError(error);
    if (error) return;
    onChange({ ...draft, extra: [...draft.extra, { ...extra }].sort((a, b) => a.date.localeCompare(b.date) || a.from.localeCompare(b.from)) });
  };
  const addOff = () => {
    const to = off.to || off.from;
    const error = !off.from ? W.dateMissing : to < off.from ? W.spanOrder : null;
    setOffError(error);
    if (error) return;
    onChange({ ...draft, off: [...draft.off, { from: off.from, to }].sort((a, b) => a.from.localeCompare(b.from)) });
    setOff({ from: "", to: "" });
  };

  return (
    <section className={panel}>
      <Heading>{W.datesHeading}</Heading>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-slate-200">{W.extraHeading}</h3>
          <p className={help}>{W.extraHelp}</p>
          {draft.extra.length === 0 ? <p className="text-sm text-slate-500">{W.noExtra}</p> : (
            <ul className="flex flex-col gap-1">
              {draft.extra.map((e, i) => {
                const line = W.extraLine(shortDate(e.date), e.from, e.to);
                return (
                  <li key={`${e.date}-${e.from}-${i}`} className="flex items-center gap-2 text-sm text-slate-300">
                    <span className={e.date < today ? "text-slate-500" : ""}>{line}{e.date < today && ` (${W.past})`}</span>
                    <Button size="icon-sm" aria-label={W.removeExtra(line)} title={W.removeExtra(line)} onClick={() => onChange({ ...draft, extra: draft.extra.filter((_, j) => j !== i) })}><Icon name="x" size={12} /></Button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <Labelled label={W.dateLabel}><input type="date" className={input} min={today} value={extra.date} onChange={(e) => setExtra({ ...extra, date: e.target.value })} /></Labelled>
            <Labelled label={W.fromLabel}><input type="time" step={900} className={`${input} w-[8.5rem]`} value={extra.from} onChange={(e) => setExtra({ ...extra, from: e.target.value })} /></Labelled>
            <Labelled label={W.untilLabel}><input type="time" step={900} className={`${input} w-[8.5rem]`} value={extra.to} onChange={(e) => setExtra({ ...extra, to: e.target.value })} /></Labelled>
            <Button disabled={draft.extra.length >= LIMITS.extra} onClick={addExtra}><Icon name="plus" size={12} />{W.addHours}</Button>
          </div>
          {extraError && <span role="alert" className={errorLine}>{extraError}</span>}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-slate-200">{W.offHeading}</h3>
          <p className={help}>{W.offHelp}</p>
          {draft.off.length === 0 ? <p className="text-sm text-slate-500">{W.noOff}</p> : (
            <ul className="flex flex-col gap-1">
              {draft.off.map((o, i) => {
                const line = W.offLine(shortDate(o.from), shortDate(o.to));
                return (
                  <li key={`${o.from}-${o.to}-${i}`} className="flex items-center gap-2 text-sm text-slate-300">
                    <span className={o.to < today ? "text-slate-500" : ""}>{line}{o.to < today && ` (${W.past})`}</span>
                    <Button size="icon-sm" aria-label={W.removeOff(line)} title={W.removeOff(line)} onClick={() => onChange({ ...draft, off: draft.off.filter((_, j) => j !== i) })}><Icon name="x" size={12} /></Button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <Labelled label={W.firstDayLabel}><input type="date" className={input} min={today} value={off.from} onChange={(e) => setOff({ ...off, from: e.target.value })} /></Labelled>
            <Labelled label={W.lastDayLabel}><input type="date" className={input} min={off.from || today} value={off.to} onChange={(e) => setOff({ ...off, to: e.target.value })} /></Labelled>
            <Button disabled={draft.off.length >= LIMITS.off} onClick={addOff}><Icon name="plus" size={12} />{W.addDaysOff}</Button>
          </div>
          {offError && <span role="alert" className={errorLine}>{offError}</span>}
        </div>
      </div>
    </section>
  );
}

/**
 * The Availability tab as drawn from its state: the line about booked lessons outside the saved hours, then the two
 * ways to set hours (cards on a first visit, a switch after). Set hours yourself has the zone, a row per weekday, Dates
 * and the booking rules; Set hours with AI has the AI box. Both have the calendar of free times from the draft, where
 * a time or a whole day is taken off and a day's date-only hours changed, and a Save bar while the draft differs from
 * the saved hours. `lengths` are the lesson lengths the calendar can show (the offers').
 */
export function AvailabilityEditorView({ draft, saved, outside, onChange, onSave, onDiscard, busy, error, deviceZone, lengths, now, aiPanel, startMode }: {
  draft: Availability;
  saved: Availability;
  outside: number;
  onChange: (av: Availability) => void;
  onSave: () => void;
  onDiscard: () => void;
  busy: boolean;
  error: string | null;
  /** This device's zone, offered when it differs from the draft's. */
  deviceZone: string | null;
  lengths: number[];
  now: Date;
  /** The AI box (`AiPrompt`), the whole of Set hours with AI above the calendar. */
  aiPanel?: ReactNode;
  /** The way shown first: null asks with two cards until the teacher chooses. */
  startMode?: HoursMode | null;
}) {
  const [mode, setMode] = useState<HoursMode | null>(startMode === undefined ? "hand" : startMode);
  const [changingZone, setChangingZone] = useState(false);
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  // a day switched off and on again gets its hours back
  const remembered = useRef<Partial<Record<Weekday, Range[]>>>({});
  const zones = useMemo(() => (changingZone ? zoneGroups(draft.zone) : []), [changingZone, draft.zone]);
  const today = localDate(now, draft.zone);
  const lengthOptions = lengths.length ? [...new Set(lengths)].sort((a, b) => a - b) : [60];
  const previewMinutes = minutes !== null && lengthOptions.includes(minutes) ? minutes : lengthOptions[0];
  const dirty = !sameAvailability(draft, saved);
  const invalid = WEEKDAYS.some((d) => draft.weekly[d].some((r) => rangeError(r)));

  const setDay = (day: Weekday, ranges: Range[]) => onChange({ ...draft, weekly: { ...draft.weekly, [day]: ranges } });
  const toggleDay = (day: Weekday, on: boolean) => {
    if (on) setDay(day, remembered.current[day]?.length ? remembered.current[day]! : [DEFAULT_RANGE]);
    else {
      remembered.current[day] = draft.weekly[day];
      setDay(day, []);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {outside > 0 && <Notice tone="warn" icon={<Icon name="alert-triangle" size={14} />}>{W.outside(outside)}</Notice>}
      <HowToSet mode={mode} onMode={setMode} big={mode === null} />
      {mode === "ai" && aiPanel}
      {mode === "hand" && (
        <>

        <section className={panel}>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-slate-200">{W.zoneLine(draft.zone)}</p>
            {deviceZone && deviceZone !== draft.zone && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{W.deviceZone(deviceZone)}</span>
                <Button size="sm" onClick={() => onChange({ ...draft, zone: deviceZone })}>{W.deviceZoneButton(deviceZone)}</Button>
              </div>
            )}
            {changingZone ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">{W.zoneLabel}</span>
                <Select aria-label={W.zoneLabel} value={draft.zone} groups={zones} onChange={(zone) => onChange({ ...draft, zone })} className="max-w-full min-w-0 flex-1 sm:flex-none sm:w-72" />
              </div>
            ) : (
              <Button size="sm" className="self-start" onClick={() => setChangingZone(true)}><Icon name="pencil" size={12} />{W.changeZone}</Button>
            )}
          </div>
        </section>

        <section className={panel}>
          <Heading helpText={W.weeklyHelp}>{W.weeklyHeading}</Heading>
          <ul>
            {WEEKDAYS.map((d) => <DayRow key={d} day={d} ranges={draft.weekly[d]} onRanges={(r) => setDay(d, r)} onToggle={(on) => toggleDay(d, on)} onCopy={() => setCopyFrom(d)} />)}
          </ul>
        </section>

        <Dates draft={draft} onChange={onChange} today={today} />

        <section className={panel}>
          <Heading>{W.rulesHeading}</Heading>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-xs text-slate-400">
              <span>{W.stepLabel}</span>
              <Select aria-label={W.stepLabel} value={draft.step} options={STEPS.map((s) => ({ value: s, label: W.minutes(s) }))} onChange={(step) => onChange({ ...draft, step })} className="w-40" />
            </div>
            <div className="flex flex-col gap-1 text-xs text-slate-400">
              <span>{W.gapLabel}</span>
              <Select aria-label={W.gapLabel} value={draft.gap} options={GAPS.map((g) => ({ value: g, label: g === 0 ? W.noGap : W.minutes(g) }))} onChange={(gap) => onChange({ ...draft, gap })} className="w-40" />
            </div>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              {W.noticeLabel}
              <NumberField aria-label={W.noticeLabel} value={draft.notice} min={0} max={LIMITS.noticeMax} onCommit={(notice) => onChange({ ...draft, notice })} className={`${input} w-24`} />
              <span className="text-slate-500">{W.noticeHelp}</span>
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              {W.horizonLabel}
              <NumberField aria-label={W.horizonLabel} value={draft.horizon} min={1} max={LIMITS.horizonMax} onCommit={(horizon) => onChange({ ...draft, horizon })} className={`${input} w-24`} />
            </label>
          </div>
        </section>
        </>
      )}

      {mode !== null && <section className={panel}>
        <Heading helpText={W.calendarHelp}>{W.calendarHeading}</Heading>
        <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
          <span>{W.previewLength}</span>
          <Select aria-label={W.previewLength} value={previewMinutes} options={lengthOptions.map((m) => ({ value: m, label: W.minutes(m) }))} onChange={setMinutes} size="sm" />
        </div>
        {invalid ? <p className="text-sm text-amber-300">{W.previewBroken}</p> : <AvailabilityCalendar av={draft} minutes={previewMinutes} now={now} onChange={onChange} />}
      </section>}

      {dirty && <SaveBar line={W.unsaved} onSave={onSave} onDiscard={onDiscard} busy={busy} error={error} canSave={!invalid} />}
      {copyFrom && (
        <CopyDay from={copyFrom} onClose={() => setCopyFrom(null)} onCopy={(days) => {
          const ranges = draft.weekly[copyFrom];
          onChange({ ...draft, weekly: { ...draft.weekly, ...Object.fromEntries(days.map((d) => [d, ranges.map((r) => ({ ...r }))])) } });
          setCopyFrom(null);
        }} />
      )}
    </div>
  );
}
