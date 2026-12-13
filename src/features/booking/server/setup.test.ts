import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "@/features/account/model";
import { authDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { cleanAvailability, defaultAvailability, type Availability } from "../model/availability";
import { photoPath } from "../model/page";
import { memoryBookingRepo } from "./repo.memory";
import type { BookingRow } from "./repo";
import { getSetup, orderOffers, removeOffer, saveAvailability, saveOffer, savePage, setPhoto, undoAiChange, type BookingDeps } from "./setup";

const NOW = new Date("2026-12-02T00:00:00.000Z");
const account = (id: string, role: Account["role"], email = `${id}@example.com`): Account => ({ id, name: id, email, role, permissions: [], createdAt: NOW.toISOString(), needsSetup: false, emailUpdates: false, taught: false });
const tess = account("tess", "teacher");
const sam = account("sam", "student");

function deps(env: Record<string, string> = {}) {
  let n = 0;
  const repo = memoryBookingRepo();
  const d: BookingDeps = { auth: { ...authDeps(memoryRepo([]).repo), now: () => NOW }, repo, env, newId: () => `id${++n}` };
  return d;
}

const PAGE = { handle: "tess-guitar", enabled: false, audience: "anyone", photoUrl: null, bio: "Hello", styles: ["Blues"], levels: ["Beginner"], tags: [], zone: "Australia/Sydney" };
const OFFER = { kind: "lesson", name: "One lesson", description: "", lengths: [{ minutes: 30, priceCents: 5000 }], lessons: 1, pay: "teacher", once: false, enabled: true };
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] } };

test("a student's account is not-teacher in every rule", async () => {
  const d = deps();
  assert.deepEqual(await savePage(d, sam, PAGE), { ok: false, error: "not-teacher" });
  assert.deepEqual(await saveOffer(d, sam, null, OFFER), { ok: false, error: "not-teacher" });
  assert.deepEqual(await removeOffer(d, sam, "x"), { ok: false, error: "not-teacher" });
  assert.deepEqual(await saveAvailability(d, sam, HOURS, "teacher", NOW), { ok: false, error: "not-teacher" });
  assert.deepEqual(await undoAiChange(d, sam, NOW), { ok: false, error: "not-teacher" });
});

test("getSetup on a first visit: no page, the default hours, no change to undo", async () => {
  const s = await getSetup(deps(), tess, NOW);
  assert.equal(s.page, null);
  assert.deepEqual(s.offers, []);
  assert.equal(s.availability.zone, defaultAvailability(s.availability.zone).zone);
  assert.deepEqual(s.availability, defaultAvailability(s.availability.zone));
  assert.equal(s.canTakePayment, false);
  assert.equal(s.aiChange, null);
  assert.equal(s.outside, 0);
});

test("savePage: bad fields, a taken handle, and the zone on the first save", async () => {
  const d = deps();
  assert.deepEqual(await savePage(d, tess, { ...PAGE, handle: "admin" }), { ok: false, error: "handle" });
  assert.deepEqual(await savePage(d, tess, { ...PAGE, bio: "x".repeat(601) }), { ok: false, error: "page" });
  const r = await savePage(d, tess, PAGE);
  assert.ok(r.ok);
  assert.equal(r.setup.page?.handle, "tess-guitar");
  assert.equal(r.setup.availability.zone, "Australia/Sydney");
  assert.deepEqual(await savePage(d, account("bo", "teacher"), PAGE), { ok: false, error: "handle-taken" });
});

test("savePage with enabled and no offers is cannot-enable; with an offer and hours it switches on", async () => {
  const d = deps();
  assert.deepEqual(await savePage(d, tess, { ...PAGE, enabled: true }), { ok: false, error: "cannot-enable" });
  assert.equal(await d.repo.pageOf("tess"), null, "nothing was saved");
  assert.ok((await savePage(d, tess, PAGE)).ok);
  assert.ok((await saveOffer(d, tess, null, OFFER)).ok);
  assert.deepEqual(await savePage(d, tess, { ...PAGE, enabled: true }), { ok: false, error: "cannot-enable" }, "no hours yet");
  assert.ok((await saveAvailability(d, tess, HOURS, "teacher", NOW)).ok);
  const on = await savePage(d, tess, { ...PAGE, enabled: true });
  assert.ok(on.ok && on.setup.page?.enabled);
});

