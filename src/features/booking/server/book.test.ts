import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "@/features/account/model";
import type { Plan } from "@/features/account/plans";
import { toAccount, type AuthDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { defaultAvailability, type Availability } from "../model/availability";
import type { OfferRow, PageRow } from "./repo";
import { memoryBookingRepo } from "./repo.memory";
import { BOOKED_PER_EMAIL_DAY, BOOKING_LINK_TTL, HOLD_MINUTES, OPEN_PER_EMAIL, SIGNED_OUT_PER_TEACHER_HOUR, book, myBookings, openBookingLink, peekBookingLink, publicPage, slotsOf } from "./book";
import type { BookingDeps } from "./setup";

const NOW = new Date("2026-12-02T00:00:00.000Z"); // Wednesday 11:00 in Sydney
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Wednesday 9 December, 15:00 in Sydney (AEDT, UTC+11), and the half hours after it. */
const WED = (i = 0) => new Date(Date.parse("2026-12-09T04:00:00.000Z") + i * 30 * MIN).toISOString();
const plan = (id: string, role: "teacher" | "student"): Plan => ({ id, name: id, role, monthCents: 0, yearCents: 0, trialDays: 0, students: role === "teacher" ? 5 : null, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] }, notice: 12, horizon: 60, step: 30, gap: 0 };

async function setup() {
  const store = memoryRepo([plan("teacher-x", "teacher"), plan("solo", "student")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => NOW, token: () => `tok${++n}`, code: () => "100000" };
  const repo = memoryBookingRepo();
  const d: BookingDeps = { auth, repo, env: {}, newId: () => `id${++n}` };

  async function person(email: string, role: "teacher" | "student" = "student"): Promise<Account> {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, NOW);
    assert.ok(made);
    const row = await store.repo.setUserPlan(made.id, role === "teacher" ? "teacher-x" : "solo", "year", role, NOW);
    assert.ok(row);
    return toAccount(row, false, NOW);
  }
  async function teacherWithPage(email: string, handle: string, page: Partial<PageRow> = {}) {
    const t = await person(email, "teacher");
    const row: PageRow = { teacherId: t.id, handle, enabled: true, audience: "anyone", photoUrl: null, bio: "Hi", styles: [], levels: [], tags: [], availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW, ...page };
    assert.equal(await repo.createPage(row), "ok");
    return t;
  }
  async function offer(teacherId: string, o: Partial<OfferRow> = {}): Promise<OfferRow> {
    const row: OfferRow = { id: `offer${++n}`, teacherId, kind: "lesson", name: "One lesson", description: "", lengths: [{ minutes: 30, priceCents: 5000 }], lessons: 1, pay: "teacher", once: false, enabled: true, sort: 1, createdAt: NOW, ...o };
    await repo.saveOffer(row);
    return row;
  }
  const tess = await teacherWithPage("tess@example.com", "tess-guitar");
  const lesson = await offer(tess.id);
  return { d, store, repo, person, teacherWithPage, offer, tess, lesson };
}

const guest = (offerId: string, start: string, email = "new@example.com", extra: Record<string, unknown> = {}) => ({ handle: "tess-guitar", offerId, start, name: "Nina New", email, ...extra });

test("publicPage: the page's text and enabled offers (lessons and packages), nothing private", async () => {
  const { d, tess, lesson, offer } = await setup();
  await offer(tess.id, { name: "Off", enabled: false });
  const pack = await offer(tess.id, { name: "Pack", kind: "package", lessons: 5 });
  const r = await publicPage(d, "tess-guitar", null, NOW);
  assert.ok(r.ok);
  assert.equal(r.page.teacherName, "tess");
  assert.equal(r.page.zone, "Australia/Sydney");
  assert.equal(r.page.signedIn, false);
  assert.equal(r.page.own, false);
  assert.equal(r.page.preview, false);
  assert.deepEqual(r.page.offers.map((o) => o.id), [lesson.id, pack.id]);
  assert.deepEqual({ used: r.page.offers[0].used, lessonsLeft: r.page.offers[0].lessonsLeft, purchaseId: r.page.offers[0].purchaseId }, { used: false, lessonsLeft: null, purchaseId: null });
  assert.ok(!JSON.stringify(r).includes("tess@example.com"));
});

