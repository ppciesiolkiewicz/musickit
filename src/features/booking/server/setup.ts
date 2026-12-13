import { can, type Account } from "@/features/account/model";
import type { AuthDeps } from "@/features/account/server/auth";
import { localNow, validZone } from "@/features/reminders/model";
import { cleanAvailability, defaultAvailability, localDate, type Availability } from "../model/availability";
import { canEnable, canTakePayment, cleanOffer, cleanPage, cleanHandle, PAGE_LIMITS, suggestHandle } from "../model/page";
import { hoursOn } from "../model/slots";
import type { Offer, PageSettings, TeacherSetup } from "../model/types";
import type { BookingRepo, OfferRow, PageRow } from "./repo";

/** What the rules need: no request, no cookie. A route builds these (`deps.ts`) and turns the answer into a response. */
export interface BookingDeps {
  auth: AuthDeps;
  repo: BookingRepo;
  env: Record<string, string | undefined>;
  newId: () => string;
  /** Whether a booking id from a URL could be one: a uuid by default, so a malformed one is `not-found` before any query. */
  validId?: (id: string) => boolean;
}

export type SetupError =
  | "not-teacher" | "handle" | "handle-taken" | "page" | "offer" | "offers-full" | "pay-here-closed" | "cannot-enable"
  | "availability" | "nothing-to-undo" | "not-found"
  /** The ids sent to `orderOffers` are not the teacher's offers, each once. */
  | "offer-order";

export type SetupResult = { ok: true; setup: TeacherSetup } | { ok: false; error: SetupError };

/** The zone a first visit shows until the browser sends its own on the first save. */
const FALLBACK_ZONE = "UTC";
const DAY_MS = 86_400_000;

const toSettings = (r: PageRow): PageSettings => ({ handle: r.handle, enabled: r.enabled, audience: r.audience, photoUrl: r.photoUrl, bio: r.bio, styles: r.styles, levels: r.levels, tags: r.tags });
const toOffer = (r: OfferRow): Offer => ({ id: r.id, kind: r.kind, name: r.name, description: r.description, lengths: r.lengths.map((l) => ({ ...l })), lessons: r.lessons, pay: r.pay, once: r.once, enabled: r.enabled, sort: r.sort });
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Upcoming booked lessons that do not sit wholly inside one range of the hours for their local date. */
async function outsideHours(d: BookingDeps, teacherId: string, av: Availability, now: Date): Promise<number> {
  const upcoming = await d.repo.bookingsOfTeacher(teacherId, now, new Date(now.getTime() + (av.horizon + 400) * DAY_MS));
  let n = 0;
  for (const b of upcoming) {
    if (b.state !== "booked" || b.endsAt <= now) continue;
    const start = localNow(b.startsAt, av.zone);
    const end = localNow(b.endsAt, av.zone);
    const inside = start.date === end.date && hoursOn(av, start.date).some((r) => minutesOf(r.from) <= minutesOf(start.hhmm) && minutesOf(end.hhmm) <= minutesOf(r.to));
    if (!inside) n++;
  }
  return n;
}

export async function getSetup(d: BookingDeps, teacher: Account, now: Date): Promise<TeacherSetup> {
  const [row, offers] = await Promise.all([d.repo.pageOf(teacher.id), d.repo.offersOf(teacher.id)]);
  const availability = row?.availability ?? defaultAvailability(FALLBACK_ZONE);
  return {
    page: row ? toSettings(row) : null,
    offers: offers.map(toOffer),
    availability,
    canTakePayment: canTakePayment(teacher, d.env),
    aiChange: row?.aiChange && row.aiChangedAt ? { line: row.aiChange, at: row.aiChangedAt.toISOString() } : null,
    outside: row ? await outsideHours(d, teacher.id, availability, now) : 0,
  };
}

const refused = (error: SetupError): SetupResult => ({ ok: false, error });
const done = async (d: BookingDeps, teacher: Account): Promise<SetupResult> => ({ ok: true, setup: await getSetup(d, teacher, d.auth.now()) });

/** A page with no enabled offer is not offered: turn it off in the same step. Only the page's fields are written, never its hours. */
export async function offIfNothingToBook(d: BookingDeps, teacherId: string): Promise<void> {
  const [row, offers] = await Promise.all([d.repo.pageOf(teacherId), d.repo.offersOf(teacherId)]);
  if (row?.enabled && !offers.some((o) => o.enabled)) await d.repo.updatePageSettings(teacherId, { ...toSettings(row), enabled: false, updatedAt: d.auth.now() });
}

/** How many numbered handles a new page tries after the one from the name. */
const HANDLE_TRIES = 50;

