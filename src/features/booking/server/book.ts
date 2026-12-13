import { can, cleanEmail, cleanName, isEmail, type Account } from "@/features/account/model";
import { hashToken, startSession, toAccount, type SignedIn } from "@/features/account/server/auth";
import type { UserRow } from "@/features/account/server/repo";
import { termsVersion } from "@/features/account/terms";
import { PAGE_LIMITS } from "../model/page";
import { slotsFor } from "../model/slots";
import type { BookingView, MyBookings, OfferLength, PackNote, PublicPage } from "../model/types";
import { liveBuys, livePurchase, myPackages, packNote, toView, viewOf, viewsOf } from "./packages";
import { isUuid } from "./cancel";
import type { StripePort } from "./pay";
import { releaseOwnHolds } from "./release";
import type { BookingRow, OfferRow, PageRow, PurchaseRow } from "./repo";
import type { BookingDeps } from "./setup";

export { toView };

/**
 * A student booking a lesson, as rules over `BookingDeps`: the public page, its free times, `book` (which may make the
 * booker's account), the booker's own list and the one-time sign-in link a new account gets. No HTTP here; the routes
 * (`http.ts`) call these and send the emails. A raw sign-in token goes to the caller only to be mailed; the repo keeps
 * its SHA-256, and it is never logged or sent in a response.
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** How long the sign-in link of an account a booking made works. Used once. */
export const BOOKING_LINK_TTL = 7 * DAY;
/** At most this many upcoming bookings with one teacher for an email booked without logging in. */
export const OPEN_PER_EMAIL = 3;
/**
 * At most this many bookings made in a day for one email booked without logging in, over every teacher, so the form
 * can't be used to have attunr mail one address over and over.
 */
export const BOOKED_PER_EMAIL_DAY = 5;
/**
 * At most this many bookings made signed out on one teacher's page in any hour (`too-many`), so one stranger cycling
 * through email addresses can't fill a calendar or have attunr mail a teacher over and over. The rows don't record who
 * was signed in, so every booking of the teacher made in the hour counts; only a signed-out booker is refused.
 */
export const SIGNED_OUT_PER_TEACHER_HOUR = 10;
const HOUR = 60 * MINUTE;
/** How long a Pay here booking holds its time while the student pays: Stripe's shortest Checkout life, 30 minutes, and one more. */
export const HOLD_MINUTES = 31;
/** Where the sign-in link lands. */
export const BOOKINGS_PATH = "/bookings";

export type BookError =
  | "not-found" | "off" | "log-in" | "students-only" | "offer" | "slot" | "slot-taken" | "name" | "email" | "own-page"
  | "used" | "too-many" | "no-lessons"
  /** The note to the teacher is not text, or longer than `PAGE_LIMITS.note`. */
  | "note";

type Refused = { ok: false; error: BookError };
const refused = (error: BookError): Refused => ({ ok: false, error });

export type Booked =
  /** `pack`: for a lesson of a package, the lessons left after it and whether this booking bought the package. */
  | { ok: true; state: "booked"; booking: BookingView; account: "signed-in" | "existing" | "new"; signInToken: string | null; pack: PackNote | null }
  /** Pay here: the route makes the Checkout session (`startLessonCheckout`). `made`: this booking made the account, so a Checkout that can't start deletes it again (`unmake`). */
  | { ok: true; state: "held"; bookingId: string; purchaseId: string | null; made: boolean }
  | Refused;

type Open = { page: PageRow; teacher: UserRow; own: boolean };

/**
 * The page by its handle, open to `viewer`: found, its teacher still a teacher (`can(teacher, "students")`; moved to a
 * student plan reads as off), on, and who may book (`log-in`, `students-only`). Its own teacher may look at it, on or
 * off, whoever it is for (`own`); booking it (`forBooking`) is `own-page` for them.
 */
