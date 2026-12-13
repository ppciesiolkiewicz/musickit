import { can, type Account } from "@/features/account/model";
import { safeNext } from "@/features/account/server/auth";
import { baseUrl, json, readJson, requestAccount, resultCookies, sameOrigin } from "@/features/account/server/http";
import type { sendMail as sendMailFn } from "@/features/account/server/mail";
import { ACCOUNT_HEADER } from "@/features/account/serverAccountStore";
import { devOnly } from "@/features/devtools/gate";
import { validZone } from "@/features/reminders/model";
import { ACCOUNT_CHANGED_WORDS, LOGGED_OUT_WORDS } from "@/features/students/model/words";
import { signedIn } from "@/features/userData/server/http";
import { canTakePayment, photoPath } from "../model/page";
import type { BookedAnswer, CheckoutAnswer } from "../model/types";
import { localDate } from "../model/availability";
import { ADMIN_WORDS, AI_WORDS, BOOK_WORDS, CANCEL_WORDS, SETUP_WORDS } from "../model/words";
import { book, myBookings, openBookingLink, openPage, peekBookingLink, publicPage, slotsOf, unmake, type BookError } from "./book";
import { AI_BODY_MAX, AI_TRIES, cardOf, newAiLink, previewByToken, readByToken, saveByToken, savePasted } from "./aiLink";
import { cancelBooking, isUuid, teacherBookings, type CancelError } from "./cancel";
import { confirmPaid, markRefunded, paidList, releaseHold, startLessonCheckout, type StripePort } from "./pay";
import { adminAddress, bookedStudentEmail, bookedTeacherEmail, cancelledEmail } from "./mail";
import { getSetup, orderOffers, removeOffer, saveAvailability, saveOffer, savePage, setPhoto, undoAiChange, type BookingDeps, type SetupResult } from "./setup";

/**
 * The booking routes as functions over explicit deps and a `Request`, so tests call them over memory repos and the
 * `route.ts` files only build the real deps (`./deps.ts`). Every error body is `{ error, code }`; the `error` line is
 * shown to the teacher as it is.
 */

/** Where a teacher's photo is kept. The real one is a private Vercel Blob store (`deps.ts`); tests use a map. */
export interface PhotoStore {
  put(teacherId: string, bytes: Uint8Array): Promise<void>;
  get(teacherId: string): Promise<{ body: ReadableStream<Uint8Array>; type: string } | null>;
}

export interface BookingHttpDeps extends BookingDeps {
  /** Null when the site has no store: the upload answers `photo-off`. */
  photos: PhotoStore | null;
  sendMail: typeof sendMailFn;
  /** Stripe for Pay here; null (or left out) when the site has no Stripe key: a Pay here lesson then answers `pay-here-closed`. */
  stripe?: StripePort | null;
}

/** What the browser sends: a square JPEG of at most 512 px and 300 KB. The server checks the size and the type. */
export const PHOTO_MAX_BYTES = 300 * 1024;

type Code = keyof typeof SETUP_WORDS;
type Cookies = string[];

const fail = (code: Code, status: number, cookies: Cookies = []): Response => json({ error: SETUP_WORDS[code], code }, status, cookies);

const STATUS: Record<string, number> = {
  "not-teacher": 403, handle: 400, "handle-taken": 409, page: 400, offer: 400, "offers-full": 409, "pay-here-closed": 403,
  "cannot-enable": 409, availability: 400, "nothing-to-undo": 409, "not-found": 404, "offer-order": 409,
};

const AUTH: Record<number, { code: string; error: string }> = {
  503: { code: "no-accounts", error: "Accounts aren't open on this site yet." },
  403: { code: "forbidden", error: SETUP_WORDS.forbidden },
  401: { code: "logged-out", error: LOGGED_OUT_WORDS },
  409: { code: "account-changed", error: ACCOUNT_CHANGED_WORDS },
};

/** `signedIn`'s own answers carry no `code` and a raw line: give each a code and a sentence, keeping the status and the cookies. */
function withCode(res: Response): Response {
  const a = AUTH[res.status] ?? { code: "failed", error: SETUP_WORDS.failed };
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("content-type");
  return Response.json(a, { status: res.status, headers });
}

