/**
 * The booking repo's locked and conditional writes against a real Postgres (`src/features/booking/server/repo.drizzle.ts`),
 * where the memory twin can't prove them: the per-teacher advisory lock and the single conditional UPDATEs, under real
 * concurrency on a pool of connections.
 *
 *   DATABASE_URL=postgres://musickit:musickit@localhost:5433/musickit npm run -s test:booking-db
 *
 * Only a database on localhost (or 127.0.0.1), given on the command line: it refuses anything else and never reads
 * .env or .env.local. It wipes nothing: it makes its own users, pages, purchases and bookings (fresh uuids, example.com
 * addresses) and deletes them again, also when a test fails. The schema must be migrated already. Not part of `npm test`.
 */
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/lib/db/schema";
import type { Db } from "../src/lib/db/client";
import { defaultAvailability } from "../src/features/booking/model/availability";
import type { BookingRow, PageRow, PurchaseRow } from "../src/features/booking/server/repo";
import { drizzleBookingRepo } from "../src/features/booking/server/repo.drizzle";

function localTarget(raw: string | undefined): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return (u.protocol === "postgres:" || u.protocol === "postgresql:") && (u.hostname === "localhost" || u.hostname === "127.0.0.1") ? u : null;
  } catch {
    return null;
  }
}

const target = localTarget(process.env.DATABASE_URL);
if (!target) {
  console.error("Set DATABASE_URL on the command line to a local database (host localhost or 127.0.0.1), such as");
  console.error("DATABASE_URL=postgres://musickit:musickit@localhost:5433/musickit npm run -s test:booking-db");
  process.exit(1);
}
// connect by the checked parts only; a pool with room for every writer at once, so the lock is what keeps them apart
const client = postgres({
  host: target.hostname, port: Number(target.port || 5432), database: target.pathname.slice(1), username: decodeURIComponent(target.username),
  password: decodeURIComponent(target.password), max: 25, prepare: false, connect_timeout: 10, onnotice: () => {},
});
const db: Db = drizzle(client, { schema });
const repo = drizzleBookingRepo(db);

const NOW = new Date();
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const run = randomUUID().slice(0, 8);
const userIds: string[] = [];

async function user(role: "teacher" | "student"): Promise<string> {
  const id = randomUUID();
  await db.insert(schema.users).values({ id, email: `booking-db-${run}-${userIds.length}@example.com`, name: `Booking DB ${role}`, role });
  userIds.push(id);
  return id;
}

const unpaid = { stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null };

function lesson(teacherId: string, studentId: string, startsAt: Date, over: Partial<BookingRow> = {}): BookingRow {
  return {
    id: randomUUID(), teacherId, studentId, teacherName: "Teacher", teacherEmail: "teacher@example.com", studentName: "Student", studentEmail: "student@example.com",
    offerId: null, purchaseId: null, name: "Lesson", minutes: 60, priceCents: 0, pay: "teacher", startsAt, endsAt: new Date(startsAt.getTime() + 60 * MIN),
    state: "booked", holdUntil: null, note: "", cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: NOW, ...unpaid, ...over,
  };
}

function pack(teacherId: string, studentId: string, lessons: number): PurchaseRow {
  return {
    id: randomUUID(), teacherId, studentId, teacherName: "Teacher", teacherEmail: "teacher@example.com", studentName: "Student", studentEmail: "student@example.com",
    offerId: null, name: "Pack", minutes: 60, lessons, priceCents: 0, pay: "teacher", state: "active", holdUntil: null, createdAt: NOW, closedAt: null, ...unpaid,
  };
}

const at = (days: number, hours = 0) => new Date(NOW.getTime() + days * DAY + hours * 60 * MIN);
const tally = (xs: unknown[]) => xs.reduce<Record<string, number>>((m, x) => ((m[String(x)] = (m[String(x)] ?? 0) + 1), m), {});

async function cleanup() {
  if (userIds.length === 0) return;
  await db.delete(schema.bookings).where(inArray(schema.bookings.teacherId, userIds));
  await db.delete(schema.bookings).where(inArray(schema.bookings.studentId, userIds));
  await db.delete(schema.bookingPurchases).where(inArray(schema.bookingPurchases.teacherId, userIds));
  await db.delete(schema.bookingPages).where(inArray(schema.bookingPages.teacherId, userIds));
  await db.delete(schema.users).where(inArray(schema.users.id, userIds));
}