test("not-found and off, in publicPage, slotsOf and book", async () => {
  const { d, store, tess, lesson, teacherWithPage } = await setup();
  assert.deepEqual(await publicPage(d, "nobody-here", null, NOW), { ok: false, error: "not-found" });
  assert.deepEqual(await slotsOf(d, "nobody-here", lesson.id, null, NOW), { ok: false, error: "not-found" });
  assert.deepEqual(await book(d, { ...guest(lesson.id, WED()), handle: "nobody-here" }, null, NOW), { ok: false, error: "not-found" });
  await teacherWithPage("otto@example.com", "otto-off", { enabled: false });
  assert.deepEqual(await publicPage(d, "otto-off", null, NOW), { ok: false, error: "off" });
  // a teacher moved to a student plan: the page reads as off everywhere
  await store.repo.setUserPlan(tess.id, "solo", "year", "student", NOW);
  assert.deepEqual(await publicPage(d, "tess-guitar", null, NOW), { ok: false, error: "off" });
  assert.deepEqual(await slotsOf(d, "tess-guitar", lesson.id, null, NOW), { ok: false, error: "off" });
  assert.deepEqual(await book(d, guest(lesson.id, WED()), null, NOW), { ok: false, error: "off" });
});

test("an Only my students page: log-in signed out, students-only for someone else, open to the teacher's student", async () => {
  const { d, store, tess, lesson, person } = await setup();
  await d.repo.updatePageSettings(tess.id, { handle: "tess-guitar", enabled: true, audience: "students", photoUrl: null, bio: "", styles: [], levels: [], tags: [], updatedAt: NOW });
  assert.deepEqual(await publicPage(d, "tess-guitar", null, NOW), { ok: false, error: "log-in" });
  assert.deepEqual(await book(d, guest(lesson.id, WED()), null, NOW), { ok: false, error: "log-in" });
  const stranger = await person("sam@example.com");
  assert.deepEqual(await publicPage(d, "tess-guitar", stranger, NOW), { ok: false, error: "students-only" });
  assert.deepEqual(await slotsOf(d, "tess-guitar", lesson.id, stranger, NOW), { ok: false, error: "students-only" });
  assert.deepEqual(await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, stranger, NOW), { ok: false, error: "students-only" });
  const mine = await person("stu@example.com");
  await store.repo.addStudent(tess.id, mine.id, NOW);
  assert.ok((await publicPage(d, "tess-guitar", mine, NOW)).ok);
  const r = await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, mine, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.equal(r.account, "signed-in");
});

test("own page: the teacher sees it (own), even off (preview) or students-only, and can't book it signed in", async () => {
  const { d, tess, lesson } = await setup();
  const on = await publicPage(d, "tess-guitar", tess, NOW);
  assert.ok(on.ok);
  assert.deepEqual({ own: on.page.own, preview: on.page.preview, signedIn: on.page.signedIn }, { own: true, preview: false, signedIn: true });
  assert.ok((await slotsOf(d, "tess-guitar", lesson.id, tess, NOW)).ok);
  assert.deepEqual(await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, tess, NOW), { ok: false, error: "own-page" });

  await d.repo.updatePageSettings(tess.id, { handle: "tess-guitar", enabled: false, audience: "students", photoUrl: null, bio: "", styles: [], levels: [], tags: [], updatedAt: NOW });
  const off = await publicPage(d, "tess-guitar", tess, NOW);
  assert.ok(off.ok);
  assert.deepEqual({ own: off.page.own, preview: off.page.preview }, { own: true, preview: true });
  assert.ok((await slotsOf(d, "tess-guitar", lesson.id, tess, NOW)).ok);
  assert.deepEqual(await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, tess, NOW), { ok: false, error: "own-page" });
  // to anyone else the page is off
  assert.deepEqual(await publicPage(d, "tess-guitar", null, NOW), { ok: false, error: "off" });
});

