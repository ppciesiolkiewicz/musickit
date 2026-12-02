import type { Account } from "@/features/account/model";
import { PAGE_LIMITS } from "../model/page";
import type { BookingView, TeacherBookings } from "../model/types";
import { heldPackages, viewOf, viewsOf } from "./packages";
import type { BookingRow } from "./repo";
import type { BookingDeps } from "./setup";

/**
 * Cancelling and the teacher's list of bookings, as rules over `BookingDeps`: no HTTP, no email. The route
 * (`http.ts`) calls `cancelBooking` and mails the three people (`cancelledEmail` in `mail.ts`).
 */

export const isUuid = (id: string): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const FAR = new Date("2100-01-01T00:00:00.000Z");

const live = (b: BookingRow, now: Date) => b.state === "booked" || (b.state === "held" && b.holdUntil !== null && b.holdUntil > now);

/**
 * The teacher's bookings: upcoming (booked, or held with a live hold, not yet ended) soonest first; past (ended)
 * newest first; cancelled newest first. A hold that ran out is in none of them. A lesson of a package names it, and
 * `packages` lists the packages students hold (`heldPackages`).
 */
export async function teacherBookings(d: BookingDeps, teacher: Account, now: Date): Promise<TeacherBookings> {
  const rows = await d.repo.bookingsOfTeacher(teacher.id, new Date(0), FAR);
  const kept = rows.filter((r) => r.state === "cancelled" || live(r, now));
  const upcoming = kept.filter((r) => r.state !== "cancelled" && r.endsAt > now).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = kept.filter((r) => r.state !== "cancelled" && r.endsAt <= now).sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  const cancelled = kept.filter((r) => r.state === "cancelled").sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  const [u, p, c, packages] = await Promise.all([viewsOf(d, upcoming, now), viewsOf(d, past, now), viewsOf(d, cancelled, now), heldPackages(d, teacher, now)]);
  return { upcoming: u, past: p, cancelled: c, packages };
}

export type CancelError = "not-found" | "cancelled" | "started";

/**
 * Cancels a booking for its teacher or its student, before it starts. Anyone else, and an id that is not a uuid (no
 * query is made), gets `not-found`: the id alone is never trusted. Sets the state, who, when and the line (trimmed, at
 * most `PAGE_LIMITS.cancelLine`; anything but text is none). A booking paid through attunr without a purchase owes a refund
 * (`refundOwedAt`); one made from a purchase owes none, its lesson goes back to the package.
 *
 * A `held` booking (a Pay here lesson while the student pays, or a hold that ran out) is `not-found`: a person can't
 * cancel it, since a payment may be landing on it. Only the system releases a hold (`releaseHold`, `confirmPaid`). And
 * should a payment land between the read and the write anyway, the moved row is read again: a single lesson found paid
 * with no refund owed gets one through `markRefundOwed`, one conditional write.
 */
export async function cancelBooking(
  d: BookingDeps,
  by: Account,
  bookingId: string,
  line: unknown,
  now: Date,
): Promise<{ ok: true; booking: BookingView; refundOwed: boolean } | { ok: false; error: CancelError }> {
  if (typeof bookingId !== "string" || !(d.validId ?? isUuid)(bookingId)) return { ok: false, error: "not-found" };
  const row = await d.repo.booking(bookingId);
  const who = row && (row.teacherId === by.id ? "teacher" : row.studentId === by.id ? "student" : null);
  if (!row || !who || row.state === "held") return { ok: false, error: "not-found" };
  if (row.state === "cancelled") return { ok: false, error: "cancelled" };
  if (row.startsAt <= now) return { ok: false, error: "started" };
  const text = typeof line === "string" ? line.trim().slice(0, PAGE_LIMITS.cancelLine).trim() : "";
  let refundOwed = row.paidAt !== null && row.purchaseId === null;
  const patch: Partial<BookingRow> = {
    state: "cancelled", cancelledAt: now, cancelledBy: who, cancelLine: text || null,
    ...(refundOwed && !row.refundOwedAt ? { refundOwedAt: now } : {}),
  };
  // one conditional write: the loser of two cancels at once changes nothing and owes nothing
  if (!(await d.repo.cancelIfLive(row.id, patch))) return { ok: false, error: "cancelled" };
  let after = (await d.repo.booking(row.id)) ?? ({ ...row, ...patch } as BookingRow);
  // a payment that landed between the read and the write: the money is owed back, once
  if (!refundOwed && after.purchaseId === null && after.paidAt && !after.refundOwedAt && (await d.repo.markRefundOwed(row.id, now))) {
    after = { ...after, refundOwedAt: now };
    refundOwed = true;
  }
  return { ok: true, booking: await viewOf(d, after, now), refundOwed };
}
