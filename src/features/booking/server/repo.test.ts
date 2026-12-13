import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultAvailability, type Availability } from "../model/availability";
import { slotsFor } from "../model/slots";
import { memoryBookingRepo } from "./repo.memory";
import type { BookingRow, PageRow, PurchaseRow } from "./repo";

const NOW = new Date("2026-12-01T00:00:00Z");
const at = (hhmm: string) => new Date(`2026-12-10T${hhmm}:00Z`);

let n = 0;
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

function booking(over: Partial<BookingRow> = {}): BookingRow {
  return {
    id: uid(), teacherId: "t1", studentId: uid(), teacherName: "Teach", teacherEmail: "teach@example.com",
    studentName: "Stu", studentEmail: "stu@example.com", offerId: null, purchaseId: null, name: "Lesson", minutes: 60,
    priceCents: 0, pay: "teacher", startsAt: at("15:00"), endsAt: at("16:00"), state: "booked", holdUntil: null, note: "",
    cancelledAt: null, cancelledBy: null, cancelLine: null, stripeSessionId: null, stripePaymentId: null, paidCents: null,
    currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null, createdAt: NOW, ...over,
  };
}

function purchase(over: Partial<PurchaseRow> = {}): PurchaseRow {
  return {
    id: uid(), teacherId: "t1", studentId: "s1", teacherName: "Teach", teacherEmail: "teach@example.com",
    studentName: "Stu", studentEmail: "stu@example.com", offerId: null, name: "Five lessons", minutes: 60, lessons: 5,
    priceCents: 0, pay: "teacher", state: "active", holdUntil: null, stripeSessionId: null, stripePaymentId: null,
    paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null, createdAt: NOW,
    closedAt: null, ...over,
  };
}

function page(teacherId: string, handle: string): PageRow {
  return {
    teacherId, handle, enabled: true, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [],
    availability: defaultAvailability("Australia/Sydney"), prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW,
  };
}

test("twenty inserts at once for one slot give exactly one ok", async () => {
  const repo = memoryBookingRepo();
  const results = await Promise.all(Array.from({ length: 20 }, () => repo.insertBooking(booking(), 0, NOW)));
  assert.equal(results.filter((r) => r === "ok").length, 1);
  assert.equal(results.filter((r) => r === "taken").length, 19);
});

test("an overlapping start is taken", async () => {
  const repo = memoryBookingRepo();
  assert.equal(await repo.insertBooking(booking(), 0, NOW), "ok");
  assert.equal(await repo.insertBooking(booking({ startsAt: at("15:30"), endsAt: at("16:30") }), 0, NOW), "taken");
});

test("the next hour is ok with gap 0 and taken with gap 15", async () => {
  const next = { startsAt: at("16:00"), endsAt: at("17:00") };
  const a = memoryBookingRepo();
  await a.insertBooking(booking(), 0, NOW);
  assert.equal(await a.insertBooking(booking(next), 0, NOW), "ok");
  const b = memoryBookingRepo();
  await b.insertBooking(booking(), 15, NOW);
  assert.equal(await b.insertBooking(booking(next), 15, NOW), "taken");
});

test("another teacher's lesson at the same time does not block", async () => {
  const repo = memoryBookingRepo();
  await repo.insertBooking(booking(), 0, NOW);
  assert.equal(await repo.insertBooking(booking({ teacherId: "t2" }), 0, NOW), "ok");
});

test("a held row blocks while the hold lives and not after it ends", async () => {
  const repo = memoryBookingRepo();
  const held = booking({ state: "held", holdUntil: new Date("2026-12-01T00:10:00Z") });
  assert.equal(await repo.insertBooking(held, 0, NOW), "ok");
  assert.equal(await repo.insertBooking(booking(), 0, NOW), "taken");
  assert.equal(await repo.insertBooking(booking(), 0, new Date("2026-12-01T00:11:00Z")), "ok");
});

