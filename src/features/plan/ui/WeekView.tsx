"use client";

import { useAccount } from "@/features/account/useAccount";
import { contentEditUi } from "@/features/devtools/gate";
import { dayPages, pageOf, sectionStarts } from "../model/sections";
import { shownTitle } from "../model/moves";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/Icon";
import { Button, Checkbox, Modal } from "@/components/ui";
import { DISPLAY } from "@/components/landing/Display";
import DayTimer from "./DayTimer";
import DayEditor from "./DayEditor";
import ExerciseCard from "./ExerciseCard";
import { dayTime, elapsedOn, spentOn, type DayTime } from "../model/planTime";
import { addDays, dayProgress, doneKey, isFinished, practiceDays } from "../model/schedule";
import { dayName } from "../model/today";
import type { StoredPlan } from "../model/types";
import { RATING_QUESTION, STARS, STAR_LABELS, type Stars } from "@/features/progress/stars";
import type { CellAsk } from "@/features/contentVideos/model/slot";
import { useDayVideos } from "./useDayVideos";

/**
 * The week: a strip of its practice days (`practiceDays`: the days that hold exercises, so a week of three practice days
 * shows three; each is named by its weekday and its date, "Sunday" over "11 Nov" on its button and "Sunday 11 Nov 2026" in the day's heading (`dayName`); every one can be opened; days ahead are dashed and marked "coming up") and the chosen day,
 * drawn by `DayPanel`. `today` and `day` are day indexes of the plan, counted from its start, rest days included. Only the day shown when the page opened starts its timer by itself. With `ended` (the plan's days are
 * over; `today` is then its last day, so every day is open) no day is marked "Today" and no timer starts by itself.
 */
