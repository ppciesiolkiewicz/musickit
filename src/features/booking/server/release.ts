import type { StripePort } from "./pay";
import type { BookingDeps } from "./setup";

/**
 * Releasing a Pay here hold that was never paid, apart from `pay.ts` so `book.ts` can release a student's own earlier
 * hold without an import cycle (`pay.ts` re-exports `releaseHold`). Nothing here trusts the browser: the session is read
 * from Stripe first.
 */

/** A Checkout session id as Stripe makes them; anything else is never sent to Stripe. */
export const isSessionId = (id: unknown): id is string => typeof id === "string" && /^cs_[A-Za-z0-9_]{1,250}$/.test(id);

/**
 * Frees the time of a session that was never paid: `checkout.session.expired`, and the student coming back from Stripe
 * without paying. Read from Stripe first: a paid session is left for `confirmPaid`. An open one is ended at Stripe, so it
 * can't be paid after the time is free; then the held booking is cancelled by `system` (only where no one cancelled it).
 */
export async function releaseHold(d: BookingDeps & { stripe: StripePort }, sessionId: string, now: Date): Promise<void> {
  if (!isSessionId(sessionId)) return;
  const s = await d.stripe.session(sessionId);
  if (!s || s.metadata.kind !== "booking" || !s.metadata.bookingId || s.paid) return;
  const row = await d.repo.booking(s.metadata.bookingId);
  if (!row || (row.stripeSessionId !== null && row.stripeSessionId !== s.id)) return;
  if (row.state !== "held") {
    // the first lesson of a package was cancelled while paying: the package it would have bought is closed, unpaid
    if (row.state === "cancelled" && row.purchaseId) await d.repo.movePurchase(row.purchaseId, ["held"], { state: "closed", closedAt: now, holdUntil: null }, true);
    return;
  }
  try {
    await d.stripe.expire(s.id);
  } catch {
    // not open any more: paid meanwhile (left to confirmPaid), or ended already
    const again = await d.stripe.session(s.id);
    if (!again || again.paid) return;
  }
  await d.repo.cancelIfLive(row.id, { state: "cancelled", cancelledAt: now, cancelledBy: "system" });
  // a package bought with it is closed: it was never paid, so it has no lessons
  if (row.purchaseId) await d.repo.movePurchase(row.purchaseId, ["held"], { state: "closed", closedAt: now, holdUntil: null }, true);
}

/**
 * Before a signed-in person books with a teacher: their own earlier unpaid holds with that teacher (a `held` booking of
 * this account and teacher with a live hold and a Checkout session, and its held purchase) are released through
 * `releaseHold`, which ends the session at Stripe and backs off when it was paid meanwhile (then the hold stays and the
 * new booking meets it as any other lesson). This is what the browser's Back from Stripe leaves behind. A hold with no
 * session yet (Checkout being made) is left alone, and so is one Stripe can't be asked about (logged).
 */
export async function releaseOwnHolds(d: BookingDeps & { stripe: StripePort }, teacherId: string, studentId: string, now: Date): Promise<void> {
  const mine = await d.repo.bookingsOfStudent(studentId);
  for (const b of mine) {
    if (b.teacherId !== teacherId || b.state !== "held" || !b.holdUntil || b.holdUntil <= now || !b.stripeSessionId) continue;
    try {
      await releaseHold(d, b.stripeSessionId, now);
    } catch (error) {
      // Stripe not answering: the hold stays, and the new booking meets it as any other lesson
      console.error(`[booking] the earlier hold ${b.id} could not be released`, error instanceof Error ? error.message : error);
    }
  }
}