/** The signed-in teacher, or the answer to send. */
async function teacher(req: Request, h: BookingHttpDeps): Promise<{ account: Account; cookies: Cookies } | Response> {
  const me = await signedIn(req, h.auth);
  if (me instanceof Response) return withCode(me);
  if (!can(me.account, "students")) return fail("not-teacher", 403, me.cookies);
  return me;
}

const answer = (r: SetupResult, cookies: Cookies): Response => (r.ok ? json(r.setup, 200, cookies) : fail(r.error, STATUS[r.error] ?? 400, cookies));

function unexpected(what: string, error: unknown, cookies: Cookies): Response {
  console.error(`[booking] ${what} failed`, error);
  return fail("failed", 500, cookies);
}

/** Runs a rule for the signed-in teacher with the JSON body (or none) and answers its result. */
async function run(h: BookingHttpDeps, req: Request, what: string, body: boolean, rule: (account: Account, raw: Record<string, unknown>) => Promise<SetupResult>): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  let raw: Record<string, unknown> = {};
  if (body) {
    const read = await readJson(req);
    if (!read) return fail("bad-request", 400, me.cookies);
    raw = read;
  }
  try {
    return answer(await rule(me.account, raw), me.cookies);
  } catch (error) {
    return unexpected(what, error, me.cookies);
  }
}

/** GET /api/booking/page: the teacher's set-up. */
export async function pageGetRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  try {
    return json(await getSetup(h, me.account, h.auth.now()), 200, me.cookies);
  } catch (error) {
    return unexpected("setup", error, me.cookies);
  }
}

/** PUT /api/booking/page { handle, enabled, audience, bio, styles, levels, tags, zone?, photoUrl?: null } */
export const pagePutRoute = (h: BookingHttpDeps, req: Request) => run(h, req, "page", true, (a, raw) => savePage(h, a, raw));

/** POST /api/booking/offers (`id` null) and PUT /api/booking/offers/<id> */
export const offerRoute = (h: BookingHttpDeps, req: Request, id: string | null) => run(h, req, "offer", true, (a, raw) => saveOffer(h, a, id, raw));

/** PUT /api/booking/offers/order { ids }: every one of the teacher's offer ids, each once, in the new order. */
export const offerOrderRoute = (h: BookingHttpDeps, req: Request) => run(h, req, "order offers", true, (a, raw) => orderOffers(h, a, raw.ids));

/** DELETE /api/booking/offers/<id> */
export const offerDeleteRoute = (h: BookingHttpDeps, req: Request, id: string) => run(h, req, "delete offer", false, (a) => removeOffer(h, a, id));

/** PUT /api/booking/availability: the teacher's own save of the hours. (An AI agent's change comes in by its own route.) */
export const availabilityRoute = (h: BookingHttpDeps, req: Request) => run(h, req, "availability", true, (a, raw) => saveAvailability(h, a, raw, "teacher", h.auth.now()));

/** POST /api/booking/availability/undo */
export const undoRoute = (h: BookingHttpDeps, req: Request) => run(h, req, "undo", false, (a) => undoAiChange(h, a, h.auth.now()));

const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/**
 * POST /api/booking/photo, multipart with a `file`: a JPEG of at most 300 KB, and the device's `zone` (used only when this
 * upload makes the page). The server stores it and sets the page's `photoUrl` to its own path (`photoPath`); no address
 * from the request is ever kept.
 */
export async function photoPostRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  const c = me.cookies;
  if (!h.photos) return fail("photo-off", 503, c);
  try {
    // a whole body far over the limit is refused before it is read
    if (Number(req.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES * 2) return fail("photo-big", 413, c);
    let file: FormDataEntryValue | null = null;
    let zone: FormDataEntryValue | null = null;
    try {
      const form = await req.formData();
      file = form.get("file");
      zone = form.get("zone");
    } catch {
      return fail("photo-type", 400, c);
    }
    if (!(file instanceof File) || file.type !== "image/jpeg") return fail("photo-type", 400, c);
    if (file.size > PHOTO_MAX_BYTES) return fail("photo-big", 413, c);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isJpeg(bytes)) return fail("photo-type", 400, c);
    await h.photos.put(me.account.id, bytes);
    return answer(await setPhoto(h, me.account, photoPath(me.account.id, h.auth.now().getTime()), typeof zone === "string" ? zone : undefined), c);
  } catch (error) {
    return unexpected("photo", error, c);
  }
}