export default function WeekView({ plan, today, ended = false, day, onDay, onRate, ratedBy, times = [], onTime, onFinish, finishNoAsk, onEdit, onEditing }: {
  plan: StoredPlan; today: number; ended?: boolean; day: number; onDay: (d: number) => void; onRate: (day: number, ex: number, stars: Stars | null) => void;
  /** read-only: whose stars the cards show (`ExerciseCard`) */
  ratedBy?: string;
  /** the day timer's records of this plan (`planTime.ts`), kept apart from the plan */
  times?: DayTime[];
  /** saves the day timer's used seconds and the seconds spent on each exercise; without it (a preview) there is no timer */
  onTime?: (time: DayTime) => void;
  /** marks a day finished (Finish day); without it the day has no Finish day. `noAskAgain`: Don't show again was ticked */
  onFinish?: (day: number, noAskAgain?: boolean) => void;
  /** Finish day finishes without asking about time left on the timer */
  finishNoAsk?: boolean;
  /** saves a day edited in place (`DayEditor`); without it the day has no Edit */
  onEdit?: (next: StoredPlan) => void;
  /** told which day is open in the day editor (null: none), so the browser AI's tools leave that day alone */
  onEditing?: (day: number | null) => void;
}) {
  // the day being edited: the other days can't be opened until Done or Cancel (another day would throw the draft away)
  const [editing, setEditing] = useState<number | null>(null);
  const tellEditing = useCallback((d: number | null) => {
    setEditing(d);
    onEditing?.(d);
  }, [onEditing]);
  // only the day shown when the page opened starts its timer by itself
  const [autoDay, setAutoDay] = useState<number | null>(!ended && day <= today ? day : null);
  const d = plan.config.days[day];
  // the days shown: the plan's practice days
  const shown = practiceDays(plan);
  // each day is named by its weekday and its date, counted from the plan's start
  const nameOf = (i: number) => dayName(addDays(plan.startedOn, i));
  const openDay = (i: number) => {
    setAutoDay(null);
    onDay(i);
  };
  return (
    <div className="flex flex-col gap-5">
      <div data-tour="plan-week" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }} role="tablist" aria-label="Days">
        {shown.map((i) => {
          const ahead = i > today;
          const p = dayProgress(plan, i);
          const end = isFinished(plan, i);
          const on = i === day;
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => openDay(i)}
              disabled={editing !== null && i !== editing}
              title={`${nameOf(i).weekday} ${nameOf(i).full}${plan.config.days[i].theme ? `: ${ahead ? "coming up, " : ""}${plan.config.days[i].theme}` : ""}`}
              className={`relative flex cursor-pointer flex-col items-center gap-0.5 overflow-hidden rounded-xl border px-1 py-2 text-xs transition max-sm:px-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${on ? "border-sky-400 bg-sky-500/25 text-sky-50 shadow-md shadow-sky-500/20" : ahead ? "border-dashed border-slate-700 bg-transparent text-slate-500 hover:border-slate-500 hover:text-slate-300" : p === 1 || end ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-100 hover:border-emerald-400" : "border-slate-600 bg-slate-800/60 text-slate-200 hover:border-sky-500/60 hover:bg-slate-800"}`}
            >
              <span className={`text-[10px] font-medium uppercase tracking-wider max-sm:text-[11px] max-sm:tracking-normal ${i === today && !ended ? "text-amber-300" : on ? "text-sky-200" : "text-slate-500"}`}>
                <span className="sm:hidden">{nameOf(i).short}</span>
                <span className="hidden sm:inline">{nameOf(i).weekday}</span>
              </span>
              <span className="text-center text-sm font-semibold tabular-nums max-sm:w-min sm:text-base">{nameOf(i).date}</span>
              {p === 1 || end ? <Icon name="check" size={12} className="text-emerald-300" /> : i === today && !ended ? <span className="text-[10px] font-medium uppercase leading-3 tracking-wider text-amber-300 max-sm:text-[11px] max-sm:normal-case max-sm:tracking-normal">Today</span> : <span className="h-3" />}
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-emerald-400/80" style={{ width: `${p * 100}%` }} />
            </button>
          );
        })}
      </div>

      <DayPanel
        key={day}
        plan={plan}
        day={day}
        heading={<>
          <h2 className="text-2xl text-slate-50" style={DISPLAY}>{nameOf(day).weekday} {nameOf(day).full}{d.theme ? `: ${d.theme}` : ""}</h2>
          {day > today && <span className="rounded-full border border-dashed border-slate-600 px-2 py-0.5 text-[11px] text-slate-400">Coming up in {day - today} day{day - today > 1 ? "s" : ""}</span>}
        </>}
        timerLabel={nameOf(day).weekday}
        autoStart={autoDay === day}
        onRate={onRate}
        ratedBy={ratedBy}
        times={times}
        onTime={onTime}
        onFinish={onFinish}
        finishNoAsk={finishNoAsk}
        onEdit={onEdit}
        onEditing={tellEditing}
      />
    </div>
  );
}

const NO_ASKS: Record<number, CellAsk[]> = {};
export const VIDEOS_FAILED = "The exercise videos could not be loaded. The exercises work without them.";

/**
 * One day of a plan: its heading (the host's words), how many exercises and minutes, each exercise an `ExerciseCard`, and one
 * floating timer that counts down the whole day (`DayTimer`), and the day's content videos (`useDayVideos`: a Watch video
 * button above each tool with one, each video at its first place in the day only; a failed lookup says so, with Try again), its used time saved apart from the plan (`times`, `onTime`). The
 * card in view (the one across the middle of the screen, or the last one once the page is scrolled to the end) is the exercise
 * the timer names and counts time for, and it is lifted a little. With `onEdit` the day has Edit (dev) (`DayEditor`), for development and the content or admin permission (`contentEditUi`). Without `onRate`
 * the cards have no stars (a past day, read-only). The week's strip and today's plan (`DayPlan`) both draw a day with it.
 */
