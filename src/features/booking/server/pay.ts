import { hasPermission, type Account } from "@/features/account/model";
import { CURRENCY } from "@/features/account/plans";
import { validZone } from "@/features/reminders/model";
import { canTakePayment } from "../model/page";
import type { AdminPaid, BookingView } from "../model/types";
import { hashToken } from "@/features/account/server/auth";
import { devOnly } from "@/features/devtools/gate";
import { BOOKING_LINK_TTL, BOOKINGS_PATH } from "./book";
import { packNote, toView, viewOf } from "./packages";
import { adminAddress, bookedStudentEmail, bookedTeacherEmail, latePaymentEmail, paidAdminEmail, paymentProblemEmail, type MailBody } from "./mail";
import type { BookingRow, PurchaseRow } from "./repo";
import type { BookingDeps } from "./setup";

/**
 * Pay here: a lesson paid through Stripe Checkout on attunr's own Stripe account, as rules over `BookingDeps` and a
 * `StripePort`, no HTTP. `startLessonCheckout` makes the session for a held booking; `confirmPaid` (the webhook and the
 * page the student comes back to, both) books it once the money is in; `releaseHold` frees the time of a session that
 * was never paid. Nothing here trusts the browser about money: every fact about a payment is read from Stripe.
 */

const MINUTE = 60_000;
/** Stripe refuses a Checkout session that ends sooner than 30 minutes after it is made. */
const STRIPE_SHORTEST = 30 * MINUTE;

/** What `startLessonCheckout` asks Stripe for: a plain one-off Checkout, never Managed Payments. */
export type SessionInput = {
  mode: "payment";
  line_items: { quantity: 1; price_data: { currency: string; unit_amount: number; tax_behavior: "inclusive"; product_data: { name: string } } }[];
  customer_email: string;
  client_reference_id: string;
  metadata: Record<string, string>;
  payment_intent_data: { metadata: Record<string, string>; receipt_email: string };
  /** Unix seconds: the hold's end. */
  expires_at: number;
  adaptive_pricing: { enabled: false };
  success_url: string;
  cancel_url: string;
};

/** A Checkout session as Stripe has it now. `amount` in the smallest unit; `receiptUrl` from the payment's latest charge. */
export type StripeSession = { id: string; paid: boolean; paymentId: string | null; amount: number; currency: string; receiptUrl: string | null; metadata: Record<string, string> };

/** Stripe, as the booking rules use it. The real one is over `stripe()` (`deps.ts`); tests use a stand-in. */
export interface StripePort {
  createSession(input: SessionInput): Promise<{ id: string; url: string }>;
  /** Null when Stripe has no such session. */
  session(id: string): Promise<StripeSession | null>;
  /** Ends an open session, so it can't be paid any more. Throws when it isn't open (paid, or ended already). */
  expire(id: string): Promise<void>;
}

type Send = (mail: MailBody, env: Record<string, string | undefined>) => Promise<"sent" | "off" | "failed">;
/** What `confirmPaid` needs besides the booking deps: Stripe, a mailer and the site's address for the links in the emails. */
export type PayDeps = BookingDeps & { stripe: StripePort; sendMail: Send; base: string };

