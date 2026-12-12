import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import type { AuthDeps } from "@/features/account/server/auth";
import { recordInvoice, stripe, syncSubscription } from "@/features/account/server/stripe";
import { getDb } from "@/lib/db/client";
import { payments } from "@/lib/db/schema";

/**
 * What the admin pages do in Stripe for one customer or one payment: bring the account in step with Stripe (Check with
 * Stripe, on the health page) and refund a payment (Refund, on Transactions). Each call goes to Stripe first and writes
 * here only what Stripe says.
 */

export interface CheckResult {
  /** The newest subscription's status, or null when the customer has none. */
  status: string | null;
  /** Paid invoices found in Stripe, each kept in `payments` (a repeat changes nothing). */
  invoices: number;
}

/**
 * Reads the customer's subscriptions and paid invoices from Stripe and stores them, as the webhook would have: the
 * newest subscription through `syncSubscription`, each paid invoice through `recordInvoice`.
 */
export async function checkWithStripe(deps: AuthDeps, customerId: string): Promise<CheckResult> {
  const s = stripe();
  const subs = await s.subscriptions.list({ customer: customerId, status: "all", limit: 10 });
  const newest = [...subs.data].sort((a, b) => b.created - a.created)[0] ?? null;
  if (newest) await syncSubscription(deps, newest);
  const invoices = await s.invoices.list({ customer: customerId, status: "paid", limit: 24, expand: ["data.lines.data.pricing.price_details.price"] });
  for (const invoice of invoices.data) await recordInvoice(deps, invoice);
  return { status: newest?.status ?? null, invoices: invoices.data.length };
}

export type RefundResult = { ok: true; cancelled: boolean } | { ok: false; status: number; error: string };

/** The PaymentIntent or charge that paid the invoice, as Stripe lists the invoice's payments. */
async function paidBy(invoiceId: string): Promise<{ payment_intent: string } | { charge: string } | null> {
  const list = await stripe().invoicePayments.list({ invoice: invoiceId, limit: 10 });
  for (const p of list.data) {
    if (p.status !== "paid") continue;
    const pi = p.payment.payment_intent;
    if (pi) return { payment_intent: typeof pi === "string" ? pi : pi.id };
    const ch = p.payment.charge;
    if (ch) return { charge: typeof ch === "string" ? ch : ch.id };
  }
  return null;
}

/**
 * Refunds a paid invoice in full and, when `cancel`, cancels its subscription at once, so nothing more is charged.
 * The refund carries an idempotency key per invoice, so pressing twice refunds once. Marks the row `refunded_at`.
 */
export async function refundPayment(deps: AuthDeps, invoiceId: string, cancel: boolean): Promise<RefundResult> {
  const db = getDb();
  if (!db) return { ok: false, status: 503, error: "No database: set DATABASE_URL." };
  const [row] = await db.select().from(payments).where(eq(payments.id, invoiceId)).limit(1);
  if (!row) return { ok: false, status: 404, error: "That payment isn't in the database." };
  if (row.refundedAt) return { ok: false, status: 409, error: "That payment is already refunded." };
  if (row.amountCents <= 0) return { ok: false, status: 400, error: "That invoice was for $0, so there is nothing to refund." };
  const source = await paidBy(invoiceId);
  if (!source) return { ok: false, status: 409, error: "Stripe has no payment for that invoice. Open it in Stripe to refund it there." };
  const s = stripe();
  await s.refunds.create({ ...source, reason: "requested_by_customer", metadata: { invoice: invoiceId } }, { idempotencyKey: `refund-${invoiceId}` });
  await db.update(payments).set({ refundedAt: deps.now() }).where(eq(payments.id, invoiceId));
  let cancelled = false;
  if (cancel && row.stripeSubscriptionId) {
    const sub: Stripe.Subscription = await s.subscriptions.retrieve(row.stripeSubscriptionId);
    if (sub.status !== "canceled" && sub.status !== "incomplete_expired") {
      await syncSubscription(deps, await s.subscriptions.cancel(sub.id));
      cancelled = true;
    }
  }
  return { ok: true, cancelled };
}
