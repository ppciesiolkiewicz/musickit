import assert from "node:assert/strict";
import { test } from "node:test";
import { toAccount, startSession, type AuthDeps } from "@/features/account/server/auth";
import type { Account } from "@/features/account/model";
import type { Plan } from "@/features/account/plans";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { defaultAvailability, type Availability } from "../model/availability";
import { cancelBooking, teacherBookings } from "./cancel";
import { cancelledEmail } from "./mail";
import { cancelRoute, teacherBookingsRoute, type BookingHttpDeps } from "./http";
import type { BookingRow, PageRow } from "./repo";
import { memoryBookingRepo } from "./repo.memory";
import { slotsOf } from "./book";

const NOW = new Date("2026-12-02T00:00:00.000Z");
const MIN = 60_000;
/** Wednesday 9 December, 15:00 in Sydney (AEDT, UTC+11). */
const WED = new Date("2026-12-09T04:00:00.000Z");
const plan = (id: string, role: "teacher" | "student"): Plan => ({ id, name: id, role, monthCents: 0, yearCents: 0, trialDays: 0, students: role === "teacher" ? 5 : null, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] }, notice: 12, horizon: 60, step: 30, gap: 0 };

async function setup(over: { validId?: (id: string) => boolean } = {}) {
  const store = memoryRepo([plan("teacher-x", "teacher"), plan("solo", "student")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => NOW, token: () => `tok${++n}`, code: () => "100000" };
  const repo = memoryBookingRepo();
  const sent: { to: string[]; subject: string; text: string; html?: string }[] = [];
  const h: BookingHttpDeps = { auth, repo, env: { NODE_ENV: "test", BOOKING_ADMIN_EMAIL: "admin@example.com" }, newId: () => `bk${++n}`, validId: over.validId ?? ((id) => /^bk\d+$/.test(id)), photos: null, sendMail: async (m) => (sent.push(m), "sent") };
  async function person(email: string, role: "teacher" | "student"): Promise<{ account: Account; cookie: string }> {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, NOW);
    assert.ok(made);
    const row = await store.repo.setUserPlan(made.id, role === "teacher" ? "teacher-x" : "solo", "year", role, NOW);
    assert.ok(row);
    const s = await startSession(auth, row, null, null, false);
    return { account: toAccount(row, false, NOW), cookie: `mk_session=${s.sessionToken}` };
  }
  const tess = await person("tess@example.com", "teacher");
  const sam = await person("sam@example.com", "student");
  const eve = await person("eve@example.com", "student");
  const page: PageRow = { teacherId: tess.account.id, handle: "tess-guitar", enabled: true, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW };
  assert.equal(await repo.createPage(page), "ok");
  await repo.saveOffer({ id: "offer1", teacherId: tess.account.id, kind: "lesson", name: "One lesson", description: "", lengths: [{ minutes: 30, priceCents: 5000 }], lessons: 1, pay: "teacher", once: false, enabled: true, sort: 1, createdAt: NOW });
  async function lesson(id: string, over: Partial<BookingRow> = {}): Promise<BookingRow> {
    const row: BookingRow = {
      id, teacherId: tess.account.id, studentId: sam.account.id, teacherName: "Tess Teacher", teacherEmail: "tess@example.com", studentName: "Sam Student", studentEmail: "sam@example.com",
      offerId: "offer1", purchaseId: null, name: "One lesson", minutes: 30, priceCents: 5000, pay: "teacher", startsAt: WED, endsAt: new Date(WED.getTime() + 30 * MIN), state: "booked", holdUntil: null, note: "",
      cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: NOW,
      stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null, ...over,
    };
    assert.equal(await repo.insertBooking(row, 0, NOW), "ok");
    return row;
  }
  return { h, repo, sent, tess, sam, eve, lesson };
}