export async function openPage(d: BookingDeps, handle: unknown, viewer: Account | null, now: Date, forBooking: boolean): Promise<Open | Refused> {
  if (typeof handle !== "string" || !handle || handle.length > 64) return refused("not-found");
  const page = await d.repo.pageByHandle(handle);
  if (!page) return refused("not-found");
  const teacher = await d.auth.repo.userById(page.teacherId);
  if (!teacher || !can(toAccount(teacher, false, now), "students")) return refused("off");
  if (viewer?.id === teacher.id) return forBooking ? refused("own-page") : { page, teacher, own: true };
  if (!page.enabled) return refused("off");
  if (page.audience === "students" && !viewer) return refused("log-in");
  if (page.audience === "students" && viewer && !(await d.auth.repo.studentLink(teacher.id, viewer.id))) return refused("students-only");
  return { page, teacher, own: false };
}

/** An offer with the one length a booking chose: what the booking and the purchase copy. */
export type ChosenOffer = Omit<OfferRow, "lengths"> & OfferLength;

/**
 * An enabled offer of this teacher in one of its lengths: a single lesson or a package. `minutes` left out picks the
 * offer's only length; with more than one it must be sent. Null for anything else.
 */
async function offerOf(d: BookingDeps, teacherId: string, offerId: unknown, minutes?: unknown): Promise<ChosenOffer | null> {
  if (typeof offerId !== "string") return null;
  const o = (await d.repo.offersOf(teacherId)).find((x) => x.id === offerId);
  if (!o || !o.enabled) return null;
  const length = minutes === undefined || minutes === null ? (o.lengths.length === 1 ? o.lengths[0] : undefined) : o.lengths.find((l) => l.minutes === minutes);
  if (!length) return null;
  return { id: o.id, teacherId: o.teacherId, kind: o.kind, name: o.name, description: o.description, lessons: o.lessons, pay: o.pay, once: o.once, enabled: o.enabled, sort: o.sort, createdAt: o.createdAt, minutes: length.minutes, priceCents: length.priceCents };
}

/**
 * The purchase a signed-in booker uses lessons left from: theirs, this teacher's and active. Anything else (another
 * account's, another teacher's, held, closed, unknown, signed out) is null, and the caller answers `no-lessons` without
 * saying which. Whether a lesson is left is the insert's to say, under the teacher's lock.
 */
async function purchaseOf(d: BookingDeps, teacherId: string, viewer: Account | null, purchaseId: unknown): Promise<PurchaseRow | null> {
  // an id that can't be one (not a uuid) is answered as an unknown one, before any query
  if (!viewer || typeof purchaseId !== "string" || !(d.validId ?? isUuid)(purchaseId)) return null;
  const p = await d.repo.purchase(purchaseId);
  return p && p.teacherId === teacherId && p.studentId === viewer.id && p.state === "active" ? p : null;
}

const live = (b: BookingRow, now: Date) => b.state === "booked" || (b.state === "held" && b.holdUntil !== null && b.holdUntil > now);

/**
 * The page a student sees: the teacher's name, the page, its enabled lessons and packages (with `used` for a
 * once-offer the viewer used and holds no lessons of) and the teacher's zone. Never the teacher's email. Its own teacher gets it too (`own`), even while it is off (`preview`).
 */