/** GET /api/booking/photo/<teacherId>: the photo of a page that is on, for anyone; of a page that is off, only for its teacher. Anything else is 404. */
export async function photoGetRoute(h: BookingHttpDeps, req: Request, teacherId: string): Promise<Response> {
  const none = new Response(null, { status: 404 });
  // a teacher's id is a uuid: anything else is answered as an unknown one, before any query
  if (!h.photos || typeof teacherId !== "string" || !(h.validId ?? isUuid)(teacherId)) return none;
  try {
    const page = await h.repo.pageOf(teacherId);
    if (!page?.photoUrl) return none;
    if (!page.enabled && (await requestAccount(h.auth, req)).account?.id !== teacherId) return none;
    const photo = await h.photos.get(teacherId);
    if (!photo) return none;
    return new Response(photo.body, { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": page.enabled ? "public, max-age=3600" : "private, no-store" } });
  } catch (error) {
    console.error("[booking] photo read failed", error);
    return new Response(null, { status: 502 });
  }
}

/*
 * The public booking routes: the page and its free times (anyone, signed in or not), booking a lesson (anyone, with a
 * name and email when signed out), the signed-in person's own bookings, and the sign-in link a new account gets. Nothing
 * here answers a teacher's email, another student's name, or whether a time is booked rather than not offered.
 */

type BookCode = keyof typeof BOOK_WORDS;
const bookFail = (code: BookCode, status: number, cookies: Cookies = []): Response => json({ error: BOOK_WORDS[code], code }, status, cookies);

const BOOK_STATUS: Record<BookError | "pay-here-closed" | "checkout-failed", number> = {
  "not-found": 404, off: 409, "log-in": 403, "students-only": 403, "own-page": 403, offer: 404, slot: 409, "slot-taken": 409,
  name: 400, email: 400, note: 400, used: 409, "too-many": 429, "no-lessons": 409, "pay-here-closed": 403, "checkout-failed": 502,
};
const refusedWith = (error: BookError, cookies: Cookies) => bookFail(error, BOOK_STATUS[error], cookies);

function bookUnexpected(what: string, error: unknown, cookies: Cookies): Response {
  console.error(`[booking] ${what} failed`, error);
  return bookFail("failed", 500, cookies);
}

/** Who is asking, if anyone: the page works signed out. A session that is gone reads as signed out, with the cookies cleared. */
const viewerOf = (h: BookingHttpDeps, req: Request) => requestAccount(h.auth, req, h.env);

/** GET /api/book/<handle>: the public page (`PublicPage`). */
export async function publicPageRoute(h: BookingHttpDeps, req: Request, handle: string): Promise<Response> {
  let cookies: Cookies = [];
  try {
    const me = await viewerOf(h, req);
    cookies = me.cookies;
    const r = await publicPage(h, handle, me.account, h.auth.now());
    return r.ok ? json(r.page, 200, cookies) : refusedWith(r.error, cookies);
  } catch (error) {
    return bookUnexpected("public page", error, cookies);
  }
}

/** GET /api/book/<handle>/slots?offer=<id>: { starts }, the free starts as UTC ISO times. */
export async function slotsRoute(h: BookingHttpDeps, req: Request, handle: string): Promise<Response> {
  let cookies: Cookies = [];
  try {
    const me = await viewerOf(h, req);
    cookies = me.cookies;
    const q = new URL(req.url).searchParams;
    const m = q.get("minutes");
    const r = await slotsOf(h, handle, q.get("offer") ?? "", me.account, h.auth.now(), m === null ? undefined : Number(m));
    return r.ok ? json({ starts: r.starts }, 200, cookies) : refusedWith(r.error, cookies);
  } catch (error) {
    return bookUnexpected("slots", error, cookies);
  }
}

/** Sends one email; "failed" (logged, never thrown) when it doesn't go. `what` names it in the log, never the link in it. */
async function mailOne(h: BookingHttpDeps, mail: Parameters<typeof sendMailFn>[0], what: string): Promise<"sent" | "off" | "failed"> {
  try {
    return await h.sendMail(mail, h.env);
  } catch (error) {
    console.error(`[booking] the ${what} email was not sent: ${error instanceof Error ? error.message : String(error)}`);
    return "failed";
  }
}

/**
 * POST /api/book/<handle> { offerId, start, name?, email?, note?, zone?, purchaseId? }: books the lesson and mails the student (in
 * `zone`, the browser's, when it is a real zone, else the teacher's) and the teacher. Answers `BookedAnswer`. A failed
 * email never undoes the booking: it is logged and the answer says `mail: "failed"`. The sign-in token is only ever in
 * the student's email.
 *
 * A Pay here lesson (a price above 0) is held and answers `CheckoutAnswer`, Stripe's page to go to; nothing is mailed
 * until the payment lands (`confirmPaid`). Refused with `pay-here-closed` before anything is written when the page's
 * teacher can't take payment (`canTakePayment`) or the site has no Stripe. When the Checkout session can't be made the
 * hold is cancelled, so the time is free again, an account the booking made is deleted, and the answer is
 * `checkout-failed`.
 */
export async function bookRoute(h: BookingHttpDeps, req: Request, handle: string): Promise<Response> {
  if (!sameOrigin(req)) return bookFail("forbidden", 403);
  let cookies: Cookies = [];
  try {
    const me = await viewerOf(h, req);
    cookies = me.cookies;
    // a tab loaded under an account sends its id: a signed-out or other session must not book in its place
    const named = req.headers.get(ACCOUNT_HEADER);
    if (named !== null && named !== me.account?.id) return withCode(json({}, me.account ? 409 : 401, cookies));
    const body = await readJson(req);
    if (!body) return bookFail("bad-request", 400, cookies);

    const now = h.auth.now();
    // the page's own refusals first (not found, off, who may book), then Pay here, before anything is written
    const open = await openPage(h, handle, me.account, now, true);
    if ("ok" in open) return refusedWith(open.error, cookies);
    const page = open.page;
    const teacher = open.teacher;
    const payOpen = !!h.stripe && canTakePayment(teacher, h.env);
    // a lesson from lessons left pays nothing, so a closed Pay here doesn't stop it
    const fromPackage = body.purchaseId !== undefined && body.purchaseId !== null;
    if (!payOpen && !fromPackage && typeof body.offerId === "string" && (await h.repo.offersOf(page.teacherId)).some((o) => o.id === body.offerId && o.enabled && o.pay === "here" && o.lengths.some((l) => l.priceCents > 0))) {
      return bookFail("pay-here-closed", 403, cookies);
    }
    const r = await book(h, { handle, offerId: body.offerId, minutes: body.minutes, start: body.start, name: body.name, email: body.email, note: body.note, purchaseId: body.purchaseId }, me.account, now);
    if (!r.ok) return refusedWith(r.error, cookies);
    const teacherZone = page.availability.zone;
    const base = baseUrl(req, h.env);
    const zone = validZone(body.zone) ? body.zone : teacherZone;
    if (r.state === "held") {
      let checkout: { url: string } | { error: "gone" } = { error: "gone" };
      if (payOpen && h.stripe) {
        try {
          checkout = await startLessonCheckout({ ...h, stripe: h.stripe }, { bookingId: r.bookingId, purchaseId: r.purchaseId, zone, newAccount: r.made }, base, now);
        } catch (error) {
          console.error("[booking] the Checkout session could not be made", error);
        }
      }
      if ("url" in checkout) return json({ checkout: checkout.url } satisfies CheckoutAnswer, 200, cookies);
      // no Checkout (Stripe failed, or the offer became Pay here for a teacher who can't take payment): free the time
      // again, and take back an account this booking made
      const row = await h.repo.booking(r.bookingId);
      await h.repo.cancelIfLive(r.bookingId, { state: "cancelled", cancelledAt: now, cancelledBy: "system" });
      if (r.purchaseId) await h.repo.movePurchase(r.purchaseId, ["held"], { state: "closed", closedAt: now, holdUntil: null }, true);
      if (r.made && row?.studentId) await unmake(h, row.studentId, { bookingId: r.bookingId, purchaseId: r.purchaseId });
      return payOpen ? bookFail("checkout-failed", 502, cookies) : bookFail("pay-here-closed", 403, cookies);
    }

    const link = r.signInToken ? `${base}/bookings/open?token=${encodeURIComponent(r.signInToken)}` : `${base}/login?next=/bookings`;
    const mail = await mailOne(h, bookedStudentEmail(r.booking, r.booking.studentEmail, zone, link, h.env, r.signInToken !== null, r.pack), "student's booked");
    // in development with no mail the link goes to the console, as the log-in link does; never in production
    if (mail !== "sent" && devOnly({ NODE_ENV: h.env.NODE_ENV })) console.log(`[booking] development, the bookings link for ${r.booking.studentEmail}: ${link}`);
    await mailOne(h, bookedTeacherEmail(r.booking, teacher.email, teacherZone, `${base}/booking`, h.env, r.pack), "teacher's booked");
    const answer: BookedAnswer = { booking: r.booking, account: r.account === "signed-in" ? "signed-in" : "email", mail, package: r.pack };
    return json(answer, 200, cookies);
  } catch (error) {
    return bookUnexpected("book", error, cookies);
  }
}

/** GET /api/booking/mine: the signed-in person's own bookings (`MyBookings`). */
export async function mineRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await signedIn(req, h.auth);
  if (me instanceof Response) return withCode(me);
  try {
    return json(await myBookings(h, me.account, h.auth.now()), 200, me.cookies);
  } catch (error) {
    return bookUnexpected("my bookings", error, me.cookies);
  }
}

/** GET /api/booking/open?token=: whose sign-in link it is, spending nothing (a mail scanner's GET must not use it). */
export async function linkPeekRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  try {
    const who = await peekBookingLink(h, new URL(req.url).searchParams.get("token"));
    return who ? json(who) : bookFail("gone", 410);
  } catch (error) {
    return bookUnexpected("booking link peek", error, []);
  }
}

