"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Notice } from "@/components/ui";
import { dollars } from "@/features/account/plans";
import { fetchTeacherBookings } from "../client";
import { localDate } from "../model/availability";
import type { BookingView, HeldPackage } from "../model/types";
import { BOOKINGS_WORDS as W, PAGE_WORDS } from "../model/words";
import CancelModal from "./CancelModal";
import { MonthCalendar, bookingsByDay } from "./MonthCalendar";
import { Heading, help, panel, shortDate } from "./parts";
import { longWhen, zoneName } from "./SlotPicker";

export type ListState = { kind: "loading" } | { kind: "failed"; code: string; error: string } | { kind: "ready"; upcoming: BookingView[]; past: BookingView[]; cancelled: BookingView[]; packages?: HeldPackage[] };

/** How the lesson is paid, or how it ended. A booked lesson of a package has none: the package's price is on the package. */
function stateLine(b: BookingView): string | null {
  if (b.state === "cancelled") {
    const by = b.cancelledBy === "teacher" ? W.cancelledBy.teacher : b.cancelledBy === "student" ? W.cancelledBy.student(b.studentName) : W.cancelledBy.system;
    return b.refund === "owed" ? `${by} · ${W.refundOwed}` : b.refund === "done" ? `${by} · ${W.refunded}` : by;
  }
  if (b.state === "held") return W.waiting;
  if (b.package) return null;
  if (b.priceCents === 0) return W.free;
  if (b.pay === "here") return b.paid ? W.paidHere : W.waiting;
  return `${W.payTeacher}, ${dollars(b.priceCents)}`;
}

/** A package's price and how it is paid, once, on the package: "$200 for the package · Pay the teacher". */
const packagePay = (p: HeldPackage) => (p.priceCents === 0 ? W.free : `${W.packagePrice(dollars(p.priceCents))} · ${p.pay === "here" ? W.paidHere : W.payTeacher}`);

/** "Starter pack, lesson 2 of 5", or the package alone for a cancelled lesson. */
const packageLine = (p: NonNullable<BookingView["package"]>) => (p.lesson > 0 ? W.packageLesson(p.name, p.lesson, p.of) : W.fromPackage(p.name));

function Row({ b, zone, now, onCancel }: { b: BookingView; zone: string; now: Date; onCancel?: (b: BookingView) => void }) {
  // a held lesson is being paid for: only the system releases it, so no one cancels it here
  const canCancel = onCancel && b.state === "booked" && Date.parse(b.start) > now.getTime();
  const line = stateLine(b);
  return (
    <li className="flex flex-col gap-2 border-t border-slate-800 px-3 py-3 first:border-t-0 sm:flex-row sm:items-start sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium text-slate-100">{longWhen(b.start, zone)}</span>
        <span className="wrap-break-word text-sm text-slate-300">{W.withStudent(b.studentName, b.studentEmail)}</span>
        <span className="wrap-break-word text-sm text-slate-300">{W.lesson(b.offerName, b.minutes)}</span>
        {b.package && <span className="wrap-break-word text-xs text-slate-300">{packageLine(b.package)}</span>}
        {line && <span className="text-xs text-slate-400">{line}</span>}
        {b.note && <span className="whitespace-pre-line wrap-break-word text-xs text-slate-400">{W.note(b.note)}</span>}
      </div>
      {canCancel && <Button size="sm" className="self-start" onClick={() => onCancel(b)}>{W.cancel}</Button>}
    </li>
  );
}

const List = ({ items, zone, now, onCancel }: { items: BookingView[]; zone: string; now: Date; onCancel?: (b: BookingView) => void }) => (
  <ul className="flex flex-col rounded-lg border border-slate-800">{items.map((b) => <Row key={b.id} b={b} zone={zone} now={now} onCancel={onCancel} />)}</ul>
);

/**
 * The Bookings tab as drawn from its state: loading, failed with Try again, then Upcoming (soonest first, with Cancel),
 * the month calendar (days with bookings marked; the chosen day's bookings under it) and Past and Cancelled folded.
 * Dates and times are in `zone`, the teacher's. `month` ("YYYY-MM") and `chosen` ("YYYY-MM-DD") come from the caller.
 */