test("a cancelled row does not block", async () => {
  const repo = memoryBookingRepo();
  await repo.insertBooking(booking({ state: "cancelled" }), 0, NOW);
  assert.equal(await repo.insertBooking(booking(), 0, NOW), "ok");
});

test("busyOf lists booked and live-held lessons in the window", async () => {
  const repo = memoryBookingRepo();
  await repo.insertBooking(booking(), 0, NOW);
  await repo.insertBooking(booking({ startsAt: at("17:00"), endsAt: at("18:00"), state: "held", holdUntil: new Date("2026-12-01T00:10:00Z") }), 0, NOW);
  await repo.insertBooking(booking({ startsAt: at("19:00"), endsAt: at("20:00"), state: "held", holdUntil: new Date("2026-11-30T00:00:00Z") }), 0, NOW);
  await repo.insertBooking(booking({ startsAt: at("21:00"), endsAt: at("22:00"), state: "cancelled" }), 0, NOW);
  const busy = await repo.busyOf("t1", at("00:00"), new Date("2026-12-11T00:00:00Z"), NOW);
  assert.deepEqual(busy, [{ start: at("15:00"), end: at("16:00") }, { start: at("17:00"), end: at("18:00") }]);
});

test("countLive counts booked and live-held, past included, by student and offer", async () => {
  const repo = memoryBookingRepo();
  const offerId = uid();
  await repo.insertBooking(booking({ studentId: "s1", offerId, startsAt: new Date("2026-11-01T15:00:00Z"), endsAt: new Date("2026-11-01T16:00:00Z") }), 0, NOW);
  await repo.insertBooking(booking({ studentId: "s1", startsAt: at("15:00"), endsAt: at("16:00") }), 0, NOW);
  await repo.insertBooking(booking({ studentId: "s2", startsAt: at("17:00"), endsAt: at("18:00") }), 0, NOW);
  await repo.insertBooking(booking({ studentId: "s1", startsAt: at("19:00"), endsAt: at("20:00"), state: "cancelled" }), 0, NOW);
  assert.equal(await repo.countLive({ teacherId: "t1", studentId: "s1" }), 2);
  assert.equal(await repo.countLive({ teacherId: "t1", studentId: "s1", offerId }), 1);
});

test("usedLessons counts a purchase's booked and live-held bookings", async () => {
  const repo = memoryBookingRepo();
  const p = purchase();
  await repo.insertPurchase(p);
  await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1" }), 0, NOW);
  await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1", startsAt: at("17:00"), endsAt: at("18:00"), state: "held", holdUntil: new Date("2026-11-30T00:00:00Z") }), 0, NOW);
  await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1", startsAt: at("19:00"), endsAt: at("20:00"), state: "cancelled" }), 0, NOW);
  assert.equal(await repo.usedLessons(p.id, NOW), 1);
});