export async function publicPage(d: BookingDeps, handle: string, viewer: Account | null, now: Date): Promise<{ ok: true; page: PublicPage } | Refused> {
  const open = await openPage(d, handle, viewer, now, false);
  if ("ok" in open) return open;
  const { page, teacher } = open;
  const all = await d.repo.offersOf(teacher.id);
  const offers = all.filter((o) => o.enabled);
  // the viewer's packages with lessons left: shown as bought, even when the offer is off, changed or gone
  const buys = viewer && !open.own ? await liveBuys(d, teacher.id, viewer.id, now) : [];
  const shown: PublicPage["offers"] = await Promise.all(
    offers.map(async (o) => {
      const buy = o.kind === "package" ? buys.find((b) => b.purchase.offerId === o.id) : undefined;
      return {
        id: o.id, kind: o.kind, name: buy?.purchase.name ?? o.name, description: o.description,
        lengths: buy ? [{ minutes: buy.purchase.minutes, priceCents: buy.purchase.priceCents }] : o.lengths.map((l) => ({ ...l })), lessons: buy?.purchase.lessons ?? o.lessons,
        pay: buy?.purchase.pay ?? o.pay, once: o.once, enabled: o.enabled, sort: o.sort,
        // a package the viewer holds is shown as theirs, to book from; a once-offer used otherwise can't be chosen
        used: !!viewer && o.once && !buy && (await d.repo.usedOnce({ teacherId: teacher.id, studentId: viewer.id, offerId: o.id, now })),
        lessonsLeft: buy?.left ?? null,
        purchaseId: buy?.purchase.id ?? null,
      };
    }),
  );
  for (const b of buys) {
    if (shown.some((o) => o.purchaseId === b.purchase.id)) continue;
    const old = all.find((o) => o.id === b.purchase.offerId);
    const p = b.purchase;
    shown.push({
      id: p.offerId ?? p.id, kind: "package", name: p.name, description: old?.description ?? "", lengths: [{ minutes: p.minutes, priceCents: p.priceCents }], lessons: p.lessons, pay: p.pay,
      once: false, enabled: false, sort: old?.sort ?? Number.MAX_SAFE_INTEGER, used: false, lessonsLeft: b.left, purchaseId: p.id,
    });
  }
  return {
    ok: true,
    page: {
      teacherName: teacher.name,
      page: { handle: page.handle, enabled: page.enabled, audience: page.audience, photoUrl: page.photoUrl, bio: page.bio, styles: page.styles, levels: page.levels, tags: page.tags },
      offers: shown,
      zone: page.availability.zone,
      signedIn: viewer !== null,
      own: open.own,
      preview: open.own && !page.enabled,
    },
  };
}

/** The lessons that are in the way of a new one, from now to the end of the horizon. */
const busy = (d: BookingDeps, page: PageRow, now: Date) => d.repo.busyOf(page.teacherId, new Date(now.getTime() - DAY), new Date(now.getTime() + (page.availability.horizon + 1) * DAY), now);

/** The free starts for an offer in one of its lengths (`minutes`, or its only one), ISO UTC, ascending. A booked time is simply not there: nothing says why. */
export async function slotsOf(d: BookingDeps, handle: string, offerId: string, viewer: Account | null, now: Date, minutesAsked?: number): Promise<{ ok: true; starts: string[] } | Refused> {
  const open = await openPage(d, handle, viewer, now, false);
  if ("ok" in open) return open;
  // a package the viewer holds is timed by what they bought, whatever the offer is now
  const bought = viewer && typeof offerId === "string" && offerId ? await livePurchase(d, open.teacher.id, viewer.id, offerId, now) : null;
  const offer = bought ? null : await offerOf(d, open.teacher.id, offerId, minutesAsked);
  const minutes = bought?.minutes ?? offer?.minutes;
  if (!minutes) return refused("offer");
  const starts = slotsFor(open.page.availability, { minutes, busy: await busy(d, open.page, now), now });
  return { ok: true, starts: starts.map((s) => s.toISOString()) };
}

/** The account a booking is for, and whether this booking made it. */
type Booker = { user: Pick<UserRow, "id" | "name" | "email">; made: boolean; kind: "signed-in" | "existing" | "new" };

async function bookerOf(d: BookingDeps, viewer: Account | null, name: string, email: string, now: Date): Promise<Booker> {
  if (viewer) return { user: viewer, made: false, kind: "signed-in" };
  const had = await d.auth.repo.userByEmail(email);
  if (had) return { user: had, made: false, kind: "existing" };
  const made = await d.auth.repo.createUser({ email, name, role: "student" }, now);
  if (made) return { user: made, made: true, kind: "new" };
  // another request made it a moment ago
  const raced = await d.auth.repo.userByEmail(email);
  if (!raced) throw new Error("the booker's account could not be made");
  return { user: raced, made: false, kind: "existing" };
}

/** The rows a booking wrote for an account it made: those don't keep the account when it is taken back. */
export type OwnRows = { bookingId: string | null; purchaseId: string | null };

