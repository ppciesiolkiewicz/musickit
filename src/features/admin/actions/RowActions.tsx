"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { RowAction } from "../health/model";
import { BTN, call, errorIn } from "./call";
import RefundButton from "./RefundButton";

/** Stripe's page for a customer, in test mode when the server's key is a test key. */
const stripeCustomerUrl = (customerId: string, test: boolean) => `https://dashboard.stripe.com/${test ? "test/" : ""}customers/${encodeURIComponent(customerId)}`;

/** What Check with Stripe found, in a line. */
function checked(body: Record<string, unknown>): string {
  const status = typeof body.status === "string" ? body.status : null;
  const n = typeof body.invoices === "number" ? body.invoices : 0;
  const paid = n === 1 ? "1 paid invoice" : `${n} paid invoices`;
  return status ? `Stripe has a subscription (${status}) and ${paid}. Saved.` : `Stripe has no subscription for this customer, and ${paid}.`;
}

/**
 * The buttons on a health row (`RowAction`): Check with Stripe, Open in Stripe, Close (a waiting message), Send class
 * invite (opens Class invites with the account ticked) and Refund. A button that changes something reloads the checks.
 */
export default function RowActions({ actions, stripeTest }: { actions: RowAction[]; stripeTest: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (url: string, init: RequestInit, ok: (body: Record<string, unknown>) => string) => {
    setBusy(true);
    setSaid(null);
    const r = await call(url, init);
    setBusy(false);
    setSaid(r.ok ? { ok: true, text: ok(r.body) } : { ok: false, text: errorIn(r) });
    if (r.ok) router.refresh();
  };

  return (
    <div className="mt-1 flex flex-col gap-1 sm:items-end">
      <div className="flex flex-wrap gap-1.5">
        {actions.map((a) => {
          switch (a.kind) {
            case "stripe-check":
              return (
                <button key={a.kind} type="button" disabled={busy} className={BTN} onClick={() => void run("/api/admin/stripe-check", { method: "POST", body: JSON.stringify({ customerId: a.customerId }) }, checked)}>
                  {busy ? "Checking…" : "Check with Stripe"}
                </button>
              );
            case "stripe-open":
              return (
                <a key={a.kind} href={stripeCustomerUrl(a.customerId, stripeTest)} target="_blank" rel="noreferrer" className={BTN}>
                  Open in Stripe
                </a>
              );
            case "close-thread":
              return (
                <button key={a.kind} type="button" disabled={busy} className={BTN} onClick={() => void run("/api/admin/messages", { method: "PATCH", body: JSON.stringify({ threadId: a.threadId, status: "closed" }) }, () => "Closed.")}>
                  Close
                </button>
              );
            case "class-invite":
              return (
                <Link key={a.kind} href={`/admin/admin/class-invites?user=${encodeURIComponent(a.userId)}`} className={BTN}>
                  Send class invite
                </Link>
              );
            case "refund":
              return <RefundButton key={a.kind} invoiceId={a.invoiceId} amount={a.amount} refundedAt={null} />;
          }
        })}
      </div>
      {said && (
        <p role={said.ok ? "status" : "alert"} className={`text-xs ${said.ok ? "text-emerald-300" : "text-rose-300"}`}>
          {said.text}
        </p>
      )}
    </div>
  );
}
