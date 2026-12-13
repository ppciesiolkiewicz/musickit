import assert from "node:assert/strict";
import { test } from "node:test";
import { CLIENT_WORDS, deleteOffer, fetchTeacherBookings, postCancel, fetchBookingLink, fetchMyBookings, fetchPublicPage, fetchSlots, postBooking, postBookingLink, postCheckoutLeft, fetchAdminPaid, postRefunded, fetchSetup, postOffer, postPhoto, postUndo, putAvailability, putOffer, putOfferOrder, putPage } from "./client";
import type { OfferInput } from "./client";
import { defaultAvailability } from "./model/availability";
import type { PageSettings } from "./model/types";

const answer = (status: number, body: unknown): typeof fetch => (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch;
const setup = { page: null, offers: [], availability: defaultAvailability("UTC"), canTakePayment: false, aiChange: null, outside: 0 };
const offer: OfferInput = { kind: "lesson", name: "One", description: "", lengths: [{ minutes: 30, priceCents: 0 }], lessons: 1, pay: "teacher", once: false, enabled: true };

test("fetchSetup reads the set-up; another shape is a failure", async () => {
  assert.deepEqual(await fetchSetup(answer(200, setup)), { ok: true, ...setup });
  assert.deepEqual(await fetchSetup(answer(200, { page: null })), { ok: false, code: "failed", error: CLIENT_WORDS.failed });
  assert.equal((await fetchSetup(answer(200, { ...setup, outside: "x" }))).ok, false);
});

test("a route's error keeps its code and words; 401 and no network get the page's", async () => {
  assert.deepEqual(await putPage({} as never, answer(409, { error: "Taken.", code: "handle-taken" })), { ok: false, code: "handle-taken", error: "Taken." });
  assert.equal(((await fetchSetup(answer(401, { error: "x" }))) as { code: string }).code, "logged-out");
  assert.deepEqual(await fetchSetup((async () => { throw new TypeError("fetch failed"); }) as typeof fetch), { ok: false, code: "offline", error: CLIENT_WORDS.offline });
  assert.equal(((await fetchSetup(answer(409, { error: "account-changed", code: "account-changed" }))) as { code: string }).code, "account-changed");
});

test("each call sends the right method, path and body, with a timeout", async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify(setup), { status: 200 });
  }) as unknown as typeof fetch;
  const page: PageSettings = { handle: "tess", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [] };
  assert.equal((await putPage({ ...page, zone: "UTC" }, f)).ok, true);
  assert.equal((await postOffer(offer, f)).ok, true);
  assert.equal((await putOffer("a b", offer, f)).ok, true);
  assert.equal((await deleteOffer("a b", f)).ok, true);
  assert.equal((await putAvailability(setup.availability, f)).ok, true);
  assert.equal((await postUndo(f)).ok, true);
  const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], "me.jpg", { type: "image/jpeg" });
  assert.equal((await postPhoto(file, "Australia/Perth", f)).ok, true);
  assert.equal((await putOfferOrder(["b", "a"], f)).ok, true);
  assert.deepEqual(seen.map((s) => [s.init.method, s.url]), [
    ["PUT", "/api/booking/page"], ["POST", "/api/booking/offers"], ["PUT", "/api/booking/offers/a%20b"], ["DELETE", "/api/booking/offers/a%20b"],
    ["PUT", "/api/booking/availability"], ["POST", "/api/booking/availability/undo"], ["POST", "/api/booking/photo"], ["PUT", "/api/booking/offers/order"],
  ]);
  assert.equal((seen[6].init.body as FormData).get("zone"), "Australia/Perth", "the photo carries the device's zone for a first visit");
  assert.deepEqual(JSON.parse(String(seen[7].init.body)), { ids: ["b", "a"] });
  assert.deepEqual(JSON.parse(String(seen[0].init.body)), { ...page, zone: "UTC" });
  assert.ok(seen.every((s) => s.init.signal));
  assert.ok(seen[6].init.body instanceof FormData, "the photo goes as a form");
  assert.equal(new Headers(seen[6].init.headers).get("content-type"), null, "the browser sets the form's boundary");
});