export function DayPanel({ plan, day, heading, timerLabel, autoStart, onRate, ratedBy, times = [], onTime, onFinish, finishNoAsk = false, onEdit, editLocked = false, onEditing, readOnly = false }: {
  plan: StoredPlan; day: number; heading: ReactNode;
  /** the day timer's name for the day ("Day 3", "Today") */
  timerLabel: string;
  /** the timer starts by itself (the day shown when the page opened) */
  autoStart: boolean;
  onRate?: (day: number, ex: number, stars: Stars | null) => void;
  /** without `onRate`: whose stars the cards show, read-only */
  ratedBy?: string;
  times?: DayTime[];
  onTime?: (time: DayTime) => void;
  /** marks the day finished (Finish day); without it the day has no Finish day. `noAskAgain`: Don't show again was ticked */
  onFinish?: (day: number, noAskAgain?: boolean) => void;
  /** Finish day finishes without asking about time left on the timer (the player ticked Don't show again) */
  finishNoAsk?: boolean;
  onEdit?: (next: StoredPlan) => void;
  /** Edit shows but can't be pressed (another plan is being asked for) */
  editLocked?: boolean;
  onEditing?: (day: number | null) => void;
  /** a past day shown under today's: no tour hooks, and its cards' addresses kept apart from today's */
  readOnly?: boolean;
}) {
  // the day editor is open: the cards give way to it and the timer is put away until Done or Cancel
  const [editing, setEditing] = useState(false);
  useEffect(() => onEditing?.(editing ? day : null), [editing, day, onEditing]);
  const d = plan.config.days[day];
  const [now, setNow] = useState<number | null>(null);
  const [auto, setAuto] = useState(autoStart);
  const total = d.exercises.reduce((n, e) => n + e.minutes, 0);
  // a day in more than one area names each area's part (DayShape1)
  const sections = sectionStarts(d.exercises);
  // a long day is drawn a page at a time (a part, or a long part cut in two), so only one page's tools are mounted;
  // it opens on the page of the first exercise not done
  const pages = dayPages(d.exercises);
  const [page, setPage] = useState(() => pageOf(pages, Math.max(0, d.exercises.findIndex((_, i) => !plan.done[doneKey(day, i)]))));
  const at = pages[Math.min(page, pages.length - 1)] ?? { start: 0, count: d.exercises.length, label: "", minutes: total };
  const [pageDay, setPageDay] = useState(day);
  if (pageDay !== day) {
    setPageDay(day);
    setPage(pageOf(pages, Math.max(0, d.exercises.findIndex((_, i) => !plan.done[doneKey(day, i)]))));
  }
  const turn = (to: number) => {
    setPage(to);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  // the exercises with no stars yet (none without `onRate`): Next and Finish day ask for them first (`RateFirst`)
  const unrated = onRate ? d.exercises.flatMap((_, i) => (plan.rated?.[doneKey(day, i)]?.stars == null ? [i] : [])) : [];
  const [asking, setAsking] = useState<{ missing: number[]; next: number | null } | null>(null);
  // Finish day takes Next's place on the last page: it asks for the missing stars first, then, with time left on the
  // timer, whether to finish anyway; a finished day shows "Day finished" there instead (finishing changes nothing else)
  const finished = isFinished(plan, day);
  const finish = !editing && !readOnly && !!onTime && !!onFinish;
  const [confirming, setConfirming] = useState(false);
  // the card whose stars to bring into view, once its page is drawn
  const rateAt = useRef<number | null>(null);
  const showStars = useCallback((i: number) => {
    const card = cards.current[i];
    (card?.querySelector("[data-rating]") ?? card)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  useEffect(() => {
    if (rateAt.current === null) return;
    showStars(rateAt.current);
    rateAt.current = null;
  }, [page, showStars]);
  const rateMissing = (i: number) => {
    setAsking(null);
    const to = pageOf(pages, i);
    if (pages.length > 1 && to !== page) {
      rateAt.current = i;
      setPage(to);
    } else requestAnimationFrame(() => showStars(i));
  };
  const next = () => {
    const missing = unrated.filter((i) => i >= at.start && i < at.start + at.count);
    if (missing.length) setAsking({ missing, next: page + 1 });
    else turn(page + 1);
  };
  // every exercise on the open page is done (and the day isn't being edited or read back): the notice that leads to the next page
  const pageDone = pages.length > 1 && !readOnly && Array.from({ length: at.count }, (_, k) => at.start + k).every((i) => plan.done[doneKey(day, i)]);
  const focused = useInView(cards, `${day}:${page}`);
  // the day timer is counting (not paused, day not over): the card it counts for shows its time ticking, rated or not,
  // past its planned time or not (the timer counts every second to the card in view)
  const [running, setRunning] = useState(false);
  // the timer's seconds per exercise as they count, so the cards show them live; until it reports, the saved ones
  // (kept with the exercises they count for: another plan or an edit drops them)
  const ids = d.exercises.map((e) => e.id).join(",");
  const [live, setLive] = useState<{ ids: string; spent: number[] } | null>(null);
  const saved = spentOn(times, day, d.exercises);
  const spent = live?.ids === ids ? live.spent : saved;
  // the seconds left on the day timer (0 once the day's minutes are used)
  const left = Math.max(0, total * 60 - (live?.ids === ids ? live.spent.reduce((n, x) => n + x, 0) : elapsedOn(times, day)));
  // Finish day once every exercise has stars: with time left, asks first, unless the player ticked Don't show again
  const finishRated = () => {
    if (left > 0 && !finishNoAsk) setConfirming(true);
    else onFinish?.(day);
  };
  const pressFinish = () => (unrated.length ? setAsking({ missing: unrated, next: null }) : finishRated());
  // the content videos of the day, by the tools as each card draws them (kept with the exercises they were drawn for)
  const [drawnFor, setDrawnFor] = useState<{ ids: string; asks: Record<number, CellAsk[]> }>({ ids, asks: {} });
  const drawn = drawnFor.ids === ids ? drawnFor.asks : NO_ASKS;
  const onAsks = useCallback((i: number, asks: CellAsk[]) => setDrawnFor((was) => {
    const kept = was.ids === ids ? was.asks : {};
    return JSON.stringify(kept[i]) === JSON.stringify(asks) && was.ids === ids ? was : { ids, asks: { ...kept, [i]: asks } };
  }), [ids]);
  const videos = useDayVideos(d.exercises, drawn);
  // changing the day's exercises is content work: development, or the content or admin permission (marked "(dev)")
  const { account, loaded } = useAccount();
  const canEdit = contentEditUi(account, loaded);
  return (
    <>
      <div data-tour={readOnly ? undefined : "plan-day"} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {heading}
        <span className="text-xs text-slate-400">{d.exercises.length} exercises · {total} min</span>
        {onEdit && !editing && canEdit && (
          <button type="button" disabled={editLocked} onClick={() => {
            // the timer is put away: it neither starts again by itself nor keeps the seconds of the old order when it comes back
            setAuto(false);
            setNow(null);
            setLive(null);
            setEditing(true);
          }} className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 disabled:opacity-40">
            <Icon name="pencil" size={12} />
            Edit
            <span className="text-[10px] uppercase tracking-wider text-amber-300/80">(dev)</span>
          </button>
        )}
      </div>

      {videos.failed && !editing && (
        <p role="alert" className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
          {VIDEOS_FAILED}
          <button type="button" onClick={videos.retry} className="rounded-md border border-slate-700 px-2 py-0.5 text-slate-200 hover:border-slate-500 pointer-coarse:min-h-9 pointer-coarse:px-3">Try again</button>
        </p>
      )}

      {editing && onEdit ? (
        <DayEditor plan={plan} day={day} onCancel={() => { setLive(null); setEditing(false); }} onDone={(next) => { onEdit(next); setLive(null); setEditing(false); }} />
      ) : (
        <>
        {pages.length > 1 && (
          <nav aria-label="Pages of the day" className="mb-4 flex flex-wrap gap-1.5">
            {pages.map((p, n) => {
              const all = Array.from({ length: p.count }, (_, k) => p.start + k).every((i) => plan.done[doneKey(day, i)]);
              return (
                <button key={n} type="button" aria-current={n === page ? "page" : undefined} onClick={() => setPage(n)}
                  className={`inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 text-xs max-sm:grow max-sm:basis-[28%] max-sm:flex-wrap max-sm:justify-center max-sm:gap-y-0 max-sm:text-center max-sm:text-[13px] pointer-coarse:min-h-11 pointer-coarse:items-center pointer-coarse:px-1.5 ${n === page ? "border-slate-400 bg-slate-800 text-slate-100" : "border-slate-700 text-slate-300 hover:border-slate-500"}`}>
                  {all && <Icon name="check" size={11} />}
                  {p.label}
                  <span className="text-slate-400 max-sm:basis-full max-sm:text-xs">{p.minutes} min</span>
                </button>
              );
            })}
          </nav>
        )}
        <ol className="flex flex-col gap-5">
          {d.exercises.map((e, i) => {
            if (pages.length > 1 && (i < at.start || i >= at.start + at.count)) return null;
            const section = pages.length > 1 ? null : sections[i];
            const done = !!plan.done[doneKey(day, i)];
            const isNow = now === i && !done;
            return (
              <li key={`${day}:${i}`} ref={(el) => { cards.current[i] = el; }}>
                {section && (
                  <h3 className={`mb-3 flex items-baseline gap-2 border-b border-slate-800 pb-1.5 text-sm font-semibold text-slate-100 ${i ? "mt-3" : ""}`}>
                    {section.label}
                    <span data-note-skip className="text-xs font-normal text-slate-400">{section.minutes} min</span>
                  </h3>
                )}
                <ExerciseCard exercise={e} index={i} done={done} now={isNow} ticking={running && focused === i} spent={onTime ? spent[i] ?? 0 : undefined} rating={plan.rated?.[doneKey(day, i)]?.stars ?? null} onRate={onRate && ((s) => onRate(day, i, s))} ratedBy={ratedBy} address={readOnly ? `past-${plan.id}.d${day}.e${i}` : `d${day}.e${i}`} tour={!readOnly} videos={videos.shown[i]} onAsks={(asks) => onAsks(i, asks)} />
              </li>
            );
          })}
        </ol>
        {pageDone && page < pages.length - 1 ? (
          // every exercise on this page is done: say so, with the way to the next part inside the notice
          <div role="status" className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <Icon name="check" size={20} className="mt-0.5 shrink-0 text-emerald-300" />
              <div>
                <p className="font-semibold text-slate-50">{at.label} done</p>
                <p className="text-sm text-slate-300">Up next: {pages[page + 1].label}, {pages[page + 1].count === 1 ? "1 exercise" : `${pages[page + 1].count} exercises`}, {pages[page + 1].minutes} min.</p>
              </div>
            </div>
            <button type="button" onClick={next} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-5 py-2.5 text-base font-semibold text-slate-950 hover:bg-sky-400">
              Next: {pages[page + 1].label}
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
        ) : (pages.length > 1 || finish) && (
          <div className="mt-6 flex items-center justify-between gap-3">
            {page > 0 ? (
              <button type="button" onClick={() => turn(page - 1)} className="rounded-md border border-slate-700 px-3 py-1.5 text-left text-sm text-slate-300 hover:border-slate-500 pointer-coarse:min-h-11">
                Back: {pages[page - 1].label}
              </button>
            ) : <span />}
            {page < pages.length - 1 ? (
              <button type="button" onClick={next} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 pointer-coarse:min-h-11">
                Next: {pages[page + 1].label}
                <Icon name="chevron-right" size={14} />
              </button>
            ) : finish && (finished ? (
              <span role="status" className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-100">
                <Icon name="check" size={14} />Day finished
              </span>
            ) : (
              // the last page's Next: Finish day, in the same place
              <button type="button" onClick={pressFinish} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 pointer-coarse:min-h-11">
                <Icon name="check" size={14} />Finish day
              </button>
            ))}
          </div>
        )}
        </>
      )}

      {!editing && !readOnly && onTime && (
        <DayEnd
          left={left}
          unrated={unrated}
          finished={finished}
          canFinish={finish}
          onRateMissing={rateMissing}
        />
      )}

      {asking && (
        <RateFirst
          missing={asking.missing.length}
          where={asking.next === null ? "day" : "page"}
          goLabel={asking.next === null ? null : `Go to ${pages[asking.next].label}`}
          onRate={() => rateMissing(asking.missing[0])}
          onGo={() => { const to = asking.next; setAsking(null); if (to !== null) turn(to); }}
          onClose={() => setAsking(null)}
          onMarkAll={onRate && ((stars) => {
            // every exercise the notice counts (the page's from Next, the whole day's from Finish day) gets the same stars
            asking.missing.forEach((i) => onRate(day, i, stars));
            const to = asking.next;
            setAsking(null);
            if (to !== null) turn(to);
            // from Finish day: on to finishing
            else finishRated();
          })}
        />
      )}

      {confirming && (
        <FinishEarly
          minutes={Math.ceil(left / 60)}
          onBack={() => setConfirming(false)}
          onFinish={(noAskAgain) => { setConfirming(false); onFinish?.(day, noAskAgain); }}
        />
      )}

      {onTime && !editing ? <DayTimer
        // a day whose exercises change (an AI's insert or removal, another plan) gets a fresh timer, so it never saves the old order's seconds
        key={`${plan.id}:${day}:${ids}`}
        minutes={d.exercises.map((e) => e.minutes)}
        titles={d.exercises.map(shownTitle)}
        label={timerLabel}
        elapsed={elapsedOn(times, day)}
        spent={saved}
        focused={focused}
        autoStart={auto}
        onSave={(s, spent) => onTime(dayTime(plan.id, day, d.exercises, s, spent, times.find((t) => t.day === day), undefined, plan.startedOn))}
        onExercise={setNow}
        onRunning={setRunning}
        onSpent={(s) => setLive({ ids, spent: s })}
      /> : null}
    </>
  );
}

/**
 * Asked when Finish day is pressed with time left on the day timer: Back to practice, or Finish day anyway. Don't show
 * again, ticked when Finish day is pressed, stops the question for good (`PlanState.finishNoAsk`).
 */
function FinishEarly({ minutes, onBack, onFinish }: { minutes: number; onBack: () => void; onFinish: (noAskAgain: boolean) => void }) {
  const [noAsk, setNoAsk] = useState(false);
  return (
    <Modal title="Finish this day?" narrow onClose={onBack}>
      <div className="flex flex-col gap-3 text-sm text-slate-300">
        <p>You still have {minutes} min on the day timer.</p>
        <Checkbox checked={noAsk} onChange={setNoAsk}>Don&apos;t show again</Checkbox>
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onBack}>Back to practice</Button>
          <Button onClick={() => onFinish(noAsk)} className="!border-sky-500 !bg-sky-500 !font-semibold !text-slate-950 hover:!bg-sky-400">Finish day</Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Asked when Next or Finish day is pressed with exercises on that page (or day) not rated: Add missing ratings brings the
 * first one's stars into view; from Next, Go to <page> turns the page anyway. Mark all as gives every one of them the same
 * stars at once (from Next, then turns the page).
 */
function RateFirst({ missing, where, goLabel, onRate, onGo, onClose, onMarkAll }: {
  missing: number; where: "page" | "day"; goLabel: string | null; onRate: () => void; onGo: () => void; onClose: () => void;
  onMarkAll?: (stars: Stars) => void;
}) {
  return (
    <Modal title="Rate each exercise" narrow onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-slate-300">
        <p>Your ratings decide what goes into your next plan. {missing === 1 ? "1 exercise" : `${missing} exercises`} on this {where} {missing === 1 ? "has" : "have"} no rating yet.</p>
        <p>Rate each one under {RATING_QUESTION}</p>
        {onMarkAll && (
          <div role="group" aria-label={missing === 1 ? "Mark it as" : `Mark all ${missing} as`} className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-slate-400">{missing === 1 ? "Or mark it as:" : `Or mark all ${missing} as:`}</span>
            {STARS.map((s) => (
              <button key={s} type="button" onClick={() => onMarkAll(s)}
                className="rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:border-amber-400/60 hover:bg-amber-400/10 pointer-coarse:min-h-10 pointer-coarse:px-3 pointer-coarse:text-sm">
                {STAR_LABELS[s]}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {goLabel && <Button onClick={onGo}>{goLabel}</Button>}
          <Button onClick={onRate} className="!border-sky-500 !bg-sky-500 !font-semibold !text-slate-950 hover:!bg-sky-400">Add missing ratings</Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * The foot of a day: a finished day says so; otherwise what is left of it (time on the day's timer). Then exercises with no
 * rating, with a button that brings the first one's stars into view, and, before the day is finished, where Finish day is
 * (`canFinish`); and Back to top. Finish day is in the Back/Next row above, in Next's place on the last page.
 */
function DayEnd({ left, unrated, finished, canFinish, onRateMissing }: { left: number; unrated: number[]; finished: boolean; canFinish: boolean; onRateMissing: (i: number) => void }) {
  const min = Math.ceil(left / 60);
  return (
    <div className="mt-8 flex flex-col items-center gap-3 border-t border-slate-800 pt-6 text-center text-sm text-slate-300">
      {finished ? <p>You finished this day.</p> : (
        <>
          {left > 0 && <p>This day&apos;s practice still has {min} min to go on the timer.</p>}
          {unrated.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
              <p>{unrated.length === 1 ? "1 exercise has no rating yet." : `${unrated.length} exercises have no rating yet.`}</p>
              <button type="button" onClick={() => onRateMissing(unrated[0])} className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 pointer-coarse:min-h-10 pointer-coarse:px-3 pointer-coarse:text-sm">
                Add missing ratings
              </button>
            </div>
          )}
          {canFinish && <p>When you&apos;re done, press the Finish day button above.</p>}
        </>
      )}
      {finished && unrated.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <p>{unrated.length === 1 ? "1 exercise has no rating yet." : `${unrated.length} exercises have no rating yet.`}</p>
          <button type="button" onClick={() => onRateMissing(unrated[0])} className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 pointer-coarse:min-h-10 pointer-coarse:px-3 pointer-coarse:text-sm">
            Add missing ratings
          </button>
        </div>
      )}
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "instant" })} className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 pointer-coarse:min-h-10 pointer-coarse:px-4 pointer-coarse:text-sm">
        Back to top
      </button>
    </div>
  );
}

/**
 * Which of the cards is in view: the one crossing the middle of the screen, else the nearest to it; once the page is scrolled
 * to the end, the last card on screen (a short last card can never reach the middle). Null when none is on screen.
 */
function useInView(cards: React.RefObject<(HTMLLIElement | null)[]>, day: string): number | null {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const h = window.innerHeight;
      const mid = h / 2;
      const end = window.scrollY + h >= document.documentElement.scrollHeight - 4;
      let best: number | null = null;
      let gap = Infinity;
      cards.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= h) return;
        if (end) {
          best = i;
          return;
        }
        const g = r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0;
        if (g < gap) {
          gap = g;
          best = i;
        }
      });
      setAt(best);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [cards, day]);
  return at;
}
