import { accountHeaders, isAccountChanged } from "@/features/userData/client/accountHeader";
import { CLIENT_WORDS, type Failure } from "@/features/students/client";
import type { Availability } from "./model/availability";
import type { AiLinkAnswer, AdminPaid, BookedAnswer, BookingView, CancelledAnswer, HeldPackage, MyBookings, MyPackage, PackNote, TeacherBookings, Offer, PageSettings, PublicPage, TeacherSetup } from "./model/types";

/**
 * The page's typed calls to the booking routes (`server/http.ts`). None throws: each answers `{ ok: true, …setup }` or
 * `{ ok: false, code, error }`, as the students client does: `code` is the route's own (`handle-taken`,
 * `cannot-enable`…) or the page's (`offline`, `failed`, `logged-out`, `account-changed`), and `error` is the line to show.
 * 20 s timeout; every call sends the page's account.
 */

export { CLIENT_WORDS };
export type { Failure };
export type SetupAnswer = ({ ok: true } & TeacherSetup) | Failure;

const TIMEOUT_MS = 20_000;

const failure = (code: string, error?: unknown): Failure => ({ ok: false, code, error: typeof error === "string" && error ? error : CLIENT_WORDS[code] ?? CLIENT_WORDS.failed });

/** The shape the page relies on; anything else is a `failed`. */
function isSetup(b: unknown): b is TeacherSetup {
  const x = b as TeacherSetup | null;
  if (!x || typeof x !== "object") return false;
  const av = x.availability as Availability | undefined;
  return (
    (x.page === null || (!!x.page && typeof x.page === "object" && typeof x.page.handle === "string")) &&
    Array.isArray(x.offers) && x.offers.every((o) => !!o && typeof o.id === "string" && typeof o.name === "string") &&
    !!av && typeof av.zone === "string" && !!av.weekly && typeof av.weekly === "object" && Array.isArray(av.extra) && Array.isArray(av.off) &&
    typeof x.canTakePayment === "boolean" && typeof x.outside === "number" &&
    (x.aiChange === null || (!!x.aiChange && typeof x.aiChange.line === "string" && typeof x.aiChange.at === "string"))
  );
}

async function call(url: string, method: string, body: unknown, fetcher: typeof fetch): Promise<SetupAnswer> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    // a form's content type, with its boundary, is the browser's to set
    res = await fetcher(url, { method, headers: accountHeaders(body === undefined || form ? {} : { "content-type": "application/json" }), body: body === undefined ? undefined : form ? body : JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    return failure(name === "TimeoutError" || name === "AbortError" ? "failed" : "offline");
  }
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = (await res.json()) as Record<string, unknown> | null;
  } catch {
    parsed = null;
  }
  if (isAccountChanged(res.status, parsed) || (res.status === 409 && parsed?.code === "account-changed")) return failure("account-changed");
  if (res.status === 401) return failure("logged-out");
  if (!res.ok) return failure(typeof parsed?.code === "string" ? parsed.code : "failed", parsed?.error);
  return isSetup(parsed) ? { ok: true, ...parsed } : failure("failed");
}

/** `GET /api/booking/page`: the teacher's page, offers and hours. A first visit has `page: null`. */
export const fetchSetup = (fetcher: typeof fetch = fetch) => call("/api/booking/page", "GET", undefined, fetcher);

/** `PUT /api/booking/page`: `zone` is the device's time zone, used for the hours on the first save. `photoUrl` may only be null (clear); the photo route sets it. */
export const putPage = (page: PageSettings & { zone?: string }, fetcher: typeof fetch = fetch) => call("/api/booking/page", "PUT", page, fetcher);

export type OfferInput = Omit<Offer, "id" | "sort">;

export const postOffer = (offer: OfferInput, fetcher: typeof fetch = fetch) => call("/api/booking/offers", "POST", offer, fetcher);
export const putOffer = (id: string, offer: OfferInput, fetcher: typeof fetch = fetch) => call(`/api/booking/offers/${encodeURIComponent(id)}`, "PUT", offer, fetcher);
export const deleteOffer = (id: string, fetcher: typeof fetch = fetch) => call(`/api/booking/offers/${encodeURIComponent(id)}`, "DELETE", undefined, fetcher);

/** `PUT /api/booking/availability`: the teacher's own hours. */
export const putAvailability = (availability: Availability, fetcher: typeof fetch = fetch) => call("/api/booking/availability", "PUT", availability, fetcher);

