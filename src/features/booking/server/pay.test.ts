import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "@/features/account/model";
import type { Plan } from "@/features/account/plans";
import { toAccount, type AuthDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { defaultAvailability, type Availability } from "../model/availability";
import { HOLD_MINUTES, SIGNED_OUT_PER_TEACHER_HOUR, book, myBookings, openBookingLink, slotsOf } from "./book";
import { teacherBookings } from "./cancel";
import { cancelBooking } from "./cancel";
import { confirmPaid, markRefunded, paidList, releaseHold, startLessonCheckout, type PayDeps, type SessionInput, type StripePort, type StripeSession } from "./pay";
import type { OfferRow, PageRow } from "./repo";
import { memoryBookingRepo } from "./repo.memory";

const NOW = new Date("2026-12-02T00:00:00.000Z");
const MIN = 60_000;
/** Wednesday 9 December, 15:00 in Sydney (AEDT, UTC+11). */
const WED = "2026-12-09T04:00:00.000Z";
const BASE = "https://attunr.test";
const plan = (id: string, role: "teacher" | "student"): Plan => ({ id, name: id, role, monthCents: 0, yearCents: 0, trialDays: 0, students: role === "teacher" ? 5 : null, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] }, notice: 12, horizon: 60, step: 30, gap: 0 };
const OPEN_ENV = { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "tess@example.com", BOOKING_ADMIN_EMAIL: "admin@example.com", NODE_ENV: "test" };

/** A stand-in for Stripe: the sessions made, paid by the test with `pay`. */
function fakeStripe() {
  const sessions = new Map<string, StripeSession & { expired: boolean }>();
  const made: SessionInput[] = [];
  let n = 0;
  const port: StripePort = {
    async createSession(input) {
      const id = `cs_test_${++n}`;
      made.push(structuredClone(input));
      const line = input.line_items[0].price_data;
      sessions.set(id, { id, paid: false, paymentId: null, amount: line.unit_amount, currency: line.currency, receiptUrl: null, metadata: { ...input.metadata }, expired: false });
      return { id, url: `https://checkout.stripe.com/c/pay/${id}` };
    },
    async session(id) {
      const s = sessions.get(id);
      if (!s) return null;
      return { id: s.id, paid: s.paid, paymentId: s.paymentId, amount: s.amount, currency: s.currency, receiptUrl: s.receiptUrl, metadata: { ...s.metadata } };
    },
    async expire(id) {
      const s = sessions.get(id);
      if (!s || s.paid || s.expired) throw new Error("This Checkout Session is not open.");
      s.expired = true;
    },
  };
  const pay = (id: string, over: Partial<StripeSession> = {}) => Object.assign(sessions.get(id)!, { paid: true, paymentId: "pi_123", receiptUrl: "https://pay.stripe.com/receipts/r_1" }, over);
  return { port, made, sessions, pay };
}