const view = { id: "b1", teacherName: "Tess", studentName: "Nina", studentEmail: "nina@example.com", offerName: "One", minutes: 30, start: "2026-12-09T04:00:00.000Z", end: "2026-12-09T04:30:00.000Z", state: "booked", pay: "teacher", priceCents: 0, paid: false, note: "", receiptUrl: null, refund: "none", cancelledBy: null, package: null };
const publicPage = { teacherName: "Tess", page: { handle: "tess", enabled: true, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [] }, offers: [{ ...offer, id: "o1", sort: 1, used: false, lessonsLeft: null, purchaseId: null }], zone: "UTC", signedIn: false, own: false, preview: false };

test("the student's calls: paths, methods, shapes, and the route's codes", async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const reply = (body: unknown, status = 200) => (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  assert.deepEqual(await fetchPublicPage("tess g", reply(publicPage)), { ok: true, ...publicPage });
  assert.equal((await fetchPublicPage("tess", reply({ teacherName: "Tess" }))).ok, false);
  assert.equal((await fetchPublicPage("tess", reply({ ...publicPage, own: undefined }))).ok, false);
  assert.deepEqual(await fetchPublicPage("tess", reply({ error: "Off.", code: "off" }, 409)), { ok: false, code: "off", error: "Off." });
  assert.deepEqual(await fetchSlots("tess", "o 1", null, reply({ starts: ["2026-12-09T04:00:00.000Z"] })), { ok: true, starts: ["2026-12-09T04:00:00.000Z"] });
  const booked = { booking: view, account: "email", mail: "sent", package: null };
  assert.deepEqual(await postBooking("tess", { offerId: "o1", start: view.start, name: "Nina", email: "nina@example.com", zone: "UTC" }, reply(booked)), { ok: true, ...booked });
  assert.equal((await postBooking("tess", { offerId: "o1", start: view.start }, reply({ ...booked, account: "new" }))).ok, false);
  assert.deepEqual(await postBooking("tess", { offerId: "o1", start: view.start }, reply({ error: "Taken.", code: "slot-taken" }, 409)), { ok: false, code: "slot-taken", error: "Taken." });
  const fromPack = { ...booked, package: { left: 3, bought: false } };
  assert.deepEqual(await postBooking("tess", { offerId: "o1", start: view.start, purchaseId: "p1" }, reply(fromPack)), { ok: true, ...fromPack });
  assert.equal((await postBooking("tess", { offerId: "o1", start: view.start }, reply({ ...booked, package: { left: "3" } }))).ok, false);
  const mine = { teacherName: "Tess", handle: "tess", name: "Starter pack", left: 4, of: 5 };
  assert.deepEqual(await fetchMyBookings(reply({ upcoming: [view], past: [], packages: [mine] })), { ok: true, upcoming: [view], past: [], packages: [mine] });
  assert.equal((await fetchMyBookings(reply({ upcoming: [view], past: [], packages: [{ name: 5 }] }))).ok, false);
  assert.equal(((await fetchMyBookings(reply({ error: "x" }, 401))) as { code: string }).code, "logged-out");
  assert.deepEqual(await fetchBookingLink("a/b", reply({ name: "Nina" })), { ok: true, name: "Nina" });
  assert.deepEqual(await postBookingLink("a/b", reply({ next: "//evil.example.com" })), { ok: true, next: "/bookings" });
  assert.deepEqual(seen.map((s) => [s.init.method, s.url]).slice(0, 5), [["GET", "/api/book/tess%20g"], ["GET", "/api/book/tess"], ["GET", "/api/book/tess"], ["GET", "/api/book/tess"], ["GET", "/api/book/tess/slots?offer=o%201"]]);
  assert.equal(seen[5].init.method, "POST");
  assert.equal(seen[5].url, "/api/book/tess");
  assert.equal(seen.at(-2)?.url, "/api/booking/open?token=a%2Fb");
  assert.deepEqual(JSON.parse(String(seen.at(-1)?.init.body)), { token: "a/b" });
  assert.ok(seen.every((s) => s.init.signal));
});