/** `POST /api/booking/availability/undo`: puts back the hours from before the last AI change. */
export const postUndo = (fetcher: typeof fetch = fetch) => call("/api/booking/availability/undo", "POST", undefined, fetcher);

/** `POST /api/booking/availability/paste`: what the teacher's AI agent printed. A refused one is `bad-change` with the reason. */
export const postPaste = (text: string, fetcher: typeof fetch = fetch) => call("/api/booking/availability/paste", "POST", { text }, fetcher);

export type AiLinkResult = ({ ok: true } & AiLinkAnswer) | Failure;

/** `POST /api/booking/availability/link`: a new link for the teacher's AI agent. `zone` is the device's, for the page a first link makes. */
export async function postAiLink(zone: string | null, fetcher: typeof fetch = fetch): Promise<AiLinkResult> {
  const r = await send("/api/booking/availability/link", "POST", zone ? { zone } : {}, fetcher);
  if ("ok" in r) return r;
  const b = r.body as Partial<AiLinkAnswer>;
  const ok = typeof b.token === "string" && /^[A-Za-z0-9_-]+$/.test(b.token) && typeof b.expiresAt === "string" && !Number.isNaN(Date.parse(b.expiresAt)) && typeof b.today === "string" && isSetup(b.setup);
  return ok ? { ok: true, token: b.token!, expiresAt: b.expiresAt!, today: b.today!, card: typeof b.card === "string" ? b.card : "", setup: b.setup! } : failure("failed");
}

/** `PUT /api/booking/offers/order`: every offer id, each once, in the new order. */
export const putOfferOrder = (ids: string[], fetcher: typeof fetch = fetch) => call("/api/booking/offers/order", "PUT", { ids }, fetcher);

/** `POST /api/booking/photo`: a square JPEG of at most 512 px and 300 KB, made in the browser. `zone` is the device's, for the hours when the upload makes the page. */
export function postPhoto(file: Blob, zone: string, fetcher: typeof fetch = fetch): Promise<SetupAnswer> {
  const form = new FormData();
  form.set("file", file, "photo.jpg");
  form.set("zone", zone);
  return call("/api/booking/photo", "POST", form, fetcher);
}

/* ---- the student's side: the public page, its times, booking, My bookings and the sign-in link ---- */