async function setup(env: Record<string, string> = OPEN_ENV) {
  const store = memoryRepo([plan("teacher-x", "teacher"), plan("solo", "student")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => NOW, token: () => `tok${++n}`, code: () => "100000" };
  const repo = memoryBookingRepo();
  const stripe = fakeStripe();
  const sent: { to: string[]; subject: string; text: string }[] = [];
  const d: PayDeps = { auth, repo, env, newId: () => `bk${++n}`, validId: (id) => /^bk\d+$/.test(id), stripe: stripe.port, base: BASE, sendMail: async (m) => (sent.push(m), "sent") };
  async function person(email: string, role: "teacher" | "student" = "student"): Promise<Account> {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, NOW);
    assert.ok(made);
    const row = await store.repo.setUserPlan(made.id, role === "teacher" ? "teacher-x" : "solo", "year", role, NOW);
    assert.ok(row);
    return toAccount(row, false, NOW);
  }
  const tess = await person("tess@example.com", "teacher");
  const page: PageRow = { teacherId: tess.id, handle: "tess-guitar", enabled: true, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW };
  assert.equal(await repo.createPage(page), "ok");
  const paid: OfferRow = { id: "offer-paid", teacherId: tess.id, kind: "lesson", name: "One lesson", description: "", lengths: [{ minutes: 30, priceCents: 5000 }], lessons: 1, pay: "here", once: false, enabled: true, sort: 1, createdAt: NOW };
  const free: OfferRow = { ...paid, id: "offer-teacher", pay: "teacher", sort: 2 };
  await repo.saveOffer(paid);
  await repo.saveOffer(free);
  const sam = await person("sam@example.com");
  /** Sam holds WED and Checkout starts: the booking id and the session id. */
  async function held(at: Date = NOW, zone?: string) {
    const r = await book(d, { handle: "tess-guitar", offerId: paid.id, start: WED }, sam, at);
    assert.ok(r.ok && r.state === "held");
    const c = await startLessonCheckout(d, { bookingId: r.bookingId, purchaseId: r.purchaseId, zone }, BASE, at);
    assert.ok("url" in c);
    const row = await repo.booking(r.bookingId);
    assert.ok(row?.stripeSessionId);
    return { bookingId: r.bookingId, sessionId: row.stripeSessionId };
  }
  return { d, repo, store, stripe, sent, tess, sam, person, held, paid, free };
}

const later = (minutes: number) => new Date(NOW.getTime() + minutes * MIN);
const tos = (sent: { to: string[] }[]) => sent.map((m) => m.to[0]).sort();

test("the Checkout session: one-off payment in AUD, GST included, the booking in the metadata, expiring with the hold", async () => {
  const { stripe, held, repo } = await setup();
  const { bookingId } = await held(NOW, "Europe/London");
  assert.equal(stripe.made.length, 1);
  const s = stripe.made[0];
  const row = await repo.booking(bookingId);
  assert.deepEqual(s, {
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [{ quantity: 1, price_data: { currency: "aud", unit_amount: 5000, tax_behavior: "inclusive", product_data: { name: "One lesson with tess" } } }],
    customer_email: "sam@example.com",
    client_reference_id: bookingId,
    metadata: { kind: "booking", bookingId, purchaseId: "", zone: "Europe/London" },
    payment_intent_data: { metadata: { kind: "booking", bookingId, purchaseId: "", zone: "Europe/London" }, receipt_email: "sam@example.com" },
    expires_at: Math.floor(row!.holdUntil!.getTime() / 1000),
    adaptive_pricing: { enabled: false },
    success_url: `${BASE}/api/booking/checkout/done?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${BASE}/book/tess-guitar?left=${bookingId}`,
  });
  assert.ok(!("managed_payments" in s));
  assert.equal(row!.holdUntil!.getTime(), NOW.getTime() + HOLD_MINUTES * MIN);
});

test("a teacher who fails canTakePayment can't start a checkout, even with an old Pay here offer", async () => {
  const { d, stripe, sam, paid } = await setup();
  const r = await book(d, { handle: "tess-guitar", offerId: paid.id, start: WED }, sam, NOW);
  assert.ok(r.ok && r.state === "held");
  for (const env of [{ ...OPEN_ENV, BOOKING_PAY_HERE_EMAILS: "" }, { ...OPEN_ENV, STRIPE_ENABLED: "false" }]) {
    assert.deepEqual(await startLessonCheckout({ ...d, env }, { bookingId: r.bookingId, purchaseId: null }, BASE, NOW), { error: "gone" });
  }
  assert.equal(stripe.made.length, 0);
});