export function BookingsListView({ state, zone, now, month, chosen, pageOn = true, onMonth, onChoose, onCancel, onRetry }: {
  state: ListState; zone: string; now: Date; month: string; chosen: string | null; pageOn?: boolean;
  onMonth: (m: string) => void; onChoose: (d: string | null) => void; onCancel: (b: BookingView) => void; onRetry: () => void;
}) {
  if (state.kind === "loading") return <p role="status" className="text-sm text-slate-400">{W.loading}</p>;
  if (state.kind === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warn" icon={<Icon name="alert-triangle" size={14} />}>{state.error}</Notice>
        <Button onClick={onRetry}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>
      </div>
    );
  }
  const { upcoming, past, cancelled } = state;
  const packages = state.packages ?? [];
  if (upcoming.length + past.length + cancelled.length + packages.length === 0) return <p className="text-sm text-slate-400">{pageOn ? PAGE_WORDS.noBookings : PAGE_WORDS.noBookingsOff}</p>;
  const days = bookingsByDay([...upcoming, ...past], zone);
  const today = localDate(now, zone);
  const onDay = chosen ? days.get(chosen) ?? [] : [];
  return (
    <div className="flex flex-col gap-4">
      <p className={help}>{W.zone(zoneName(zone))}</p>
      <section className={panel}>
        <Heading>{W.upcomingHeading}</Heading>
        {upcoming.length === 0 ? <p className="text-sm text-slate-400">{W.noUpcoming}</p> : <List items={upcoming} zone={zone} now={now} onCancel={onCancel} />}
      </section>
      <section className={panel}>
        <Heading>{W.calendarHeading}</Heading>
        <MonthCalendar month={month} days={days} today={today} chosen={chosen} onMonth={onMonth} onChoose={onChoose} />
        {chosen && (
          <div className="mt-4 flex flex-col gap-2" aria-live="polite">
            <h3 className="text-sm font-medium text-slate-100">{W.dayHeading(shortDate(chosen))}</h3>
            {onDay.length === 0 ? <p className="text-sm text-slate-400">{W.noneOnDay}</p> : <List items={onDay} zone={zone} now={now} onCancel={onCancel} />}
          </div>
        )}
      </section>
      {packages.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-medium text-slate-200">{W.packagesHeading(packages.length)}</summary>
          <ul className="mt-3 flex flex-col rounded-lg border border-slate-800">
            {packages.map((p, i) => (
              <li key={`${p.studentEmail}:${p.name}:${i}`} className="flex flex-col gap-0.5 border-t border-slate-800 px-3 py-3 first:border-t-0">
                <span className="wrap-break-word text-sm text-slate-100">{W.withStudent(p.studentName, p.studentEmail)}</span>
                <span className="wrap-break-word text-xs text-slate-400">{W.heldPackage(p.name, p.left, p.of)}</span>
                <span className="text-xs text-slate-400">{packagePay(p)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {past.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-medium text-slate-200">{W.pastHeading(past.length)}</summary>
          <div className="mt-3"><List items={past} zone={zone} now={now} /></div>
        </details>
      )}
      {cancelled.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-medium text-slate-200">{W.cancelledHeading(cancelled.length)}</summary>
          <div className="mt-3"><List items={cancelled} zone={zone} now={now} /></div>
        </details>
      )}
    </div>
  );
}

/** The Bookings tab of `/booking`: loads the teacher's bookings (`GET /api/booking/bookings`), asks before a cancel and takes the cancelled lesson into its list. */
export default function BookingsTab({ zone, now, pageOn }: { zone: string; now: Date; pageOn: boolean }) {
  const [state, setState] = useState<ListState>({ kind: "loading" });
  const [month, setMonth] = useState(() => localDate(now, zone).slice(0, 7));
  const [chosen, setChosen] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<BookingView | null>(null);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    let live = true;
    fetchTeacherBookings().then((r) => {
      if (live) setState(r.ok ? { kind: "ready", upcoming: r.upcoming, past: r.past, cancelled: r.cancelled, packages: r.packages } : { kind: "failed", code: r.code, error: r.error });
    });
    return () => {
      live = false;
    };
  }, [asked]);
  const done = (b: BookingView) => {
    setCancelling(null);
    // a lesson of a package goes back to it and renumbers the others: load the list again
    if (b.package) return setAsked((n) => n + 1);
    setState((s) => s.kind === "ready" ? { ...s, upcoming: s.upcoming.filter((x) => x.id !== b.id), cancelled: [b, ...s.cancelled].sort((x, y) => Date.parse(y.start) - Date.parse(x.start)) } : s);
  };
  return (
    <>
      <BookingsListView state={state} zone={zone} now={now} month={month} chosen={chosen} pageOn={pageOn} onMonth={setMonth} onChoose={setChosen} onCancel={setCancelling}
        onRetry={() => { setState({ kind: "loading" }); setAsked((n) => n + 1); }} />
      {cancelling && <CancelModal booking={cancelling} as="teacher" zone={zone} onClose={() => setCancelling(null)} onDone={done} />}
    </>
  );
}