/** POST /api/booking/open { token }: spends the link and signs the account in. Answers { next: "/bookings" } with the session cookies, or 410 `gone`. */
export async function linkOpenRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  if (!sameOrigin(req)) return bookFail("forbidden", 403);
  const body = await readJson(req);
  if (!body) return bookFail("bad-request", 400);
  try {
    const result = await openBookingLink(h, body.token, req.headers.get("user-agent"));
    if (!result) return bookFail("gone", 410);
    return json({ next: safeNext(result.next) ?? "/bookings" }, 200, resultCookies(result, h.env));
  } catch (error) {
    return bookUnexpected("booking link", error, []);
  }
}

/*
 * The teacher's list of bookings and cancelling, by the teacher or the student of a booking.
 */

type CancelCode = keyof typeof CANCEL_WORDS;
const cancelFail = (code: CancelCode, status: number, cookies: Cookies = []): Response => json({ error: CANCEL_WORDS[code], code }, status, cookies);
const CANCEL_STATUS: Record<CancelError, number> = { "not-found": 404, cancelled: 409, started: 409 };

/** GET /api/booking/bookings: the teacher's bookings, `{ upcoming, past, cancelled }`. */
export async function teacherBookingsRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  try {
    return json(await teacherBookings(h, me.account, h.auth.now()), 200, me.cookies);
  } catch (error) {
    return unexpected("bookings", error, me.cookies);
  }
}

