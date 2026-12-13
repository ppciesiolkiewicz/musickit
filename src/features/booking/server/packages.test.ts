import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "@/features/account/model";
import type { Plan } from "@/features/account/plans";
import { toAccount, type AuthDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { defaultAvailability, type Availability } from "../model/availability";
import { cleanOffer } from "../model/page";
import { book, myBookings, publicPage, slotsOf } from "./book";
import { cancelBooking, teacherBookings } from "./cancel";
import { bookedStudentEmail, bookedTeacherEmail, cancelledEmail } from "./mail";
import { heldPackages, lessonsLeft, livePurchase, viewOf } from "./packages";
import { confirmPaid, markRefunded, paidList, releaseHold, startLessonCheckout, type PayDeps, type SessionInput, type StripePort, type StripeSession } from "./pay";
import type { OfferRow, PageRow, PurchaseRow } from "./repo";
import { memoryBookingRepo } from "./repo.memory";

const NOW = new Date("2026-12-02T00:00:00.000Z");
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const BASE = "https://attunr.test";
/** Wednesday 9 December, 15:00 in Sydney, and the half hours after it; `w` weeks later. */
const WED = (i = 0, w = 0) => new Date(Date.parse("2026-12-09T04:00:00.000Z") + i * 30 * MIN + w * 7 * DAY).toISOString();
const later = (minutes: number) => new Date(NOW.getTime() + minutes * MIN);
const plan = (id: string, role: "teacher" | "student"): Plan => ({ id, name: id, role, monthCents: 0, yearCents: 0, trialDays: 0, students: role === "teacher" ? 5 : null, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] }, notice: 12, horizon: 60, step: 30, gap: 0 };
const ENV = { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "tess@example.com", BOOKING_ADMIN_EMAIL: "admin@example.com", NODE_ENV: "test" };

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
      return s ? { id: s.id, paid: s.paid, paymentId: s.paymentId, amount: s.amount, currency: s.currency, receiptUrl: s.receiptUrl, metadata: { ...s.metadata } } : null;
    },
    async expire(id) {
      const s = sessions.get(id);
      if (!s || s.paid || s.expired) throw new Error("This Checkout Session is not open.");
      s.expired = true;
    },
  };
  const pay = (id: string) => Object.assign(sessions.get(id)!, { paid: true, paymentId: "pi_pack", receiptUrl: "https://pay.stripe.com/receipts/r_p" });
  return { port, made, sessions, pay };
}

async function setup() {
  const store = memoryRepo([plan("teacher-x", "teacher"), plan("solo", "student")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => NOW, token: () => `tok${++n}`, code: () => "100000" };
  const repo = memoryBookingRepo();
  const stripe = fakeStripe();
  const sent: { to: string[]; subject: string; text: string }[] = [];
  const d: PayDeps = { auth, repo, env: ENV, newId: () => `id${++n}`, validId: () => true, stripe: stripe.port, base: BASE, sendMail: async (m) => (sent.push(m), "sent") };
  async function person(email: string, role: "teacher" | "student" = "student"): Promise<Account> {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, NOW);
    assert.ok(made);
    const row = await store.repo.setUserPlan(made.id, role === "teacher" ? "teacher-x" : "solo", "year", role, NOW);
    assert.ok(row);
    return toAccount(row, false, NOW);
  }
  async function teacherWithPage(email: string, handle: string) {
    const t = await person(email, "teacher");
    const row: PageRow = { teacherId: t.id, handle, enabled: true, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW };
    assert.equal(await repo.createPage(row), "ok");
    return t;
  }
  async function offer(teacherId: string, o: Partial<OfferRow> = {}): Promise<OfferRow> {
    const row: OfferRow = { id: `offer${++n}`, teacherId, kind: "package", name: "Starter pack", description: "", lengths: [{ minutes: 30, priceCents: 20000 }], lessons: 5, pay: "teacher", once: false, enabled: true, sort: 1, createdAt: NOW, ...o };
    await repo.saveOffer(row);
    return row;
  }
  const tess = await teacherWithPage("tess@example.com", "tess-guitar");
  const pack = await offer(tess.id);
  const sam = await person("sam@example.com");
  /** Sam buys `o` with a first lesson at `start`, booked (pay the teacher): the purchase. */
  async function buy(o: OfferRow = pack, who: Account = sam, start = WED(0)): Promise<PurchaseRow> {
    const r = await book(d, { handle: "tess-guitar", offerId: o.id, start }, who, NOW);
    assert.ok(r.ok && r.state === "booked", JSON.stringify(r));
    const row = await repo.booking(r.booking.id);
    assert.ok(row?.purchaseId);
    return (await repo.purchase(row.purchaseId))!;
  }
  const use = (purchaseId: string, start: string, who: Account | null = sam, at = NOW) => book(d, { handle: "tess-guitar", offerId: pack.id, start, purchaseId }, who, at);
  return { d, repo, store, stripe, sent, tess, sam, pack, person, offer, teacherWithPage, buy, use };
}

