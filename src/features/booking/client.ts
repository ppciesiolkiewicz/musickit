import { accountHeaders, isAccountChanged } from "@/features/userData/client/accountHeader";
import { CLIENT_WORDS, type Failure } from "@/features/students/client";
import type { Availability } from "./model/availability";
import type { Offer, PageSettings, TeacherSetup } from "./model/types";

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

/** `PUT /api/booking/offers/order`: every offer id, each once, in the new order. */
export const putOfferOrder = (ids: string[], fetcher: typeof fetch = fetch) => call("/api/booking/offers/order", "PUT", { ids }, fetcher);

/** `POST /api/booking/photo`: a square JPEG of at most 512 px and 300 KB, made in the browser. `zone` is the device's, for the hours when the upload makes the page. */
export function postPhoto(file: Blob, zone: string, fetcher: typeof fetch = fetch): Promise<SetupAnswer> {
  const form = new FormData();
  form.set("file", file, "photo.jpg");
  form.set("zone", zone);
  return call("/api/booking/photo", "POST", form, fetcher);
}