/**
 * POST /api/booking/bookings/<id>/cancel { line?, zone? }: cancels the booking for its teacher or student (anyone else
 * is 404 `not-found`), then mails the student (in `zone`, the browser's, when it is a real zone, else the teacher's), the
 * teacher and the admin address, paid or not. Answers `{ booking, refundOwed, mail }`; `mail` is `failed` if any email
 * failed, `off` if the site sends none. A failed email never undoes the cancel: it is logged.
 */
export async function cancelRoute(h: BookingHttpDeps, req: Request, id: string): Promise<Response> {
  const me = await signedIn(req, h.auth);
  if (me instanceof Response) return withCode(me);
  const c = me.cookies;
  const body = await readJson(req);
  if (!body) return cancelFail("bad-request", 400, c);
  try {
    const r = await cancelBooking(h, me.account, id, body.line, h.auth.now());
    if (!r.ok) return cancelFail(r.error, CANCEL_STATUS[r.error], c);
    const row = await h.repo.booking(r.booking.id);
    const page = row?.teacherId ? await h.repo.pageOf(row.teacherId) : null;
    const teacherZone = page?.availability.zone ?? "UTC";
    const studentZone = validZone(body.zone) ? body.zone : teacherZone;
    const base = baseUrl(req, h.env);
    const opts = { line: row?.cancelLine ?? "", base };
    const b = r.booking;
    const outcomes = [
      await mailOne(h, cancelledEmail(b, "student", b.studentEmail, studentZone, h.env, opts), "student's cancelled"),
      await mailOne(h, cancelledEmail(b, "teacher", row?.teacherEmail ?? "", teacherZone, h.env, opts), "teacher's cancelled"),
      await mailOne(h, cancelledEmail(b, "admin", adminAddress(h.env), teacherZone, h.env, opts), "admin's cancelled"),
    ];
    const mail = outcomes.includes("failed") ? "failed" : outcomes.every((o) => o === "off") ? "off" : "sent";
    return json({ booking: b, refundOwed: r.refundOwed, mail }, 200, c);
  } catch (error) {
    console.error("[booking] cancel failed", error);
    return cancelFail("failed", 500, c);
  }
}