before(async () => {
  await client`select 1`;
});
after(async () => {
  try {
    await cleanup();
    const left = await db.select({ id: schema.users.id }).from(schema.users).where(inArray(schema.users.id, userIds));
    console.log(`# cleaned up: ${userIds.length} users made, ${left.length} left`);
  } finally {
    await client.end({ timeout: 5 });
  }
});

test("twenty insertBooking at once for one time: one ok, nineteen taken", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const results = await Promise.all(Array.from({ length: 20 }, () => repo.insertBooking(lesson(t, s, at(30)), 15, NOW)));
  console.log("# twenty inserts for one time:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { ok: 1, taken: 19 });
  assert.equal((await repo.bookingsOfTeacher(t, at(29), at(31))).length, 1);
});

test("the last lesson of a package under twenty inserts at once (twenty times): one ok, nineteen no-lessons", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const p = pack(t, s, 2);
  assert.equal(await repo.insertBooking(lesson(t, s, at(40), { purchaseId: p.id }), 0, NOW, p), "ok", "bought with its first lesson");
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => repo.insertBooking(lesson(t, s, at(41, i * 2), { purchaseId: p.id }), 0, NOW)));
  console.log("# twenty inserts for the last lesson:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { ok: 1, "no-lessons": 19 });
  assert.equal(await repo.usedLessons(p.id, NOW), 2);
});

test("a once-offer under twenty inserts at once, different times: one ok, nineteen used; a once-package bought once", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const offerId = randomUUID();
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => repo.insertBooking(lesson(t, s, at(50, i * 2), { offerId }), 0, NOW, undefined, { once: true })));
  console.log("# twenty inserts of a once-offer:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { ok: 1, used: 19 });
  assert.equal(await repo.usedOnce({ teacherId: t, studentId: s, offerId, now: NOW }), true);
  const packId = randomUUID();
  const buys = await Promise.all(Array.from({ length: 5 }, (_, i) => {
    const p = { ...pack(t, s, 3), offerId: packId };
    return repo.insertBooking(lesson(t, s, at(60, i * 2), { offerId: packId, purchaseId: p.id }), 0, NOW, p, { once: true });
  }));
  assert.deepEqual(tally(buys), { ok: 1, used: 4 });
  assert.equal((await repo.purchasesOf({ studentId: s })).filter((p) => p.offerId === packId).length, 1);
});

test("cancelIfLive twice at once: one true", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const b = lesson(t, s, at(50));
  assert.equal(await repo.insertBooking(b, 0, NOW), "ok");
  const results = await Promise.all([
    repo.cancelIfLive(b.id, { state: "cancelled", cancelledAt: NOW, cancelledBy: "student", cancelLine: "first" }),
    repo.cancelIfLive(b.id, { state: "cancelled", cancelledAt: NOW, cancelledBy: "teacher", cancelLine: "second" }),
  ]);
  console.log("# cancelIfLive twice:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { true: 1, false: 1 });
  const row = await repo.booking(b.id);
  assert.equal(row?.cancelLine, row?.cancelledBy === "student" ? "first" : "second", "the winner's write, whole");
});

test("bookIfHeld twice at once: one booked, one not-held", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const b = lesson(t, s, at(60), { state: "held", holdUntil: new Date(NOW.getTime() + 31 * MIN), pay: "here", priceCents: 5000 });
  assert.equal(await repo.insertBooking(b, 0, NOW), "ok");
  const paid = { state: "booked" as const, paidAt: NOW, paidCents: 5000, currency: "aud" };
  const results = await Promise.all([repo.bookIfHeld(b.id, paid, 0, NOW), repo.bookIfHeld(b.id, paid, 0, NOW)]);
  console.log("# bookIfHeld twice:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { booked: 1, "not-held": 1 });
  assert.equal((await repo.booking(b.id))?.state, "booked");
});

test("markRefundOwed twice at once: one true, and only on a cancelled single lesson that was paid", async () => {
  const t = await user("teacher");
  const s = await user("student");
  const b = lesson(t, s, at(70), { pay: "here", priceCents: 5000, paidAt: NOW, paidCents: 5000, currency: "aud" });
  assert.equal(await repo.insertBooking(b, 0, NOW), "ok");
  assert.equal(await repo.markRefundOwed(b.id, NOW), false, "not cancelled");
  assert.ok(await repo.cancelIfLive(b.id, { state: "cancelled", cancelledAt: NOW, cancelledBy: "teacher" }));
  const results = await Promise.all([repo.markRefundOwed(b.id, NOW), repo.markRefundOwed(b.id, NOW)]);
  console.log("# markRefundOwed twice:", JSON.stringify(tally(results)));
  assert.deepEqual(tally(results), { true: 1, false: 1 });
  assert.ok((await repo.booking(b.id))?.refundOwedAt);
});

