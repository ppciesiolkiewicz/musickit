import { can, type Account } from "@/features/account/model";
import { json, readJson, requestAccount } from "@/features/account/server/http";
import { ACCOUNT_CHANGED_WORDS, LOGGED_OUT_WORDS } from "@/features/students/model/words";
import { signedIn } from "@/features/userData/server/http";
import { photoPath } from "../model/page";
import { SETUP_WORDS } from "../model/words";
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
  if (!h.photos || !/^[A-Za-z0-9-]{1,64}$/.test(teacherId)) return none;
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