test("a typed email that is the teacher's is like any other: it says nothing about whose it is", async () => {
  const { d, lesson } = await setup();
  const r = await book(d, guest(lesson.id, WED(), "tess@example.com"), null, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.equal(r.account, "existing");
});

test("the start is checked before any account: a bad start makes no account and tells nothing about the email", async () => {
  const { d, store, offer, tess } = await setup();
  const intro = await offer(tess.id, { once: true, lengths: [{ minutes: 30, priceCents: 0 }] });
  assert.ok((await book(d, guest(intro.id, WED(), "used@example.com"), null, NOW)).ok);
  // this email would be `used`; with a bad start it is `slot`, like an unknown email's
  assert.deepEqual(await book(d, guest(intro.id, "2026-12-09T04:10:00.000Z", "used@example.com"), null, NOW), { ok: false, error: "slot" });
  const before = (await store.repo.listUsers()).length;
  let made = 0;
  const watched: BookingDeps = { ...d, auth: { ...d.auth, repo: { ...d.auth.repo, createUser: async (...a) => (made++, d.auth.repo.createUser(...a)) } } };
  assert.deepEqual(await book(watched, guest(intro.id, "junk", "fresh@example.com"), null, NOW), { ok: false, error: "slot" });
  assert.equal(made, 0);
  assert.equal((await store.repo.listUsers()).length, before);
});

test("SIGNED_OUT_PER_TEACHER_HOUR: the page takes that many signed-out bookings an hour; signed-in bookers aren't refused", async () => {
  const { d, store, lesson, person } = await setup();
  // eight half-hour starts each Wednesday: week w, start i
  const at = (n: number) => new Date(Date.parse(WED(n % 8)) + Math.floor(n / 8) * 7 * DAY).toISOString();
  for (let n = 0; n < SIGNED_OUT_PER_TEACHER_HOUR; n++) assert.ok((await book(d, guest(lesson.id, at(n), `p${n}@example.com`), null, NOW)).ok, `booking ${n}`);
  const before = (await store.repo.listUsers()).length;
  assert.deepEqual(await book(d, guest(lesson.id, at(20), "late@example.com"), null, NOW), { ok: false, error: "too-many" });
  assert.equal((await store.repo.listUsers()).length, before, "no account made for a refused booking");
  const sam = await person("sam@example.com");
  assert.ok((await book(d, { handle: "tess-guitar", offerId: lesson.id, start: at(21) }, sam, NOW)).ok);
  const hourLater = new Date(NOW.getTime() + 60 * MIN + 1);
  assert.ok((await book(d, guest(lesson.id, at(22), "late@example.com"), null, hourLater)).ok);
});

test("offer: unknown, off or another teacher's", async () => {
  const { d, offer, tess, teacherWithPage } = await setup();
  const off = await offer(tess.id, { enabled: false });
  const otto = await teacherWithPage("otto@example.com", "otto-guitar");
  const ottos = await offer(otto.id);
  for (const id of ["nope", off.id, ottos.id, 7]) {
    assert.deepEqual(await book(d, guest(id as string, WED()), null, NOW), { ok: false, error: "offer" });
  }
  assert.deepEqual(await slotsOf(d, "tess-guitar", ottos.id, null, NOW), { ok: false, error: "offer" });
});

test("name, email and note are checked when signed out", async () => {
  const { d, lesson } = await setup();
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "new@example.com", { name: "  " }), null, NOW), { ok: false, error: "name" });
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "not-an-email"), null, NOW), { ok: false, error: "email" });
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "new@example.com", { note: "x".repeat(501) }), null, NOW), { ok: false, error: "note" });
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "new@example.com", { note: 5 }), null, NOW), { ok: false, error: "note" });
});