test("cancelling: posts the line and zone to the booking's own path; a refusal keeps its code", async () => {
  const view = { id: "b1", teacherName: "T", studentName: "S", studentEmail: "s@example.com", offerName: "O", minutes: 30, start: "2026-12-09T04:00:00.000Z", end: "2026-12-09T04:30:00.000Z", state: "cancelled", pay: "teacher", priceCents: 0, paid: false, note: "", receiptUrl: null, refund: "none", cancelledBy: "student", package: null };
  let seen: { url: string; init: RequestInit } | null = null;
  const f = (async (url: string, init: RequestInit) => ((seen = { url, init }), new Response(JSON.stringify({ booking: view, refundOwed: false, mail: "sent" }), { status: 200 }))) as unknown as typeof fetch;
  assert.deepEqual(await postCancel("b 1", "Sorry", "UTC", f), { ok: true, booking: view, refundOwed: false, mail: "sent" });
  assert.equal(seen!.url, "/api/booking/bookings/b%201/cancel");
  assert.equal(seen!.init.method, "POST");
  assert.deepEqual(JSON.parse(seen!.init.body as string), { line: "Sorry", zone: "UTC" });
  assert.deepEqual(await postCancel("b1", "", "UTC", answer(409, { error: "Already.", code: "cancelled" })), { ok: false, code: "cancelled", error: "Already." });
  assert.equal((await postCancel("b1", "", "UTC", answer(200, { booking: view, mail: "sent" }))).ok, false);
  const held = { studentName: "Sam", studentEmail: "sam@example.com", name: "Starter pack", left: 3, of: 5 };
  assert.deepEqual(await fetchTeacherBookings(answer(200, { upcoming: [view], past: [], cancelled: [], packages: [held] })), { ok: true, upcoming: [view], past: [], cancelled: [], packages: [held] });
  assert.equal((await fetchTeacherBookings(answer(200, { upcoming: [{}], past: [], cancelled: [] }))).ok, false);
});

test("Pay here calls: Stripe's page only when https; left, the admin list and Mark refunded", async () => {
  const answerOf = (status: number, body: unknown): typeof fetch => (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch;
  assert.deepEqual(await postBooking("tess", { offerId: "o1", start: "x" }, answerOf(200, { checkout: "https://checkout.stripe.com/c/pay/cs_1" })), { ok: true, checkout: "https://checkout.stripe.com/c/pay/cs_1" });
  assert.equal((await postBooking("tess", { offerId: "o1", start: "x" }, answerOf(200, { checkout: "javascript:alert(1)" }))).ok, false);
  assert.deepEqual(await postCheckoutLeft("b1", answerOf(200, { free: true })), { ok: true, free: true });
  assert.deepEqual(await postCheckoutLeft("b1", answerOf(200, {})), { ok: true, free: false });
  const paid = { kind: "booking", id: "b1", paidCents: 5000, paidAt: "2026-12-02T00:00:00.000Z", refund: "owed" };
  assert.deepEqual(await fetchAdminPaid(answerOf(200, { paid: [paid] })), { ok: true, paid: [paid] });
  assert.equal((await fetchAdminPaid(answerOf(200, { paid: [{ id: 1 }] }))).ok, false);
  assert.deepEqual(await postRefunded("b1", "booking", answerOf(200, { ok: true })), { ok: true });
  assert.deepEqual(await postRefunded("b1", "booking", answerOf(404, { error: "Gone.", code: "not-found" })), { ok: false, code: "not-found", error: "Gone." });
});