/** A Checkout session id as Stripe makes them; anything else is never sent to Stripe. */
const isSessionId = (id: unknown): id is string => typeof id === "string" && /^cs_[A-Za-z0-9_]{1,250}$/.test(id);
const https = (url: string | null): string | null => {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

/**
 * The Checkout page for a held booking: `{ url }`, or `gone` when the booking is not a live Pay here hold with at least
 * Stripe's 30 minutes left, or its teacher can no longer take payment (`canTakePayment`, so an old Pay here offer of a
 * teacher taken off the list can't take money). The session expires with the hold; its id is kept on the booking.
 * `target.zone` (the browser's) rides in the metadata, for the time in the student's email, and `newAccount: "1"` when
 * the booking made the student's account (`book`'s `made`), so `confirmPaid` mails that account its sign-in link.
 */
export async function startLessonCheckout(
  d: BookingDeps & { stripe: StripePort },
  target: { bookingId: string; purchaseId: string | null; zone?: string; newAccount?: boolean },
  base: string,
  now: Date,
): Promise<{ url: string } | { error: "gone" }> {
  const row = await d.repo.booking(target.bookingId);
  if (!row || row.state !== "held" || row.pay !== "here" || row.stripeSessionId || !row.holdUntil || row.holdUntil.getTime() - now.getTime() < STRIPE_SHORTEST) return { error: "gone" };
  if ((target.purchaseId ?? null) !== row.purchaseId) return { error: "gone" };
  // a package's first lesson: the package is charged, once, at the price kept on its purchase
  const purchase = row.purchaseId ? await d.repo.purchase(row.purchaseId) : null;
  if (row.purchaseId && (!purchase || purchase.state !== "held" || purchase.pay !== "here" || purchase.stripeSessionId)) return { error: "gone" };
  const teacher = row.teacherId ? await d.auth.repo.userById(row.teacherId) : null;
  const page = row.teacherId ? await d.repo.pageOf(row.teacherId) : null;
  if (!teacher || !page || !canTakePayment(teacher, d.env)) return { error: "gone" };
  const metadata: Record<string, string> = { kind: "booking", bookingId: row.id, purchaseId: row.purchaseId ?? "", ...(validZone(target.zone) ? { zone: target.zone } : {}), ...(target.newAccount ? { newAccount: "1" } : {}) };
  const amount = purchase?.priceCents ?? row.priceCents;
  const session = await d.stripe.createSession({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: CURRENCY, unit_amount: amount, tax_behavior: "inclusive", product_data: { name: `${purchase?.name ?? row.name} with ${row.teacherName}` } } }],
    customer_email: row.studentEmail,
    client_reference_id: row.id,
    metadata,
    payment_intent_data: { metadata: { ...metadata }, receipt_email: row.studentEmail },
    expires_at: Math.floor(row.holdUntil.getTime() / 1000),
    adaptive_pricing: { enabled: false },
    // Stripe fills in the session id; URLSearchParams would escape its braces
    success_url: `${base}/api/booking/checkout/done?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/book/${encodeURIComponent(page.handle)}?left=${encodeURIComponent(row.id)}`,
  });
  await d.repo.updateBooking(row.id, { stripeSessionId: session.id });
  if (purchase) await d.repo.updatePurchase(purchase.id, { stripeSessionId: session.id });
  return { url: session.url };
}

export type ConfirmResult = "booked" | "already" | "late-refund" | "unpaid" | "unknown";

async function mail(d: PayDeps, body: MailBody, what: string): Promise<"sent" | "off" | "failed"> {
  try {
    return await d.sendMail(body, d.env);
  } catch (error) {
    console.error(`[booking] the ${what} email was not sent: ${error instanceof Error ? error.message : String(error)}`);
    return "failed";
  }
}

/**
 * The link in the student's booked email: for an account this booking made, a new single-use sign-in token (kind
 * `booking`, hashed, `BOOKING_LINK_TTL`, landing on `/bookings`, as `book` makes for a lesson booked at once); else
 * `/login?next=/bookings`. A token that can't be made falls back to the login link: the lesson stays booked.
 */
async function studentLink(d: PayDeps, email: string, newAccount: boolean, now: Date): Promise<{ link: string; signIn: boolean }> {
  const login = { link: `${d.base}/login?next=${BOOKINGS_PATH}`, signIn: false };
  if (!newAccount) return login;
  try {
    const token = d.auth.token();
    await d.auth.repo.createToken(
      { kind: "booking", tokenHash: hashToken(token), codeHash: null, email, name: null, role: null, provider: null, providerAccountId: null, next: BOOKINGS_PATH, expiresAt: new Date(now.getTime() + BOOKING_LINK_TTL) },
      now,
    );
    return { link: `${d.base}/bookings/open?token=${encodeURIComponent(token)}`, signIn: true };
  } catch (error) {
    console.error(`[booking] the sign-in link could not be made: ${error instanceof Error ? error.message : String(error)}`);
    return login;
  }
}

/** Logs a session that can't be applied to its booking, and tells the admin address. Nothing is booked. */
async function problem(d: PayDeps, s: StripeSession, bookingId: string, reason: string): Promise<{ result: "unknown"; booking: null }> {
  console.error(`[booking] Stripe session ${s.id} for booking ${bookingId} not applied: ${reason}`);
  await mail(d, paymentProblemEmail({ sessionId: s.id, bookingId, paymentId: s.paymentId, reason, base: d.base }, adminAddress(d.env), d.env), "admin's payment problem");
  return { result: "unknown", booking: null };
}