/**
 * Deletes an account this booking made, unless another booking or purchase names it (`deleteBookerIfUnused`: a second
 * request for the same new email may have found the account and booked with it meanwhile). Logs, never throws, when the
 * delete fails too.
 */
export async function unmake(d: BookingDeps, id: string, own: OwnRows = { bookingId: null, purchaseId: null }): Promise<void> {
  try {
    await d.repo.deleteBookerIfUnused(id, own, (userId) => d.auth.repo.deleteUser(userId));
  } catch (error) {
    console.error(`[booking] the half-made account ${id} could not be deleted`, error);
  }
}

/**
 * Books a lesson. In order: the page (found, its teacher still a teacher, on), not the signed-in teacher themself
 * (`own-page`), who may book (`log-in`, `students-only`), the offer, the name, email and note when signed out, the start
 * (one of the teacher's free starts on the hours: `slot`), signed out the page's hourly cap (`too-many`), then the
 * booker's account (the signed-in one, or the email's, or a new one: role student, no plan, the terms agreed at `now`),
 * `used` for a once-offer, `too-many` per email when signed out and not Pay here, then `insertBooking` (`slot-taken`).
 * Signed in, with Stripe, the booker's own earlier unpaid holds with this teacher are released first (`releaseOwnHolds`).
 * The start and the cap come before the account, so a request that can't book makes and reads no account. Pay the teacher or free: booked. Pay here:
 * held for `HOLD_MINUTES`, nothing mailed yet. A new account is deleted again when anything after it refuses or throws.
 * `signInToken` only for a new account.
 */
export async function book(
  d: BookingDeps & { stripe?: StripePort | null },
  input: { handle: unknown; offerId: unknown; minutes?: unknown; start: unknown; name?: unknown; email?: unknown; note?: unknown; purchaseId?: unknown },
  viewer: Account | null,
  now: Date,
): Promise<Booked> {
  const open = await openPage(d, input.handle, viewer, now, true);
  if ("ok" in open) return open;
  const { page, teacher } = open;
  // lessons left of a package: signed in as its buyer only; the purchase's copy is used, whatever the offer is now
  let purchase: PurchaseRow | null = null;
  let offer: ChosenOffer | null = null;
  if (input.purchaseId !== undefined && input.purchaseId !== null) {
    purchase = await purchaseOf(d, teacher.id, viewer, input.purchaseId);
    if (!purchase) return refused("no-lessons");
  } else {
    offer = await offerOf(d, teacher.id, input.offerId, input.minutes);
    if (!offer) return refused("offer");
  }
  const minutes = purchase?.minutes ?? offer!.minutes;

  let name = viewer?.name ?? "";
  let email = viewer?.email ?? "";
  if (!viewer) {
    name = cleanName(input.name);
    if (!name) return refused("name");
    email = typeof input.email === "string" ? cleanEmail(input.email) : "";
    if (!isEmail(email)) return refused("email");
  }
  if (input.note !== undefined && input.note !== null && typeof input.note !== "string") return refused("note");
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (note.length > PAGE_LIMITS.note) return refused("note");

  const at = typeof input.start === "string" ? Date.parse(input.start) : NaN;
  // a start on the teacher's hours; whether another lesson is in the way is the insert's to say (`slot-taken`)
  if (!Number.isFinite(at) || !slotsFor(page.availability, { minutes, busy: [], now }).some((s) => s.getTime() === at)) return refused("slot");
  if (!viewer) {
    const recent = await d.repo.bookingsOfTeacher(teacher.id, new Date(now.getTime() - HOUR), new Date(now.getTime() + 400 * DAY));
    if (recent.filter((r) => r.createdAt.getTime() > now.getTime() - HOUR).length >= SIGNED_OUT_PER_TEACHER_HOUR) return refused("too-many");
  }

  // signed in: their own earlier unpaid hold with this teacher (left by the browser's Back from Stripe) goes first, so it
  // neither takes the time nor makes a once-offer `used`. Never signed out: a typed email proves nothing.
  if (viewer && d.stripe) await releaseOwnHolds({ ...d, stripe: d.stripe }, teacher.id, viewer.id, now);
  const booker = await bookerOf(d, viewer, name, email, now);
  // the rows this booking writes, so taking the account back isn't stopped by them
  const own: OwnRows = { bookingId: null, purchaseId: null };
  try {
    const result = await bookFor(d, { page, teacher, offer, purchase, booker, name, email, note, at, signedOut: !viewer, own }, now);
    if (!result.ok && booker.made) await unmake(d, booker.user.id, own);
    return result;
  } catch (error) {
    if (booker.made) await unmake(d, booker.user.id, own);
    throw error;
  }
}