test("createPage twice at once: one ok, one exists; two teachers on one handle: one ok, one handle-taken", async () => {
  const t = await user("teacher");
  const page = (teacherId: string, handle: string): PageRow => ({
    teacherId, handle, enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [],
    availability: defaultAvailability("Australia/Sydney"), prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW,
  });
  const same = await Promise.all([repo.createPage(page(t, `db-${run}-a`)), repo.createPage(page(t, `db-${run}-b`))]);
  console.log("# createPage twice for one teacher:", JSON.stringify(tally(same)));
  assert.deepEqual(tally(same), { ok: 1, exists: 1 });
  const [u, v] = [await user("teacher"), await user("teacher")];
  const handle = await Promise.all([repo.createPage(page(u, `db-${run}-x`)), repo.createPage(page(v, `db-${run}-x`))]);
  console.log("# createPage, two teachers, one handle:", JSON.stringify(tally(handle)));
  assert.deepEqual(tally(handle), { ok: 1, "handle-taken": 1 });
});

test("deleteBookerIfUnused against an insert naming the account at the same moment: never a lesson with no student", async () => {
  const t = await user("teacher");
  const won: string[] = [];
  for (let i = 0; i < 10; i++) {
    const s = await user("student");
    const b = lesson(t, s, at(80 + i));
    const [deleted, inserted] = await Promise.all([
      repo.deleteBookerIfUnused(s, { bookingId: null, purchaseId: null }, async () => { throw new Error("the drizzle twin deletes in its own transaction"); }),
      repo.insertBooking(b, 0, NOW).catch((e: unknown) => (String((e as { cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code) === "23503" ? "fk" : Promise.reject(e))),
    ]);
    const row = await repo.booking(b.id);
    won.push(inserted === "ok" ? "insert" : "delete");
    // either the insert won (the account stays, the lesson names it) or the delete won (the insert failed on its key)
    if (inserted === "ok") {
      assert.equal(deleted, false, `round ${i}: an account with a lesson is kept`);
      assert.equal(row?.studentId, s);
    } else {
      assert.equal(inserted, "fk");
      assert.equal(deleted, true);
      assert.equal(row, null);
    }
  }
  console.log("# delete against insert, ten rounds, won by:", JSON.stringify(tally(won)));

  // the other order, made certain: an insert naming the account is open (its foreign key check holds a key share lock on
  // the user row) when the delete starts; the delete waits on the row lock, then sees the committed lesson and keeps it
  const held = await user("student");
  const waiting = lesson(t, held, at(90));
  let deleteDone = false;
  let deleting: Promise<boolean> | null = null;
  await client.begin(async (tx) => {
    await tx`insert into bookings (id, teacher_id, student_id, teacher_name, teacher_email, student_name, student_email, name, minutes, price_cents, pay, starts_at, ends_at, state, note, created_at)
      values (${waiting.id}, ${t}, ${held}, 'Teacher', 'teacher@example.com', 'Student', 'student@example.com', 'Lesson', 60, 0, 'teacher', ${waiting.startsAt.toISOString()}, ${waiting.endsAt.toISOString()}, 'booked', '', ${NOW.toISOString()})`;
    deleting = repo.deleteBookerIfUnused(held, { bookingId: null, purchaseId: null }, async () => {}).then((r) => ((deleteDone = true), r));
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(deleteDone, false, "the delete waits for the open insert");
  });
  assert.equal(await deleting, false, "after the insert commits, the account is kept");
  assert.equal((await repo.booking(waiting.id))?.studentId, held);
  console.log("# delete started while an insert was open: kept the account");
  const s = await user("student");
  assert.equal(await repo.deleteBookerIfUnused(s, { bookingId: null, purchaseId: null }, async () => {}), true, "an unused account goes");
  const own = lesson(t, s, at(95));
  const s2 = await user("student");
  assert.equal(await repo.insertBooking({ ...own, studentId: s2 }, 0, NOW), "ok");
  assert.equal(await repo.deleteBookerIfUnused(s2, { bookingId: own.id, purchaseId: null }, async () => {}), true, "its own row doesn't keep it");
  assert.equal((await repo.booking(own.id))?.studentId, null, "the row outlives the account");
});