test("savePage never takes a photo address from the request: it keeps the stored one and only clears to null", async () => {
  const d = deps();
  assert.ok((await savePage(d, tess, { ...PAGE, photoUrl: "https://evil.example.com/x.jpg" })).ok);
  assert.equal((await d.repo.pageOf("tess"))?.photoUrl, null, "a first save cannot set one");
  assert.ok((await setPhoto(d, tess, photoPath("tess", 1))).ok);
  const kept = await savePage(d, tess, { ...PAGE, photoUrl: "https://evil.example.com/x.jpg" });
  assert.ok(kept.ok);
  assert.equal(kept.setup.page?.photoUrl, "/api/booking/photo/tess?v=1");
  const kept2 = await savePage(d, tess, { ...PAGE, photoUrl: undefined });
  assert.ok(kept2.ok && kept2.setup.page?.photoUrl === "/api/booking/photo/tess?v=1");
  const cleared = await savePage(d, tess, { ...PAGE, photoUrl: null });
  assert.ok(cleared.ok && cleared.setup.page?.photoUrl === null);
});

test("setPhoto on a first visit makes the page: a handle from the name, off, the device's zone", async () => {
  const d = deps();
  const r = await setPhoto(d, tess, photoPath("tess", 1), "Australia/Sydney");
  assert.ok(r.ok);
  assert.deepEqual(r.setup.page, { handle: "tess", enabled: false, audience: "anyone", photoUrl: "/api/booking/photo/tess?v=1", bio: "", styles: [], levels: [], tags: [] });
  assert.deepEqual(r.setup.availability, defaultAvailability("Australia/Sydney"));
});

test("saveAvailability on a first visit makes the page with the hours; a taken handle gets a number", async () => {
  const d = deps();
  assert.ok((await savePage(d, account("bo", "teacher"), { ...PAGE, handle: "tess" })).ok);
  const r = await saveAvailability(d, tess, HOURS, "teacher", NOW);
  assert.ok(r.ok);
  assert.equal(r.setup.page?.handle, "tess-2");
  assert.equal(r.setup.page?.enabled, false);
  assert.deepEqual(r.setup.availability, cleanAvailability(HOURS));
  const long = account("x".repeat(40), "teacher");
  assert.ok((await saveAvailability(d, long, HOURS, "teacher", NOW)).ok);
  const again = await saveAvailability(d, { ...account("y", "teacher"), name: "x".repeat(40) }, HOURS, "teacher", NOW);
  assert.ok(again.ok);
  assert.equal(again.setup.page?.handle, `${"x".repeat(28)}-2`, "the number fits inside 30 characters");
});

/** A repo whose `pageOf` lets another writer save new hours right after it is read, as an AI agent might mid-request. */
function racingHours(d: BookingDeps, hours: Availability): BookingDeps {
  const repo = { ...d.repo };
  repo.pageOf = async (id) => {
    const row = await d.repo.pageOf(id);
    if (row) await d.repo.updateAvailability(id, { availability: hours, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW });
    return row;
  };
  return { ...d, repo };
}

test("saving the page, a photo or an offer never writes over hours saved meanwhile", async () => {
  const d = deps();
  assert.ok((await savePage(d, tess, PAGE)).ok);
  assert.ok((await saveAvailability(d, tess, HOURS, "teacher", NOW)).ok);
  const a = await saveOffer(d, tess, null, OFFER);
  assert.ok(a.ok);
  assert.ok((await savePage(d, tess, { ...PAGE, enabled: true })).ok);
  const newer = cleanAvailability({ ...HOURS, notice: 48 })!;
  const race = racingHours(d, newer);
  assert.ok((await savePage(race, tess, { ...PAGE, enabled: true, bio: "Changed" })).ok);
  assert.equal((await d.repo.pageOf("tess"))?.availability.notice, 48, "savePage kept the newer hours");
  assert.equal((await d.repo.pageOf("tess"))?.bio, "Changed");
  const newest = cleanAvailability({ ...HOURS, notice: 72 })!;
  assert.ok((await setPhoto(racingHours(d, newest), tess, photoPath("tess", 2))).ok);
  assert.equal((await d.repo.pageOf("tess"))?.availability.notice, 72, "setPhoto kept the newer hours");
  const last = cleanAvailability({ ...HOURS, notice: 96 })!;
  // switching off the only offer turns the page off, without touching the hours
  assert.ok((await saveOffer(racingHours(d, last), tess, a.setup.offers[0].id, { ...OFFER, enabled: false })).ok);
  const row = await d.repo.pageOf("tess");
  assert.equal(row?.enabled, false);
  assert.equal(row?.availability.notice, 96, "the switch-off kept the newer hours");
});

/**
 * A repo whose first `pageOf` answers "no page" after another writer (an AI agent, or a second tab) has made the page
 * and saved hours: the first-visit path must not write over them.
 */
function pageMadeMeanwhile(d: BookingDeps, hours: Availability): BookingDeps {
  const repo = { ...d.repo };
  let first = true;
  repo.pageOf = async (id) => {
    if (first) {
      first = false;
      await d.repo.createPage({ teacherId: id, handle: "made-meanwhile", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: hours, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW });
      return null;
    }
    return d.repo.pageOf(id);
  };
  return { ...d, repo };
}