/*
 * Pay here: back from Stripe's Checkout, leaving it unpaid, Stripe's webhook events for a lesson, and the admin list of
 * payments. Every fact about money is read from Stripe by the session id (`confirmPaid`, `releaseHold`); nothing the
 * browser sends is trusted about it.
 */

/** The deps `confirmPaid` needs, or null when the site has no Stripe. */
const payDeps = (h: BookingHttpDeps, base: string) => (h.stripe ? { ...h, stripe: h.stripe, base } : null);

/**
 * GET /api/booking/checkout/done?session_id=: Stripe's success_url. Confirms the payment (`confirmPaid`, as the webhook
 * does, so the page doesn't wait for it) and answers only with a redirect to the teacher's page: `?booked=<id>`, `?unpaid=1`
 * or `?late=1` (paid for a lesson that can't be booked: refund owed). An unknown session, no Stripe or a failure goes to
 * `/bookings`. It never answers anything about a booking in its body.
 */
export async function checkoutDoneRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const base = baseUrl(req, h.env);
  const to = (path: string) => Response.redirect(`${base}${path}`, 303);
  const d = payDeps(h, base);
  if (!d) return to("/bookings");
  try {
    const r = await confirmPaid(d, new URL(req.url).searchParams.get("session_id") ?? "", h.auth.now());
    const row = r.booking ? await h.repo.booking(r.booking.id) : null;
    const page = row?.teacherId ? await h.repo.pageOf(row.teacherId) : null;
    if (!row || !page) return to("/bookings");
    const path = `/book/${encodeURIComponent(page.handle)}`;
    if (r.result === "unpaid") return to(`${path}?unpaid=1`);
    if (row.state === "booked") return to(`${path}?booked=${encodeURIComponent(row.id)}`);
    if (r.result === "late-refund") return to(`${path}?late=1`);
    return to(path);
  } catch (error) {
    console.error("[booking] checkout done failed", error);
    return to("/bookings");
  }
}

/**
 * POST /api/booking/checkout/left { bookingId }: the page the student comes back to from Stripe without paying
 * (`/book/<handle>?left=<id>`). Releases the hold through `releaseHold`, which asks Stripe first: a paid session is not
 * released, an open one is ended so it can't be paid later. Answers `{ free }`: whether the time is free again.
 */
export async function checkoutLeftRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  if (!sameOrigin(req)) return bookFail("forbidden", 403);
  const body = await readJson(req);
  if (!body) return bookFail("bad-request", 400);
  const id = body.bookingId;
  try {
    if (typeof id !== "string" || !(h.validId ?? isUuid)(id) || !h.stripe) return json({ free: false });
    const row = await h.repo.booking(id);
    if (row?.state === "held" && row.stripeSessionId) await releaseHold({ ...h, stripe: h.stripe }, row.stripeSessionId, h.auth.now());
    const after = await h.repo.booking(id);
    return json({ free: after?.state === "cancelled" });
  } catch (error) {
    return bookUnexpected("checkout left", error, []);
  }
}

/** The Checkout events a lesson's session sends: the webhook route hands these to `bookingStripeEvent`. */
export const BOOKING_EVENTS: ReadonlySet<string> = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"]);

/**
 * Which way the webhook sends a verified event: the session id when it is a lesson's (one of `BOOKING_EVENTS` and the
 * session's `metadata.kind` is "booking"), for `bookingStripeEvent`; null for everything else, which goes to the
 * subscription branches (a plan's `checkout.session.completed` has no `metadata.kind`). Pure, so the choice is tested
 * without a signature.
 */
