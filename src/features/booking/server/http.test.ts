import assert from "node:assert/strict";
import { test } from "node:test";
import type { Plan } from "@/features/account/plans";
import { startSession, type AuthDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { LOGGED_OUT_WORDS } from "@/features/students/model/words";
import { defaultAvailability } from "../model/availability";
import { SETUP_WORDS } from "../model/words";
import { availabilityRoute, bookRoute, linkOpenRoute, linkPeekRoute, mineRoute, publicPageRoute, slotsRoute, offerDeleteRoute, offerOrderRoute, offerRoute, pageGetRoute, pagePutRoute, photoGetRoute, photoPostRoute, undoRoute, type BookingHttpDeps, type PhotoStore } from "./http";
import { memoryBookingRepo } from "./repo.memory";

const T0 = new Date("2026-12-02T00:00:00.000Z");
const plan = (id: string): Plan => ({ id, name: id, role: "teacher", monthCents: 0, yearCents: 0, trialDays: 0, students: 5, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const PAGE = { handle: "tess-guitar", enabled: false, audience: "anyone", photoUrl: null, bio: "Hello", styles: [], levels: [], tags: [], zone: "Australia/Sydney" };
const OFFER = { kind: "lesson", name: "One lesson", description: "", minutes: 30, lessons: 1, priceCents: 5000, pay: "teacher", once: false, enabled: true };

async function setup(opts: { photos?: boolean } = {}) {
  const store = memoryRepo([plan("teacher-x")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => T0, token: () => `tok${++n}`, code: () => "100000" };
  const files = new Map<string, Uint8Array>();
  const photos: PhotoStore = { put: async (id, bytes) => void files.set(id, bytes), get: async (id) => (files.has(id) ? { body: new Blob([new Uint8Array(files.get(id)!)]).stream(), type: "image/jpeg" } : null) };
  const h: BookingHttpDeps = { auth, repo: memoryBookingRepo(), env: { NODE_ENV: "test" }, newId: () => `o${++n}`, photos: opts.photos === false ? null : photos, sendMail: async () => "off" };
  async function user(email: string, role: "student" | "teacher") {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, T0);
    assert.ok(made);
    const row = role === "teacher" ? await store.repo.setUserPlan(made.id, "teacher-x", "year", "teacher", T0) : made;
    assert.ok(row);
    const s = await startSession(auth, row, null, null, false);
    return { id: made.id, cookie: `mk_session=${s.sessionToken}` };
  }
  return { h, files, teacher: await user("tess@example.com", "teacher"), student: await user("sam@example.com", "student") };
}

const call = (path: string, method: string, cookie: string | null, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:3000${path}`, {
    method,
    headers: { host: "localhost:3000", ...(method === "GET" ? {} : { origin: "http://localhost:3000" }), ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = async (res: Response) => (await res.json()) as Record<string, any>;

test("logged out is 401 logged-out with the words; a student is 403 not-teacher", async () => {
  const { h, student } = await setup();
  const out = await pageGetRoute(h, call("/api/booking/page", "GET", null));
  assert.equal(out.status, 401);
  assert.deepEqual(await read(out), { error: LOGGED_OUT_WORDS, code: "logged-out" });
  const no = await pageGetRoute(h, call("/api/booking/page", "GET", student.cookie));
  assert.equal(no.status, 403);
  assert.deepEqual(await read(no), { error: SETUP_WORDS["not-teacher"], code: "not-teacher" });
  assert.equal((await pagePutRoute(h, call("/api/booking/page", "PUT", student.cookie, PAGE))).status, 403);
});

test("a cross-origin PUT is 403 forbidden and saves nothing", async () => {
  const { h, teacher } = await setup();
  const res = await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE, { origin: "http://evil.example.com" }));
  assert.equal(res.status, 403);
  assert.equal((await read(res)).code, "forbidden");
  assert.equal(await h.repo.pageOf(teacher.id), null);
});

test("GET is the first-visit set-up; PUT saves the page; errors carry their status and words", async () => {
  const { h, teacher } = await setup();
  const first = await read(await pageGetRoute(h, call("/api/booking/page", "GET", teacher.cookie)));
  assert.equal(first.page, null);
  assert.deepEqual(first.availability, defaultAvailability(first.availability.zone));
  const bad = await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, { ...PAGE, handle: "admin" }));
  assert.equal(bad.status, 400);
  assert.deepEqual(await read(bad), { error: SETUP_WORDS.handle, code: "handle" });
  assert.equal((await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, null as never))).status, 400);
  const on = await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, { ...PAGE, enabled: true }));
  assert.equal(on.status, 409);
  assert.equal((await read(on)).code, "cannot-enable");
  const ok = await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE));
  assert.equal(ok.status, 200);
  assert.equal((await read(ok)).page.handle, "tess-guitar");
});

test("a taken handle is 409 handle-taken", async () => {
  const { h, teacher } = await setup();
  await h.repo.createPage({ teacherId: "other", handle: "tess-guitar", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: defaultAvailability("UTC"), prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: T0 });
  const res = await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE));
  assert.equal(res.status, 409);
  assert.equal((await read(res)).code, "handle-taken");
});

test("offers: create, edit, delete; pay-here-closed and not-found", async () => {
  const { h, teacher } = await setup();
  const made = await offerRoute(h, call("/api/booking/offers", "POST", teacher.cookie, OFFER), null);
  assert.equal(made.status, 200);
  const id = (await read(made)).offers[0].id;
  const edit = await offerRoute(h, call(`/api/booking/offers/${id}`, "PUT", teacher.cookie, { ...OFFER, name: "Two" }), id);
  assert.equal((await read(edit)).offers[0].name, "Two");
  const closed = await offerRoute(h, call("/api/booking/offers", "POST", teacher.cookie, { ...OFFER, pay: "here" }), null);
  assert.equal(closed.status, 403);
  assert.equal((await read(closed)).code, "pay-here-closed");
  assert.equal((await offerRoute(h, call("/api/booking/offers", "POST", teacher.cookie, { ...OFFER, minutes: 1 }), null)).status, 400);
  assert.equal((await offerDeleteRoute(h, call("/api/booking/offers/nope", "DELETE", teacher.cookie), "nope")).status, 404);
  const gone = await offerDeleteRoute(h, call(`/api/booking/offers/${id}`, "DELETE", teacher.cookie), id);
  assert.equal(gone.status, 200);
  assert.deepEqual((await read(gone)).offers, []);
});

test("availability and undo: 400 for a bad config, 409 nothing-to-undo", async () => {
  const { h, teacher } = await setup();
  assert.equal((await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE))).status, 200);
  const av = defaultAvailability("Australia/Sydney");
  assert.equal((await availabilityRoute(h, call("/api/booking/availability", "PUT", teacher.cookie, { ...av, step: 7 }))).status, 400);
  const ok = await availabilityRoute(h, call("/api/booking/availability", "PUT", teacher.cookie, { ...av, notice: 5 }));
  assert.equal(ok.status, 200);
  assert.equal((await read(ok)).availability.notice, 5);
  const undo = await undoRoute(h, call("/api/booking/availability/undo", "POST", teacher.cookie));
  assert.equal(undo.status, 409);
  assert.equal((await read(undo)).code, "nothing-to-undo");
});

const jpeg = (size: number, type = "image/jpeg") => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  const form = new FormData();
  form.set("file", new File([bytes], "me.jpg", { type }));
  return form;
};

test("photo on a first visit makes the page, off, in the zone the form sends", async () => {
  const { h, teacher } = await setup();
  const form = jpeg(1000);
  form.set("zone", "Australia/Perth");
  const res = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, form));
  assert.equal(res.status, 200);
  const body = await read(res);
  assert.equal(body.page.handle, "tess");
  assert.equal(body.page.enabled, false);
  assert.equal(body.availability.zone, "Australia/Perth");
});

test("offers order: PUT the ids in order; another list is 409 offer-order", async () => {
  const { h, teacher } = await setup();
  await offerRoute(h, call("/api/booking/offers", "POST", teacher.cookie, OFFER), null);
  const two = await read(await offerRoute(h, call("/api/booking/offers", "POST", teacher.cookie, { ...OFFER, name: "Two" }), null));
  const ids = (two.offers as { id: string }[]).map((o) => o.id);
  const ok = await offerOrderRoute(h, call("/api/booking/offers/order", "PUT", teacher.cookie, { ids: [ids[1], ids[0]] }));
  assert.equal(ok.status, 200);
  assert.deepEqual((await read(ok)).offers.map((o: { name: string }) => o.name), ["Two", "One lesson"]);
  const bad = await offerOrderRoute(h, call("/api/booking/offers/order", "PUT", teacher.cookie, { ids: [ids[0]] }));
  assert.deepEqual([bad.status, (await read(bad)).code], [409, "offer-order"]);
});

test("photo: type, size, magic bytes, then the stored path; GET serves it only for a page that is on", async () => {
  const { h, files, teacher, student } = await setup();
  assert.equal((await photoPostRoute(h, call("/api/booking/photo", "POST", student.cookie, jpeg(10)))).status, 403);
  assert.equal((await photoPostRoute(h, call("/api/booking/photo", "POST", null, jpeg(10)))).status, 401);
  assert.equal((await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE))).status, 200);
  const png = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, jpeg(10, "image/png")));
  assert.deepEqual([png.status, (await read(png)).code], [400, "photo-type"]);
  const big = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, jpeg(300 * 1024 + 1)));
  assert.deepEqual([big.status, (await read(big)).code], [413, "photo-big"]);
  const fake = new FormData();
  fake.set("file", new File([new Uint8Array(20)], "me.jpg", { type: "image/jpeg" }));
  assert.equal((await read(await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, fake)))).code, "photo-type", "not a JPEG inside");
  const none = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, new FormData()));
  assert.equal((await read(none)).code, "photo-type");
  assert.equal(files.size, 0, "nothing stored for a refused file");
  const ok = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, jpeg(1000)));
  assert.equal(ok.status, 200);
  const url = (await read(ok)).page.photoUrl as string;
  assert.match(url, new RegExp(`^/api/booking/photo/${teacher.id}\\?v=\\d+$`));
  assert.equal(files.size, 1);
  // the page is off: only the teacher sees the photo
  assert.equal((await photoGetRoute(h, call(`/api/booking/photo/${teacher.id}`, "GET", null), teacher.id)).status, 404);
  assert.equal((await photoGetRoute(h, call(`/api/booking/photo/${teacher.id}`, "GET", teacher.cookie), teacher.id)).status, 200);
  const row = (await h.repo.pageOf(teacher.id))!;
  await h.repo.updatePageSettings(row.teacherId, { ...row, enabled: true });
  const pub = await photoGetRoute(h, call(`/api/booking/photo/${teacher.id}`, "GET", null), teacher.id);
  assert.equal(pub.status, 200);
  assert.equal(pub.headers.get("content-type"), "image/jpeg");
  assert.equal(pub.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await photoGetRoute(h, call("/api/booking/photo/zzz", "GET", null), "zzz")).status, 404);
});

test("photo: a site with no store answers photo-off", async () => {
  const { h, teacher } = await setup({ photos: false });
  assert.equal((await pagePutRoute(h, call("/api/booking/page", "PUT", teacher.cookie, PAGE))).status, 200);
  const res = await photoPostRoute(h, call("/api/booking/photo", "POST", teacher.cookie, jpeg(10)));
  assert.deepEqual([res.status, (await read(res)).code], [503, "photo-off"]);
});

// ---- the public booking routes ----

/** Wednesday 9 December, 15:00 in Sydney. */
const WED = "2026-12-09T04:00:00.000Z";

async function bookable(opts: { pay?: "here" | "teacher" } = {}) {
  const s = await setup();
  const hours = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] } };
  await s.h.repo.createPage({ teacherId: s.teacher.id, handle: "tess-guitar", enabled: true, audience: "anyone", photoUrl: null, bio: "Hi", styles: [], levels: [], tags: [], availability: hours, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: T0 });
  await s.h.repo.saveOffer({ id: "lesson1", teacherId: s.teacher.id, kind: "lesson", name: "One lesson", description: "", minutes: 30, lessons: 1, priceCents: 5000, pay: opts.pay ?? "teacher", once: false, enabled: true, sort: 1, createdAt: T0 });
  const sent: { to: string[]; subject: string; text: string }[] = [];
  s.h.sendMail = async (m) => {
    sent.push(m);
    return "sent";
  };
  return { ...s, sent };
}
const BODY = { offerId: "lesson1", start: WED, name: "Nina New", email: "nina@example.com", zone: "America/New_York" };

test("GET the public page and slots: signed out, no teacher email, no booked-or-not detail", async () => {
  const { h } = await bookable();
  const page = await publicPageRoute(h, call("/api/book/tess-guitar", "GET", null), "tess-guitar");
  assert.equal(page.status, 200);
  const text = JSON.stringify(await read(page));
  assert.ok(!text.includes("tess@example.com"));
  assert.ok(text.includes("One lesson"));
  assert.ok(text.includes('"own":false'));
  assert.equal((await publicPageRoute(h, call("/api/book/nobody", "GET", null), "nobody")).status, 404);
  const slots = await read(await slotsRoute(h, call("/api/book/tess-guitar/slots?offer=lesson1", "GET", null), "tess-guitar"));
  assert.deepEqual(Object.keys(slots), ["starts"]);
  assert.ok(slots.starts.includes(WED));
});

test("POST book by a new email: booked, account email, mail sent, the token only in the student's email", async () => {
  const { h, sent } = await bookable();
  const res = await bookRoute(h, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar");
  assert.equal(res.status, 200);
  const raw = await res.text();
  const body = JSON.parse(raw);
  assert.equal(body.account, "email");
  assert.equal(body.mail, "sent");
  assert.equal(body.booking.state, "booked");
  assert.deepEqual(sent.map((m) => m.to[0]), ["nina@example.com", "tess@example.com"]);
  const token = /\/bookings\/open\?token=([^\s]+)/.exec(sent[0].text)?.[1];
  assert.ok(token);
  assert.ok(!raw.includes(decodeURIComponent(token)));
  assert.match(sent[0].text, /Eastern Standard Time/);
  assert.match(sent[1].text, /Australian Eastern Daylight Time/);

  // the link: peek spends nothing, POST opens once
  const peek = await linkPeekRoute(h, call(`/api/booking/open?token=${token}`, "GET", null));
  assert.deepEqual(await read(peek), { name: "Nina New" });
  const open = await linkOpenRoute(h, call("/api/booking/open", "POST", null, { token: decodeURIComponent(token) }));
  assert.equal(open.status, 200);
  assert.deepEqual(await read(open), { next: "/bookings" });
  assert.ok(open.headers.get("set-cookie")?.includes("mk_session="));
  assert.equal((await linkOpenRoute(h, call("/api/booking/open", "POST", null, { token: decodeURIComponent(token) }))).status, 410);
  assert.equal((await linkOpenRoute(h, call("/api/booking/open", "POST", null, { token: "x" }, { origin: "http://evil.example.com" }))).status, 403);
});

test("POST book by an existing account's email: the same answer, and a plain log-in link mailed", async () => {
  const { h, sent } = await bookable();
  const res = await bookRoute(h, call("/api/book/tess-guitar", "POST", null, { ...BODY, email: "sam@example.com", zone: "Not/AZone" }), "tess-guitar");
  const body = await read(res);
  assert.equal(body.account, "email");
  assert.equal(body.booking.studentName, "Nina New");
  assert.ok(sent[0].text.includes("/login?next=/bookings"));
  assert.ok(!sent[0].text.includes("/bookings/open"));
  // an unknown zone falls back to the teacher's
  assert.match(sent[0].text, /Australian Eastern Daylight Time/);
});

test("sendMail throwing leaves the lesson booked and answers mail failed", async () => {
  const { h } = await bookable();
  h.sendMail = async () => {
    throw new Error("resend 500");
  };
  const res = await bookRoute(h, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar");
  assert.equal(res.status, 200);
  const body = await read(res);
  assert.equal(body.mail, "failed");
  assert.equal((await h.repo.booking(body.booking.id))?.state, "booked");
});

test("POST book: errors carry status and words; a Pay here offer is 403 and leaves no row", async () => {
  const { h } = await bookable({ pay: "here" });
  const closed = await bookRoute(h, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar");
  assert.equal(closed.status, 403);
  assert.equal((await read(closed)).code, "pay-here-closed");
  assert.deepEqual(await h.repo.bookingsOfTeacher((await h.repo.pageByHandle("tess-guitar"))!.teacherId, new Date(0), new Date(Date.parse(WED) + 86_400_000)), []);
  assert.equal(await h.auth.repo.userByEmail("nina@example.com"), null);

  // a page that is off answers off, not pay-here-closed
  const page = (await h.repo.pageByHandle("tess-guitar"))!;
  await h.repo.updatePageSettings(page.teacherId, { handle: "tess-guitar", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], updatedAt: T0 });
  const off = await bookRoute(h, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar");
  assert.equal(off.status, 409);
  assert.equal((await read(off)).code, "off");

  const { h: h2 } = await bookable();
  const bad = await bookRoute(h2, call("/api/book/tess-guitar", "POST", null, { ...BODY, email: "nope" }), "tess-guitar");
  assert.equal(bad.status, 400);
  assert.equal((await read(bad)).code, "email");
  assert.equal((await bookRoute(h2, call("/api/book/tess-guitar", "POST", null, BODY, { origin: "http://evil.example.com" }), "tess-guitar")).status, 403);
  assert.equal((await bookRoute(h2, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar")).status, 200);
  const taken = await bookRoute(h2, call("/api/book/tess-guitar", "POST", null, { ...BODY, email: "bo@example.com" }), "tess-guitar");
  assert.equal(taken.status, 409);
  assert.equal((await read(taken)).code, "slot-taken");
});

test("GET my bookings: 401 signed out; only the account's own", async () => {
  const { h, student } = await bookable();
  assert.equal((await mineRoute(h, call("/api/booking/mine", "GET", null))).status, 401);
  await bookRoute(h, call("/api/book/tess-guitar", "POST", null, BODY), "tess-guitar");
  const mine = await read(await mineRoute(h, call("/api/booking/mine", "GET", student.cookie)));
  assert.deepEqual(mine, { upcoming: [], past: [] });
  const signedIn = await bookRoute(h, call("/api/book/tess-guitar", "POST", student.cookie, { offerId: "lesson1", start: "2026-12-09T05:00:00.000Z" }), "tess-guitar");
  assert.equal((await read(signedIn)).account, "signed-in");
  const after = await read(await mineRoute(h, call("/api/booking/mine", "GET", student.cookie)));
  assert.equal(after.upcoming.length, 1);
  assert.equal(after.upcoming[0].studentEmail, "sam@example.com");
});