test("a new email makes one account (student, no plan, terms recorded) and a sign-in token; the second booking makes none", async () => {
  const { d, store, lesson } = await setup();
  const before = (await store.repo.listUsers()).length;
  const r = await book(d, guest(lesson.id, WED(), " New@Example.com ", { note: "  Blues please " }), null, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.equal(r.account, "new");
  assert.equal(typeof r.signInToken, "string");
  assert.equal(r.booking.studentEmail, "new@example.com");
  assert.equal(r.booking.studentName, "Nina New");
  assert.equal(r.booking.note, "Blues please");
  assert.equal(r.booking.start, WED());
  assert.equal(r.booking.pay, "teacher");
  const user = await store.repo.userByEmail("new@example.com");
  assert.ok(user);
  assert.equal(user.role, "student");
  assert.equal(user.planId, null);
  assert.deepEqual(user.termsAcceptedAt, NOW);
  assert.equal(user.termsVersion, 7);
  assert.equal((await store.repo.listUsers()).length, before + 1);

  const again = await book(d, guest(lesson.id, WED(2)), null, NOW);
  assert.ok(again.ok && again.state === "booked");
  assert.equal(again.account, "existing");
  assert.equal(again.signInToken, null);
  assert.equal((await store.repo.listUsers()).length, before + 1);
});

test("an existing account's email: account existing, no token, the typed name on the booking (never the account's)", async () => {
  const { d, store, person, lesson } = await setup();
  await person("sam@example.com");
  const r = await book(d, guest(lesson.id, WED(), "sam@example.com", { name: "Someone Else" }), null, NOW);
  assert.ok(r.ok && r.state === "booked");
  assert.equal(r.account, "existing");
  assert.equal(r.signInToken, null);
  assert.equal(r.booking.studentName, "Someone Else");
  assert.equal((await store.repo.userByEmail("sam@example.com"))?.termsVersion, null);
});

test("once per student: a second live booking of the offer is used; a cancelled one doesn't count", async () => {
  const { d, offer, tess } = await setup();
  const intro = await offer(tess.id, { once: true, lengths: [{ minutes: 30, priceCents: 0 }] });
  const first = await book(d, guest(intro.id, WED()), null, NOW);
  assert.ok(first.ok && first.state === "booked");
  assert.deepEqual(await book(d, guest(intro.id, WED(2)), null, NOW), { ok: false, error: "used" });
  await d.repo.updateBooking(first.booking.id, { state: "cancelled", cancelledAt: NOW, cancelledBy: "student" });
  assert.ok((await book(d, guest(intro.id, WED(2)), null, NOW)).ok);
});

test("once per student, two bookings at once: the insert lets one in and answers the other used", async () => {
  const { d, offer, tess } = await setup();
  const intro = await offer(tess.id, { once: true, lengths: [{ minutes: 30, priceCents: 0 }] });
  const both = await Promise.all([book(d, guest(intro.id, WED()), null, NOW), book(d, guest(intro.id, WED(2)), null, NOW)]);
  assert.deepEqual(both.map((r) => (r.ok ? "ok" : r.error)).sort(), ["ok", "used"]);
});

test("too-many: OPEN_PER_EMAIL upcoming bookings with one teacher, and BOOKED_PER_EMAIL_DAY across teachers", async () => {
  const { d, lesson, offer, teacherWithPage } = await setup();
  for (let i = 0; i < OPEN_PER_EMAIL; i++) assert.ok((await book(d, guest(lesson.id, WED(i * 2)), null, NOW)).ok);
  assert.deepEqual(await book(d, guest(lesson.id, WED(OPEN_PER_EMAIL * 2)), null, NOW), { ok: false, error: "too-many" });

  const otto = await teacherWithPage("otto@example.com", "otto-guitar");
  const ottos = await offer(otto.id);
  const atOtto = (i: number) => book(d, { ...guest(ottos.id, WED(i * 2)), handle: "otto-guitar" }, null, NOW);
  for (let i = 0; i < BOOKED_PER_EMAIL_DAY - OPEN_PER_EMAIL; i++) assert.ok((await atOtto(i)).ok);
  assert.deepEqual(await atOtto(BOOKED_PER_EMAIL_DAY - OPEN_PER_EMAIL), { ok: false, error: "too-many" });
  // a day later the daily limit is open again
  const later = new Date(NOW.getTime() + DAY + MIN);
  assert.ok((await book(d, { ...guest(ottos.id, WED(4)), handle: "otto-guitar" }, null, later)).ok);
});

test("slot: a start that isn't one of the free starts", async () => {
  const { d, lesson } = await setup();
  for (const start of ["2026-12-09T04:10:00.000Z", "2026-12-10T04:00:00.000Z", "2026-12-02T04:00:00.000Z", "soon", 12]) {
    assert.deepEqual(await book(d, guest(lesson.id, start as string), null, NOW), { ok: false, error: "slot" });
  }
});

test("two bookings of one start at once: one booked, one slot-taken, and the loser's new account is gone", async () => {
  const { d, store, lesson } = await setup();
  const [a, b] = await Promise.all([book(d, guest(lesson.id, WED(), "ann@example.com"), null, NOW), book(d, guest(lesson.id, WED(), "bob@example.com"), null, NOW)]);
  const results = [a, b].map((r) => (r.ok ? r.state : r.error)).sort();
  assert.deepEqual(results, ["booked", "slot-taken"]);
  const loser = a.ok ? "bob@example.com" : "ann@example.com";
  assert.equal(await store.repo.userByEmail(loser), null);
  // an overlapping later start is taken too
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "cy@example.com"), null, NOW), { ok: false, error: "slot-taken" });
});