const post = (id: string, cookie: string | null, body: unknown = {}, headers: Record<string, string> = {}) =>
  new Request(`http://localhost:3000/api/booking/bookings/${id}/cancel`, { method: "POST", headers: { host: "localhost:3000", origin: "http://localhost:3000", ...(cookie ? { cookie } : {}), ...headers }, body: JSON.stringify(body) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = async (res: Response) => (await res.json()) as Record<string, any>;

test("a stranger, a signed-out visitor and another teacher's booking are all not-found", async () => {
  const { h, tess, eve, lesson, repo } = await setup();
  await lesson("bk900");
  assert.deepEqual(await cancelBooking(h, eve.account, "bk900", "", NOW), { ok: false, error: "not-found" });
  assert.deepEqual(await cancelBooking(h, eve.account, "bk901", "", NOW), { ok: false, error: "not-found" });
  assert.equal((await repo.booking("bk900"))?.state, "booked");
  assert.ok((await cancelBooking(h, tess.account, "bk900", "", NOW)).ok);
});

test("an id that is not a uuid is not-found without a query", async () => {
  const { h, tess, repo } = await setup({ validId: undefined });
  let asked = 0;
  const spy = { ...repo, booking: async (id: string) => (asked++, repo.booking(id)) };
  const d = { ...h, repo: spy };
  for (const id of ["bk1", "../x", "", "1; drop table bookings", 7 as unknown as string]) assert.deepEqual(await cancelBooking({ ...d, validId: undefined }, tess.account, id, "", NOW), { ok: false, error: "not-found" });
  assert.equal(asked, 0);
  await cancelBooking({ ...d, validId: undefined }, tess.account, "123e4567-e89b-12d3-a456-426614174000", "", NOW);
  assert.equal(asked, 1);
});

test("a lesson that has started is `started`, a cancelled one is `cancelled`", async () => {
  const { h, sam, lesson, repo } = await setup();
  await lesson("bk910");
  assert.deepEqual(await cancelBooking(h, sam.account, "bk910", "", new Date(WED.getTime() + MIN)), { ok: false, error: "started" });
  assert.equal((await repo.booking("bk910"))?.state, "booked");
  const first = await cancelBooking(h, sam.account, "bk910", "", NOW);
  assert.ok(first.ok);
  assert.deepEqual(await cancelBooking(h, sam.account, "bk910", "", NOW), { ok: false, error: "cancelled" });
});

test("cancelling sets the state, who, when and the line (at most 300 characters); the time is offered again", async () => {
  const { h, tess, sam, lesson, repo } = await setup();
  await lesson("bk920");
  const slot = WED.toISOString();
  const before = await slotsOf(h, "tess-guitar", "offer1", null, NOW);
  assert.ok(before.ok);
  assert.ok(!before.starts.includes(slot));
  const r = await cancelBooking(h, sam.account, "bk920", `  ${"x".repeat(400)}  `, NOW);
  assert.ok(r.ok);
  assert.equal(r.refundOwed, false);
  assert.equal(r.booking.state, "cancelled");
  assert.equal(r.booking.cancelledBy, "student");
  const row = await repo.booking("bk920");
  assert.equal(row?.state, "cancelled");
  assert.equal(row?.cancelledAt?.toISOString(), NOW.toISOString());
  assert.equal(row?.cancelLine?.length, 300);
  const after = await slotsOf(h, "tess-guitar", "offer1", null, NOW);
  assert.ok(after.ok && after.starts.includes(slot));
  // a teacher's cancel, with no line
  await lesson("bk921", { startsAt: new Date(WED.getTime() + 7 * 24 * 60 * MIN), endsAt: new Date(WED.getTime() + 7 * 24 * 60 * MIN + 30 * MIN) });
  const t = await cancelBooking(h, tess.account, "bk921", 42, NOW);
  assert.ok(t.ok);
  assert.equal(t.booking.cancelledBy, "teacher");
  assert.equal((await repo.booking("bk921"))?.cancelLine, null);
});

test("a booking paid here with no purchase owes a refund; one from a purchase does not", async () => {
  const { h, sam, tess, lesson, repo } = await setup();
  await lesson("bk930", { pay: "here", paidAt: NOW, paidCents: 5000, currency: "aud" });
  await repo.insertPurchase({
    id: "pur1", teacherId: tess.account.id, studentId: sam.account.id, teacherName: "Tess Teacher", teacherEmail: "tess@example.com", studentName: "Sam Student", studentEmail: "sam@example.com",
    offerId: null, name: "Pack", minutes: 30, lessons: 5, priceCents: 20000, pay: "here", state: "active", holdUntil: null, createdAt: NOW, closedAt: null,
    stripeSessionId: null, stripePaymentId: null, paidCents: 20000, currency: "aud", receiptUrl: null, paidAt: NOW, refundOwedAt: null, refundedAt: null,
  });
  await lesson("bk931", { pay: "here", purchaseId: "pur1", startsAt: new Date(WED.getTime() + 86_400_000), endsAt: new Date(WED.getTime() + 86_400_000 + 30 * MIN) });
  const r = await cancelBooking(h, sam.account, "bk930", "", NOW);
  assert.ok(r.ok);
  assert.equal(r.refundOwed, true);
  assert.equal(r.booking.refund, "owed");
  assert.equal((await repo.booking("bk930"))?.refundOwedAt?.toISOString(), NOW.toISOString());
  const p = await cancelBooking(h, sam.account, "bk931", "", NOW);
  assert.ok(p.ok);
  assert.equal(p.refundOwed, false);
  assert.equal((await repo.booking("bk931"))?.refundOwedAt, null);
});

test("teacherBookings: upcoming soonest first, past and cancelled newest first, never another teacher's", async () => {
  const { h, tess, sam, lesson, repo } = await setup();
  const day = (n: number) => new Date(WED.getTime() + n * 86_400_000);
  await lesson("bk940", { startsAt: day(7), endsAt: new Date(day(7).getTime() + 30 * MIN) });
  await lesson("bk941");
  await lesson("bk942", { startsAt: day(-30), endsAt: new Date(day(-30).getTime() + 30 * MIN) });
  await lesson("bk943", { startsAt: day(14), endsAt: new Date(day(14).getTime() + 30 * MIN), state: "cancelled", cancelledBy: "student", cancelledAt: NOW });
  await lesson("bk944", { startsAt: day(1), endsAt: new Date(day(1).getTime() + 30 * MIN), state: "held", holdUntil: new Date(NOW.getTime() - MIN) });
  await repo.insertBooking({ ...(await repo.booking("bk941"))!, id: "bkother", teacherId: "someone-else", startsAt: day(2), endsAt: new Date(day(2).getTime() + 30 * MIN) }, 0, NOW);
  const r = await teacherBookings(h, tess.account, NOW);
  assert.deepEqual(r.upcoming.map((b) => b.id), ["bk941", "bk940"]);
  assert.deepEqual(r.past.map((b) => b.id), ["bk942"]);
  assert.deepEqual(r.cancelled.map((b) => b.id), ["bk943"]);
  assert.deepEqual((await teacherBookings(h, sam.account, NOW)).upcoming, []);
});

test("the cancelled emails: who cancelled, the lesson, the line, and the refund wording only when paid", () => {
  const b = {
    id: "b1", teacherName: "Tess Teacher", studentName: "Sam Student", studentEmail: "sam@example.com", offerName: "One lesson", minutes: 30, start: WED.toISOString(), end: new Date(WED.getTime() + 30 * MIN).toISOString(),
    state: "cancelled" as const, pay: "here" as const, priceCents: 5000, paid: true, note: "", receiptUrl: null, refund: "owed" as const, cancelledBy: "teacher" as const, package: null,
  };
  const opts = { line: "I'm sick, sorry.", base: "https://attunr.test" };
  const s = cancelledEmail(b, "student", "sam@example.com", "Australia/Sydney", {}, opts);
  assert.deepEqual(s.to, ["sam@example.com"]);
  assert.match(s.text, /Tess Teacher cancelled your lesson/);
  assert.match(s.text, /Wednesday 9 December 2026, 3:00 pm \(Australian Eastern Daylight Time\)/);
  assert.match(s.text, /full refund/);
  assert.doesNotMatch(s.text, /\b(days?|weeks?|hours?)\b/i);
  assert.match(s.text, /I'm sick, sorry\./);
  const a = cancelledEmail(b, "admin", "admin@example.com", "Australia/Sydney", {}, opts);
  assert.match(a.text, /Refund owed/);
  assert.match(a.text, /\$50/);
  const unpaid = cancelledEmail({ ...b, paid: false, refund: "none", pay: "teacher" }, "student", "sam@example.com", "UTC", {}, { line: "", base: "https://attunr.test" });
  assert.doesNotMatch(unpaid.text, /refund/i);
  assert.doesNotMatch(unpaid.text, /wrote:/);
  const evil = cancelledEmail({ ...b, studentName: "<b>S</b>" }, "teacher", "t@example.com", "UTC", {}, { line: "<script>x</script>", base: "https://attunr.test" });
  assert.ok(!evil.html.includes("<script>") && !evil.html.includes("<b>S</b>"));
  assert.ok(evil.html.includes("&lt;script&gt;"));
});

test("cancelRoute: the student cancels, three emails go out, the answer carries the booking and `mail`", async () => {
  const { h, sam, lesson, sent } = await setup();
  await lesson("bk950", { pay: "here", paidAt: NOW, paidCents: 5000, currency: "aud" });
  const res = await cancelRoute(h, post("bk950", sam.cookie, { line: "Can't make it", zone: "America/New_York" }), "bk950");
  assert.equal(res.status, 200);
  const body = await read(res);
  assert.equal(body.booking.state, "cancelled");
  assert.equal(body.refundOwed, true);
  assert.equal(body.mail, "sent");
  assert.deepEqual(sent.map((m) => m.to[0]).sort(), ["admin@example.com", "sam@example.com", "tess@example.com"]);
  const student = sent.find((m) => m.to[0] === "sam@example.com")!;
  assert.match(student.text, /Eastern Standard Time/);
  assert.match(student.text, /full refund/);
  assert.match(sent.find((m) => m.to[0] === "admin@example.com")!.text, /Refund owed/);
  assert.match(sent.find((m) => m.to[0] === "tess@example.com")!.text, /Australian Eastern Daylight Time/);
});

test("cancelRoute: a failed email never undoes the cancel; 401, 403, 404, 409", async () => {
  const { h, sam, eve, lesson, repo } = await setup();
  await lesson("bk960");
  const broken: BookingHttpDeps = { ...h, sendMail: async () => { throw new Error("smtp down"); } };
  const quiet = console.error;
  console.error = () => {};
  try {
    const res = await cancelRoute(broken, post("bk960", sam.cookie), "bk960");
    assert.equal(res.status, 200);
    assert.equal((await read(res)).mail, "failed");
  } finally {
    console.error = quiet;
  }
  assert.equal((await repo.booking("bk960"))?.state, "cancelled");
  assert.equal((await read(await cancelRoute(h, post("bk960", sam.cookie), "bk960"))).code, "cancelled");
  assert.equal((await cancelRoute(h, post("bk960", sam.cookie), "bk960")).status, 409);
  assert.equal((await cancelRoute(h, post("bk960", null), "bk960")).status, 401);
  assert.equal((await cancelRoute(h, post("bk960", sam.cookie, {}, { origin: "http://evil.example.com" }), "bk960")).status, 403);
  const other = await cancelRoute(h, post("bk960", eve.cookie), "bk960");
  assert.equal(other.status, 404);
  assert.equal((await read(other)).code, "not-found");
  assert.equal((await cancelRoute(h, post("nope", sam.cookie), "nope")).status, 404);
});

test("teacherBookingsRoute: the teacher's own list; a student is 403", async () => {
  const { h, tess, sam, lesson } = await setup();
  await lesson("bk970");
  const ok = await teacherBookingsRoute(h, new Request("http://localhost:3000/api/booking/bookings", { headers: { host: "localhost:3000", cookie: tess.cookie } }));
  assert.equal(ok.status, 200);
  assert.deepEqual((await read(ok)).upcoming.map((b: { id: string }) => b.id), ["bk970"]);
  const no = await teacherBookingsRoute(h, new Request("http://localhost:3000/api/booking/bookings", { headers: { host: "localhost:3000", cookie: sam.cookie } }));
  assert.equal(no.status, 403);
});

test("two cancels of one booking at the same moment: one ok, one `cancelled`, three emails, the first one's who and line kept", async () => {
  const { h, tess, sam, lesson, repo, sent } = await setup();
  await lesson("bk980", { pay: "here", paidAt: NOW, paidCents: 5000, currency: "aud" });
  const [a, b] = await Promise.all([
    cancelRoute(h, post("bk980", sam.cookie, { line: "from the student" }), "bk980"),
    cancelRoute(h, post("bk980", tess.cookie, { line: "from the teacher" }), "bk980"),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const winner = a.status === 200 ? "student" : "teacher";
  assert.equal((await read(a.status === 409 ? a : b)).code, "cancelled");
  const row = await repo.booking("bk980");
  assert.equal(row?.cancelledBy, winner);
  assert.equal(row?.cancelLine, `from the ${winner}`);
  assert.ok(row?.refundOwedAt);
  assert.equal(sent.length, 3);
  // and at the rule level
  await lesson("bk981", { startsAt: new Date(WED.getTime() + 86_400_000), endsAt: new Date(WED.getTime() + 86_400_000 + 30 * MIN) });
  const rs = await Promise.all([cancelBooking(h, sam.account, "bk981", "x", NOW), cancelBooking(h, tess.account, "bk981", "y", NOW)]);
  assert.deepEqual(rs.map((r) => r.ok).sort(), [false, true]);
  assert.deepEqual(rs.find((r) => !r.ok), { ok: false, error: "cancelled" });
});
