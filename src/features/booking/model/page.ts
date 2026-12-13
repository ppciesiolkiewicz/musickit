import type { Account } from "@/features/account/model";
import { LEVEL_MARKS } from "@/features/students/model/sliders";
import type { Availability } from "./availability";
import { OFFER_LENGTHS, type Audience, type Offer, type OfferLength, type PageSettings, type Pay } from "./types";

export const PAGE_LIMITS = { bio: 600, chips: 8, chip: 24, offers: 10, name: 60, description: 300, minutesMin: 15, minutesMax: 180, lessonsMax: 50, priceMaxCents: 200_000, payHereMinCents: 50, note: 500, cancelLine: 300 };

/** Handles that would read as part of the app. */
export const RESERVED_HANDLES: readonly string[] = ["admin", "api", "book", "booking", "bookings", "login", "account", "attunr", "support", "help", "new", "mine", "open"];

/** Where a teacher's photo is served from: the private store is read through this site, never by a public address. `v` busts the cache when the photo changes. */
const PHOTO_PATH = /^\/api\/booking\/photo\/[A-Za-z0-9-]{1,64}\?v=\d{1,16}$/;
export const photoPath = (teacherId: string, version: number): string => `/api/booking/photo/${teacherId}?v=${version}`;

const HANDLE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])$/;

/** A handle for the page address, or null: 3 to 30 of a-z, 0-9 and hyphens, none at either end, not reserved. */
export function cleanHandle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (raw.length < 3 || raw.length > 30 || !HANDLE.test(raw) || RESERVED_HANDLES.includes(raw)) return null;
  return raw;
}

/** A valid handle made from a name. */
export function suggestHandle(name: string): string {
  const base = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/g, "");
  const handle = base.length >= 3 ? base : `${base}${base ? "-" : ""}teacher`.slice(0, 30);
  return cleanHandle(handle) ?? `${handle}-1`.slice(0, 30);
}

/** Trimmed chips without repeats (case ignored), or null when a chip is too long or there are too many. */
function cleanChips(raw: unknown, allowed?: readonly string[]): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of raw) {
    if (typeof v !== "string") return null;
    const t = v.trim();
    if (!t) continue;
    if (t.length > PAGE_LIMITS.chip) return null;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (allowed) {
      const found = allowed.find((a) => a.toLowerCase() === key);
      if (!found) return null;
      out.push(found);
    } else out.push(t);
  }
  return out.length > PAGE_LIMITS.chips ? null : out;
}

export function cleanPage(raw: unknown): PageSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const handle = cleanHandle(r.handle);
  if (!handle || typeof r.enabled !== "boolean") return null;
  if (r.audience !== "anyone" && r.audience !== "students") return null;
  const audience: Audience = r.audience;
  if (typeof r.bio !== "string") return null;
  const bio = r.bio.trim();
  if (bio.length > PAGE_LIMITS.bio) return null;
  let photoUrl: string | null = null;
  if (r.photoUrl !== null && r.photoUrl !== undefined) {
    if (typeof r.photoUrl !== "string") return null;
    const u = r.photoUrl.trim();
    if (u) {
      if (u.length > 500 || !(/^https:\/\//.test(u) || PHOTO_PATH.test(u))) return null;
      photoUrl = u;
    }
  }
  // Rule check before dedupe would count repeats; chips are cleaned first, so only distinct ones count.
  const styles = cleanChips(r.styles);
  const levels = cleanChips(r.levels, LEVEL_MARKS);
  const tags = cleanChips(r.tags);
  if (!styles || !levels || !tags) return null;
  return { handle, enabled: r.enabled, audience, photoUrl, bio, styles, levels, tags };
}

export function cleanOffer(raw: unknown): Omit<Offer, "id" | "sort"> | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.kind !== "lesson" && r.kind !== "package") return null;
  if (typeof r.name !== "string" || typeof r.description !== "string") return null;
  const name = r.name.trim();
  const description = r.description.trim();
  if (!name || name.length > PAGE_LIMITS.name || description.length > PAGE_LIMITS.description) return null;
  const { lessons } = r;
  if (typeof lessons !== "number" || !Number.isInteger(lessons)) return null;
  if (r.kind === "lesson" ? lessons !== 1 : lessons < 2 || lessons > PAGE_LIMITS.lessonsMax) return null;
  if (r.pay !== "here" && r.pay !== "teacher") return null;
  const pay: Pay = r.pay;
  const lengths = cleanLengths(r.lengths, pay);
  if (!lengths || (r.kind === "package" && lengths.length !== 1)) return null;
  if (typeof r.once !== "boolean" || typeof r.enabled !== "boolean") return null;
  if (r.kind === "package" && r.once) return null;
  return { kind: r.kind, name, description, lengths, lessons, pay, once: r.once, enabled: r.enabled };
}

/** An offer's lengths, sorted shortest first: 1 to 4, each from `OFFER_LENGTHS` once, each with a price; null on any bad one. */
export function cleanLengths(raw: unknown, pay: Pay): OfferLength[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > OFFER_LENGTHS.length) return null;
  const out: OfferLength[] = [];
  for (const l of raw) {
    if (!l || typeof l !== "object") return null;
    const { minutes, priceCents } = l as Record<string, unknown>;
    if (typeof minutes !== "number" || !(OFFER_LENGTHS as readonly number[]).includes(minutes)) return null;
    if (out.some((o) => o.minutes === minutes)) return null;
    if (typeof priceCents !== "number" || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > PAGE_LIMITS.priceMaxCents) return null;
    // Stripe takes no less than 50 cents in Australian dollars: a Pay here price is 0 (free) or at least that
    if (pay === "here" && priceCents > 0 && priceCents < PAGE_LIMITS.payHereMinCents) return null;
    out.push({ minutes, priceCents });
  }
  return out.sort((a, b) => a.minutes - b.minutes);
}

/** An email lower-cased and trimmed, with a `+tag` taken off the part before the "@". */
function untagged(email: string): string {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at <= 0) return e;
  const local = e.slice(0, at);
  const plus = local.indexOf("+");
  return `${plus > 0 ? local.slice(0, plus) : local}${e.slice(at)}`;
}

/**
 * Whether this account may take payment for lessons through attunr's Stripe: Stripe is on and the account's email,
 * lower-cased, is one of the full addresses in `BOOKING_PAY_HERE_EMAILS` (comma-separated), or is one once a `+tag` is
 * taken off its part before the "@" (`owner+teacher@example.com` for a listed `owner@example.com`; never another domain).
 * Empty or unset: nobody.
 */
export function canTakePayment(account: Pick<Account, "email">, env: Record<string, string | undefined>): boolean {
  if (env.STRIPE_ENABLED !== "true") return false;
  const listed = (env.BOOKING_PAY_HERE_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"));
  const email = account.email.trim().toLowerCase();
  if (!email.includes("@")) return false;
  return listed.includes(email) || listed.includes(untagged(email));
}

/** A page can be switched on with a handle, an enabled offer and some hours: weekly, or an extra date today or later. */
export function canEnable(page: PageSettings, offers: Offer[], av: Availability, today: string): boolean {
  if (!cleanHandle(page.handle)) return false;
  if (!offers.some((o) => o.enabled)) return false;
  const weekly = Object.values(av.weekly).some((d) => d.length > 0);
  return weekly || av.extra.some((e) => e.date >= today);
}