test("buying a 5-lesson package (pay the teacher): active at once, the first lesson booked, 4 left; four more leave 0 and a sixth is no-lessons", async () => {
  const t = await setup();
  const r = await book(t.d, { handle: "tess-guitar", offerId: t.pack.id, start: WED(0) }, t.sam, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.deepEqual(r.booking.package, { name: "Starter pack", lesson: 1, of: 5, active: true });
  assert.deepEqual(r.pack, { left: 4, bought: true });
  const p = (await t.repo.purchasesOf({ studentId: t.sam.id }))[0];
  assert.deepEqual({ state: p.state, lessons: p.lessons, minutes: p.minutes, price: p.priceCents, pay: p.pay, offer: p.offerId }, { state: "active", lessons: 5, minutes: 30, price: 20000, pay: "teacher", offer: t.pack.id });
  assert.equal(await lessonsLeft(t.d, p, NOW), 4);
  for (let i = 1; i <= 4; i++) {
    const u = await t.use(p.id, WED(i));
    assert.ok(u.ok && u.state === "booked", `lesson ${i + 1}`);
    assert.deepEqual(u.booking.package, { name: "Starter pack", lesson: i + 1, of: 5, active: true });
    assert.deepEqual(u.pack, { left: 4 - i, bought: false });
  }
  assert.equal(await lessonsLeft(t.d, p, NOW), 0);
  assert.deepEqual(await t.use(p.id, WED(5)), { ok: false, error: "no-lessons" });
  assert.equal(await livePurchase(t.d, t.tess.id, t.sam.id, t.pack.id, NOW), null, "no lessons left: not live");
});

test("cancelling a package lesson gives the lesson back and owes no refund", async () => {
  const t = await setup();
  const p = await t.buy();
  const second = await t.use(p.id, WED(1));
  assert.ok(second.ok && second.state === "booked");
  assert.equal(await lessonsLeft(t.d, p, NOW), 3);
  const c = await cancelBooking(t.d, t.sam, second.booking.id, "", NOW);
  assert.ok(c.ok);
  assert.equal(c.refundOwed, false);
  assert.equal(c.booking.refund, "none");
  assert.equal((await t.repo.booking(second.booking.id))?.refundOwedAt, null);
  assert.equal(await lessonsLeft(t.d, p, NOW), 4);
});

test("a purchase is only its buyer's: another account, signed out, another teacher's page or a made-up id is no-lessons", async () => {
  const t = await setup();
  const p = await t.buy();
  const bo = await t.person("bo@example.com");
  assert.deepEqual(await t.use(p.id, WED(1), bo), { ok: false, error: "no-lessons" });
  assert.deepEqual(await book(t.d, { handle: "tess-guitar", offerId: t.pack.id, start: WED(1), purchaseId: p.id, name: "Sam", email: "sam@example.com" }, null, NOW), { ok: false, error: "no-lessons" });
  assert.deepEqual(await t.use("nope", WED(1)), { ok: false, error: "no-lessons" });
  assert.deepEqual(await t.use(42 as unknown as string, WED(1)), { ok: false, error: "no-lessons" });
  const otto = await t.teacherWithPage("otto@example.com", "otto-guitar");
  const ottos = await t.offer(otto.id);
  assert.deepEqual(await book(t.d, { handle: "otto-guitar", offerId: ottos.id, start: WED(1), purchaseId: p.id }, t.sam, NOW), { ok: false, error: "no-lessons" });
  assert.equal(await lessonsLeft(t.d, p, NOW), 4);
});

test("two bookings from the last lesson left at once: one booked, one no-lessons", async () => {
  const t = await setup();
  const p = await t.buy();
  for (let i = 1; i <= 3; i++) assert.ok((await t.use(p.id, WED(i))).ok);
  assert.equal(await lessonsLeft(t.d, p, NOW), 1);
  const both = await Promise.all([t.use(p.id, WED(5)), t.use(p.id, WED(6)), t.use(p.id, WED(7))]);
  assert.deepEqual(both.map((r) => (r.ok ? r.state : r.error)).sort(), ["booked", "no-lessons", "no-lessons"]);
  assert.equal(await lessonsLeft(t.d, p, NOW), 0);
  assert.equal(await t.repo.usedLessons(p.id, NOW), 5);
});

test("a closed purchase gives no lessons; markRefunded closes it and leaves its booked lessons booked", async () => {
  const t = await setup();
  const p = await t.buy();
  const second = await t.use(p.id, WED(1));
  assert.ok(second.ok && second.state === "booked");
  await t.repo.updatePurchase(p.id, { paidAt: NOW });
  const admin: Account = { ...t.tess, permissions: ["admin"] };
  assert.equal(await markRefunded(t.d, admin, p.id, "purchase", later(1)), true);
  const closed = await t.repo.purchase(p.id);
  assert.equal(closed?.state, "closed");
  assert.equal(await lessonsLeft(t.d, closed!, NOW), 0);
  assert.deepEqual(await t.use(p.id, WED(2)), { ok: false, error: "no-lessons" });
  assert.equal((await t.repo.booking(second.booking.id))?.state, "booked");
  // it can still be cancelled as usual
  assert.ok((await cancelBooking(t.d, t.sam, second.booking.id, "", NOW)).ok);
});

test("turning the package off or changing its length changes nothing for the buyer: the purchase's copy is used", async () => {
  const t = await setup();
  const p = await t.buy();
  await t.repo.saveOffer({ ...t.pack, lengths: [{ minutes: 60, priceCents: 20000 }], name: "Bigger pack", lessons: 10, enabled: false });
  const page = await publicPage(t.d, "tess-guitar", t.sam, NOW);
  assert.ok(page.ok);
  const mine = page.page.offers.find((o) => o.purchaseId === p.id);
  assert.ok(mine, "the buyer still sees their package");
  assert.deepEqual({ name: mine.name, minutes: mine.lengths[0].minutes, lessons: mine.lessons, left: mine.lessonsLeft }, { name: "Starter pack", minutes: 30, lessons: 5, left: 4 });
  // the times are for 30 minutes: the last half hour of the day is a start
  const slots = await slotsOf(t.d, "tess-guitar", t.pack.id, t.sam, NOW);
  assert.ok(slots.ok && slots.starts.includes(WED(7)));
  const u = await t.use(p.id, WED(7));
  assert.ok(u.ok && u.state === "booked");
  assert.deepEqual({ name: u.booking.offerName, minutes: u.booking.minutes }, { name: "Starter pack", minutes: 30 });
  // anyone else doesn't see the switched-off package
  const anon = await publicPage(t.d, "tess-guitar", null, NOW);
  assert.ok(anon.ok);
  assert.equal(anon.page.offers.length, 0);
  // even a deleted offer leaves the lessons
  await t.repo.deleteOffer(t.tess.id, t.pack.id);
  assert.ok((await t.use(p.id, WED(6))).ok);
});

test("publicPage: a package for anyone, and lessons left with the purchase for its signed-in buyer only", async () => {
  const t = await setup();
  const before = await publicPage(t.d, "tess-guitar", t.sam, NOW);
  assert.ok(before.ok);
  assert.deepEqual(before.page.offers.map((o) => [o.kind, o.lessonsLeft, o.purchaseId]), [["package", null, null]]);
  const p = await t.buy();
  const after = await publicPage(t.d, "tess-guitar", t.sam, NOW);
  assert.ok(after.ok);
  assert.deepEqual(after.page.offers.map((o) => [o.id, o.lessonsLeft, o.purchaseId]), [[t.pack.id, 4, p.id]]);
  const anon = await publicPage(t.d, "tess-guitar", null, NOW);
  assert.ok(anon.ok);
  assert.deepEqual(anon.page.offers.map((o) => [o.lessonsLeft, o.purchaseId]), [[null, null]]);
  const bo = await t.person("bo@example.com");
  const other = await publicPage(t.d, "tess-guitar", bo, NOW);
  assert.ok(other.ok);
  assert.deepEqual(other.page.offers.map((o) => [o.lessonsLeft, o.purchaseId]), [[null, null]]);
});

test("once per student does not apply to packages, and a package bought signed out keeps the per-email limits", async () => {
  const t = await setup();
  await t.buy();
  // a second purchase of the same package is fine
  const again = await book(t.d, { handle: "tess-guitar", offerId: t.pack.id, start: WED(3) }, t.sam, NOW);
  assert.ok(again.ok && again.state === "booked");
  const results = [];
  for (let i = 0; i < 4; i++) results.push(await book(t.d, { handle: "tess-guitar", offerId: t.pack.id, start: WED(i, 1), name: "Nina", email: "nina@example.com" }, null, NOW));
  assert.deepEqual(results.map((r) => (r.ok ? r.state : r.error)), ["booked", "booked", "booked", "too-many"]);
});

test("a time taken when buying makes no purchase", async () => {
  const t = await setup();
  await t.buy();
  const bo = await t.person("bo@example.com");
  assert.deepEqual(await book(t.d, { handle: "tess-guitar", offerId: t.pack.id, start: WED(0) }, bo, NOW), { ok: false, error: "slot-taken" });
  assert.deepEqual(await t.repo.purchasesOf({ studentId: bo.id }), []);
});

test("an intro package once per student: bought once, its lessons still booked from it, used once it is used up or bought again", async () => {
  const t = await setup();
  const intro = await t.offer(t.tess.id, { name: "Intro pack", lessons: 2, once: true });
  const p = await t.buy(intro);
  // while Sam holds lessons of it, the page shows the package as theirs, not used
  const shown = async () => {
    const r = await publicPage(t.d, "tess-guitar", t.sam, NOW);
    assert.ok(r.ok);
    return r.page.offers.find((o) => o.id === intro.id)!;
  };
  assert.deepEqual({ used: (await shown()).used, left: (await shown()).lessonsLeft }, { used: false, left: 1 });
  assert.deepEqual(await book(t.d, { handle: "tess-guitar", offerId: intro.id, start: WED(4) }, t.sam, NOW), { ok: false, error: "used" });
  const u = await t.use(p.id, WED(2));
  assert.ok(u.ok);
  // used up: shown as used, and buying it again is refused
  assert.deepEqual({ used: (await shown()).used, left: (await shown()).lessonsLeft }, { used: true, left: null });
  assert.deepEqual(await book(t.d, { handle: "tess-guitar", offerId: intro.id, start: WED(4) }, t.sam, NOW), { ok: false, error: "used" });
  // another student can still buy it
  const bo = await t.person("bo@example.com");
  assert.ok((await book(t.d, { handle: "tess-guitar", offerId: intro.id, start: WED(6) }, bo, NOW)).ok);
});

test("cleanOffer's package rules still hold", () => {
  const o = { kind: "package", name: "Pack", description: "", lengths: [{ minutes: 45, priceCents: 20000 }], lessons: 5, pay: "teacher", once: false, enabled: true };
  assert.equal(cleanOffer(o)?.lessons, 5);
  assert.equal(cleanOffer({ ...o, lessons: 1 }), null);
  assert.equal(cleanOffer({ ...o, lessons: 51 }), null);
  assert.equal(cleanOffer({ ...o, once: true })?.once, true);
  assert.equal(cleanOffer({ ...o, kind: "lesson" }), null);
});

/** Sam buys the Pay here package: the held purchase, its first booking and the Checkout session. */
async function heldPack(t: Awaited<ReturnType<typeof setup>>, start = WED(0)) {
  const paid = await t.offer(t.tess.id, { pay: "here" });
  const r = await book(t.d, { handle: "tess-guitar", offerId: paid.id, start }, t.sam, NOW);
  assert.ok(r.ok && r.state === "held");
  assert.ok(r.purchaseId);
  const c = await startLessonCheckout(t.d, { bookingId: r.bookingId, purchaseId: r.purchaseId }, BASE, NOW);
  assert.ok("url" in c);
  const row = (await t.repo.booking(r.bookingId))!;
  return { paid, bookingId: r.bookingId, purchaseId: r.purchaseId, sessionId: row.stripeSessionId! };
}

test("Pay here: a held purchase gives no lessons; Checkout charges the package price once; confirmPaid activates it with its first lesson", async () => {
  const t = await setup();
  const h = await heldPack(t);
  const held = (await t.repo.purchase(h.purchaseId))!;
  assert.equal(held.state, "held");
  assert.equal(await lessonsLeft(t.d, held, NOW), 0);
  assert.deepEqual(await t.use(h.purchaseId, WED(2)), { ok: false, error: "no-lessons" });
  const s = t.stripe.made[0];
  assert.equal(s.line_items.length, 1);
  assert.equal(s.line_items[0].price_data.unit_amount, 20000);
  assert.equal(s.line_items[0].quantity, 1);
  assert.equal(s.metadata.purchaseId, h.purchaseId);
  assert.equal((await t.repo.purchase(h.purchaseId))?.stripeSessionId, h.sessionId);

  t.stripe.pay(h.sessionId);
  const both = await Promise.all([confirmPaid(t.d, h.sessionId, later(5)), confirmPaid(t.d, h.sessionId, later(5))]);
  assert.deepEqual(both.map((r) => r.result).sort(), ["already", "booked"]);
  const p = (await t.repo.purchase(h.purchaseId))!;
  assert.deepEqual({ state: p.state, paid: p.paidCents, pi: p.stripePaymentId, at: p.paidAt, owed: p.refundOwedAt }, { state: "active", paid: 20000, pi: "pi_pack", at: later(5), owed: null });
  const b = (await t.repo.booking(h.bookingId))!;
  assert.deepEqual({ state: b.state, paidAt: b.paidAt }, { state: "booked", paidAt: null }, "the payment is the purchase's");
  assert.equal(t.sent.length, 3, "each booked email once");
  assert.match(t.sent.find((m) => m.to[0] === "sam@example.com")!.text, /lesson 1 of 5/);
  assert.match(t.sent.find((m) => m.to[0] === "sam@example.com")!.text, /4 of 5 lessons left/);
  assert.equal(await lessonsLeft(t.d, p, later(5)), 4);
  const u = await t.use(h.purchaseId, WED(2), t.sam, later(6));
  assert.ok(u.ok && u.state === "booked", "lessons left take no payment");
  assert.equal(u.booking.paid, true);
  // the admin list has the package once, with the lessons used
  const list = await paidList(t.d);
  assert.deepEqual(list.map((x) => [x.kind, x.id, x.used]), [["purchase", h.purchaseId, 2]]);
});

test("a package session whose amount doesn't match the package's price activates nothing", async () => {
  const t = await setup();
  const h = await heldPack(t);
  Object.assign(t.stripe.sessions.get(h.sessionId)!, { paid: true, amount: 5000 });
  assert.equal((await confirmPaid(t.d, h.sessionId, later(5))).result, "unknown");
  assert.equal((await t.repo.purchase(h.purchaseId))?.state, "held");
  assert.deepEqual(t.sent.map((m) => m.to[0]), ["admin@example.com"]);
});

test("a package paid after its hold lapsed and the time was taken: payment kept on the purchase, refund owed, closed, first lesson cancelled, student and admin told once", async () => {
  const t = await setup();
  const h = await heldPack(t);
  const bo = await t.person("bo@example.com");
  const lesson = await t.offer(t.tess.id, { kind: "lesson", lessons: 1, name: "One lesson" });
  assert.ok((await book(t.d, { handle: "tess-guitar", offerId: lesson.id, start: WED(0) }, bo, later(40))).ok);
  t.stripe.pay(h.sessionId);
  const both = await Promise.all([confirmPaid(t.d, h.sessionId, later(41)), confirmPaid(t.d, h.sessionId, later(41))]);
  assert.deepEqual(both.map((r) => r.result), ["late-refund", "late-refund"]);
  const p = (await t.repo.purchase(h.purchaseId))!;
  assert.deepEqual({ state: p.state, paid: p.paidCents, pi: p.stripePaymentId, owed: p.refundOwedAt, closed: !!p.closedAt }, { state: "closed", paid: 20000, pi: "pi_pack", owed: later(41), closed: true });
  assert.equal((await t.repo.booking(h.bookingId))?.state, "cancelled");
  assert.deepEqual(t.sent.map((m) => m.to[0]).sort(), ["admin@example.com", "sam@example.com"]);
  assert.equal(await lessonsLeft(t.d, p, later(41)), 0);
  assert.deepEqual(await t.use(h.purchaseId, WED(3), t.sam, later(42)), { ok: false, error: "no-lessons" });
  assert.deepEqual((await paidList(t.d)).map((x) => [x.kind, x.refund]), [["purchase", "owed"]]);
});

test("a package whose held first lesson was cancelled by the system before the money came: late-refund, closed, refund owed", async () => {
  const t = await setup();
  const h = await heldPack(t);
  // a person can't cancel a held lesson; only the system releases it
  assert.deepEqual(await cancelBooking(t.d, t.sam, h.bookingId, "", later(2)), { ok: false, error: "not-found" });
  assert.ok(await t.repo.cancelIfLive(h.bookingId, { state: "cancelled", cancelledAt: later(2), cancelledBy: "system" }));
  t.stripe.pay(h.sessionId);
  assert.equal((await confirmPaid(t.d, h.sessionId, later(3))).result, "late-refund");
  const p = (await t.repo.purchase(h.purchaseId))!;
  assert.deepEqual({ state: p.state, owed: p.refundOwedAt, paid: p.paidAt }, { state: "closed", owed: later(3), paid: later(3) });
  assert.equal((await t.repo.booking(h.bookingId))?.cancelledBy, "system");
});

test("releaseHold on a package frees the time and closes the held purchase", async () => {
  const t = await setup();
  const h = await heldPack(t);
  await releaseHold(t.d, h.sessionId, later(1));
  assert.equal((await t.repo.booking(h.bookingId))?.state, "cancelled");
  assert.equal((await t.repo.purchase(h.purchaseId))?.state, "closed");

  // the first lesson cancelled by the system while paying, then the session ends: the purchase is closed too
  const u = await setup();
  const k = await heldPack(u);
  assert.ok(await u.repo.cancelIfLive(k.bookingId, { state: "cancelled", cancelledAt: later(1), cancelledBy: "system" }));
  await releaseHold(u.d, k.sessionId, later(2));
  assert.equal((await u.repo.purchase(k.purchaseId))?.state, "closed");
});

test("the lists: lesson numbers by start among live bookings, the teacher's held packages and the student's packages", async () => {
  const t = await setup();
  const p = await t.buy(t.pack, t.sam, WED(4));
  const early = await t.use(p.id, WED(1));
  assert.ok(early.ok && early.state === "booked");
  const theirs = await teacherBookings(t.d, t.tess, NOW);
  assert.deepEqual(theirs.upcoming.map((b) => [b.start, b.package?.lesson, b.package?.of]), [[WED(1), 1, 5], [WED(4), 2, 5]]);
  assert.deepEqual(theirs.packages, [{ studentName: "sam", studentEmail: "sam@example.com", name: "Starter pack", left: 3, of: 5, priceCents: 20000, pay: "teacher" }]);
  assert.deepEqual(await heldPackages(t.d, t.tess, NOW), theirs.packages);
  const mine = await myBookings(t.d, t.sam, NOW);
  assert.deepEqual(mine.upcoming.map((b) => b.package?.lesson), [1, 2]);
  assert.deepEqual(mine.packages, [{ teacherName: "tess", handle: "tess-guitar", name: "Starter pack", left: 3, of: 5, priceCents: 20000, pay: "teacher" }]);
  assert.ok((await cancelBooking(t.d, t.sam, early.booking.id, "", NOW)).ok);
  const after = await teacherBookings(t.d, t.tess, NOW);
  assert.deepEqual(after.upcoming.map((b) => b.package?.lesson), [1]);
  assert.deepEqual(after.cancelled.map((b) => b.package), [{ name: "Starter pack", lesson: 0, of: 5, active: true }]);
  assert.equal(after.packages[0].left, 4);
});

test("the booked emails say which lesson of the package this is and how many are left", async () => {
  const t = await setup();
  const p = await t.buy();
  const u = await t.use(p.id, WED(1));
  assert.ok(u.ok && u.state === "booked");
  const student = bookedStudentEmail(u.booking, "sam@example.com", "Australia/Sydney", `${BASE}/login?next=/bookings`, {}, false, u.pack);
  assert.match(student.text, /Starter pack, lesson 2 of 5/);
  assert.match(student.text, /3 of 5 lessons left/);
  assert.match(student.text, /part of your package/);
  assert.doesNotMatch(student.text, /\$200/);
  const teacher = bookedTeacherEmail(u.booking, "tess@example.com", "Australia/Sydney", `${BASE}/booking`, {}, u.pack);
  assert.match(teacher.text, /lesson 2 of 5/);
  assert.match(teacher.text, /3 of 5 lessons left/);
  const bought = bookedStudentEmail({ ...u.booking, package: { name: "Starter pack", lesson: 1, of: 5, active: true } }, "sam@example.com", "Australia/Sydney", `${BASE}/login?next=/bookings`, {}, false, { left: 4, bought: true });
  assert.match(bought.text, /\$200\.00 for the package|\$200 for the package/);
});

test("cancelling a lesson of a closed or held package says nothing about it going back", async () => {
  const t = await setup();
  const p = await t.buy();
  const second = await t.use(p.id, WED(1));
  assert.ok(second.ok && second.state === "booked");
  assert.equal(second.booking.package?.active, true);
  await t.repo.updatePurchase(p.id, { paidAt: NOW });
  assert.ok(await markRefunded(t.d, { ...t.tess, permissions: ["admin"] }, p.id, "purchase", later(1)));
  const c = await cancelBooking(t.d, t.sam, second.booking.id, "", later(2));
  assert.ok(c.ok);
  assert.equal(c.booking.package?.active, false);
  for (const to of ["student", "teacher"] as const) {
    const m = cancelledEmail(c.booking, to, "x@example.com", "Australia/Sydney", {}, { line: "", base: BASE });
    assert.doesNotMatch(m.text, /goes back|booked again/, to);
  }

  const u = await setup();
  const h = await heldPack(u);
  // a person can't cancel a held lesson; the system's release of it says nothing about the package
  assert.deepEqual(await cancelBooking(u.d, u.sam, h.bookingId, "", later(1)), { ok: false, error: "not-found" });
  assert.ok(await u.repo.cancelIfLive(h.bookingId, { state: "cancelled", cancelledAt: later(1), cancelledBy: "system" }));
  const held = await viewOf(u.d, (await u.repo.booking(h.bookingId))!, later(1));
  assert.equal(held.package?.active, false);
  assert.doesNotMatch(cancelledEmail(held, "student", "sam@example.com", "Australia/Sydney", {}, { line: "", base: BASE }).text, /package/i);
});
