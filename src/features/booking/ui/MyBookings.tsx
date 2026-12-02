"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Button, Notice, btn } from "@/components/ui";
import { dollars } from "@/features/account/plans";
import { loginHref } from "@/lib/publicPaths";
import { fetchMyBookings } from "../client";
import type { BookingView, MyPackage } from "../model/types";
import { STUDENT_WORDS as W } from "../model/words";
import { Heading, help, panel } from "./parts";
import CancelModal from "./CancelModal";
import { deviceZone, longWhen, zoneName } from "./SlotPicker";

export type MineState = { kind: "loading" } | { kind: "failed"; code: string; error: string } | { kind: "ready"; upcoming: BookingView[]; past: BookingView[]; packages?: MyPackage[] };

/** Only an https address is drawn as a link: a receipt is Stripe's page, never a script or another scheme. */
export function isHttps(url: string | null): boolean {
  if (!url) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/** How the lesson is paid, or how it ended. A booked lesson of a package has none: the package's price is on the package. */
function stateLine(b: BookingView): string | null {
  if (b.state === "cancelled") {
    const by = W.cancelledBy[b.cancelledBy ?? "system"](b.teacherName);
    return b.refund === "owed" ? `${by} · ${W.refundOwed}` : b.refund === "done" ? `${by} · ${W.refunded}` : by;
  }
  if (b.state === "held") return W.waiting;
  if (b.package) return null;
  if (b.priceCents === 0) return W.free;
  if (b.pay === "here") return b.paid ? W.paidHere : W.waiting;
  return W.payTeacherLine(b.teacherName, dollars(b.priceCents));
}

/** A package's price and how it is paid, once, on the package: "$200 for the package · You pay Tess directly". */
const packagePay = (p: MyPackage) => (p.priceCents === 0 ? W.free : `${W.packagePrice(dollars(p.priceCents))} · ${p.pay === "here" ? W.paidHere : W.payTeacher(p.teacherName)}`);

function Row({ b, zone, now, onCancel }: { b: BookingView; zone: string; now?: Date; onCancel?: (b: BookingView) => void }) {
  const line = stateLine(b);
  // a held lesson is being paid for: only the system releases it, so no one cancels it here
  const canCancel = onCancel && b.state === "booked" && (!now || Date.parse(b.start) > now.getTime());
  return (
    <li className="flex flex-col gap-2 border-t border-slate-800 px-3 py-3 first:border-t-0 sm:flex-row sm:items-start sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium text-slate-100">{longWhen(b.start, zone)}</span>
        <span className="wrap-break-word text-sm text-slate-300">{W.withTeacher(b.offerName, b.teacherName)} · {W.minutes(b.minutes)}</span>
        {b.package && b.package.lesson > 0 && <span className="wrap-break-word text-xs text-slate-300">{W.packageLesson(b.package.name, b.package.lesson, b.package.of)}</span>}
        {line && <span className="text-xs text-slate-400">{line}</span>}
        {b.note && <span className="whitespace-pre-line wrap-break-word text-xs text-slate-400">{W.yourNote(b.note)}</span>}
        {isHttps(b.receiptUrl) && <a href={b.receiptUrl!} target="_blank" rel="noreferrer" className="w-fit text-xs text-sky-300 underline-offset-2 hover:underline">{W.receipt}</a>}
      </div>
      {canCancel && <Button size="sm" className="self-start" onClick={() => onCancel(b)}>{W.cancel}</Button>}
    </li>
  );
}

/**
 * `/bookings` as drawn from its state: loading, failed with Try again (Log in when the session is gone), then the
 * upcoming lessons (with Cancel only when `onCancel` is given) and the past and cancelled ones folded. Times are in `zone`, the browser's.
 */
export function MyBookingsView({ state, zone, now, onRetry, onCancel }: { state: MineState; zone: string; now?: Date; onRetry: () => void; onCancel?: (b: BookingView) => void }) {
  if (state.kind === "loading") return <p role="status" className="text-sm text-slate-400">{W.loadingMine}</p>;
  if (state.kind === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warn" icon={<Icon name="alert-triangle" size={14} />}>{state.error}</Notice>
        {state.code === "logged-out" ? <Link href={loginHref("/bookings")} className={btn}>{W.logIn}</Link> : <Button onClick={onRetry}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>}
      </div>
    );
  }
  const packages = state.packages ?? [];
  if (state.upcoming.length === 0 && state.past.length === 0 && packages.length === 0) return <p className="text-sm text-slate-400">{W.empty}</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className={help}>{W.mineZone(zoneName(zone))}</p>
      {packages.length > 0 && (
        <section className={panel}>
          <Heading>{W.packagesHeading}</Heading>
          <ul className="flex flex-col rounded-lg border border-slate-800">
            {packages.map((p, i) => (
              <li key={`${p.handle}:${p.name}:${i}`} className="flex flex-col gap-2 border-t border-slate-800 px-3 py-3 first:border-t-0 sm:flex-row sm:items-center sm:gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="wrap-break-word text-sm text-slate-100">{W.withTeacher(p.name, p.teacherName)}</span>
                  <span className="text-xs font-medium text-sky-300">{W.lessonsLeft(p.left, p.of)}</span>
                  <span className="text-xs text-slate-400">{packagePay(p)}</span>
                </div>
                {p.handle && p.left > 0 && <Link href={`/book/${encodeURIComponent(p.handle)}`} className={`${btn} self-start`}>{W.bookFromPackage}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={panel}>
        <Heading>{W.upcomingHeading}</Heading>
        {state.upcoming.length === 0 ? <p className="text-sm text-slate-400">{W.noUpcoming}</p> : (
          <ul className="flex flex-col rounded-lg border border-slate-800">{state.upcoming.map((b) => <Row key={b.id} b={b} zone={zone} now={now} onCancel={onCancel} />)}</ul>
        )}
      </section>
      {state.past.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-medium text-slate-200">{W.pastHeading(state.past.length)}</summary>
          <ul className="mt-3 flex flex-col rounded-lg border border-slate-800">{state.past.map((b) => <Row key={b.id} b={b} zone={zone} />)}</ul>
        </details>
      )}
    </div>
  );
}

/** `/bookings`: the signed-in person's own bookings (`GET /api/booking/mine`), with Cancel (asked first in a `Modal`). The proxy sends a signed-out visitor to log in. */
export default function MyBookings() {
  const [zone] = useState(() => (typeof window === "undefined" ? "UTC" : deviceZone()));
  const [state, setState] = useState<MineState>({ kind: "loading" });
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    let live = true;
    fetchMyBookings().then((r) => {
      if (live) setState(r.ok ? { kind: "ready", upcoming: r.upcoming, past: r.past, packages: r.packages } : { kind: "failed", code: r.code, error: r.error });
    });
    return () => {
      live = false;
    };
  }, [asked]);
  const retry = () => {
    setState({ kind: "loading" });
    setAsked((n) => n + 1);
  };
  const [cancelling, setCancelling] = useState<BookingView | null>(null);
  const [now] = useState(() => new Date());
  const done = (b: BookingView) => {
    setCancelling(null);
    // a lesson of a package goes back to it: load the list again, so the count and the numbers are right
    if (b.package) return setAsked((n) => n + 1);
    setState((s) => s.kind === "ready" ? { ...s, upcoming: s.upcoming.filter((x) => x.id !== b.id), past: [b, ...s.past].sort((x, y) => Date.parse(y.start) - Date.parse(x.start)) } : s);
  };
  return (
    <>
      <MyBookingsView state={state} zone={zone} now={now} onRetry={retry} onCancel={setCancelling} />
      {cancelling && <CancelModal booking={cancelling} as="student" zone={zone} onClose={() => setCancelling(null)} onDone={done} />}
    </>
  );
}
