import type { Availability } from "../model/availability";
import type { Audience, Offer, OfferKind, OfferLength, Pay } from "../model/types";

/** The teacher's page. `availability` is the hours; `prevAvailability` is what they were before the last AI change. */
export type PageRow = {
  teacherId: string;
  handle: string;
  enabled: boolean;
  audience: Audience;
  photoUrl: string | null;
  bio: string;
  styles: string[];
  levels: string[];
  tags: string[];
  availability: Availability;
  prevAvailability: Availability | null;
  /** The offers before the last AI change, when it changed any; Undo puts them back. Missing is none. */
  prevOffers?: Offer[] | null;
  aiChange: string | null;
  aiChangedAt: Date | null;
  updatedAt: Date;
};

export type OfferRow = {
  id: string;
  teacherId: string;
  kind: OfferKind;
  name: string;
  description: string;
  /** Shortest first; a package has one. See `Offer.lengths`. */
  lengths: OfferLength[];
  lessons: number;
  pay: Pay;
  once: boolean;
  enabled: boolean;
  sort: number;
  createdAt: Date;
};

/** The payment columns a purchase and a booking share. */
type PaidFields = {
  stripeSessionId: string | null;
  stripePaymentId: string | null;
  paidCents: number | null;
  currency: string | null;
  receiptUrl: string | null;
  paidAt: Date | null;
  refundOwedAt: Date | null;
  refundedAt: Date | null;
};

/** The people on a sale are copied in, so a row outlives the accounts: the ids go to null when an account is deleted. */
type Parties = {
  teacherId: string | null;
  studentId: string | null;
  teacherName: string;
  teacherEmail: string;
  studentName: string;
  studentEmail: string;
};

export type PurchaseState = "held" | "active" | "closed";

export type PurchaseRow = Parties & PaidFields & {
  id: string;
  offerId: string | null;
  name: string;
  minutes: number;
  lessons: number;
  priceCents: number;
  pay: Pay;
  state: PurchaseState;
  holdUntil: Date | null;
  createdAt: Date;
  closedAt: Date | null;
};

export type BookingRowState = "held" | "booked" | "cancelled";

export type BookingRow = Parties & PaidFields & {
  id: string;
  offerId: string | null;
  purchaseId: string | null;
  name: string;
  minutes: number;
  priceCents: number;
  pay: Pay;
  startsAt: Date;
  endsAt: Date;
  state: BookingRowState;
  holdUntil: Date | null;
  note: string;
  cancelledAt: Date | null;
  cancelledBy: "teacher" | "student" | "system" | null;
  cancelLine: string | null;
  createdAt: Date;
};

/** The page's own fields, without the hours: what `updatePageSettings` writes. */
export type PageSettingsRow = Pick<PageRow, "handle" | "enabled" | "audience" | "photoUrl" | "bio" | "styles" | "levels" | "tags" | "updatedAt">;

/** The hours and the AI change kept for Undo: what `updateAvailability` writes. */
export type PageHoursRow = Pick<PageRow, "availability" | "prevAvailability" | "prevOffers" | "aiChange" | "aiChangedAt" | "updatedAt">;