/**
 * The steps after the booker's account: the limits per email, the insert and, for a new account, its terms and sign-in
 * token. A lesson from lessons left (`purchase`) copies the purchase and is booked with no payment. A package offer is
 * bought: the purchase (`active`, or `held` with the lesson while a Pay here payment is open) goes in with its first
 * lesson in one insert.
 */
async function bookFor(
  d: BookingDeps,
  b: { page: PageRow; teacher: UserRow; offer: ChosenOffer | null; purchase: PurchaseRow | null; booker: Booker; name: string; email: string; note: string; at: number; signedOut: boolean; own: OwnRows },
  now: Date,
): Promise<Booked> {
  const { page, teacher, booker } = b;
  const studentId = booker.user.id;
  if (b.purchase) return fromPackage(d, { ...b, purchase: b.purchase }, now);
  const offer = b.offer!;
  // once per student: a single lesson booked, or a package bought, once; checked again inside the insert
  if (offer.once && (await d.repo.usedOnce({ teacherId: teacher.id, studentId, offerId: offer.id, now }))) return refused("used");
  // a free lesson has nothing to pay, whichever way it is paid: booked at once
  const held = offer.pay === "here" && offer.priceCents > 0;
  // the limits per email are for a booking made at once; a held one is limited by the page's hourly cap (in `book`)
  if (b.signedOut && !held) {
    const theirs = await d.repo.bookingsOfStudent(studentId);
    const upcoming = theirs.filter((r) => r.teacherId === teacher.id && live(r, now) && r.endsAt > now).length;
    const today = theirs.filter((r) => r.createdAt.getTime() > now.getTime() - DAY).length;
    if (upcoming >= OPEN_PER_EMAIL || today >= BOOKED_PER_EMAIL_DAY) return refused("too-many");
  }
  const at = b.at;

  if (booker.made) await d.auth.repo.acceptTerms(studentId, termsVersion(d.env.STRIPE_ENABLED === "true"), now);
  const holdUntil = held ? new Date(now.getTime() + HOLD_MINUTES * MINUTE) : null;
  const unpaid = { stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null };
  // the name typed on the form, never the account's: a stranger must not read back an account's name by its email
  const parties = { teacherId: teacher.id, studentId, teacherName: teacher.name, teacherEmail: teacher.email, studentName: b.name, studentEmail: b.email };
  const purchase: PurchaseRow | undefined = offer.kind === "package"
    ? { id: d.newId(), ...parties, offerId: offer.id, name: offer.name, minutes: offer.minutes, lessons: offer.lessons, priceCents: offer.priceCents, pay: offer.pay, state: held ? "held" : "active", holdUntil, createdAt: now, closedAt: null, ...unpaid }
    : undefined;
  const row: BookingRow = {
    id: d.newId(), ...parties,
    offerId: offer.id, purchaseId: purchase?.id ?? null, name: offer.name, minutes: offer.minutes, priceCents: offer.priceCents, pay: offer.pay,
    startsAt: new Date(at), endsAt: new Date(at + offer.minutes * MINUTE), state: held ? "held" : "booked",
    holdUntil, note: b.note, cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: now, ...unpaid,
  };
  const inserted = await d.repo.insertBooking(row, page.availability.gap, now, purchase, { once: offer.once });
  if (inserted === "used") return refused("used");
  if (inserted !== "ok") return refused("slot-taken");
  b.own.bookingId = row.id;
  b.own.purchaseId = purchase?.id ?? null;
  if (held) return { ok: true, state: "held", bookingId: row.id, purchaseId: purchase?.id ?? null, made: booker.made };

  let signInToken: string | null = null;
  if (booker.made) {
    try {
      signInToken = d.auth.token();
      await d.auth.repo.createToken(
        { kind: "booking", tokenHash: hashToken(signInToken), codeHash: null, email: b.email, name: null, role: null, provider: null, providerAccountId: null, next: BOOKINGS_PATH, expiresAt: new Date(now.getTime() + BOOKING_LINK_TTL) },
        now,
      );
    } catch (error) {
      // the account is deleted by the caller: take its lesson off too, so the time is free again
      await d.repo.updateBooking(row.id, { state: "cancelled", cancelledAt: now, cancelledBy: "system" });
      if (purchase) await d.repo.movePurchase(purchase.id, ["active"], { state: "closed", closedAt: now });
      throw error;
    }
  }
  return { ok: true, state: "booked", booking: await viewOf(d, row, now), account: booker.kind, signInToken, pack: await packNote(d, row, true, now) };
}