/**
 * Applies a paid Checkout session to its booking. Idempotent and safe to run twice at once (the webhook and the done
 * route do): every write is conditional, and the emails follow only the write that moved the row.
 *
 * Read from Stripe: unknown, or not a booking's → `unknown`; its metadata must name a booking whose session it is, and
 * the amount and currency must be the booking's price in `CURRENCY` (a mismatch is logged, mailed to the admin and
 * `unknown`); not paid → `unpaid`. Then: booked already → `already`. Held, with a live hold or with the time still free
 * → `booked` with the payment kept, the student, the teacher and the admin mailed. Anything else (the hold ended and the
 * time went to someone else, or the booking was cancelled meanwhile) → `late-refund`: cancelled by `system` unless a person
 * cancelled it first, the payment kept, a refund owed, the student and the admin mailed.
 */
export async function confirmPaid(d: PayDeps, sessionId: string, now: Date): Promise<{ result: ConfirmResult; booking: BookingView | null }> {
  if (!isSessionId(sessionId)) return { result: "unknown", booking: null };
  const s = await d.stripe.session(sessionId);
  if (!s || s.metadata.kind !== "booking" || !s.metadata.bookingId) return { result: "unknown", booking: null };
  const row = await d.repo.booking(s.metadata.bookingId);
  if (!row) return problem(d, s, s.metadata.bookingId, "no such booking");
  if (row.stripeSessionId !== null && row.stripeSessionId !== s.id) return problem(d, s, row.id, `the booking has another session, ${row.stripeSessionId}`);
  if (row.purchaseId !== null || s.metadata.purchaseId) return confirmPackage(d, s, row, now);
  if (!s.paid) return { result: "unpaid", booking: toView(row) };
  if (row.pay !== "here" || s.amount !== row.priceCents || s.currency.toLowerCase() !== CURRENCY) {
    return problem(d, s, row.id, `paid ${s.amount} ${s.currency}, the booking is ${row.priceCents} ${CURRENCY} (${row.pay})`);
  }

  const paid: Partial<BookingRow> = { stripeSessionId: s.id, stripePaymentId: s.paymentId, paidCents: s.amount, currency: s.currency.toLowerCase(), receiptUrl: https(s.receiptUrl), paidAt: now };
  const page = row.teacherId ? await d.repo.pageOf(row.teacherId) : null;
  const teacherZone = page?.availability.zone ?? "UTC";
  const studentZone = validZone(s.metadata.zone) ? s.metadata.zone : teacherZone;

  if (row.state === "booked") return { result: "already", booking: toView(row) };
  if (row.state === "held") {
    const moved = await d.repo.bookIfHeld(row.id, { state: "booked", ...paid }, page?.availability.gap ?? 0, now);
    if (moved === "booked") {
      const b = toView({ ...row, state: "booked", ...paid } as BookingRow);
      // only the call that moved the row gets here, so a repeat or a confirm at the same time mints no second link
      const to = await studentLink(d, row.studentEmail, s.metadata.newAccount === "1", now);
      const sent = await mail(d, bookedStudentEmail(b, row.studentEmail, studentZone, to.link, d.env, to.signIn), "student's booked");
      // in development with no mail the link goes to the console, as the booking route's does; never in production
      if (sent !== "sent" && devOnly({ NODE_ENV: d.env.NODE_ENV })) console.log(`[booking] development, the bookings link for ${row.studentEmail}: ${to.link}`);
      await mail(d, bookedTeacherEmail(b, row.teacherEmail, teacherZone, `${d.base}/booking`, d.env), "teacher's booked");
      await mail(d, paidAdminEmail(b, adminAddress(d.env), d.env, { teacherEmail: row.teacherEmail, paymentId: s.paymentId, zone: teacherZone, base: d.base }), "admin's paid");
      return { result: "booked", booking: b };
    }
    if (moved === "not-held") {
      const now2 = await d.repo.booking(row.id);
      if (now2?.state === "booked") return { result: "already", booking: toView(now2) };
    }
    // the time went to someone else: the system cancels, never over a person's cancel
    await d.repo.cancelIfLive(row.id, { state: "cancelled", cancelledAt: now, cancelledBy: "system" });
  }

  const owed: Partial<BookingRow> = { ...paid, refundOwedAt: now };
  const first = await d.repo.recordLatePayment(row.id, owed);
  const after = await d.repo.booking(row.id);
  const b = after ? toView(after) : null;
  if (first && b) {
    await mail(d, latePaymentEmail(b, "student", row.studentEmail, studentZone, d.env, d.base), "student's late payment");
    await mail(d, latePaymentEmail(b, "admin", adminAddress(d.env), teacherZone, d.env, d.base, { paymentId: s.paymentId }), "admin's late payment");
  }
  // a repeat: the money came for a lesson cancelled before it was paid (late), or for one booked, paid and cancelled later (already)
  const late = first || (!!after?.paidAt && !!after.cancelledAt && after.cancelledAt.getTime() <= after.paidAt.getTime());
  return { result: late ? "late-refund" : "already", booking: b };
}

