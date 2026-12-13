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

/** Any hours at all, weekly or on a date: a teacher with none is asked how they want to set them. */
export const hasHours = (av: Availability): boolean => av.extra.length > 0 || WEEKDAYS.some((d) => av.weekly[d].length > 0);

/** The two ways to set hours as cards, for a teacher with no hours yet: Set hours yourself opens the form, Set hours with AI the AI box. */
function HowToSet({ onHand, onAi }: { onHand: () => void; onAi?: () => void }) {
  const ways = [
    { key: "hand", icon: "pencil" as const, label: W.byHand, helpText: W.byHandHelp, on: onHand },
    ...(onAi ? [{ key: "ai", icon: "sparkles" as const, label: W.withAi, helpText: W.withAiHelp, on: onAi }] : []),
  ];
  return (
    <section className={panel}>
      <Heading>{W.howHeading}</Heading>
      <div className="grid gap-3 sm:grid-cols-2">
        {ways.map((w) => (
          <button key={w.key} type="button" onClick={w.on} className="flex flex-col items-start gap-1 rounded-xl border border-slate-700 bg-slate-950/40 p-4 text-left transition-colors hover:border-sky-500">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-100"><Icon name={w.icon} size={14} />{w.label}</span>
            <span className={help}>{w.helpText}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** A part of Set hours yourself: its name and a line of help over what it holds, a rule above all but the first. */
function Part({ title, helpText, children }: { title: string; helpText?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-slate-800 pt-4 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium text-slate-200">{title}</h3>
        {helpText && <p className={help}>{helpText}</p>}
      </div>
      {children}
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

/** Days off as a span of dates: a list with Remove, and a small form to add one. Single times and days are taken off in the calendar. */
function DaysOff({ draft, onChange, today }: { draft: Availability; onChange: (av: Availability) => void; today: string }) {
  const [off, setOff] = useState({ from: "", to: "" });
  const [offError, setOffError] = useState<string | null>(null);

  const addOff = () => {
    const to = off.to || off.from;
    const error = !off.from ? W.dateMissing : to < off.from ? W.spanOrder : null;
    setOffError(error);
    if (error) return;
    onChange({ ...draft, off: [...draft.off, { from: off.from, to }].sort((a, b) => a.from.localeCompare(b.from)) });
    setOff({ from: "", to: "" });
  };

  return (
    <Part title={W.offHeading} helpText={W.offHelp}>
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
    </Part>
  );
}

/**
 * Set hours yourself, inside its modal: the zone named, with Change time zone and the device's zone offered when it
 * differs; a row per weekday (switch, from–until boxes on quarter hours, Add hours, remove, Copy to other days in a
 * `Modal`); days off as a span; the booking rules.
 */
export function HoursForm({ draft, onChange, deviceZone, today }: { draft: Availability; onChange: (av: Availability) => void; deviceZone: string | null; today: string }) {
  const [changingZone, setChangingZone] = useState(false);
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);
  // a day switched off and on again gets its hours back
  const remembered = useRef<Partial<Record<Weekday, Range[]>>>({});
  const zones = useMemo(() => (changingZone ? zoneGroups(draft.zone) : []), [changingZone, draft.zone]);

  const setDay = (day: Weekday, ranges: Range[]) => onChange({ ...draft, weekly: { ...draft.weekly, [day]: ranges } });
  const toggleDay = (day: Weekday, on: boolean) => {
    if (on) setDay(day, remembered.current[day]?.length ? remembered.current[day]! : [DEFAULT_RANGE]);
    else {
      remembered.current[day] = draft.weekly[day];
      setDay(day, []);
    }
  };

  return (
    <>
    <Part title={W.zoneHeading}>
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
    </Part>
    <Part title={W.weeklyHeading} helpText={W.weeklyHelp}>
      <ul>
        {WEEKDAYS.map((d) => <DayRow key={d} day={d} ranges={draft.weekly[d]} onRanges={(r) => setDay(d, r)} onToggle={(on) => toggleDay(d, on)} onCopy={() => setCopyFrom(d)} />)}
      </ul>
    </Part>
    <DaysOff draft={draft} onChange={onChange} today={today} />
    <Part title={W.rulesHeading}>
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
    </Part>
    {copyFrom && (
      <CopyDay from={copyFrom} onClose={() => setCopyFrom(null)} onCopy={(days) => {
        const ranges = draft.weekly[copyFrom];
        onChange({ ...draft, weekly: { ...draft.weekly, ...Object.fromEntries(days.map((d) => [d, ranges.map((r) => ({ ...r }))])) } });
        setCopyFrom(null);
      }} />
    )}
    </>
  );
}

/**
 * The Availability tab as drawn from its state: the line about booked lessons outside the saved hours, then, with no
 * hours yet (`askHow`), two cards that ask how to set them. After that it is Set hours yourself, one panel of the zone,
 * a row per weekday, days off and the booking rules, with Set hours with AI beside its name opening the AI box in a
 * modal (`ai`); then the calendar of free times from the draft, where a time or a whole day is taken off and a day's
 * date-only hours changed, and a Save bar while the draft differs from the saved hours. `lengths` are the lesson
 * lengths the calendar can show (the offers').
 */
export function AvailabilityEditorView({ draft, saved, outside, onChange, onSave, onDiscard, busy, error, deviceZone, lengths, now, ai, askHow = false }: {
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
  /** The AI box (`AiPrompt`): the folded line of the last AI change on the page, and its modal while `open`. */
  ai?: (p: { open: boolean; onClose: () => void }) => ReactNode;
  /** No hours yet: two cards ask how to set them until the teacher chooses. */
  askHow?: boolean;
}) {
  const [asking, setAsking] = useState(askHow);
  const [aiOpen, setAiOpen] = useState(false);
  const [handOpen, setHandOpen] = useState(false);
  const [minutes, setMinutes] = useState<number | null>(null);
  const today = localDate(now, draft.zone);
  const lengthOptions = lengths.length ? [...new Set(lengths)].sort((a, b) => a - b) : [60];
  const previewMinutes = minutes !== null && lengthOptions.includes(minutes) ? minutes : lengthOptions[0];
  const dirty = !sameAvailability(draft, saved);
  const invalid = WEEKDAYS.some((d) => draft.weekly[d].some((r) => rangeError(r)));
  // hours from the AI box end the asking: they are now on the page to change by hand
  const showCards = asking && !hasHours(draft);
  const openHand = () => {
    setAsking(false);
    setHandOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      {outside > 0 && <Notice tone="warn" icon={<Icon name="alert-triangle" size={14} />}>{W.outside(outside)}</Notice>}
      {ai?.({ open: aiOpen, onClose: () => setAiOpen(false) })}
      {showCards ? <HowToSet onHand={openHand} onAi={ai && (() => setAiOpen(true))} /> : (
        <div role="group" aria-label={W.howLabel} className="flex flex-wrap gap-2">
          <Button onClick={openHand}><Icon name="pencil" size={12} />{W.byHand}</Button>
          {ai && <Button onClick={() => setAiOpen(true)}><Icon name="sparkles" size={12} />{W.withAi}</Button>}
        </div>
      )}
      {handOpen && (
        <Modal title={W.byHand} large onClose={() => setHandOpen(false)}>
          <div className="flex flex-col gap-4">
            <HoursForm draft={draft} onChange={onChange} deviceZone={deviceZone} today={today} />
          {dirty && <SaveBar line={W.unsaved} onSave={onSave} onDiscard={onDiscard} busy={busy} error={error} canSave={!invalid} />}
          </div>
        </Modal>
      )}

      {!showCards && <section className={panel}>
        <Heading helpText={W.calendarHelp}>{W.calendarHeading}</Heading>
        <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
          <span>{W.previewLength}</span>
          <Select aria-label={W.previewLength} value={previewMinutes} options={lengthOptions.map((m) => ({ value: m, label: W.minutes(m) }))} onChange={setMinutes} size="sm" />
        </div>
        {invalid ? <p className="text-sm text-amber-300">{W.previewBroken}</p> : <AvailabilityCalendar av={draft} minutes={previewMinutes} now={now} onChange={onChange} />}
      </section>}

      {dirty && !handOpen && <SaveBar line={W.unsaved} onSave={onSave} onDiscard={onDiscard} busy={busy} error={error} canSave={!invalid} />}
    </div>
  );
}