test("two signed-out bookings for one new email: A makes the account, B books with it, A's slot is taken: the account stays with B's lesson", async () => {
  const { d, store, repo, lesson, person } = await setup();
  // someone else holds WED(0), so A's insert will be taken
  const bo = await person("bo@example.com");
  assert.ok((await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, bo, NOW)).ok);
  // A's insert waits until B, which finds the account A just made, has booked WED(2)
  let b: Awaited<ReturnType<typeof book>> | null = null;
  const racing = {
    ...repo,
    insertBooking: async (...args: Parameters<typeof repo.insertBooking>) => {
      if (!b) b = await book(d, guest(lesson.id, WED(2), "nina@example.com"), null, NOW);
      return repo.insertBooking(...args);
    },
  };
  const a = await book({ ...d, repo: racing }, guest(lesson.id, WED(), "nina@example.com"), null, NOW);
  assert.deepEqual(a, { ok: false, error: "slot-taken" });
  assert.ok(b && (b as { ok: boolean }).ok, "B booked");
  const account = await store.repo.userByEmail("nina@example.com");
  assert.ok(account, "the account A made stays: B's lesson names it");
  const mine = await repo.bookingsOfStudent(account.id);
  assert.deepEqual(mine.map((r) => [r.state, r.startsAt.toISOString()]), [["booked", WED(2)]]);
});

test("an account the booking made with no other booking or purchase is still taken back", async () => {
  const { d, store, lesson, person } = await setup();
  const bo = await person("bo@example.com");
  assert.ok((await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED() }, bo, NOW)).ok);
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "nina@example.com"), null, NOW), { ok: false, error: "slot-taken" });
  assert.equal(await store.repo.userByEmail("nina@example.com"), null);
});

test("slotsOf: the free starts, a booked one gone, with nothing about who booked it", async () => {
  const { d, lesson } = await setup();
  const before = await slotsOf(d, "tess-guitar", lesson.id, null, NOW);
  assert.ok(before.ok);
  assert.ok(before.starts.includes(WED()));
  assert.ok((await book(d, guest(lesson.id, WED()), null, NOW)).ok);
  const after = await slotsOf(d, "tess-guitar", lesson.id, null, NOW);
  assert.ok(after.ok);
  assert.ok(!after.starts.includes(WED()));
  assert.deepEqual(Object.keys(after).sort(), ["ok", "starts"]);
});

test("no-lessons: a purchase id that is not a uuid, before any query", async () => {
  const { d, repo, lesson, person } = await setup();
  const sam = await person("sam@example.com");
  let asked = 0;
  const spy = { ...repo, purchase: async (id: string) => (asked++, repo.purchase(id)) };
  for (const purchaseId of ["x", "p1", "123e4567-e89b-12d3-a456-42661417400", "1; drop table bookings"]) {
    assert.deepEqual(await book({ ...d, repo: spy }, { handle: "tess-guitar", offerId: lesson.id, start: WED(), purchaseId }, sam, NOW), { ok: false, error: "no-lessons" }, purchaseId);
  }
  assert.equal(asked, 0);
  assert.deepEqual(await book({ ...d, repo: spy }, { handle: "tess-guitar", offerId: lesson.id, start: WED(), purchaseId: "123e4567-e89b-12d3-a456-426614174000" }, sam, NOW), { ok: false, error: "no-lessons" });
  assert.equal(asked, 1, "a uuid is looked up");
});

test("no-lessons: a purchase id signed out, or one that isn't there", async () => {
  const { d, lesson, person } = await setup();
  assert.deepEqual(await book(d, guest(lesson.id, WED(), "new@example.com", { purchaseId: "p1" }), null, NOW), { ok: false, error: "no-lessons" });
  const sam = await person("sam@example.com");
  assert.deepEqual(await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED(), purchaseId: "p1" }, sam, NOW), { ok: false, error: "no-lessons" });
});

test("Pay here: held for HOLD_MINUTES, no token for a held booking", async () => {
  const { d, offer, tess } = await setup();
  const paid = await offer(tess.id, { pay: "here" });
  const r = await book(d, guest(paid.id, WED()), null, NOW);
  assert.ok(r.ok && r.state === "held");
  assert.equal(r.purchaseId, null);
  const row = await d.repo.booking(r.bookingId);
  assert.equal(row?.state, "held");
  assert.deepEqual(row?.holdUntil, new Date(NOW.getTime() + HOLD_MINUTES * MIN));
  assert.equal(HOLD_MINUTES, 31);
});

test("a step after the new account throws: the account is deleted and the error thrown", async () => {
  const { d, store, lesson } = await setup();
  const broken: BookingDeps = { ...d, repo: { ...d.repo, insertBooking: async () => { throw new Error("db down"); } } };
  await assert.rejects(book(broken, guest(lesson.id, WED()), null, NOW), /db down/);
  assert.equal(await store.repo.userByEmail("new@example.com"), null);
});

