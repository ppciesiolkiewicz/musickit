"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Modal, Notice, toast } from "@/components/ui";
import { dollars } from "@/features/account/plans";
import { fetchAdminPaid, postRefunded } from "../client";
import type { AdminPaid } from "../model/types";
import { ADMIN_WORDS as W } from "../model/words";
import { errorLine, Heading, help, panel, primary } from "./parts";
import { isHttps } from "./MyBookings";

export type PaidState = { kind: "loading" } | { kind: "failed"; error: string } | { kind: "ready"; paid: AdminPaid[] };

/** "2026-12-09 04:00 UTC": the admin reads instants as they are kept. */
const at = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

function Row({ p, onMark }: { p: AdminPaid; onMark: (p: AdminPaid) => void }) {
  const what = p.kind === "booking" ? W.what.booking(p.name, p.minutes) : W.what.purchase(p.name, p.lessons, p.minutes);
  return (
    <li className="flex flex-col gap-2 border-t border-slate-800 px-3 py-3 first:border-t-0 sm:flex-row sm:items-start sm:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <span className="wrap-break-word font-medium text-slate-100">{W.paid(`${p.studentName} (${p.studentEmail})`, dollars(p.paidCents), `${p.teacherName} (${p.teacherEmail})`)}</span>
        <span className="wrap-break-word text-slate-300">{what} · {W.state[p.state] ?? p.state}</span>
        {p.start && <span className={help}>{W.lessonAt(at(p.start))}</span>}
        {p.kind === "purchase" && p.used !== null && <span className={help}>{W.used(p.used, p.lessons)}</span>}
        <span className={help}>{W.paidAt(at(p.paidAt))}</span>
        <span className={`${help} break-all`}>{p.paymentId ? W.payment(p.paymentId) : W.noPayment}</span>
        {p.refund === "owed" && p.refundOwedAt && <span className="text-xs text-amber-300">{W.owed(at(p.refundOwedAt))}</span>}
        {p.refund === "done" && p.refundedAt && <span className="text-xs text-slate-400">{W.refunded(at(p.refundedAt))}</span>}
        {isHttps(p.receiptUrl) && <a href={p.receiptUrl!} target="_blank" rel="noreferrer" className="w-fit text-xs text-sky-300 underline-offset-2 hover:underline">{W.receipt}</a>}
      </div>
      {p.refund !== "done" && <Button size="sm" className="self-start" onClick={() => onMark(p)}>{W.mark}</Button>}
    </li>
  );
}

/** The admin list as drawn from its state: loading, failed with Try again, empty, then refund owed first and the rest. */
export function AdminBookingsView({ state, onRetry, onMark }: { state: PaidState; onRetry: () => void; onMark: (p: AdminPaid) => void }) {
  if (state.kind === "loading") return <p role="status" className="text-sm text-slate-400">{W.loading}</p>;
  if (state.kind === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warn" icon={<Icon name="alert-triangle" size={14} />}>{state.error}</Notice>
        <Button onClick={onRetry}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>
      </div>
    );
  }
  if (state.paid.length === 0) return <p className="text-sm text-slate-400">{W.empty}</p>;
  const owed = state.paid.filter((p) => p.refund === "owed");
  const rest = state.paid.filter((p) => p.refund !== "owed");
  return (
    <div className="flex flex-col gap-4">
      {owed.length > 0 && (
        <section className={panel}>
          <Heading>{W.owedHeading(owed.length)}</Heading>
          <ul className="flex flex-col rounded-lg border border-amber-500/30">{owed.map((p) => <Row key={`${p.kind}:${p.id}`} p={p} onMark={onMark} />)}</ul>
        </section>
      )}
      {rest.length > 0 && (
        <section className={panel}>
          <Heading>{W.paidHeading(rest.length)}</Heading>
          <ul className="flex flex-col rounded-lg border border-slate-800">{rest.map((p) => <Row key={`${p.kind}:${p.id}`} p={p} onMark={onMark} />)}</ul>
        </section>
      )}
    </div>
  );
}

/** The question before Mark refunded, in the app's `Modal`. */
function MarkModal({ p, onClose, onDone }: { p: AdminPaid; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mark = async () => {
    setBusy(true);
    setError(null);
    const r = await postRefunded(p.id, p.kind);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast(W.done);
    onDone();
  };
  return (
    <Modal title={W.askTitle} narrow onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm text-slate-300">
        <p className="wrap-break-word">{W.askBody(p.studentName, dollars(p.paidCents))}</p>
        {p.kind === "purchase" && <p>{W.askPackage}</p>}
        {error && <p role="alert" className={errorLine}>{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button className={primary} disabled={busy} onClick={() => void mark()}>{busy ? W.marking : W.confirm}</Button>
          <Button disabled={busy} onClick={onClose}>{W.keep}</Button>
        </div>
      </div>
    </Modal>
  );
}

/** `/admin/admin/bookings`: every paid lesson and package (`GET /api/admin/bookings`), with Mark refunded asked first. */
export default function AdminBookings() {
  const [state, setState] = useState<PaidState>({ kind: "loading" });
  const [asked, setAsked] = useState(0);
  const [marking, setMarking] = useState<AdminPaid | null>(null);
  useEffect(() => {
    let live = true;
    fetchAdminPaid().then((r) => {
      if (live) setState(r.ok ? { kind: "ready", paid: r.paid } : { kind: "failed", error: r.error });
    });
    return () => {
      live = false;
    };
  }, [asked]);
  const reload = () => {
    setState({ kind: "loading" });
    setAsked((n) => n + 1);
  };
  return (
    <>
      <AdminBookingsView state={state} onRetry={reload} onMark={setMarking} />
      {marking && <MarkModal p={marking} onClose={() => setMarking(null)} onDone={() => { setMarking(null); reload(); }} />}
    </>
  );
}