export function bookingSessionOf(event: { type: string; data: { object: unknown } }): string | null {
  if (!BOOKING_EVENTS.has(event.type)) return null;
  const s = event.data.object as { id?: unknown; metadata?: Record<string, string> | null } | null;
  return s?.metadata?.kind === "booking" && typeof s.id === "string" ? s.id : null;
}

/**
 * A Stripe webhook event for a lesson (`metadata.kind` is "booking"), after the route checked Stripe's signature:
 * `checkout.session.completed` and `checkout.session.async_payment_succeeded` confirm (`confirmPaid`), and
 * `checkout.session.expired` and `checkout.session.async_payment_failed` free the time (`releaseHold`). Only the session id is taken from the event; the rest is
 * read from Stripe. A failure is logged and answers 500, so Stripe sends it again: both rules are safe to repeat.
 */
export async function bookingStripeEvent(h: BookingHttpDeps, req: Request, type: string, sessionId: string): Promise<Response> {
  const d = payDeps(h, baseUrl(req, h.env));
  if (!d) return json({ error: "Not set up." }, 503);
  try {
    if (type === "checkout.session.expired" || type === "checkout.session.async_payment_failed") await releaseHold(d, sessionId, h.auth.now());
    else await confirmPaid(d, sessionId, h.auth.now());
    return json({ ok: true });
  } catch (error) {
    console.error("[stripe webhook] booking", type, error);
    return json({ error: "Failed." }, 500);
  }
}

type AdminCode = keyof typeof ADMIN_WORDS.errors;
const adminFail = (code: AdminCode, status: number): Response => json({ error: ADMIN_WORDS.errors[code], code }, status);

/** GET /api/admin/bookings (behind the admin gate): `{ paid }`, every paid booking and purchase, refund owed first. */
export async function adminPaidRoute(h: BookingHttpDeps): Promise<Response> {
  try {
    return json({ paid: await paidList(h) });
  } catch (error) {
    console.error("[booking] admin paid list failed", error);
    return adminFail("failed", 500);
  }
}

/**
 * POST /api/admin/bookings/<id>/refunded { kind: "booking" | "purchase" } (behind the admin gate, same-origin): records
 * that the admin refunded it by hand. `admin` is the signed-in account; `markRefunded` checks its admin permission. 404
 * `not-found` for anything it refuses.
 */
export async function adminRefundedRoute(h: BookingHttpDeps, req: Request, admin: Account | null, id: string): Promise<Response> {
  if (!sameOrigin(req)) return adminFail("bad-request", 403);
  const body = await readJson(req);
  const kind = body?.kind;
  if (kind !== "booking" && kind !== "purchase") return adminFail("bad-request", 400);
  if (!admin || !(h.validId ?? isUuid)(id)) return adminFail("not-found", 404);
  try {
    return (await markRefunded(h, admin, id, kind, h.auth.now())) ? json({ ok: true }) : adminFail("not-found", 404);
  } catch (error) {
    console.error("[booking] mark refunded failed", error);
    return adminFail("failed", 500);
  }
}

/*
 * Availability in words. The teacher's two routes (a new link, a pasted result) are ordinary signed-in writes. The
 * agent's link (`/api/booking/ai/<token>`) is the one route that changes a user's data with no session and no same-origin
 * check: the token is all it takes, so it reads no cookie, sets none, sends no CORS header, answers nothing but that
 * teacher's hours, and never logs or echoes the token or the body.
 */

/** POST /api/booking/availability/link { zone? }: a new link for the teacher's AI agent, ending their earlier ones. Answers `AiLinkAnswer`. */
export async function aiLinkRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  const body = (await readJson(req)) ?? {};
  try {
    const now = h.auth.now();
    const zone = validZone(body.zone) ? body.zone : undefined;
    const { token, expiresAt } = await newAiLink(h, me.account, now, zone);
    const setup = await getSetup(h, me.account, now);
    const card = await cardOf(h, me.account.id, setup.availability, now, "now");
    const res = json({ token, expiresAt: expiresAt.toISOString(), today: localDate(now, setup.availability.zone), card, setup }, 200, me.cookies);
    res.headers.set("cache-control", "no-store");
    return res;
  } catch (error) {
    return unexpected("ai link", error, me.cookies);
  }
}

