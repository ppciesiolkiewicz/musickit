import type { Account } from "@/features/account/model";
import type { BookingView, HeldPackage, MyPackage, PackNote } from "../model/types";
import type { BookingRow, PurchaseRow } from "./repo";
import type { BookingDeps } from "./setup";

/**
 * Packages: several lessons bought for one price. A purchase row keeps a copy of what was bought; its lessons left are
 * its `lessons` minus its live bookings (booked, or held with a live hold, past ones included), counted each time and
 * never stored, so a cancelled lesson goes back by itself. Only an `active` purchase has lessons to book; a `held` one
 * waits for its payment and a `closed` one (refunded, or paid too late) has none. Rules over `BookingDeps`, no HTTP.
 */

const live = (b: BookingRow, now: Date) => b.state === "booked" || (b.state === "held" && b.holdUntil !== null && b.holdUntil > now);

/** What a booking's view needs of its package. */
export type PackageOf = { name: string; lesson: number; of: number; active: boolean; paid: boolean };

/** A booking as the browser sees it. A lesson of a package carries `pkg`: its number, the package's size and whether the package is paid. */
export function toView(r: BookingRow, pkg: PackageOf | null = null): BookingView {
  return {
    id: r.id, teacherName: r.teacherName, studentName: r.studentName, studentEmail: r.studentEmail, offerName: r.name, minutes: r.minutes,
    start: r.startsAt.toISOString(), end: r.endsAt.toISOString(), state: r.state, pay: r.pay, priceCents: r.priceCents, paid: pkg ? pkg.paid : r.paidAt !== null,
    note: r.note, receiptUrl: r.receiptUrl, refund: r.refundedAt ? "done" : r.refundOwedAt ? "owed" : "none", cancelledBy: r.cancelledBy,
    package: pkg ? { name: pkg.name, lesson: pkg.lesson, of: pkg.of, active: pkg.active } : null,
  };
}

/** A purchase's lessons that can still be booked: 0 when it is held or closed. */
export async function lessonsLeft(d: BookingDeps, purchase: PurchaseRow, now: Date): Promise<number> {
  if (purchase.state !== "active") return 0;
  return Math.max(0, purchase.lessons - (await d.repo.usedLessons(purchase.id, now)));
}

/** The student's active purchase of this teacher's offer with lessons left (the oldest first), or null. */
export async function livePurchase(d: BookingDeps, teacherId: string, studentId: string, offerId: string, now: Date): Promise<PurchaseRow | null> {
  const theirs = (await d.repo.purchasesOf({ teacherId, studentId })).filter((p) => p.offerId === offerId && p.state === "active").reverse();
  for (const p of theirs) if ((await lessonsLeft(d, p, now)) > 0) return p;
  return null;
}

/** Every active purchase of the student with this teacher that has lessons left, oldest first. */
export async function liveBuys(d: BookingDeps, teacherId: string, studentId: string, now: Date): Promise<{ purchase: PurchaseRow; left: number }[]> {
  const out: { purchase: PurchaseRow; left: number }[] = [];
  for (const p of (await d.repo.purchasesOf({ teacherId, studentId })).filter((x) => x.state === "active").reverse()) {
    const left = await lessonsLeft(d, p, now);
    if (left > 0) out.push({ purchase: p, left });
  }
  return out;
}

/** The packages the teacher's students hold (active ones, lessons left 0 included), by student name. */
export async function heldPackages(d: BookingDeps, teacher: Account, now: Date): Promise<HeldPackage[]> {
  const active = (await d.repo.purchasesOf({ teacherId: teacher.id })).filter((p) => p.state === "active");
  const out = await Promise.all(active.map(async (p) => ({ studentName: p.studentName, studentEmail: p.studentEmail, name: p.name, left: await lessonsLeft(d, p, now), of: p.lessons, priceCents: p.priceCents, pay: p.pay })));
  return out.sort((a, b) => a.studentName.localeCompare(b.studentName) || a.name.localeCompare(b.name));
}

/** The packages the signed-in person holds (active ones), with their teacher's page address to book from. */
export async function myPackages(d: BookingDeps, account: Account, now: Date): Promise<MyPackage[]> {
  const active = (await d.repo.purchasesOf({ studentId: account.id })).filter((p) => p.state === "active").reverse();
  return Promise.all(active.map(async (p) => ({
    teacherName: p.teacherName,
    handle: p.teacherId ? (await d.repo.pageOf(p.teacherId))?.handle ?? null : null,
    name: p.name,
    left: await lessonsLeft(d, p, now),
    of: p.lessons,
    priceCents: p.priceCents,
    pay: p.pay,
  })));
}

/** A booking's package: its number by start time among the purchase's live bookings (0 when it isn't live). */
function packageOf(row: BookingRow, purchase: PurchaseRow, siblings: BookingRow[], now: Date): PackageOf {
  const order = siblings.filter((b) => live(b, now)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const lesson = live(row, now) ? order.findIndex((b) => b.id === row.id) + 1 : 0;
  return { name: purchase.name, lesson, of: purchase.lessons, active: purchase.state === "active", paid: purchase.pay === "here" && purchase.paidAt !== null };
}

/** Views of `rows`, each lesson of a package with its package filled in (one read per purchase). */
export async function viewsOf(d: BookingDeps, rows: BookingRow[], now: Date): Promise<BookingView[]> {
  const ids = [...new Set(rows.map((r) => r.purchaseId).filter((id): id is string => id !== null))];
  const known = new Map<string, { purchase: PurchaseRow; siblings: BookingRow[] }>();
  await Promise.all(ids.map(async (id) => {
    const [purchase, siblings] = await Promise.all([d.repo.purchase(id), d.repo.bookingsOfPurchase(id)]);
    if (purchase) known.set(id, { purchase, siblings });
  }));
  return rows.map((r) => {
    const k = r.purchaseId ? known.get(r.purchaseId) : undefined;
    return toView(r, k ? packageOf(r, k.purchase, k.siblings, now) : null);
  });
}

/** One booking's view, its package filled in. */
export const viewOf = async (d: BookingDeps, row: BookingRow, now: Date): Promise<BookingView> => (await viewsOf(d, [row], now))[0];

/** For a lesson of a package: the lessons left after it, and whether this booking bought the package. */
export async function packNote(d: BookingDeps, row: BookingRow, bought: boolean, now: Date): Promise<PackNote | null> {
  if (!row.purchaseId) return null;
  const p = await d.repo.purchase(row.purchaseId);
  if (!p) return null;
  // a held purchase has no lessons to book yet, but once paid its left is the lessons less its live bookings
  const used = await d.repo.usedLessons(p.id, now);
  return { left: Math.max(0, p.lessons - used), bought };
}