test("a booking that isn't held, or whose hold is nearly over, can't start a checkout", async () => {
  const { d, sam, free, paid, stripe } = await setup();
  const r = await book(d, { handle: "tess-guitar", offerId: free.id, start: WED }, sam, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.deepEqual(await startLessonCheckout(d, { bookingId: r.booking.id, purchaseId: null }, BASE, NOW), { error: "gone" });
  const h = await book(d, { handle: "tess-guitar", offerId: paid.id, start: "2026-12-09T05:00:00.000Z" }, sam, NOW);
  assert.ok(h.ok && h.state === "held");
  assert.deepEqual(await startLessonCheckout(d, { bookingId: h.bookingId, purchaseId: null }, BASE, later(2)), { error: "gone" });
  assert.deepEqual(await startLessonCheckout(d, { bookingId: "nope", purchaseId: null }, BASE, NOW), { error: "gone" });
  assert.equal(stripe.made.length, 0);
});

test("confirmPaid books once: the payment kept, three emails, a repeat changes nothing", async () => {
  const { d, held, stripe, sent, repo } = await setup();
  const { bookingId, sessionId } = await held();
  stripe.pay(sessionId);
  const first = await confirmPaid(d, sessionId, later(5));
  assert.equal(first.result, "booked");
  assert.equal(first.booking?.state, "booked");
  assert.equal(first.booking?.paid, true);
  const row = await repo.booking(bookingId);
  assert.deepEqual(
    { state: row?.state, paymentId: row?.stripePaymentId, cents: row?.paidCents, currency: row?.currency, receipt: row?.receiptUrl, paidAt: row?.paidAt, owed: row?.refundOwedAt },
    { state: "booked", paymentId: "pi_123", cents: 5000, currency: "aud", receipt: "https://pay.stripe.com/receipts/r_1", paidAt: later(5), owed: null },
  );
  assert.deepEqual(tos(sent), ["admin@example.com", "sam@example.com", "tess@example.com"]);
  const second = await confirmPaid(d, sessionId, later(6));
  assert.equal(second.result, "already");
  assert.equal(sent.length, 3);
});

test("two confirmPaid at once for one session: one booked, one already, each email once", async () => {
  const { d, held, stripe, sent } = await setup();
  const { sessionId } = await held();
  stripe.pay(sessionId);
  const both = await Promise.all([confirmPaid(d, sessionId, later(5)), confirmPaid(d, sessionId, later(5))]);
  assert.deepEqual(both.map((r) => r.result).sort(), ["already", "booked"]);
  assert.deepEqual(tos(sent), ["admin@example.com", "sam@example.com", "tess@example.com"]);
});

test("paid after the hold ended and another booking took the time: late-refund, refund owed, the student and the admin told", async () => {
  const { d, held, stripe, sent, repo, person, free } = await setup();
  const { bookingId, sessionId } = await held();
  const bo = await person("bo@example.com");
  const other = await book(d, { handle: "tess-guitar", offerId: free.id, start: WED }, bo, later(40));
  assert.ok(other.ok && other.state === "booked");
  stripe.pay(sessionId);
  const r = await confirmPaid(d, sessionId, later(41));
  assert.equal(r.result, "late-refund");
  const row = await repo.booking(bookingId);
  assert.deepEqual(
    { state: row?.state, by: row?.cancelledBy, owed: row?.refundOwedAt, paid: row?.paidAt, cents: row?.paidCents, pi: row?.stripePaymentId },
    { state: "cancelled", by: "system", owed: later(41), paid: later(41), cents: 5000, pi: "pi_123" },
  );
  assert.equal(r.booking?.refund, "owed");
  assert.deepEqual(tos(sent), ["admin@example.com", "sam@example.com"]);
  assert.match(sent.find((m) => m.to[0] === "sam@example.com")!.text, /full refund/);
  assert.match(sent.find((m) => m.to[0] === "admin@example.com")!.text, /Refund owed/);
  // the other lesson is untouched, and a repeat sends nothing
  assert.equal((await repo.booking(other.booking.id))?.state, "booked");
  assert.equal((await confirmPaid(d, sessionId, later(42))).result, "late-refund");
  assert.equal(sent.length, 2);
});

test("two late confirms at once: one set of emails", async () => {
  const { d, held, stripe, sent, person, free } = await setup();
  const { sessionId } = await held();
  const bo = await person("bo@example.com");
  assert.ok((await book(d, { handle: "tess-guitar", offerId: free.id, start: WED }, bo, later(40))).ok);
  stripe.pay(sessionId);
  const both = await Promise.all([confirmPaid(d, sessionId, later(41)), confirmPaid(d, sessionId, later(41))]);
  assert.deepEqual(both.map((r) => r.result), ["late-refund", "late-refund"]);
  assert.equal(sent.length, 2);
});

test("paid after the hold ended with the time still free: booked", async () => {
  const { d, held, stripe, sent } = await setup();
  const { sessionId } = await held();
  stripe.pay(sessionId);
  const r = await confirmPaid(d, sessionId, later(45));
  assert.equal(r.result, "booked");
  assert.equal(sent.length, 3);
});

test("a held lesson can't be cancelled by a person (the student or the teacher): not-found, and the payment still books it", async () => {
  const { d, held, stripe, sent, repo, sam, tess } = await setup();
  const { bookingId, sessionId } = await held();
  assert.deepEqual(await cancelBooking(d, sam, bookingId, "", later(2)), { ok: false, error: "not-found" });
  assert.deepEqual(await cancelBooking(d, tess, bookingId, "", later(2)), { ok: false, error: "not-found" });
  // a hold that ran out is not-found too
  assert.deepEqual(await cancelBooking(d, sam, bookingId, "", later(40)), { ok: false, error: "not-found" });
  assert.equal((await repo.booking(bookingId))?.state, "held");
  stripe.pay(sessionId);
  assert.equal((await confirmPaid(d, sessionId, later(3))).result, "booked");
  assert.deepEqual(tos(sent), ["admin@example.com", "sam@example.com", "tess@example.com"]);
});

test("a cancel racing a payment: read held, the payment books it, then the cancel would write: the money is never left with no refund", async () => {
  const { d, held, stripe, sent, repo, tess } = await setup();
  const { bookingId, sessionId } = await held();
  stripe.pay(sessionId);
  // the cancel reads the row (held, unpaid), then the payment lands before its write
  let confirmed = false;
  const racing = {
    ...repo,
    cancelIfLive: async (id: string, patch: Parameters<typeof repo.cancelIfLive>[1]) => {
      if (!confirmed) {
        confirmed = true;
        assert.equal((await confirmPaid(d, sessionId, later(3))).result, "booked");
      }
      return repo.cancelIfLive(id, patch);
    },
  };
  const c = await cancelBooking({ ...d, repo: racing }, tess, bookingId, "", later(3));
  // refused before its write, the payment lands now
  if (!confirmed) assert.equal((await confirmPaid(d, sessionId, later(4))).result, "booked");
  const row = await repo.booking(bookingId);
  if (c.ok) {
    // had the cancel gone through, the money is owed back
    assert.equal(c.refundOwed, true);
    assert.deepEqual({ state: row?.state, paid: !!row?.paidAt, owed: !!row?.refundOwedAt }, { state: "cancelled", paid: true, owed: true });
  } else {
    // the cancel is refused: the lesson stays booked and paid
    assert.deepEqual(c, { ok: false, error: "not-found" });
    assert.deepEqual({ state: row?.state, paid: !!row?.paidAt, owed: row?.refundOwedAt }, { state: "booked", paid: true, owed: null });
  }
  assert.equal(sent.filter((m) => m.to[0] === "sam@example.com").length, 1);
});

test("the belt: a cancel that moved a row paid meanwhile owes the refund, once", async () => {
  const { d, held, stripe, repo, tess } = await setup();
  const { bookingId, sessionId } = await held();
  stripe.pay(sessionId);
  // a stale read that passes the held check (as any read before a payment could), then the payment lands before the write
  const stale = { ...(await repo.booking(bookingId))!, state: "booked" as const };
  let confirmed = false;
  const racing = {
    ...repo,
    booking: async (id: string) => (id === bookingId && !confirmed ? { ...stale } : repo.booking(id)),
    cancelIfLive: async (id: string, patch: Parameters<typeof repo.cancelIfLive>[1]) => {
      if (!confirmed) {
        confirmed = true;
        assert.equal((await confirmPaid(d, sessionId, later(3))).result, "booked");
      }
      return repo.cancelIfLive(id, patch);
    },
  };
  const c = await cancelBooking({ ...d, repo: racing }, tess, bookingId, "", later(4));
  assert.ok(c.ok);
  assert.equal(c.refundOwed, true);
  assert.equal(c.booking.refund, "owed");
  const row = await repo.booking(bookingId);
  assert.deepEqual({ state: row?.state, paid: !!row?.paidAt, owed: row?.refundOwedAt }, { state: "cancelled", paid: true, owed: later(4) });
  // the write is conditional: a second time changes nothing
  assert.equal(await repo.markRefundOwed(bookingId, later(5)), false);
  assert.deepEqual((await repo.booking(bookingId))?.refundOwedAt, later(4));
  // a later confirm answers already: the money is on the row with a refund owed
  assert.equal((await confirmPaid(d, sessionId, later(6))).result, "already");
});

test("booking again with the same teacher (browser Back from Stripe) releases the account's own earlier hold first", async () => {
  const { d, held, stripe, repo, sam, paid } = await setup();
  const first = await held();
  // the same time again: the earlier hold is released through releaseHold, the new one is held
  const again = await book(d, { handle: "tess-guitar", offerId: paid.id, start: WED }, sam, later(2));
  assert.ok(again.ok && again.state === "held", JSON.stringify(again));
  const old = await repo.booking(first.bookingId);
  assert.deepEqual({ state: old?.state, by: old?.cancelledBy }, { state: "cancelled", by: "system" });
  assert.equal(stripe.sessions.get(first.sessionId)?.expired, true, "the old Checkout is ended, so it can't be paid");

  // a once-offer is not `used` by the student's own earlier hold
  const t = await setup();
  await t.repo.saveOffer({ ...t.paid, once: true });
  const h = await t.held();
  const r = await book(t.d, { handle: "tess-guitar", offerId: t.paid.id, start: "2026-12-09T05:00:00.000Z" }, t.sam, later(2));
  assert.ok(r.ok && r.state === "held", JSON.stringify(r));
  assert.equal((await t.repo.booking(h.bookingId))?.state, "cancelled");
});

test("an earlier hold paid meanwhile is not released by a new booking: the new one is refused", async () => {
  const { d, held, stripe, repo, sam, paid } = await setup();
  const first = await held();
  stripe.pay(first.sessionId);
  assert.deepEqual(await book(d, { handle: "tess-guitar", offerId: paid.id, start: WED }, sam, later(2)), { ok: false, error: "slot-taken" });
  assert.equal((await repo.booking(first.bookingId))?.state, "held", "left for confirmPaid");
  assert.equal((await confirmPaid(d, first.sessionId, later(3))).result, "booked");
});

test("Stripe not answering while an earlier hold is released: logged, the hold stays, the new booking is refused as usual", async () => {
  const { d, held, repo, sam, paid } = await setup();
  const first = await held();
  const down = { ...d, stripe: { ...d.stripe, session: async () => { throw new Error("stripe down"); } } };
  const quiet = console.error;
  const logged: unknown[] = [];
  console.error = (...a: unknown[]) => void logged.push(a);
  try {
    assert.deepEqual(await book(down, { handle: "tess-guitar", offerId: paid.id, start: WED }, sam, later(2)), { ok: false, error: "slot-taken" });
  } finally {
    console.error = quiet;
  }
  assert.equal(logged.length, 1);
  assert.equal((await repo.booking(first.bookingId))?.state, "held");
});

test("a signed-out booking with someone's email never releases their hold", async () => {
  const { d, held, repo, paid } = await setup();
  const first = await held();
  const r = await book(d, { handle: "tess-guitar", offerId: paid.id, start: WED, name: "Mallory", email: "sam@example.com" }, null, later(2));
  assert.deepEqual(r, { ok: false, error: "slot-taken" });
  assert.equal((await repo.booking(first.bookingId))?.state, "held");
});

test("unknown and unpaid sessions book nothing", async () => {
  const { d, held, sent, repo, stripe } = await setup();
  const { bookingId, sessionId } = await held();
  assert.deepEqual(await confirmPaid(d, "cs_test_nope", later(1)), { result: "unknown", booking: null });
  assert.deepEqual(await confirmPaid(d, "not a session id", later(1)), { result: "unknown", booking: null });
  assert.equal((await confirmPaid(d, sessionId, later(1))).result, "unpaid");
  // a session for something else (a plan's Checkout) is not a booking's
  stripe.sessions.set("cs_test_plan", { id: "cs_test_plan", paid: true, paymentId: "pi_9", amount: 900, currency: "aud", receiptUrl: null, metadata: {}, expired: false });
  assert.equal((await confirmPaid(d, "cs_test_plan", later(1))).result, "unknown");
  assert.equal((await repo.booking(bookingId))?.state, "held");
  assert.equal(sent.length, 0);
});

test("a session whose amount, currency or booking doesn't match is not booked and the admin is told", async () => {
  for (const over of [{ amount: 100 }, { currency: "usd" }]) {
    const { d, held, stripe, sent, repo } = await setup();
    const { bookingId, sessionId } = await held();
    stripe.pay(sessionId, over);
    const r = await confirmPaid(d, sessionId, later(5));
    assert.equal(r.result, "unknown");
    assert.equal((await repo.booking(bookingId))?.state, "held");
    assert.deepEqual(tos(sent), ["admin@example.com"]);
    assert.match(sent[0].text, new RegExp(sessionId));
  }
  // a session naming a booking that was given another session
  const { d, held, stripe, sent, repo } = await setup();
  const a = await held();
  const stray = await stripe.port.createSession({ ...stripe.made[0] });
  stripe.pay(stray.id);
  assert.equal((await confirmPaid(d, stray.id, later(5))).result, "unknown");
  assert.equal((await repo.booking(a.bookingId))?.state, "held");
  assert.deepEqual(tos(sent), ["admin@example.com"]);
});

test("a receipt link that isn't https is not kept", async () => {
  const { d, held, stripe, repo } = await setup();
  const { bookingId, sessionId } = await held();
  stripe.pay(sessionId, { receiptUrl: "javascript:alert(1)" });
  assert.equal((await confirmPaid(d, sessionId, later(5))).result, "booked");
  assert.equal((await repo.booking(bookingId))?.receiptUrl, null);
});

test("releaseHold frees the time for slotsOf and ends the Checkout; a paid session is not released", async () => {
  const { d, held, stripe, repo } = await setup();
  const { bookingId, sessionId } = await held();
  const free = async () => {
    const r = await slotsOf(d, "tess-guitar", "offer-paid", null, later(1));
    assert.ok(r.ok);
    return r.starts.includes(WED);
  };
  assert.equal(await free(), false);
  await releaseHold(d, sessionId, later(1));
  assert.equal(await free(), true);
  const row = await repo.booking(bookingId);
  assert.deepEqual({ state: row?.state, by: row?.cancelledBy }, { state: "cancelled", by: "system" });
  assert.equal(stripe.sessions.get(sessionId)?.expired, true);

  const again = await setup();
  const h = await again.held();
  again.stripe.pay(h.sessionId);
  await releaseHold(again.d, h.sessionId, later(1));
  assert.equal((await again.repo.booking(h.bookingId))?.state, "held");
  await releaseHold(again.d, "cs_test_nope", later(1));
});

test("markRefunded: false for a non-admin and for an unpaid row; an admin marks a paid booking once", async () => {
  const { d, held, stripe, repo, sam } = await setup();
  const { bookingId, sessionId } = await held();
  const admin: Account = { ...sam, permissions: ["admin"] };
  assert.equal(await markRefunded(d, admin, bookingId, "booking", later(1)), false, "not paid");
  stripe.pay(sessionId);
  await confirmPaid(d, sessionId, later(2));
  assert.equal(await markRefunded(d, sam, bookingId, "booking", later(3)), false);
  assert.equal((await repo.booking(bookingId))?.refundedAt, null);
  assert.equal(await markRefunded(d, admin, bookingId, "booking", later(3)), true);
  assert.deepEqual((await repo.booking(bookingId))?.refundedAt, later(3));
  assert.equal(await markRefunded(d, admin, bookingId, "booking", later(4)), true);
  assert.deepEqual((await repo.booking(bookingId))?.refundedAt, later(3), "the first time stays");
  assert.equal(await markRefunded(d, admin, "nope", "purchase", later(4)), false);
});

test("paidList: refund owed first, then newest paid", async () => {
  const { d, held, stripe, sam } = await setup();
  const a = await held();
  stripe.pay(a.sessionId);
  await confirmPaid(d, a.sessionId, later(2));
  const b = await (async () => {
    const r = await book(d, { handle: "tess-guitar", offerId: "offer-paid", start: "2026-12-09T05:00:00.000Z" }, sam, NOW);
    assert.ok(r.ok && r.state === "held");
    const c = await startLessonCheckout(d, { bookingId: r.bookingId, purchaseId: null }, BASE, NOW);
    assert.ok("url" in c);
    return r.bookingId;
  })();
  const session = (await d.repo.booking(b))!.stripeSessionId!;
  stripe.pay(session, { paymentId: "pi_b" });
  await confirmPaid(d, session, later(3));
  assert.ok((await cancelBooking(d, sam, a.bookingId, "", later(4))).ok);
  const list = await paidList(d);
  assert.deepEqual(list.map((x) => [x.id, x.refund]), [[a.bookingId, "owed"], [b, "none"]]);
  assert.equal(list[1].paymentId, "pi_b");
  assert.equal(list[0].teacherEmail, "tess@example.com");
});

/** A signed-out booking of the Pay here lesson by `email`, then its Checkout, telling it whether the booking made the account. */
async function heldSignedOut(t: Awaited<ReturnType<typeof setup>>, email: string, start = WED) {
  const r = await book(t.d, { handle: "tess-guitar", offerId: t.paid.id, start, name: "Nina New", email }, null, NOW);
  assert.ok(r.ok && r.state === "held");
  const c = await startLessonCheckout(t.d, { bookingId: r.bookingId, purchaseId: r.purchaseId, newAccount: r.made }, BASE, NOW);
  assert.ok("url" in c);
  return { bookingId: r.bookingId, sessionId: (await t.repo.booking(r.bookingId))!.stripeSessionId!, made: r.made };
}

test("a paid booking by a new email mails a sign-in link that opens once; the session says the account is new", async () => {
  const t = await setup();
  const { sessionId, made } = await heldSignedOut(t, "nina@example.com");
  assert.equal(made, true);
  assert.equal(t.stripe.made[0].metadata.newAccount, "1");
  t.stripe.pay(sessionId);
  assert.equal((await confirmPaid(t.d, sessionId, later(5))).result, "booked");
  const mail = t.sent.find((m) => m.to[0] === "nina@example.com")!;
  const link = mail.text.match(/https:\/\/attunr\.test\/bookings\/open\?token=(\S+)/);
  assert.ok(link, "the sign-in link");
  const token = decodeURIComponent(link[1]);
  assert.ok(await openBookingLink(t.d, token, null));
  assert.equal(await openBookingLink(t.d, token, null), null, "used once");
});

test("a paid booking by an existing account's email mails the login link and makes no token", async () => {
  const t = await setup();
  let tokens = 0;
  const createToken = t.d.auth.repo.createToken.bind(t.d.auth.repo);
  t.d.auth.repo.createToken = async (row, now) => (tokens++, createToken(row, now));
  const { sessionId, made } = await heldSignedOut(t, "sam@example.com");
  assert.equal(made, false);
  assert.ok(!("newAccount" in t.stripe.made[0].metadata));
  t.stripe.pay(sessionId);
  assert.equal((await confirmPaid(t.d, sessionId, later(5))).result, "booked");
  const mail = t.sent.find((m) => m.to[0] === "sam@example.com")!;
  assert.ok(mail.text.includes(`${BASE}/login?next=/bookings`));
  assert.ok(!mail.text.includes("/bookings/open"));
  assert.equal(tokens, 0);
});

test("two confirmPaid at once for a new account make exactly one token", async () => {
  const t = await setup();
  let tokens = 0;
  const createToken = t.d.auth.repo.createToken.bind(t.d.auth.repo);
  t.d.auth.repo.createToken = async (row, now) => (tokens++, createToken(row, now));
  const { sessionId } = await heldSignedOut(t, "nina@example.com");
  t.stripe.pay(sessionId);
  const both = await Promise.all([confirmPaid(t.d, sessionId, later(5)), confirmPaid(t.d, sessionId, later(5))]);
  assert.deepEqual(both.map((r) => r.result).sort(), ["already", "booked"]);
  assert.equal(tokens, 1);
  assert.equal(t.sent.filter((m) => m.to[0] === "nina@example.com").length, 1);
});

test("a free Pay here lesson booked signed out keeps the per-email limits", async () => {
  const t = await setup();
  await t.repo.saveOffer({ ...t.paid, id: "offer-free-here", lengths: [{ minutes: 30, priceCents: 0 }] });
  const starts = ["2026-12-09T04:00:00.000Z", "2026-12-09T05:00:00.000Z", "2026-12-09T06:00:00.000Z", "2026-12-09T07:00:00.000Z"];
  const results = [];
  for (const start of starts) results.push(await book(t.d, { handle: "tess-guitar", offerId: "offer-free-here", start, name: "Nina", email: "nina@example.com" }, null, NOW));
  assert.deepEqual(results.map((r) => (r.ok ? r.state : r.error)), ["booked", "booked", "booked", "too-many"]);
});

test("the hourly cap for signed-out bookers holds for Pay here: the 11th hold in an hour is refused and makes no account", async () => {
  const t = await setup();
  // the half hours from 15:00 on two Wednesdays: 8 on the first, the rest on the next
  const day = (i: number) => new Date(Date.parse(WED) + (i < 8 ? i * 30 * MIN : 7 * 86_400_000 + (i - 8) * 30 * MIN)).toISOString();
  for (let i = 0; i < SIGNED_OUT_PER_TEACHER_HOUR; i++) {
    const r = await book(t.d, { handle: "tess-guitar", offerId: t.paid.id, start: day(i), name: "N", email: `n${i}@example.com` }, null, NOW);
    assert.ok(r.ok && r.state === "held", `hold ${i + 1}`);
  }
  const last = await book(t.d, { handle: "tess-guitar", offerId: t.paid.id, start: day(SIGNED_OUT_PER_TEACHER_HOUR), name: "N", email: "eleven@example.com" }, null, NOW);
  assert.deepEqual(last, { ok: false, error: "too-many" });
  assert.equal(await t.d.auth.repo.userByEmail("eleven@example.com"), null);
});

test("a completed session whose payment later fails: releaseHold frees it; a hold that ran out is in neither list", async () => {
  const t = await setup();
  const { bookingId, sessionId } = await t.held();
  // completed unpaid (a delayed method): the session can't be expired any more
  t.stripe.sessions.get(sessionId)!.expired = true;
  await releaseHold(t.d, sessionId, later(10));
  assert.equal((await t.repo.booking(bookingId))?.state, "cancelled");

  const u = await setup();
  await u.held();
  const mine = await myBookings(u.d, u.sam, later(40));
  assert.deepEqual([mine.upcoming.length, mine.past.length], [0, 0]);
  const theirs = await teacherBookings(u.d, u.tess, later(40));
  assert.deepEqual([theirs.upcoming.length, theirs.past.length, theirs.cancelled.length], [0, 0, 0]);
});