test("the booking sign-in link: peek spends nothing, it opens once, 7 days, then it's dead", async () => {
  const { d, lesson } = await setup();
  const r = await book(d, guest(lesson.id, WED()), null, NOW);
  assert.ok(r.ok && r.state === "booked" && r.signInToken);
  const token = r.signInToken;
  assert.equal(BOOKING_LINK_TTL, 7 * DAY);
  assert.deepEqual(await peekBookingLink(d, token), { name: "Nina New" });
  assert.deepEqual(await peekBookingLink(d, token), { name: "Nina New" });
  assert.equal(await peekBookingLink(d, "wrong"), null);
  assert.equal(await peekBookingLink(d, 5), null);
  const opened = await openBookingLink(d, token, "test");
  assert.ok(opened);
  assert.equal(opened.next, "/bookings");
  assert.equal(opened.account.email, "new@example.com");
  assert.equal(await openBookingLink(d, token, "test"), null);
  assert.equal(await peekBookingLink(d, token), null);

  // expired after 7 days
  const r2 = await book(d, { ...guest(lesson.id, WED(4), "late@example.com") }, null, NOW);
  assert.ok(r2.ok && r2.state === "booked" && r2.signInToken);
  const late: BookingDeps = { ...d, auth: { ...d.auth, now: () => new Date(NOW.getTime() + BOOKING_LINK_TTL + MIN) } };
  assert.equal(await openBookingLink(late, r2.signInToken, null), null);
});

test("myBookings: only the account's own rows, upcoming soonest first and past", async () => {
  const { d, lesson, person } = await setup();
  const sam = await person("sam@example.com");
  const ann = await person("ann@example.com");
  const s1 = await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED(2) }, sam, NOW);
  const s2 = await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED(0) }, sam, NOW);
  await book(d, { handle: "tess-guitar", offerId: lesson.id, start: WED(4) }, ann, NOW);
  assert.ok(s1.ok && s2.ok);
  const mine = await myBookings(d, sam, NOW);
  assert.deepEqual(mine.upcoming.map((b) => b.start), [WED(0), WED(2)]);
  assert.deepEqual(mine.past, []);
  assert.ok(mine.upcoming.every((b) => b.studentEmail === "sam@example.com"));
  const after = await myBookings(d, sam, new Date(Date.parse(WED(1)) + MIN));
  assert.deepEqual(after.upcoming.map((b) => b.start), [WED(2)]);
  assert.deepEqual(after.past.map((b) => b.start), [WED(0)]);
});

test("an offer in several lengths: the times and the booking are for the length chosen, at its price; a length not offered is refused", async () => {
  const { d, tess, offer } = await setup();
  const both = await offer(tess.id, { name: "Guitar lesson", lengths: [{ minutes: 30, priceCents: 3500 }, { minutes: 60, priceCents: 6000 }] });
  // Wednesday 3pm to 7pm: 30 minutes starts up to 6:30pm, 60 minutes up to 6pm
  const s30 = await slotsOf(d, "tess-guitar", both.id, null, NOW, 30);
  const s60 = await slotsOf(d, "tess-guitar", both.id, null, NOW, 60);
  assert.ok(s30.ok && s60.ok);
  assert.ok(s30.starts.includes(WED(7)) && !s60.starts.includes(WED(7)), "6:30pm fits 30 minutes, not 60");
  assert.deepEqual(await slotsOf(d, "tess-guitar", both.id, null, NOW, 45), { ok: false, error: "offer" });
  assert.deepEqual(await slotsOf(d, "tess-guitar", both.id, null, NOW), { ok: false, error: "offer" }, "more than one length: the length must be sent");

  const r = await book(d, guest(both.id, WED(), "nina@example.com", { minutes: 60 }), null, NOW);
  assert.ok(r.ok);
  const row = (await d.repo.bookingsOfTeacher(tess.id, new Date(0), new Date("2027-12-31"))).find((b) => b.studentEmail === "nina@example.com");
  assert.deepEqual({ minutes: row?.minutes, priceCents: row?.priceCents, ends: row?.endsAt.toISOString() }, { minutes: 60, priceCents: 6000, ends: WED(2) });
  assert.deepEqual(await book(d, guest(both.id, WED(4), "omar@example.com", { minutes: 90 }), null, NOW), { ok: false, error: "offer" });
});
