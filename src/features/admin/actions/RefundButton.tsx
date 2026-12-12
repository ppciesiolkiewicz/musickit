"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BTN, DANGER, call, errorIn } from "./call";

/**
 * Refund on a paid invoice: asks first, with "Also cancel the subscription" ticked, then refunds the whole amount
 * through Stripe (`POST /api/admin/payments/<id>/refund`) and reloads the page's rows.
 */
export default function RefundButton({ invoiceId, amount, refundedAt }: { invoiceId: string; amount: string; refundedAt: string | null }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [cancel, setCancel] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (refundedAt) return <span className="text-xs text-slate-400">Refunded {refundedAt.slice(0, 10)}</span>;
  if (done) return <span role="status" className="text-xs text-emerald-300">{done}</span>;

  const refund = async () => {
    setBusy(true);
    setError(null);
    const r = await call(`/api/admin/payments/${encodeURIComponent(invoiceId)}/refund`, { method: "POST", body: JSON.stringify({ cancel }) });
    setBusy(false);
    if (!r.ok) return setError(errorIn(r));
    setDone(r.body.cancelled ? `Refunded ${amount}. The subscription is cancelled.` : `Refunded ${amount}.`);
    router.refresh();
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      {!asking ? (
        <button type="button" onClick={() => setAsking(true)} className={BTN}>Refund</button>
      ) : (
        <div className="flex flex-col gap-1.5 rounded-lg border border-rose-500/40 p-2 text-xs">
          <span className="text-slate-200">Refund {amount}? Stripe returns it to the card, and this can&apos;t be undone.</span>
          <label className="flex items-center gap-1.5 text-slate-300">
            <input type="checkbox" checked={cancel} onChange={(e) => setCancel(e.target.checked)} className="accent-rose-400" />
            Also cancel the subscription, so nothing more is charged
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void refund()} className={DANGER}>{busy ? "Refunding…" : `Refund ${amount}`}</button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className={BTN}>Keep payment</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}