/** POST /api/booking/availability/paste { text }: what the teacher's agent printed. Answers the set-up, or 400 `bad-change` with the reason. */
export async function pasteRoute(h: BookingHttpDeps, req: Request): Promise<Response> {
  const me = await teacher(req, h);
  if (me instanceof Response) return me;
  const body = await readJson(req);
  if (!body) return fail("bad-request", 400, me.cookies);
  try {
    const now = h.auth.now();
    const r = await savePasted(h, me.account, typeof body.text === "string" ? body.text : "", now);
    if (!r.ok) return json({ error: AI_WORDS.pasteRefused(r.reason), code: "bad-change" }, 400, me.cookies);
    return json(await getSetup(h, me.account, now), 200, me.cookies);
  } catch (error) {
    return unexpected("paste", error, me.cookies);
  }
}

/** The agent's answers: small JSON with a `message`, never cached, never sending a referrer, no cookie and no CORS header. */
function aiAnswer(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" },
  });
}

const aiGone = () => aiAnswer({ message: AI_WORDS.gone, code: "gone" }, 410);

/** GET /api/booking/ai/<token>: the teacher's hours, today in their zone, the calendar ahead and the change format. Changes nothing. */
export async function aiGetRoute(h: BookingHttpDeps, _req: Request, token: string): Promise<Response> {
  try {
    const r = await readByToken(h, token, h.auth.now());
    if (!r) return aiGone();
    return aiAnswer({ message: AI_WORDS.read, today: r.today, zone: r.availability.zone, card: r.card, offers: r.offers, canTakePayment: r.canTakePayment, availability: r.availability, calendar: r.calendar, format: r.format }, 200);
  } catch (error) {
    console.error("[booking] ai link read failed", error instanceof Error ? error.message : "unknown");
    return aiAnswer({ message: AI_WORDS.failed, code: "failed" }, 500);
  }
}

/** The body as text, read no further than `max` characters' worth of bytes: null when it is longer. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max * 4) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    // a character is at most 4 bytes of UTF-8; the exact count is checked on the text
    if (size > max * 4) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  return text.length > max ? null : text;
}

const AI_STATUS = { gone: 410, "bad-change": 400, "too-many-tries": 410 } as const;

/**
 * POST /api/booking/ai/<token>: the agent's change, `{ "changes": [...] }` as `application/json`, or as `text/plain`
 * holding the JSON. Over `AI_BODY_MAX` is 413 and any other type 415, before the token is looked at.
 */
export async function aiPostRoute(h: BookingHttpDeps, req: Request, token: string): Promise<Response> {
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json" && type !== "text/plain") return aiAnswer({ message: AI_WORDS.notJson, code: "not-json" }, 415);
  const text = await readCapped(req, AI_BODY_MAX);
  if (text === null) return aiAnswer({ message: AI_WORDS.tooBig(AI_BODY_MAX), code: "too-big" }, 413);
  try {
    if (new URL(req.url).searchParams.get("preview") === "1") {
      const p = await previewByToken(h, token, text, h.auth.now());
      if (p.ok) return aiAnswer({ message: AI_WORDS.preview(p.changed), changed: p.changed, card: p.card }, 200);
      if (p.code === "gone") return aiGone();
      return aiAnswer({ message: AI_WORDS.previewBad(p.reason), code: p.code }, 400);
    }
    const r = await saveByToken(h, token, text, h.auth.now());
    if (r.ok) return aiAnswer({ message: AI_WORDS.saved(r.changed, r.outside), changed: r.changed, outside: r.outside, card: r.card }, 200);
    if (r.code === "gone") return aiGone();
    // spent, then the change no longer fitted: a dead link, with why and what to do
    if (r.code === "spent") return aiAnswer({ message: AI_WORDS.spent(r.reason), code: "gone" }, 410);
    if (r.code === "too-many-tries") return aiAnswer({ message: AI_WORDS.tooManyTries(r.reason, AI_TRIES), code: r.code }, AI_STATUS[r.code]);
    return aiAnswer({ message: AI_WORDS.badChange(r.reason, r.left ?? 0), code: r.code }, AI_STATUS[r.code]);
  } catch (error) {
    console.error("[booking] ai link save failed", error instanceof Error ? error.message : "unknown");
    return aiAnswer({ message: AI_WORDS.failed, code: "failed" }, 500);
  }
}