/** Sends one request and reads its JSON body: a failure already worded, or the body of a 2xx answer. */
async function send(url: string, method: string, body: unknown, fetcher: typeof fetch): Promise<Failure | { body: Record<string, unknown> }> {
  let res: Response;
  try {
    res = await fetcher(url, { method, headers: accountHeaders(body === undefined ? {} : { "content-type": "application/json" }), body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    return failure(name === "TimeoutError" || name === "AbortError" ? "failed" : "offline");
  }
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = (await res.json()) as Record<string, unknown> | null;
  } catch {
    parsed = null;
  }
  if (isAccountChanged(res.status, parsed) || (res.status === 409 && parsed?.code === "account-changed")) return failure("account-changed");
  if (!res.ok) return failure(typeof parsed?.code === "string" ? parsed.code : res.status === 401 ? "logged-out" : "failed", parsed?.error);
  return parsed && typeof parsed === "object" ? { body: parsed } : failure("failed");
}

const isView = (b: unknown): b is BookingView => {
  const x = b as BookingView | null;
  return !!x && typeof x.id === "string" && typeof x.start === "string" && typeof x.end === "string" && typeof x.offerName === "string" && typeof x.teacherName === "string" && typeof x.state === "string";
};

function isPublicPage(b: unknown): b is PublicPage {
  const x = b as PublicPage | null;
  return (
    !!x && typeof x.teacherName === "string" && typeof x.zone === "string" && typeof x.signedIn === "boolean" && typeof x.own === "boolean" && typeof x.preview === "boolean" &&
    !!x.page && typeof x.page.handle === "string" &&
    Array.isArray(x.offers) && x.offers.every((o) => !!o && typeof o.id === "string" && typeof o.name === "string" && Array.isArray(o.lengths) && o.lengths.length > 0 && o.lengths.every((l) => typeof l?.minutes === "number" && typeof l?.priceCents === "number") && typeof o.used === "boolean")
  );
}

const path = (handle: string) => `/api/book/${encodeURIComponent(handle)}`;

/**
 * `GET /api/book/<handle>`: the teacher's public page (`own` for its teacher, `preview` while it is off). Codes the page
 * draws a state for: `not-found`, `off`, `log-in`, `students-only`.
 */
export async function fetchPublicPage(handle: string, fetcher: typeof fetch = fetch): Promise<({ ok: true } & PublicPage) | Failure> {
  const r = await send(path(handle), "GET", undefined, fetcher);
  if ("ok" in r) return r;
  return isPublicPage(r.body) ? { ok: true, ...r.body } : failure("failed");
}

/** `GET /api/book/<handle>/slots?offer=<id>&minutes=<length>`: the free starts of the offer in that length (its only one when left out), UTC ISO times, ascending. */
export async function fetchSlots(handle: string, offerId: string, minutes: number | null = null, fetcher: typeof fetch = fetch): Promise<{ ok: true; starts: string[] } | Failure> {
  const r = await send(`${path(handle)}/slots?offer=${encodeURIComponent(offerId)}${minutes === null ? "" : `&minutes=${minutes}`}`, "GET", undefined, fetcher);
  if ("ok" in r) return r;
  const starts = r.body.starts;
  return Array.isArray(starts) && starts.every((s) => typeof s === "string") ? { ok: true, starts } : failure("failed");
}

/**
 * What the booking form sends. `name` and `email` only when signed out; `zone` is the device's, for the time in the
 * student's email. `purchaseId`: book from that package's lessons left (signed in as its buyer), with no payment.
 */
export type BookingInput = { offerId: string; minutes?: number; start: string; name?: string; email?: string; note?: string; zone?: string; purchaseId?: string };

const isPackNote = (x: unknown): x is PackNote => !!x && typeof (x as PackNote).left === "number" && typeof (x as PackNote).bought === "boolean";
const isHeldPackage = (x: unknown): x is HeldPackage => {
  const p = x as HeldPackage | null;
  return !!p && typeof p.studentName === "string" && typeof p.studentEmail === "string" && typeof p.name === "string" && typeof p.left === "number" && typeof p.of === "number";
};
const isMyPackage = (x: unknown): x is MyPackage => {
  const p = x as MyPackage | null;
  return !!p && typeof p.teacherName === "string" && (p.handle === null || typeof p.handle === "string") && typeof p.name === "string" && typeof p.left === "number" && typeof p.of === "number";
};

/** Stripe's hosted Checkout: only an https address is followed. */
const isCheckout = (url: unknown): url is string => {
  if (typeof url !== "string") return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * `POST /api/book/<handle>`: books the lesson. `slot-taken` means someone else booked the time meanwhile: show the times
 * again. `mail: "failed"` means the lesson is booked but the email did not go. A Pay here lesson answers `checkout`,
 * Stripe's payment page to go to; `checkout-failed` means it couldn't be made and the time is free again.
 */
export async function postBooking(handle: string, input: BookingInput, fetcher: typeof fetch = fetch): Promise<({ ok: true } & BookedAnswer) | { ok: true; checkout: string } | Failure> {
  const r = await send(path(handle), "POST", input, fetcher);
  if ("ok" in r) return r;
  if ("checkout" in r.body) return isCheckout(r.body.checkout) ? { ok: true, checkout: r.body.checkout } : failure("failed");
  const { booking, account, mail } = r.body;
  const pack = r.body.package ?? null;
  if (!isView(booking) || (account !== "signed-in" && account !== "email") || (mail !== "sent" && mail !== "off" && mail !== "failed") || (pack !== null && !isPackNote(pack))) return failure("failed");
  return { ok: true, booking, account, mail, package: pack };
}

/** `GET /api/booking/mine`: the signed-in person's own bookings. */
export async function fetchMyBookings(fetcher: typeof fetch = fetch): Promise<({ ok: true } & MyBookings) | Failure> {
  const r = await send("/api/booking/mine", "GET", undefined, fetcher);
  if ("ok" in r) return r;
  const { upcoming, past } = r.body;
  const packages = r.body.packages ?? [];
  return Array.isArray(upcoming) && Array.isArray(past) && upcoming.every(isView) && past.every(isView) && Array.isArray(packages) && packages.every(isMyPackage) ? { ok: true, upcoming, past, packages } : failure("failed");
}

/** `GET /api/booking/open?token=`: whose account the mailed link opens. Spends nothing; a used or old link is `gone` (410). */
export async function fetchBookingLink(token: string, fetcher: typeof fetch = fetch): Promise<{ ok: true; name: string } | Failure> {
  const r = await send(`/api/booking/open?token=${encodeURIComponent(token)}`, "GET", undefined, fetcher);
  if ("ok" in r) return r;
  const name = r.body.name;
  return typeof name === "string" && name ? { ok: true, name } : failure("failed");
}

/** `POST /api/booking/open { token }`: spends the link and logs in (cookies); answers where to go next, `/bookings`. */
export async function postBookingLink(token: string, fetcher: typeof fetch = fetch): Promise<{ ok: true; next: string } | Failure> {
  const r = await send("/api/booking/open", "POST", { token }, fetcher);
  if ("ok" in r) return r;
  const next = r.body.next;
  return { ok: true, next: typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/bookings" };
}

/** `GET /api/booking/bookings`: the teacher's bookings. */
export async function fetchTeacherBookings(fetcher: typeof fetch = fetch): Promise<({ ok: true } & TeacherBookings) | Failure> {
  const r = await send("/api/booking/bookings", "GET", undefined, fetcher);
  if ("ok" in r) return r;
  const { upcoming, past, cancelled } = r.body;
  const packages = r.body.packages ?? [];
  if (!Array.isArray(packages) || !packages.every(isHeldPackage)) return failure("failed");
  return [upcoming, past, cancelled].every((l) => Array.isArray(l) && l.every(isView)) ? { ok: true, upcoming: upcoming as BookingView[], past: past as BookingView[], cancelled: cancelled as BookingView[], packages } : failure("failed");
}

/**
 * `POST /api/booking/bookings/<id>/cancel`: cancels the booking, for its teacher or student. `line` is the optional line
 * the other person reads in their email; `zone` is the device's, for the time in the student's email. Codes: `not-found`,
 * `cancelled`, `started`. `mail: "failed"` means the lesson is cancelled but an email did not go.
 */
export async function postCancel(id: string, line: string, zone: string, fetcher: typeof fetch = fetch): Promise<({ ok: true } & CancelledAnswer) | Failure> {
  const r = await send(`/api/booking/bookings/${encodeURIComponent(id)}/cancel`, "POST", { line, zone }, fetcher);
  if ("ok" in r) return r;
  const { booking, refundOwed, mail } = r.body;
  if (!isView(booking) || typeof refundOwed !== "boolean" || (mail !== "sent" && mail !== "off" && mail !== "failed")) return failure("failed");
  return { ok: true, booking, refundOwed, mail };
}

/** `POST /api/booking/checkout/left { bookingId }`: the student came back from Stripe without paying. `free`: the held time is free again. */
export async function postCheckoutLeft(bookingId: string, fetcher: typeof fetch = fetch): Promise<{ ok: true; free: boolean } | Failure> {
  const r = await send("/api/booking/checkout/left", "POST", { bookingId }, fetcher);
  if ("ok" in r) return r;
  return { ok: true, free: r.body.free === true };
}

const isPaid = (x: unknown): x is AdminPaid => {
  const p = x as AdminPaid | null;
  return !!p && (p.kind === "booking" || p.kind === "purchase") && typeof p.id === "string" && typeof p.paidCents === "number" && typeof p.paidAt === "string" && typeof p.refund === "string";
};

/** `GET /api/admin/bookings`: every paid lesson and package, refund owed first. */
export async function fetchAdminPaid(fetcher: typeof fetch = fetch): Promise<{ ok: true; paid: AdminPaid[] } | Failure> {
  const r = await send("/api/admin/bookings", "GET", undefined, fetcher);
  if ("ok" in r) return r;
  const paid = r.body.paid;
  return Array.isArray(paid) && paid.every(isPaid) ? { ok: true, paid } : failure("failed");
}

/** `POST /api/admin/bookings/<id>/refunded { kind }`: records a refund made by hand in Stripe. */
export async function postRefunded(id: string, kind: AdminPaid["kind"], fetcher: typeof fetch = fetch): Promise<{ ok: true } | Failure> {
  const r = await send(`/api/admin/bookings/${encodeURIComponent(id)}/refunded`, "POST", { kind }, fetcher);
  return "ok" in r ? r : { ok: true };
}