/**
 * The teacher's page, made when there is none yet (hours or a photo saved before the page): off, a handle from their
 * name (with a number added when it is taken), nothing else filled in, and the hours in `zone`.
 */
async function pageOrNew(d: BookingDeps, teacher: Account, zone: string | undefined): Promise<PageRow> {
  const existing = await d.repo.pageOf(teacher.id);
  if (existing) return existing;
  // made meanwhile (an AI agent's save, another tab): `createPage` writes nothing then, so take the page as it is now
  const meanwhile = async () => {
    const now = await d.repo.pageOf(teacher.id);
    if (!now) throw new Error("createPage answered exists but there is no page");
    return now;
  };
  const base = suggestHandle(teacher.name);
  const now = d.auth.now();
  for (let i = 1; i <= HANDLE_TRIES; i++) {
    const suffix = i === 1 ? "" : `-${i}`;
    const handle = i === 1 ? base : `${base.slice(0, 30 - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!cleanHandle(handle)) continue;
    const row: PageRow = {
      teacherId: teacher.id, handle, enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [],
      availability: defaultAvailability(validZone(zone) ? zone : FALLBACK_ZONE), prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: now,
    };
    const made = await d.repo.createPage(row);
    if (made === "ok") return row;
    if (made === "exists") return meanwhile();
  }
  throw new Error("no free handle for a new booking page");
}

/**
 * Saves the page text and switch. `raw.photoUrl` is never taken as an address: the stored one stays, and only `null`
 * clears it (the photo route sets it, `setPhoto`). `raw.zone` fills the hours' zone on the first save only.
 */
export async function savePage(d: BookingDeps, teacher: Account, raw: unknown): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (!cleanHandle(body.handle)) return refused("handle");
  const first = await saveSettings(d, teacher, body, await d.repo.pageOf(teacher.id));
  // the page was made meanwhile (an AI agent's hours, another tab): nothing was written, so save again as an update
  const saved = first === "exists" ? await saveSettings(d, teacher, body, await d.repo.pageOf(teacher.id)) : first;
  if (saved === "exists") throw new Error("createPage answered exists twice");
  if (saved !== "ok") return refused(saved);
  return done(d, teacher);
}

/** One try of `savePage` against the page as read: an update of an existing page's own fields, or a new page. */
async function saveSettings(d: BookingDeps, teacher: Account, body: Record<string, unknown>, existing: PageRow | null): Promise<"ok" | "exists" | "page" | "cannot-enable" | "handle-taken"> {
  const photoUrl = body.photoUrl === null ? null : existing?.photoUrl ?? null;
  const page = cleanPage({ ...body, photoUrl });
  if (!page) return "page";
  const now = d.auth.now();
  const zone = validZone(body.zone) ? body.zone : undefined;
  const availability = existing?.availability ?? defaultAvailability(zone ?? FALLBACK_ZONE);
  if (page.enabled && !canEnable(page, (await d.repo.offersOf(teacher.id)).map(toOffer), availability, localDate(now, availability.zone))) return "cannot-enable";
  // an existing page gets only its own fields written, so hours an AI agent saved meanwhile stay
  if (!existing) return d.repo.createPage({ ...page, teacherId: teacher.id, availability, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: now });
  const saved = await d.repo.updatePageSettings(teacher.id, { ...page, updatedAt: now });
  if (saved === "missing") throw new Error("the page went while it was saved");
  return saved;
}

/**
 * The photo route has stored the file: keep its address on the page, making the page first when there is none
 * (`zone` is the device's, for its hours). The address is the server's, never the request's.
 */
export async function setPhoto(d: BookingDeps, teacher: Account, photoUrl: string, zone?: string): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const existing = await pageOrNew(d, teacher, zone);
  if (!cleanPage({ ...toSettings(existing), photoUrl })) return refused("page");
  await d.repo.updatePageSettings(teacher.id, { ...toSettings(existing), photoUrl, updatedAt: d.auth.now() });
  return done(d, teacher);
}

/** Adds an offer (`id` null) or changes one of the teacher's own. */
export async function saveOffer(d: BookingDeps, teacher: Account, id: string | null, raw: unknown): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const clean = cleanOffer(raw);
  if (!clean) return refused("offer");
  if (clean.pay === "here" && !canTakePayment(teacher, d.env)) return refused("pay-here-closed");
  const offers = await d.repo.offersOf(teacher.id);
  const now = d.auth.now();
  let row: OfferRow;
  if (id === null) {
    if (offers.length >= PAGE_LIMITS.offers) return refused("offers-full");
    row = { ...clean, id: d.newId(), teacherId: teacher.id, sort: offers.reduce((m, o) => Math.max(m, o.sort), 0) + 1, createdAt: now };
  } else {
    const old = offers.find((o) => o.id === id);
    if (!old) return refused("not-found");
    row = { ...clean, id, teacherId: teacher.id, sort: old.sort, createdAt: old.createdAt };
  }
  await d.repo.saveOffer(row);
  await endAiUndo(d, teacher.id);
  await offIfNothingToBook(d, teacher.id);
  return done(d, teacher);
}

/**
 * A teacher's own edit to the offers ends the last AI change's Undo, as a save of the hours does: Undo would otherwise
 * put back offers from before the teacher's edit. Writes only the AI change's columns.
 */
async function endAiUndo(d: BookingDeps, teacherId: string): Promise<void> {
  if ((await d.repo.pageOf(teacherId))?.aiChange) await d.repo.clearAiChange(teacherId);
}

/**
 * The offers of an AI change written over `before`: an offer gone from `after` is deleted, a new or changed one saved
 * (a new one with `createdAt` now). Then the page goes off when nothing is left to book.
 */
export async function writeOffers(d: BookingDeps, teacherId: string, before: Offer[], after: Offer[], now: Date): Promise<void> {
  const rows = new Map((await d.repo.offersOf(teacherId)).map((r) => [r.id, r]));
  for (const o of before) if (!after.some((a) => a.id === o.id)) await d.repo.deleteOffer(teacherId, o.id);
  for (const o of after) {
    const old = before.find((b) => b.id === o.id);
    if (old && JSON.stringify(old) === JSON.stringify(o)) continue;
    await d.repo.saveOffer({ id: o.id, teacherId, kind: o.kind, name: o.name, description: o.description, lengths: o.lengths.map((l) => ({ ...l })), lessons: o.lessons, pay: o.pay, once: o.once, enabled: o.enabled, sort: o.sort, createdAt: rows.get(o.id)?.createdAt ?? now });
  }
  await offIfNothingToBook(d, teacherId);
}

/** Puts the teacher's offers in the order of `ids`: every one of their offers, each once. */
export async function orderOffers(d: BookingDeps, teacher: Account, ids: unknown): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const offers = await d.repo.offersOf(teacher.id);
  if (!Array.isArray(ids) || ids.length !== offers.length || new Set(ids).size !== ids.length) return refused("offer-order");
  const byId = new Map(offers.map((o) => [o.id, o]));
  if (!ids.every((id) => typeof id === "string" && byId.has(id))) return refused("offer-order");
  for (const [i, id] of (ids as string[]).entries()) {
    const o = byId.get(id)!;
    if (o.sort !== i + 1) await d.repo.saveOffer({ ...o, sort: i + 1 });
  }
  await endAiUndo(d, teacher.id);
  return done(d, teacher);
}

export async function removeOffer(d: BookingDeps, teacher: Account, id: string): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  if (!(await d.repo.offersOf(teacher.id)).some((o) => o.id === id)) return refused("not-found");
  await d.repo.deleteOffer(teacher.id, id);
  await endAiUndo(d, teacher.id);
  await offIfNothingToBook(d, teacher.id);
  return done(d, teacher);
}

/**
 * Saves the hours, making the page first when there is none (a first visit that starts on Availability). By an AI agent
 * the old hours are kept with the line that was read back, and the old offers when the change touched any
 * (`prevOffers`), for Undo; by the teacher all are cleared.
 */
export async function saveAvailability(d: BookingDeps, teacher: Account, raw: unknown, by: "teacher" | { ai: string; prevOffers?: Offer[] | null }, now: Date): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const availability = cleanAvailability(raw);
  if (!availability) return refused("availability");
  const existing = await pageOrNew(d, teacher, availability.zone);
  const ai = by === "teacher" ? null : by.ai;
  const prevOffers = by === "teacher" ? null : by.prevOffers ?? null;
  await d.repo.updateAvailability(teacher.id, { availability, prevAvailability: ai === null ? null : existing.availability, prevOffers, aiChange: ai, aiChangedAt: ai === null ? null : now, updatedAt: now });
  return { ok: true, setup: await getSetup(d, teacher, now) };
}

/** Puts back the hours, and the offers when it changed any, from before the last AI change, exactly. */
export async function undoAiChange(d: BookingDeps, teacher: Account, now: Date): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const existing = await d.repo.pageOf(teacher.id);
  if (!existing?.prevAvailability) return refused("nothing-to-undo");
  await d.repo.updateAvailability(teacher.id, { availability: existing.prevAvailability, prevAvailability: null, prevOffers: null, aiChange: null, aiChangedAt: null, updatedAt: now });
  if (existing.prevOffers) await writeOffers(d, teacher.id, (await d.repo.offersOf(teacher.id)).map(toOffer), existing.prevOffers, now);
  return { ok: true, setup: await getSetup(d, teacher, now) };
}
