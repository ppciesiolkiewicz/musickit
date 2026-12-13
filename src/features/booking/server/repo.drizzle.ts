import { and, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { bookingOffers, bookingPages, bookingPurchases, bookings, users } from "@/lib/db/schema";
import type { BookingRepo, BookingRow, OfferRow, PageRow, PurchaseRow } from "./repo";

const MIN = 60_000;

/** A booked row, or a held one whose hold has not ended at `now`. */
const liveAt = (now: Date) => or(eq(bookings.state, "booked"), and(eq(bookings.state, "held"), gt(bookings.holdUntil, now)));

const page = (r: typeof bookingPages.$inferSelect) => r as unknown as PageRow;
const offer = (r: typeof bookingOffers.$inferSelect) => r as OfferRow;
const purchaseRow = (r: typeof bookingPurchases.$inferSelect) => r as PurchaseRow;
const bookingRow = (r: typeof bookings.$inferSelect) => r as BookingRow;

/** Whether the student used a once-offer (`BookingRepo.usedOnce`), read through `q`: the pool, or a transaction under the teacher's lock. */
async function usedOnceIn(q: Pick<Db, "select">, teacherId: string, studentId: string, offerId: string, now: Date): Promise<boolean> {
  const b = await q.select({ id: bookings.id }).from(bookings)
    .where(and(eq(bookings.teacherId, teacherId), eq(bookings.studentId, studentId), eq(bookings.offerId, offerId), liveAt(now))).limit(1);
  if (b.length > 0) return true;
  const p = await q.select({ id: bookingPurchases.id }).from(bookingPurchases)
    .where(and(eq(bookingPurchases.teacherId, teacherId), eq(bookingPurchases.studentId, studentId), eq(bookingPurchases.offerId, offerId),
      or(eq(bookingPurchases.state, "active"), and(eq(bookingPurchases.state, "held"), gt(bookingPurchases.holdUntil, now))))).limit(1);
  return p.length > 0;
}

/** The repo over Postgres. */
export function drizzleBookingRepo(db: Db): BookingRepo {
  return {
    async pageOf(teacherId) {
      const [r] = await db.select().from(bookingPages).where(eq(bookingPages.teacherId, teacherId)).limit(1);
      return r ? page(r) : null;
    },
    async pageByHandle(handle) {
      const [r] = await db.select().from(bookingPages).where(eq(bookingPages.handle, handle)).limit(1);
      return r ? page(r) : null;
    },
    async createPage(row) {
      // a page already there is left as it is (its hours may be newer than this row); the unique index on handle decides
      // between two teachers, so two saving the same handle at once give one "ok"
      const rows = await db.insert(bookingPages).values(row).onConflictDoNothing({ target: bookingPages.teacherId })
        .returning({ id: bookingPages.teacherId }).catch((e: unknown) => {
          if (isUniqueViolation(e)) return null;
          throw e;
        });
      return rows === null ? "handle-taken" : rows.length > 0 ? "ok" : "exists";
    },
    async updatePageSettings(teacherId, f) {
      const set = { handle: f.handle, enabled: f.enabled, audience: f.audience, photoUrl: f.photoUrl, bio: f.bio, styles: f.styles, levels: f.levels, tags: f.tags, updatedAt: f.updatedAt };
      const rows = await db.update(bookingPages).set(set).where(eq(bookingPages.teacherId, teacherId)).returning({ id: bookingPages.teacherId }).catch((e: unknown) => {
        if (isUniqueViolation(e)) return null;
        throw e;
      });
      return rows === null ? "handle-taken" : rows.length > 0 ? "ok" : "missing";
    },
    async updateAvailability(teacherId, h) {
      const set = { availability: h.availability, prevAvailability: h.prevAvailability, prevOffers: h.prevOffers ?? null, aiChange: h.aiChange, aiChangedAt: h.aiChangedAt, updatedAt: h.updatedAt };
      const rows = await db.update(bookingPages).set(set).where(eq(bookingPages.teacherId, teacherId)).returning({ id: bookingPages.teacherId });
      return rows.length > 0;
    },
    async clearAiChange(teacherId) {
      await db.update(bookingPages).set({ prevAvailability: null, prevOffers: null, aiChange: null, aiChangedAt: null }).where(eq(bookingPages.teacherId, teacherId));
    },
    async offersOf(teacherId) {
      const rows = await db.select().from(bookingOffers).where(eq(bookingOffers.teacherId, teacherId)).orderBy(bookingOffers.sort, bookingOffers.createdAt);
      return rows.map(offer);
    },
    async saveOffer(row) {
      await db.insert(bookingOffers).values(row).onConflictDoUpdate({ target: bookingOffers.id, set: { ...row } });
    },
    async deleteOffer(teacherId, id) {
      await db.delete(bookingOffers).where(and(eq(bookingOffers.id, id), eq(bookingOffers.teacherId, teacherId)));
    },
    async insertBooking(row, gapMinutes, now, purchase, opts) {
      return db.transaction(async (tx) => {
        // one lock a teacher, held to the end of the transaction: two bookings for one teacher run one after the other
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${row.teacherId ?? ""}))`);
        const from = new Date(row.startsAt.getTime() - gapMinutes * MIN);
        const to = new Date(row.endsAt.getTime() + gapMinutes * MIN);
        const clash = await tx.select({ id: bookings.id }).from(bookings)
          .where(and(row.teacherId ? eq(bookings.teacherId, row.teacherId) : sql`false`, liveAt(now), lt(bookings.startsAt, to), gt(bookings.endsAt, from)))
          .limit(1);
        if (clash.length > 0) return "taken" as const;
        // once per student, under the teacher's lock: every booking and purchase of the offer is this teacher's
        if (opts?.once && row.teacherId && row.studentId && row.offerId && (await usedOnceIn(tx, row.teacherId, row.studentId, row.offerId, now))) return "used" as const;
        if (purchase) await tx.insert(bookingPurchases).values(purchase);
        else if (row.purchaseId !== null) {
          // lessons left, counted under the teacher's lock: every booking of a purchase is its teacher's, so two bookings
          // of the last lesson run one after the other and the second sees the first
          const [p] = await tx.select({ state: bookingPurchases.state, teacherId: bookingPurchases.teacherId, studentId: bookingPurchases.studentId, lessons: bookingPurchases.lessons })
            .from(bookingPurchases).where(eq(bookingPurchases.id, row.purchaseId)).limit(1);
          const [used] = await tx.select({ n: sql<number>`count(*)::int` }).from(bookings).where(and(eq(bookings.purchaseId, row.purchaseId), liveAt(now)));
          if (!p || p.state !== "active" || p.teacherId !== row.teacherId || p.studentId !== row.studentId || (used?.n ?? 0) >= p.lessons) return "no-lessons" as const;
        }
        await tx.insert(bookings).values(row);
        return "ok" as const;
      });
    },
    async booking(id) {
      const [r] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
      return r ? bookingRow(r) : null;
    },
    async updateBooking(id, patch) {
      const set = { ...patch };
      delete set.id;
      if (Object.keys(set).length === 0) return;
      await db.update(bookings).set(set).where(eq(bookings.id, id));
    },
    async cancelIfLive(id, patch) {
      const set = { ...patch };
      delete set.id;
      const moved = await db.update(bookings).set(set).where(and(eq(bookings.id, id), ne(bookings.state, "cancelled"))).returning({ id: bookings.id });
      return moved.length > 0;
    },
    async markRefundOwed(id, at) {
      const moved = await db.update(bookings).set({ refundOwedAt: at })
        .where(and(eq(bookings.id, id), eq(bookings.state, "cancelled"), isNull(bookings.purchaseId), isNotNull(bookings.paidAt), isNull(bookings.refundOwedAt)))
        .returning({ id: bookings.id });
      return moved.length > 0;
    },
    async bookIfHeld(id, patch, gapMinutes, now) {
      const set = { ...patch };
      delete set.id;
      return db.transaction(async (tx) => {
        const [row] = await tx.select({ teacherId: bookings.teacherId, startsAt: bookings.startsAt, endsAt: bookings.endsAt, state: bookings.state }).from(bookings).where(eq(bookings.id, id)).limit(1);
        if (!row || row.state !== "held") return "not-held" as const;
        // the lock `insertBooking` takes: a new booking and this one run one after the other
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${row.teacherId ?? ""}))`);
        const from = new Date(row.startsAt.getTime() - gapMinutes * MIN);
        const to = new Date(row.endsAt.getTime() + gapMinutes * MIN);
        const clash = await tx.select({ id: bookings.id }).from(bookings)
          .where(and(row.teacherId ? eq(bookings.teacherId, row.teacherId) : sql`false`, ne(bookings.id, id), liveAt(now), lt(bookings.startsAt, to), gt(bookings.endsAt, from)))
          .limit(1);
        if (clash.length > 0) return "taken" as const;
        // only a row still held moves: the loser of two at once, or a cancel that came first, changes nothing
        const moved = await tx.update(bookings).set(set).where(and(eq(bookings.id, id), eq(bookings.state, "held"))).returning({ id: bookings.id });
        return moved.length > 0 ? ("booked" as const) : ("not-held" as const);
      });
    },
    async recordLatePayment(id, patch) {
      const set = { ...patch };
      delete set.id;
      const moved = await db.update(bookings).set(set).where(and(eq(bookings.id, id), eq(bookings.state, "cancelled"), isNull(bookings.paidAt))).returning({ id: bookings.id });
      return moved.length > 0;
    },
    async bookingBySession(sessionId) {
      const [r] = await db.select().from(bookings).where(eq(bookings.stripeSessionId, sessionId)).limit(1);
      return r ? bookingRow(r) : null;
    },
    async bookingsOfTeacher(teacherId, from, to) {
      const rows = await db.select().from(bookings)
        .where(and(eq(bookings.teacherId, teacherId), gte(bookings.startsAt, from), lt(bookings.startsAt, to))).orderBy(bookings.startsAt);
      return rows.map(bookingRow);
    },
    async bookingsOfStudent(studentId) {
      const rows = await db.select().from(bookings).where(eq(bookings.studentId, studentId)).orderBy(bookings.startsAt);
      return rows.map(bookingRow);
    },
    async busyOf(teacherId, from, to, now) {
      const rows = await db.select({ start: bookings.startsAt, end: bookings.endsAt }).from(bookings)
        .where(and(eq(bookings.teacherId, teacherId), liveAt(now), lt(bookings.startsAt, to), gt(bookings.endsAt, from))).orderBy(bookings.startsAt);
      return rows;
    },
    async usedOnce({ teacherId, studentId, offerId, now }) {
      return usedOnceIn(db, teacherId, studentId, offerId, now);
    },
    async countLive({ teacherId, studentId, offerId, now = new Date() }) {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(bookings)
        .where(and(eq(bookings.teacherId, teacherId), eq(bookings.studentId, studentId), offerId === undefined ? undefined : eq(bookings.offerId, offerId), liveAt(now)));
      return r?.n ?? 0;
    },
    async insertPurchase(row) {
      await db.insert(bookingPurchases).values(row);
    },
    async purchase(id) {
      const [r] = await db.select().from(bookingPurchases).where(eq(bookingPurchases.id, id)).limit(1);
      return r ? purchaseRow(r) : null;
    },
    async updatePurchase(id, patch) {
      const set = { ...patch };
      delete set.id;
      if (Object.keys(set).length === 0) return;
      await db.update(bookingPurchases).set(set).where(eq(bookingPurchases.id, id));
    },
    async movePurchase(id, from, patch, unpaidOnly = false) {
      const set = { ...patch };
      delete set.id;
      const moved = await db.update(bookingPurchases).set(set)
        .where(and(eq(bookingPurchases.id, id), inArray(bookingPurchases.state, from), unpaidOnly ? isNull(bookingPurchases.paidAt) : undefined))
        .returning({ id: bookingPurchases.id });
      return moved.length > 0;
    },
    async bookingsOfPurchase(purchaseId) {
      const rows = await db.select().from(bookings).where(eq(bookings.purchaseId, purchaseId)).orderBy(bookings.startsAt);
      return rows.map(bookingRow);
    },
    async purchaseBySession(sessionId) {
      const [r] = await db.select().from(bookingPurchases).where(eq(bookingPurchases.stripeSessionId, sessionId)).limit(1);
      return r ? purchaseRow(r) : null;
    },
    async purchasesOf({ teacherId, studentId }) {
      const rows = await db.select().from(bookingPurchases)
        .where(and(teacherId === undefined ? undefined : eq(bookingPurchases.teacherId, teacherId), studentId === undefined ? undefined : eq(bookingPurchases.studentId, studentId)))
        .orderBy(desc(bookingPurchases.createdAt));
      return rows.map(purchaseRow);
    },
    async usedLessons(purchaseId, now) {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(bookings).where(and(eq(bookings.purchaseId, purchaseId), liveAt(now)));
      return r?.n ?? 0;
    },
    async deleteBookerIfUnused(userId, own) {
      // `deleteUser` is the memory twin's; here the users row goes in the same transaction as the check (its sessions and
      // identities by their foreign keys, as the account repo's deleteUser does)
      return db.transaction(async (tx) => {
        // the row lock waits for an insert naming this account (its foreign key check holds a key share lock) to commit
        const [held] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update").limit(1);
        if (!held) return false;
        const [b] = await tx.select({ id: bookings.id }).from(bookings)
          .where(and(eq(bookings.studentId, userId), own.bookingId ? ne(bookings.id, own.bookingId) : undefined)).limit(1);
        const [p] = await tx.select({ id: bookingPurchases.id }).from(bookingPurchases)
          .where(and(eq(bookingPurchases.studentId, userId), own.purchaseId ? ne(bookingPurchases.id, own.purchaseId) : undefined)).limit(1);
        if (b || p) return false;
        await tx.delete(users).where(eq(users.id, userId));
        return true;
      });
    },
    async paidRows() {
      const [b, p] = await Promise.all([
        db.select().from(bookings).where(isNotNull(bookings.paidAt)).orderBy(desc(bookings.paidAt)),
        db.select().from(bookingPurchases).where(isNotNull(bookingPurchases.paidAt)).orderBy(desc(bookingPurchases.paidAt)),
      ]);
      return { bookings: b.map(bookingRow), purchases: p.map(purchaseRow) };
    },
  };
}

/** Postgres error 23505, which drizzle may wrap in a `cause`. */
function isUniqueViolation(e: unknown): boolean {
  const code = (x: unknown) => (x && typeof x === "object" ? (x as { code?: unknown }).code : undefined);
  return code(e) === "23505" || code((e as { cause?: unknown } | null)?.cause) === "23505";
}
