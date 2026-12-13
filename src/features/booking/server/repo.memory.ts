import type { BookingRepo, BookingRow, OfferRow, PageRow, PurchaseRow } from "./repo";

const MIN = 60_000;
const live = (b: BookingRow, now: Date) => b.state === "booked" || (b.state === "held" && b.holdUntil !== null && b.holdUntil > now);
const copyPage = (p: PageRow): PageRow => structuredClone(p);

/** Bookings in Maps, for tests. Each method that checks and writes does it in one synchronous block, as the drizzle twin does under its lock. */
export function memoryBookingRepo(): BookingRepo {
  const pages = new Map<string, PageRow>();
  const offers = new Map<string, OfferRow>();
  const bookings = new Map<string, BookingRow>();
  const purchases = new Map<string, PurchaseRow>();
  const usedOnce = (teacherId: string, studentId: string, offerId: string, now: Date) =>
    [...bookings.values()].some((b) => b.teacherId === teacherId && b.studentId === studentId && b.offerId === offerId && live(b, now))
    || [...purchases.values()].some((p) => p.teacherId === teacherId && p.studentId === studentId && p.offerId === offerId
      && (p.state === "active" || (p.state === "held" && p.holdUntil !== null && p.holdUntil > now)));
  const byStart = (a: BookingRow, b: BookingRow) => a.startsAt.getTime() - b.startsAt.getTime();
  const newest = <T extends { paidAt: Date | null }>(a: T, b: T) => (b.paidAt?.getTime() ?? 0) - (a.paidAt?.getTime() ?? 0);

  return {
    async pageOf(teacherId) {
      const p = pages.get(teacherId);
      return p ? copyPage(p) : null;
    },
    async pageByHandle(handle) {
      for (const p of pages.values()) if (p.handle === handle) return copyPage(p);
      return null;
    },
    async createPage(row) {
      if (pages.has(row.teacherId)) return "exists";
      for (const p of pages.values()) if (p.handle === row.handle) return "handle-taken";
      pages.set(row.teacherId, copyPage(row));
      return "ok";
    },
    async updatePageSettings(teacherId, fields) {
      const p = pages.get(teacherId);
      if (!p) return "missing";
      for (const o of pages.values()) if (o.handle === fields.handle && o.teacherId !== teacherId) return "handle-taken";
      pages.set(teacherId, copyPage({ ...p, ...fields }));
      return "ok";
    },
    async updateAvailability(teacherId, hours) {
      const p = pages.get(teacherId);
      if (!p) return false;
      pages.set(teacherId, copyPage({ ...p, ...hours, prevOffers: hours.prevOffers ?? null }));
      return true;
    },
    async clearAiChange(teacherId) {
      const p = pages.get(teacherId);
      if (p) pages.set(teacherId, copyPage({ ...p, prevAvailability: null, prevOffers: null, aiChange: null, aiChangedAt: null }));
    },
    async offersOf(teacherId) {
      return [...offers.values()].filter((o) => o.teacherId === teacherId).sort((a, b) => a.sort - b.sort || a.createdAt.getTime() - b.createdAt.getTime()).map((o) => ({ ...o }));
    },
    async saveOffer(row) {
      offers.set(row.id, { ...row });
    },
    async deleteOffer(teacherId, id) {
      if (offers.get(id)?.teacherId === teacherId) offers.delete(id);
    },
    async insertBooking(row, gapMinutes, now, purchase, opts) {
      const from = row.startsAt.getTime() - gapMinutes * MIN;
      const to = row.endsAt.getTime() + gapMinutes * MIN;
      for (const b of bookings.values()) {
        if (b.teacherId !== row.teacherId || !live(b, now)) continue;
        if (b.startsAt.getTime() < to && b.endsAt.getTime() > from) return "taken";
      }
      if (opts?.once && row.teacherId && row.studentId && row.offerId && usedOnce(row.teacherId, row.studentId, row.offerId, now)) return "used";
      if (purchase) purchases.set(purchase.id, { ...purchase });
      else if (row.purchaseId !== null) {
        const p = purchases.get(row.purchaseId);
        const used = [...bookings.values()].filter((b) => b.purchaseId === row.purchaseId && live(b, now)).length;
        if (!p || p.state !== "active" || p.teacherId !== row.teacherId || p.studentId !== row.studentId || used >= p.lessons) return "no-lessons";
      }
      bookings.set(row.id, { ...row });
      return "ok";
    },
    async booking(id) {
      const b = bookings.get(id);
      return b ? { ...b } : null;
    },
    async updateBooking(id, patch) {
      const b = bookings.get(id);
      if (b) bookings.set(id, { ...b, ...patch, id });
    },
    async cancelIfLive(id, patch) {
      const b = bookings.get(id);
      if (!b || b.state === "cancelled") return false;
      bookings.set(id, { ...b, ...patch, id });
      return true;
    },
    async markRefundOwed(id, at) {
      const b = bookings.get(id);
      if (!b || b.state !== "cancelled" || b.purchaseId !== null || !b.paidAt || b.refundOwedAt) return false;
      bookings.set(id, { ...b, refundOwedAt: at });
      return true;
    },
    async bookIfHeld(id, patch, gapMinutes, now) {
      const b = bookings.get(id);
      if (!b || b.state !== "held") return "not-held";
      const from = b.startsAt.getTime() - gapMinutes * MIN;
      const to = b.endsAt.getTime() + gapMinutes * MIN;
      for (const o of bookings.values()) {
        if (o.id !== id && o.teacherId === b.teacherId && live(o, now) && o.startsAt.getTime() < to && o.endsAt.getTime() > from) return "taken";
      }
      bookings.set(id, { ...b, ...patch, id });
      return "booked";
    },
    async recordLatePayment(id, patch) {
      const b = bookings.get(id);
      if (!b || b.state !== "cancelled" || b.paidAt) return false;
      bookings.set(id, { ...b, ...patch, id });
      return true;
    },
    async bookingBySession(sessionId) {
      for (const b of bookings.values()) if (b.stripeSessionId === sessionId) return { ...b };
      return null;
    },
    async bookingsOfTeacher(teacherId, from, to) {
      return [...bookings.values()].filter((b) => b.teacherId === teacherId && b.startsAt >= from && b.startsAt < to).sort(byStart).map((b) => ({ ...b }));
    },
    async bookingsOfStudent(studentId) {
      return [...bookings.values()].filter((b) => b.studentId === studentId).sort(byStart).map((b) => ({ ...b }));
    },
    async busyOf(teacherId, from, to, now) {
      return [...bookings.values()]
        .filter((b) => b.teacherId === teacherId && live(b, now) && b.startsAt < to && b.endsAt > from)
        .sort(byStart)
        .map((b) => ({ start: b.startsAt, end: b.endsAt }));
    },
    async usedOnce({ teacherId, studentId, offerId, now }) {
      return usedOnce(teacherId, studentId, offerId, now);
    },
    async countLive({ teacherId, studentId, offerId, now = new Date() }) {
      return [...bookings.values()].filter((b) => b.teacherId === teacherId && b.studentId === studentId && (offerId === undefined || b.offerId === offerId) && live(b, now)).length;
    },
    async insertPurchase(row) {
      purchases.set(row.id, { ...row });
    },
    async purchase(id) {
      const p = purchases.get(id);
      return p ? { ...p } : null;
    },
    async updatePurchase(id, patch) {
      const p = purchases.get(id);
      if (p) purchases.set(id, { ...p, ...patch, id });
    },
    async movePurchase(id, from, patch, unpaidOnly = false) {
      const p = purchases.get(id);
      if (!p || !from.includes(p.state) || (unpaidOnly && p.paidAt)) return false;
      purchases.set(id, { ...p, ...patch, id });
      return true;
    },
    async bookingsOfPurchase(purchaseId) {
      return [...bookings.values()].filter((b) => b.purchaseId === purchaseId).sort(byStart).map((b) => ({ ...b }));
    },
    async purchaseBySession(sessionId) {
      for (const p of purchases.values()) if (p.stripeSessionId === sessionId) return { ...p };
      return null;
    },
    async purchasesOf({ teacherId, studentId }) {
      return [...purchases.values()]
        .filter((p) => (teacherId === undefined || p.teacherId === teacherId) && (studentId === undefined || p.studentId === studentId))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((p) => ({ ...p }));
    },
    async usedLessons(purchaseId, now) {
      return [...bookings.values()].filter((b) => b.purchaseId === purchaseId && live(b, now)).length;
    },
    async deleteBookerIfUnused(userId, own, deleteUser) {
      const used = [...bookings.values()].some((b) => b.studentId === userId && b.id !== own.bookingId)
        || [...purchases.values()].some((p) => p.studentId === userId && p.id !== own.purchaseId);
      if (used) return false;
      // no await before the delete: nothing can book in between, as under the drizzle twin's lock
      await deleteUser(userId);
      return true;
    },
    async paidRows() {
      return {
        bookings: [...bookings.values()].filter((b) => b.paidAt).sort(newest).map((b) => ({ ...b })),
        purchases: [...purchases.values()].filter((p) => p.paidAt).sort(newest).map((p) => ({ ...p })),
      };
    },
  };
}