test("insertBooking with a new purchase puts both in; a taken time puts in neither", async () => {
  const repo = memoryBookingRepo();
  const p = purchase({ state: "held" });
  assert.equal(await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1" }), 0, NOW, p), "ok");
  assert.equal((await repo.purchase(p.id))?.state, "held");
  const q = purchase();
  assert.equal(await repo.insertBooking(booking({ purchaseId: q.id, studentId: "s1" }), 0, NOW, q), "taken");
  assert.equal(await repo.purchase(q.id), null);
});

test("insertBooking from lessons left: no-lessons for a held, closed, unknown or someone else's purchase, or none left; the last lesson at once goes once", async () => {
  const repo = memoryBookingRepo();
  const p = purchase({ lessons: 2 });
  await repo.insertPurchase(p);
  const hour = (h: number) => ({ startsAt: at(`${String(h).padStart(2, "0")}:00`), endsAt: at(`${String(h + 1).padStart(2, "0")}:00`) });
  assert.equal(await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1", ...hour(8) }), 0, NOW), "ok");
  assert.equal(await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s2", ...hour(9) }), 0, NOW), "no-lessons", "another student");
  assert.equal(await repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1", teacherId: "t2", ...hour(9) }), 0, NOW), "no-lessons", "another teacher");
  assert.equal(await repo.insertBooking(booking({ purchaseId: "nope", studentId: "s1", ...hour(9) }), 0, NOW), "no-lessons");
  const results = await Promise.all([10, 11, 12, 13].map((h) => repo.insertBooking(booking({ purchaseId: p.id, studentId: "s1", ...hour(h) }), 0, NOW)));
  assert.deepEqual(results.sort(), ["no-lessons", "no-lessons", "no-lessons", "ok"]);
  for (const state of ["held", "closed"] as const) {
    const q = purchase({ state });
    await repo.insertPurchase(q);
    assert.equal(await repo.insertBooking(booking({ purchaseId: q.id, studentId: "s1", ...hour(18) }), 0, NOW), "no-lessons", state);
  }
});

test("movePurchase writes only from the states named, and once with unpaidOnly", async () => {
  const repo = memoryBookingRepo();
  const p = purchase({ state: "held" });
  await repo.insertPurchase(p);
  const both = await Promise.all([repo.movePurchase(p.id, ["held"], { state: "active" }), repo.movePurchase(p.id, ["held"], { state: "active" })]);
  assert.deepEqual(both.sort(), [false, true]);
  assert.equal(await repo.movePurchase(p.id, ["held", "closed"], { state: "closed" }), false);
  const q = purchase({ state: "closed" });
  await repo.insertPurchase(q);
  assert.equal(await repo.movePurchase(q.id, ["closed"], { paidAt: NOW }, true), true);
  assert.equal(await repo.movePurchase(q.id, ["closed"], { paidAt: NOW }, true), false);
  assert.equal((await repo.bookingsOfPurchase(q.id)).length, 0);
});

test("createPage: another teacher's handle is handle-taken; a teacher who has a page gets exists and nothing is written", async () => {
  const repo = memoryBookingRepo();
  assert.equal(await repo.createPage(page("t1", "ann")), "ok");
  assert.equal(await repo.createPage(page("t2", "ann")), "handle-taken");
  assert.equal((await repo.pageOf("t2")), null);
  const hours = { ...defaultAvailability("Australia/Sydney"), notice: 48 };
  assert.equal(await repo.updateAvailability("t1", { availability: hours, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW }), true);
  assert.equal(await repo.createPage({ ...page("t1", "ann-2"), bio: "Hi" }), "exists");
  const row = await repo.pageOf("t1");
  assert.equal(row?.handle, "ann");
  assert.equal(row?.bio, "");
  assert.deepEqual(row?.availability, hours, "the hours saved meanwhile stay");
});

test("offers, updates and paid rows", async () => {
  const repo = memoryBookingRepo();
  const o = { id: uid(), teacherId: "t1", kind: "lesson" as const, name: "A", description: "", lengths: [{ minutes: 60, priceCents: 0 }], lessons: 1, pay: "teacher" as const, once: false, enabled: true, sort: 0, createdAt: NOW };
  await repo.saveOffer(o);
  await repo.saveOffer({ ...o, name: "B" });
  assert.deepEqual((await repo.offersOf("t1")).map((x) => x.name), ["B"]);
  await repo.deleteOffer("t2", o.id);
  assert.equal((await repo.offersOf("t1")).length, 1);
  await repo.deleteOffer("t1", o.id);
  assert.equal((await repo.offersOf("t1")).length, 0);

  const b = booking({ stripeSessionId: "cs_1" });
  await repo.insertBooking(b, 0, NOW);
  assert.equal((await repo.bookingBySession("cs_1"))?.id, b.id);
  await repo.updateBooking(b.id, { paidAt: NOW, paidCents: 5000 });
  const p = purchase({ stripeSessionId: "cs_2", paidAt: new Date("2026-12-02T00:00:00Z") });
  await repo.insertPurchase(p);
  const paid = await repo.paidRows();
  assert.equal(paid.bookings.length, 1);
  assert.equal(paid.purchases.length, 1);
  assert.equal((await repo.purchaseBySession("cs_2"))?.id, p.id);
  assert.equal((await repo.purchasesOf({ studentId: "s1" })).length, 1);
  assert.equal((await repo.bookingsOfStudent(b.studentId!)).length, 1);
  assert.equal((await repo.bookingsOfTeacher("t1", at("00:00"), new Date("2026-12-11T00:00:00Z"))).length, 1);
});

test("updatePageSettings and updateAvailability write only their own columns", async () => {
  const repo = memoryBookingRepo();
  const settings = { handle: "ann", enabled: true, audience: "students" as const, photoUrl: null, bio: "Hi", styles: ["Jazz"], levels: [], tags: [], updatedAt: NOW };
  assert.equal(await repo.updatePageSettings("t1", settings), "missing");
  assert.equal(await repo.updateAvailability("t1", { availability: defaultAvailability("UTC"), prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW }), false);
  assert.equal(await repo.createPage(page("t1", "ann")), "ok");
  assert.equal(await repo.createPage(page("t2", "bea")), "ok");
  const hours = { ...defaultAvailability("Australia/Sydney"), notice: 48 };
  assert.equal(await repo.updateAvailability("t1", { availability: hours, prevAvailability: defaultAvailability("UTC"), aiChange: "Notice 48 hours", aiChangedAt: NOW, updatedAt: NOW }), true);
  assert.equal(await repo.updatePageSettings("t1", settings), "ok");
  const row = await repo.pageOf("t1");
  assert.equal(row?.bio, "Hi");
  assert.equal(row?.audience, "students");
  assert.deepEqual(row?.availability, hours, "the settings left the hours alone");
  assert.equal(row?.aiChange, "Notice 48 hours");
  assert.equal(await repo.updatePageSettings("t1", { ...settings, handle: "bea" }), "handle-taken");
  assert.equal((await repo.pageOf("t1"))?.handle, "ann");
});

test("every start slotsFor offers, the memory insert accepts: the two use the same gap, on both sides", async () => {
  const d = defaultAvailability("Australia/Sydney");
  // Wednesday and Thursday mornings in Sydney, steps of 15 minutes, a lesson length that isn't a multiple of the step
  const av: Availability = { ...d, weekly: { ...d.weekly, wed: [{ from: "08:00", to: "14:00" }], thu: [{ from: "08:00", to: "14:00" }] }, step: 15, gap: 15, notice: 0, horizon: 14 };
  const now = new Date("2026-12-07T00:00:00Z");
  const lessons = [
    booking({ startsAt: new Date("2026-12-08T23:00:00Z"), endsAt: new Date("2026-12-09T00:00:00Z") }), // Wed 10:00-11:00
    booking({ startsAt: new Date("2026-12-09T01:30:00Z"), endsAt: new Date("2026-12-09T02:15:00Z") }), // Wed 12:30-13:15
    booking({ startsAt: new Date("2026-12-09T22:15:00Z"), endsAt: new Date("2026-12-09T22:45:00Z") }), // Thu 09:15-09:45
    booking({ state: "held", holdUntil: new Date(now.getTime() + 31 * 60_000), startsAt: new Date("2026-12-10T00:00:00Z"), endsAt: new Date("2026-12-10T01:00:00Z") }), // Thu 11:00-12:00, held
  ];
  for (const minutes of [30, 45, 60]) {
    const busy = lessons.map((b) => ({ start: b.startsAt, end: b.endsAt }));
    const starts = slotsFor(av, { minutes, busy, now });
    assert.ok(starts.length > 10, `${minutes}: some starts`);
    for (const s of starts) {
      const repo = memoryBookingRepo();
      for (const b of lessons) assert.equal(await repo.insertBooking(b, av.gap, now), "ok");
      const r = await repo.insertBooking(booking({ startsAt: s, endsAt: new Date(s.getTime() + minutes * 60_000) }), av.gap, now);
      assert.equal(r, "ok", `${minutes} minutes at ${s.toISOString()} is offered but the insert says ${r}`);
    }
  }
});