test("a first-visit save that finds the page made meanwhile keeps its hours and takes the update path", async () => {
  const hours = cleanAvailability({ ...HOURS, notice: 48 })!;
  const d = deps();
  const r = await savePage(pageMadeMeanwhile(d, hours), tess, PAGE);
  assert.ok(r.ok);
  assert.equal(r.setup.page?.handle, "tess-guitar", "the page's own fields are the save's");
  assert.equal(r.setup.page?.bio, "Hello");
  assert.deepEqual(r.setup.availability, hours, "savePage kept the hours saved meanwhile");
  const p = deps();
  const photo = await setPhoto(pageMadeMeanwhile(p, hours), tess, photoPath("tess", 3), "UTC");
  assert.ok(photo.ok);
  assert.equal(photo.setup.page?.photoUrl, "/api/booking/photo/tess?v=3");
  assert.deepEqual(photo.setup.availability, hours, "setPhoto kept the hours saved meanwhile");
  const a = deps();
  const next = cleanAvailability({ ...HOURS, notice: 6 })!;
  const av = await saveAvailability(pageMadeMeanwhile(a, hours), tess, next, "teacher", NOW);
  assert.ok(av.ok);
  assert.deepEqual(av.setup.availability, next, "the hours save itself is written on the page made meanwhile");
  assert.equal(av.setup.page?.handle, "made-meanwhile");
});

test("orderOffers puts the teacher's offers in the order given; another list is offer-order", async () => {
  const d = deps();
  for (const name of ["A", "B", "C"]) assert.ok((await saveOffer(d, tess, null, { ...OFFER, name })).ok);
  const ids = (await getSetup(d, tess, NOW)).offers.map((o) => o.id);
  const r = await orderOffers(d, tess, [ids[2], ids[0], ids[1]]);
  assert.ok(r.ok);
  assert.deepEqual(r.setup.offers.map((o) => o.name), ["C", "A", "B"]);
  assert.deepEqual(await orderOffers(d, tess, [ids[0], ids[1]]), { ok: false, error: "offer-order" }, "one missing");
  assert.deepEqual(await orderOffers(d, tess, [ids[0], ids[0], ids[1]]), { ok: false, error: "offer-order" }, "a repeat");
  assert.deepEqual(await orderOffers(d, tess, "x"), { ok: false, error: "offer-order" });
  assert.deepEqual(await orderOffers(d, sam, ids), { ok: false, error: "not-teacher" });
  assert.deepEqual(await orderOffers(d, account("bo", "teacher"), ids), { ok: false, error: "offer-order" }, "another teacher's offers");
});

test("saveOffer: pay here is closed outside BOOKING_PAY_HERE_EMAILS and open inside it", async () => {
  const closed = deps({ STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "someone@example.com" });
  assert.deepEqual(await saveOffer(closed, tess, null, { ...OFFER, pay: "here" }), { ok: false, error: "pay-here-closed" });
  const open = deps({ STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "tess@example.com" });
  const r = await saveOffer(open, tess, null, { ...OFFER, pay: "here" });
  assert.ok(r.ok);
  assert.equal(r.setup.canTakePayment, true);
  assert.equal(r.setup.offers[0].pay, "here");
  assert.deepEqual(await saveOffer(deps({ BOOKING_PAY_HERE_EMAILS: "tess@example.com" }), tess, null, { ...OFFER, pay: "here" }), { ok: false, error: "pay-here-closed" }, "Stripe off");
});

test("saveOffer: a bad offer, the 11th offer, an edit, and an id that is not the teacher's", async () => {
  const d = deps();
  assert.deepEqual(await saveOffer(d, tess, null, { ...OFFER, lengths: [{ minutes: 7, priceCents: 0 }] }), { ok: false, error: "offer" });
  for (let i = 0; i < 10; i++) assert.ok((await saveOffer(d, tess, null, { ...OFFER, name: `Offer ${i}` })).ok);
  assert.deepEqual(await saveOffer(d, tess, null, OFFER), { ok: false, error: "offers-full" });
  const list = (await getSetup(d, tess, NOW)).offers;
  assert.deepEqual(list.map((o) => o.sort), [...list.map((o) => o.sort)].sort((a, b) => a - b));
  assert.equal(new Set(list.map((o) => o.sort)).size, 10);
  const edit = await saveOffer(d, tess, list[0].id, { ...OFFER, name: "Renamed" });
  assert.ok(edit.ok);
  assert.equal(edit.setup.offers.find((o) => o.id === list[0].id)?.name, "Renamed");
  assert.equal(edit.setup.offers.length, 10, "an edit is not a new offer");
  assert.deepEqual(await saveOffer(d, account("bo", "teacher"), list[0].id, OFFER), { ok: false, error: "not-found" });
  assert.deepEqual(await removeOffer(d, account("bo", "teacher"), list[0].id), { ok: false, error: "not-found" });
});