/**
 * `confirmPaid` for a package's first lesson. The session must name the booking's purchase and pay the package's price
 * (kept on the purchase) in `CURRENCY`; the payment is recorded on the purchase, never on the lesson. The lesson moves
 * held → booked through `bookIfHeld`, then the purchase held → active through `movePurchase` (each a conditional write,
 * so the webhook and the done route at once book and activate once, and the emails go once). When the lesson can't be
 * booked (its hold lapsed and the time went to someone else, or it was cancelled first) the money is kept: the purchase
 * is closed with the payment and a refund owed in one conditional write (only a held or closed purchase not yet paid),
 * the lesson ends cancelled, and the student and the admin are told once. No lesson can be booked from it.
 */
async function confirmPackage(d: PayDeps, s: StripeSession, row: BookingRow, now: Date): Promise<{ result: ConfirmResult; booking: BookingView | null }> {
  const p = row.purchaseId ? await d.repo.purchase(row.purchaseId) : null;
  if (!p || s.metadata.purchaseId !== p.id) return problem(d, s, row.id, `the session names purchase ${s.metadata.purchaseId || "none"}, the booking's is ${row.purchaseId ?? "none"}`);
  if (p.stripeSessionId !== null && p.stripeSessionId !== s.id) return problem(d, s, row.id, `the purchase has another session, ${p.stripeSessionId}`);
  if (!s.paid) return { result: "unpaid", booking: await viewOf(d, row, now) };
  if (p.pay !== "here" || s.amount !== p.priceCents || s.currency.toLowerCase() !== CURRENCY) {
    return problem(d, s, row.id, `paid ${s.amount} ${s.currency}, the package is ${p.priceCents} ${CURRENCY} (${p.pay})`);
  }
  const paid: Partial<PurchaseRow> = { stripeSessionId: s.id, stripePaymentId: s.paymentId, paidCents: s.amount, currency: s.currency.toLowerCase(), receiptUrl: https(s.receiptUrl), paidAt: now };
  const page = row.teacherId ? await d.repo.pageOf(row.teacherId) : null;
  const teacherZone = page?.availability.zone ?? "UTC";
  const studentZone = validZone(s.metadata.zone) ? s.metadata.zone : teacherZone;
  const activate = () => d.repo.movePurchase(p.id, ["held"], { ...paid, state: "active", holdUntil: null });

  // paid before: the money is on the purchase already
  if (p.paidAt) {
    const late = p.state === "closed" && p.refundOwedAt !== null && !!row.cancelledAt && row.cancelledAt.getTime() <= p.paidAt.getTime();
    return { result: late ? "late-refund" : "already", booking: await viewOf(d, row, now) };
  }
  if (row.state === "booked") {
    // a confirm that moved the lesson and stopped before the purchase: finish it, quietly
    await activate();
    return { result: "already", booking: await viewOf(d, (await d.repo.booking(row.id)) ?? row, now) };
  }
  if (row.state === "held") {
    const moved = await d.repo.bookIfHeld(row.id, { state: "booked" }, page?.availability.gap ?? 0, now);
    if (moved === "booked") {
      await activate();
      const after = (await d.repo.booking(row.id)) ?? { ...row, state: "booked" as const };
      const b = await viewOf(d, after, now);
      const pack = await packNote(d, after, true, now);
      const to = await studentLink(d, row.studentEmail, s.metadata.newAccount === "1", now);
      const sent = await mail(d, bookedStudentEmail(b, row.studentEmail, studentZone, to.link, d.env, to.signIn, pack), "student's booked");
      if (sent !== "sent" && devOnly({ NODE_ENV: d.env.NODE_ENV })) console.log(`[booking] development, the bookings link for ${row.studentEmail}: ${to.link}`);
      await mail(d, bookedTeacherEmail(b, row.teacherEmail, teacherZone, `${d.base}/booking`, d.env, pack), "teacher's booked");
      await mail(d, paidAdminEmail(b, adminAddress(d.env), d.env, { teacherEmail: row.teacherEmail, paymentId: s.paymentId, zone: teacherZone, base: d.base }), "admin's paid");
      return { result: "booked", booking: b };
    }
    if (moved === "not-held") {
      const now2 = await d.repo.booking(row.id);
      if (now2?.state === "booked") {
        await activate();
        return { result: "already", booking: await viewOf(d, now2, now) };
      }
    }
    await d.repo.cancelIfLive(row.id, { state: "cancelled", cancelledAt: now, cancelledBy: "system" });
  }

  // the lesson can't be booked: keep the money on the purchase, owe it back, and close the purchase
  const first = await d.repo.movePurchase(p.id, ["held", "closed"], { ...paid, refundOwedAt: now, state: "closed", closedAt: p.closedAt ?? now, holdUntil: null }, true);
  const after = await d.repo.booking(row.id);
  const b = after ? await viewOf(d, after, now) : null;
  if (first && b) {
    // the refund is the package's, owed on the purchase: the emails say so
    const v = { ...b, refund: "owed" as const };
    await mail(d, latePaymentEmail(v, "student", row.studentEmail, studentZone, d.env, d.base), "student's late payment");
    await mail(d, latePaymentEmail(v, "admin", adminAddress(d.env), teacherZone, d.env, d.base, { paymentId: s.paymentId }), "admin's late payment");
  }
  const again = await d.repo.purchase(p.id);
  const late = first || (!!again?.refundOwedAt && again.state === "closed");
  return { result: late ? "late-refund" : "already", booking: b };
}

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