/** A lesson from a package's lessons left: signed in, the purchase's name and length, booked with no payment, `no-lessons` when none is left at the insert. */
async function fromPackage(
  d: BookingDeps,
  b: { page: PageRow; teacher: UserRow; purchase: PurchaseRow; booker: Booker; name: string; email: string; note: string; at: number },
  now: Date,
): Promise<Booked> {
  const p = b.purchase;
  const row: BookingRow = {
    id: d.newId(), teacherId: b.teacher.id, studentId: b.booker.user.id, teacherName: b.teacher.name, teacherEmail: b.teacher.email, studentName: b.name, studentEmail: b.email,
    offerId: p.offerId, purchaseId: p.id, name: p.name, minutes: p.minutes, priceCents: p.priceCents, pay: p.pay,
    startsAt: new Date(b.at), endsAt: new Date(b.at + p.minutes * MINUTE), state: "booked", holdUntil: null, note: b.note,
    cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: now,
    stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null,
  };
  const r = await d.repo.insertBooking(row, b.page.availability.gap, now);
  if (r !== "ok") return refused(r === "taken" ? "slot-taken" : "no-lessons");
  return { ok: true, state: "booked", booking: await viewOf(d, row, now), account: "signed-in", signInToken: null, pack: await packNote(d, row, false, now) };
}

/** The account's own bookings: upcoming (booked or held, not ended) soonest first, and past or cancelled newest first. A hold that ran out is left out. */
export async function myBookings(d: BookingDeps, account: Account, now: Date): Promise<MyBookings> {
  const rows = (await d.repo.bookingsOfStudent(account.id)).filter((r) => r.state !== "held" || live(r, now));
  const upcoming = rows.filter((r) => r.state !== "cancelled" && r.endsAt > now).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = rows.filter((r) => !upcoming.includes(r)).sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return { upcoming: await viewsOf(d, upcoming, now), past: await viewsOf(d, past, now), packages: await myPackages(d, account, now) };
}

/** Whose sign-in link it is, spending nothing (a mail scanner opening the link must not use it). Null for a used, expired or unknown token. */
export async function peekBookingLink(d: BookingDeps, token: unknown): Promise<{ name: string } | null> {
  if (typeof token !== "string" || !token) return null;
  const row = await d.auth.repo.peekToken(hashToken(token), "booking", d.auth.now());
  const user = row && (await d.auth.repo.userByEmail(row.email));
  return user ? { name: user.name } : null;
}

/** Spends the sign-in link and signs the account in, landing on `/bookings`. Null for a used, expired or unknown token. */
export async function openBookingLink(d: BookingDeps, token: unknown, userAgent: string | null): Promise<SignedIn | null> {
  if (typeof token !== "string" || !token) return null;
  const row = await d.auth.repo.takeToken(hashToken(token), "booking", d.auth.now());
  const user = row && (await d.auth.repo.userByEmail(row.email));
  if (!user) return null;
  return startSession(d.auth, user, BOOKINGS_PATH, userAgent, false);
}