test("removing or switching off the last enabled offer turns the page off", async () => {
  const d = deps();
  assert.ok((await savePage(d, tess, PAGE)).ok);
  assert.ok((await saveAvailability(d, tess, HOURS, "teacher", NOW)).ok);
  const a = await saveOffer(d, tess, null, OFFER);
  const b = await saveOffer(d, tess, null, { ...OFFER, name: "Second" });
  assert.ok(a.ok && b.ok);
  const [first, second] = b.setup.offers;
  assert.ok((await savePage(d, tess, { ...PAGE, enabled: true })).ok);
  const one = await removeOffer(d, tess, first.id);
  assert.ok(one.ok && one.setup.page?.enabled === true, "another offer is still on");
  const off = await saveOffer(d, tess, second.id, { ...OFFER, enabled: false });
  assert.ok(off.ok && off.setup.page?.enabled === false);
  assert.ok((await saveOffer(d, tess, second.id, OFFER)).ok);
  assert.ok((await savePage(d, tess, { ...PAGE, enabled: true })).ok);
  const gone = await removeOffer(d, tess, second.id);
  assert.ok(gone.ok);
  assert.equal(gone.setup.offers.length, 0);
  assert.equal(gone.setup.page?.enabled, false);
});

test("saveAvailability: a bad config; by AI keeps the old one, undo restores it exactly, a second undo has nothing", async () => {
  const d = deps();
  assert.ok((await savePage(d, tess, PAGE)).ok);
  assert.deepEqual(await saveAvailability(d, tess, { ...HOURS, step: 7 }, "teacher", NOW), { ok: false, error: "availability" });
  assert.ok((await saveAvailability(d, tess, HOURS, "teacher", NOW)).ok);
  const before = cleanAvailability(HOURS);
  const next = { ...HOURS, notice: 24 };
  const ai = await saveAvailability(d, tess, next, { ai: "Notice 24 hours" }, NOW);
  assert.ok(ai.ok);
  assert.equal(ai.setup.availability.notice, 24);
  assert.deepEqual(ai.setup.aiChange, { line: "Notice 24 hours", at: NOW.toISOString() });
  const undone = await undoAiChange(d, tess, NOW);
  assert.ok(undone.ok);
  assert.deepEqual(undone.setup.availability, before);
  assert.equal(undone.setup.aiChange, null);
  assert.deepEqual(await undoAiChange(d, tess, NOW), { ok: false, error: "nothing-to-undo" });
  const again = await saveAvailability(d, tess, next, { ai: "Notice 24 hours" }, NOW);
  assert.ok(again.ok);
  const byTeacher = await saveAvailability(d, tess, { ...HOURS, notice: 6 }, "teacher", NOW);
  assert.ok(byTeacher.ok);
  assert.equal(byTeacher.setup.aiChange, null, "the teacher's own save clears the undo");
  assert.deepEqual(await undoAiChange(d, tess, NOW), { ok: false, error: "nothing-to-undo" });
});

test("getSetup counts upcoming booked lessons outside the hours", async () => {
  const d = deps();
  assert.ok((await savePage(d, tess, PAGE)).ok);
  assert.ok((await saveAvailability(d, tess, HOURS, "teacher", NOW)).ok);
  // Wed 2026-12-09 in Sydney (UTC+11): 16:00 local is inside 15:00-19:00; 20:00 local is outside; Thu is outside.
  const row = (id: string, startsAt: string, minutes: number, state: BookingRow["state"] = "booked"): BookingRow => ({
    id, teacherId: "tess", studentId: "sam", teacherName: "tess", teacherEmail: "tess@example.com", studentName: "sam", studentEmail: "sam@example.com",
    offerId: null, purchaseId: null, name: "Lesson", minutes, priceCents: 0, pay: "teacher", startsAt: new Date(startsAt), endsAt: new Date(new Date(startsAt).getTime() + minutes * 60_000),
    state, holdUntil: null, note: "", cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: NOW,
    stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null,
  });
  assert.equal((await d.repo.insertBooking(row("in", "2026-12-09T05:00:00Z", 30), 0, NOW)), "ok"); // 16:00 local
  assert.equal((await d.repo.insertBooking(row("late", "2026-12-09T09:00:00Z", 30), 0, NOW)), "ok"); // 20:00 local
  assert.equal((await d.repo.insertBooking(row("thu", "2026-12-10T05:00:00Z", 30), 0, NOW)), "ok");
  assert.equal((await d.repo.insertBooking(row("gone", "2026-12-16T09:00:00Z", 30, "cancelled"), 0, NOW)), "ok");
  assert.equal((await getSetup(d, tess, NOW)).outside, 2);
});