/** Records that the admin refunded a paid booking or purchase by hand. False for anyone without the admin permission, an unknown id, or a row never paid. A second mark keeps the first time. */
export async function markRefunded(d: BookingDeps, admin: Account, id: string, kind: "booking" | "purchase", now: Date): Promise<boolean> {
  if (!hasPermission(admin, "admin") || typeof id !== "string" || !id) return false;
  if (kind === "booking") {
    const row = await d.repo.booking(id);
    if (!row?.paidAt) return false;
    if (!row.refundedAt) await d.repo.updateBooking(id, { refundedAt: now });
    return true;
  }
  if (kind !== "purchase") return false;
  const row = await d.repo.purchase(id);
  if (!row?.paidAt) return false;
  // a refunded package is closed: its lessons left can't be booked
  if (!row.refundedAt) await d.repo.updatePurchase(id, { refundedAt: now, state: "closed", closedAt: row.closedAt ?? now });
  return true;
}

const refundOf = (r: { refundOwedAt: Date | null; refundedAt: Date | null }): AdminPaid["refund"] => (r.refundedAt ? "done" : r.refundOwedAt ? "owed" : "none");

function paidBooking(r: BookingRow): AdminPaid {
  return {
    kind: "booking", id: r.id, teacherName: r.teacherName, teacherEmail: r.teacherEmail, studentName: r.studentName, studentEmail: r.studentEmail,
    name: r.name, minutes: r.minutes, lessons: 1, used: null, start: r.startsAt.toISOString(), state: r.state, paidCents: r.paidCents ?? 0, currency: r.currency ?? CURRENCY,
    paidAt: (r.paidAt ?? r.createdAt).toISOString(), paymentId: r.stripePaymentId, receiptUrl: https(r.receiptUrl), refund: refundOf(r),
    refundOwedAt: r.refundOwedAt?.toISOString() ?? null, refundedAt: r.refundedAt?.toISOString() ?? null,
  };
}

function paidPurchase(r: PurchaseRow, used: number): AdminPaid {
  return {
    kind: "purchase", id: r.id, teacherName: r.teacherName, teacherEmail: r.teacherEmail, studentName: r.studentName, studentEmail: r.studentEmail,
    name: r.name, minutes: r.minutes, lessons: r.lessons, used, start: null, state: r.state, paidCents: r.paidCents ?? 0, currency: r.currency ?? CURRENCY,
    paidAt: (r.paidAt ?? r.createdAt).toISOString(), paymentId: r.stripePaymentId, receiptUrl: https(r.receiptUrl), refund: refundOf(r),
    refundOwedAt: r.refundOwedAt?.toISOString() ?? null, refundedAt: r.refundedAt?.toISOString() ?? null,
  };
}

/** Every paid booking and purchase for the admin list: refund owed first (oldest owed first), then newest paid first. A purchase says how many of its lessons are used. */
export async function paidList(d: BookingDeps): Promise<AdminPaid[]> {
  const { bookings, purchases } = await d.repo.paidRows();
  const now = d.auth.now();
  const bought = await Promise.all(purchases.map(async (p) => paidPurchase(p, await d.repo.usedLessons(p.id, now))));
  const all = [...bookings.map(paidBooking), ...bought];
  const owed = all.filter((x) => x.refund === "owed").sort((a, b) => Date.parse(a.refundOwedAt!) - Date.parse(b.refundOwedAt!));
  const rest = all.filter((x) => x.refund !== "owed").sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
  return [...owed, ...rest];
}