/** Where bookings are kept: Postgres (`repo.drizzle.ts`) or memory for tests (`repo.memory.ts`). */
export interface BookingRepo {
  pageOf(teacherId: string): Promise<PageRow | null>;
  pageByHandle(handle: string): Promise<PageRow | null>;
  /**
   * Makes a teacher's page, and never writes over one: "exists" when the teacher already has a page (nothing is
   * written; re-read it and update it), "handle-taken" when another teacher has the handle.
   */
  createPage(row: PageRow): Promise<"ok" | "exists" | "handle-taken">;
  /**
   * Only the page's own fields of an existing page, never its hours, so a settings save cannot write over hours an AI
   * agent saved meanwhile. "missing" when the teacher has no page.
   */
  updatePageSettings(teacherId: string, fields: PageSettingsRow): Promise<"ok" | "handle-taken" | "missing">;
  /** Only the hours columns of an existing page; false when the teacher has no page. */
  updateAvailability(teacherId: string, hours: PageHoursRow): Promise<boolean>;
  /** Drops the last AI change and what Undo would put back (a teacher's own edit to the offers), writing nothing else. */
  clearAiChange(teacherId: string): Promise<void>;
  offersOf(teacherId: string): Promise<OfferRow[]>;
  saveOffer(row: OfferRow): Promise<void>;
  deleteOffer(teacherId: string, id: string): Promise<void>;
  /**
   * Inside one transaction holding a lock for this teacher: refuses when a booked row, or a held row whose hold has not
   * ended at `now`, overlaps [startsAt - gap, endsAt + gap) ("taken"). With `purchase` (buying a package) the purchase
   * row goes in with its first lesson, in the same transaction. Else, for a row with a `purchaseId` (a lesson from
   * lessons left), under the same lock: "no-lessons" unless that purchase is `active`, of this teacher and this student,
   * and has fewer live bookings than its `lessons`, so two bookings of the last lesson at once give one "ok". With
   * `once` (an offer each student can book once), under the same lock: "used" when `usedOnce` is true for the row's
   * student and offer, so two bookings of a trial at once give one "ok".
   */
  insertBooking(row: BookingRow, gapMinutes: number, now: Date, purchase?: PurchaseRow, opts?: { once?: boolean }): Promise<"ok" | "taken" | "no-lessons" | "used">;
  booking(id: string): Promise<BookingRow | null>;
  updateBooking(id: string, patch: Partial<BookingRow>): Promise<void>;
  /**
   * Writes `patch` only where the row exists and its state is not `cancelled`, in one step (a single conditional UPDATE),
   * and answers whether a row changed. Two cancels at once: exactly one gets true, so a side effect or an email follows
   * only a real transition.
   */
  cancelIfLive(id: string, patch: Partial<BookingRow>): Promise<boolean>;
  /**
   * Sets `refundOwedAt` only where the row is a cancelled single lesson (`purchaseId` null) with `paidAt` set and no
   * `refundOwedAt` yet, in one conditional UPDATE, and answers whether it wrote: a payment that landed between a cancel's
   * read and its write is owed back once.
   */
  markRefundOwed(id: string, at: Date): Promise<boolean>;
  /**
   * A paid hold becomes booked: inside one transaction holding the teacher's lock (as `insertBooking`), and only where
   * the row is still `held`. "taken" when another booked or live-held row overlaps [startsAt - gap, endsAt + gap) (the
   * hold ended and the time went to someone else); "not-held" when the row is gone or no longer held (booked or
   * cancelled meanwhile). Two at once: exactly one gets "booked".
   */
  bookIfHeld(id: string, patch: Partial<BookingRow>, gapMinutes: number, now: Date): Promise<"booked" | "taken" | "not-held">;
  /**
   * Writes the payment `patch` onto a cancelled row that has none yet (`paidAt` null), in one conditional UPDATE, and
   * answers whether it wrote: money that came for a lesson that can't be booked is recorded once.
   */
  recordLatePayment(id: string, patch: Partial<BookingRow>): Promise<boolean>;
  bookingBySession(sessionId: string): Promise<BookingRow | null>;
  bookingsOfTeacher(teacherId: string, from: Date, to: Date): Promise<BookingRow[]>;
  bookingsOfStudent(studentId: string): Promise<BookingRow[]>;
  /** Booked, and held with a live hold: the lessons that are in the way. */
  busyOf(teacherId: string, from: Date, to: Date, now: Date): Promise<{ start: Date; end: Date }[]>;
  /** Booked or live-held, past ones included. `now` defaults to the present. */
  countLive(input: { teacherId: string; studentId: string; offerId?: string; now?: Date }): Promise<number>;
  /**
   * Whether the student has used a once-offer: a live booking of it (a single lesson, or any lesson of its package, past
   * ones included), or a purchase of it that is active or held with a live hold. A cancelled lesson, a released hold and
   * a package closed with no lesson booked don't count.
   */
  usedOnce(input: { teacherId: string; studentId: string; offerId: string; now: Date }): Promise<boolean>;
  insertPurchase(row: PurchaseRow): Promise<void>;
  purchase(id: string): Promise<PurchaseRow | null>;
  updatePurchase(id: string, patch: Partial<PurchaseRow>): Promise<void>;
  /**
   * Writes `patch` only where the purchase's state is one of `from` (and, with `unpaidOnly`, `paidAt` is null), in one
   * conditional UPDATE, and answers whether it wrote. held → active when the payment lands: the webhook and the done
   * route at once activate it once.
   */
  movePurchase(id: string, from: PurchaseState[], patch: Partial<PurchaseRow>, unpaidOnly?: boolean): Promise<boolean>;
  /** Every booking of a purchase, any state, by start. */
  bookingsOfPurchase(purchaseId: string): Promise<BookingRow[]>;
  purchaseBySession(sessionId: string): Promise<PurchaseRow | null>;
  purchasesOf(input: { teacherId?: string; studentId?: string }): Promise<PurchaseRow[]>;
  /** A purchase's booked and live-held bookings. */
  usedLessons(purchaseId: string, now: Date): Promise<number>;
  /**
   * Takes back an account a booking made, only when no booking or purchase but `own` (the rows that booking itself
   * wrote) names it as the student, as one step: a second request that found the account and booked with it meanwhile
   * keeps it. Postgres locks the user row first, so an insert naming it either commits before the check (and is seen) or
   * fails on its foreign key after the delete; the memory twin checks and calls `deleteUser` in one synchronous block.
   * Answers whether the account was deleted.
   */
  deleteBookerIfUnused(userId: string, own: { bookingId: string | null; purchaseId: string | null }, deleteUser: (id: string) => Promise<void>): Promise<boolean>;
  /** Every row with `paidAt`, newest first. */
  paidRows(): Promise<{ bookings: BookingRow[]; purchases: PurchaseRow[] }>;
}
