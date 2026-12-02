import { can, type Account } from "@/features/account/model";
import type { AuthDeps } from "@/features/account/server/auth";
import { localNow, validZone } from "@/features/reminders/model";
import { cleanAvailability, defaultAvailability, localDate, type Availability } from "../model/availability";
import { canEnable, canTakePayment, cleanOffer, cleanPage, cleanHandle, PAGE_LIMITS } from "../model/page";
import { hoursOn } from "../model/slots";
import type { Offer, PageSettings, TeacherSetup } from "../model/types";
import type { BookingRepo, OfferRow, PageRow } from "./repo";

/** What the rules need: no request, no cookie. A route builds these (`deps.ts`) and turns the answer into a response. */
export interface BookingDeps {
  auth: AuthDeps;
  repo: BookingRepo;
  env: Record<string, string | undefined>;
  newId: () => string;
}

export type SetupError =
  | "not-teacher" | "handle" | "handle-taken" | "page" | "offer" | "offers-full" | "pay-here-closed" | "cannot-enable"
  | "availability" | "nothing-to-undo" | "not-found"
  /** Hours and a photo are kept on the page, so they need it saved first. */
  | "no-page";

export type SetupResult = { ok: true; setup: TeacherSetup } | { ok: false; error: SetupError };

/** The zone a first visit shows until the browser sends its own on the first save. */
const FALLBACK_ZONE = "UTC";
const DAY_MS = 86_400_000;

const toSettings = (r: PageRow): PageSettings => ({ handle: r.handle, enabled: r.enabled, audience: r.audience, photoUrl: r.photoUrl, bio: r.bio, styles: r.styles, levels: r.levels, tags: r.tags });
const toOffer = (r: OfferRow): Offer => ({ id: r.id, kind: r.kind, name: r.name, description: r.description, minutes: r.minutes, lessons: r.lessons, priceCents: r.priceCents, pay: r.pay, once: r.once, enabled: r.enabled, sort: r.sort });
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

/** A page with no enabled offer is not offered: turn it off in the same step. */
async function offIfNothingToBook(d: BookingDeps, teacherId: string): Promise<void> {
  const [row, offers] = await Promise.all([d.repo.pageOf(teacherId), d.repo.offersOf(teacherId)]);
  if (row?.enabled && !offers.some((o) => o.enabled)) await d.repo.savePage({ ...row, enabled: false, updatedAt: d.auth.now() });
}

/**
 * Saves the page text and switch. `raw.photoUrl` is never taken as an address: the stored one stays, and only `null`
 * clears it (the photo route sets it, `setPhoto`). `raw.zone` fills the hours' zone on the first save only.
 */
export async function savePage(d: BookingDeps, teacher: Account, raw: unknown): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (!cleanHandle(body.handle)) return refused("handle");
  const existing = await d.repo.pageOf(teacher.id);
  const photoUrl = body.photoUrl === null ? null : existing?.photoUrl ?? null;
  const page = cleanPage({ ...body, photoUrl });
  if (!page) return refused("page");
  const now = d.auth.now();
  const zone = validZone(body.zone) ? body.zone : undefined;
  const availability = existing?.availability ?? defaultAvailability(zone ?? FALLBACK_ZONE);
  if (page.enabled && !canEnable(page, (await d.repo.offersOf(teacher.id)).map(toOffer), availability, localDate(now, availability.zone))) return refused("cannot-enable");
  const row: PageRow = { ...page, teacherId: teacher.id, availability, prevAvailability: existing?.prevAvailability ?? null, aiChange: existing?.aiChange ?? null, aiChangedAt: existing?.aiChangedAt ?? null, updatedAt: now };
  if ((await d.repo.savePage(row)) === "handle-taken") return refused("handle-taken");
  return done(d, teacher);
}

/** The photo route has stored the file: keep its address on the page. The address is the server's, never the request's. */
export async function setPhoto(d: BookingDeps, teacher: Account, photoUrl: string): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const existing = await d.repo.pageOf(teacher.id);
  if (!existing) return refused("no-page");
  if (!cleanPage({ ...toSettings(existing), photoUrl })) return refused("page");
  await d.repo.savePage({ ...existing, photoUrl, updatedAt: d.auth.now() });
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
  await offIfNothingToBook(d, teacher.id);
  return done(d, teacher);
}

export async function removeOffer(d: BookingDeps, teacher: Account, id: string): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  if (!(await d.repo.offersOf(teacher.id)).some((o) => o.id === id)) return refused("not-found");
  await d.repo.deleteOffer(teacher.id, id);
  await offIfNothingToBook(d, teacher.id);
  return done(d, teacher);
}

/** Saves the hours. By an AI agent the old hours are kept with the line that was read back, for Undo; by the teacher both are cleared. */
export async function saveAvailability(d: BookingDeps, teacher: Account, raw: unknown, by: "teacher" | { ai: string }, now: Date): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const availability = cleanAvailability(raw);
  if (!availability) return refused("availability");
  const existing = await d.repo.pageOf(teacher.id);
  if (!existing) return refused("no-page");
  const ai = by === "teacher" ? null : by.ai;
  await d.repo.savePage({ ...existing, availability, prevAvailability: ai === null ? null : existing.availability, aiChange: ai, aiChangedAt: ai === null ? null : now, updatedAt: now });
  return { ok: true, setup: await getSetup(d, teacher, now) };
}

/** Puts back the hours from before the last AI change, exactly. */
export async function undoAiChange(d: BookingDeps, teacher: Account, now: Date): Promise<SetupResult> {
  if (!can(teacher, "students")) return refused("not-teacher");
  const existing = await d.repo.pageOf(teacher.id);
  if (!existing?.prevAvailability) return refused("nothing-to-undo");
  await d.repo.savePage({ ...existing, availability: existing.prevAvailability, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: now });
  return { ok: true, setup: await getSetup(d, teacher, now) };
}
