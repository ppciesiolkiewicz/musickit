import { cleanOffer, PAGE_LIMITS } from "./page";
import { OFFER_LENGTHS, type Offer, type OfferLength, type Pay } from "./types";
import { OFFER_REASONS as R } from "./words";

/**
 * The fields an agent may set on an offer. Prices come in dollars (`price`, as a person says them) and are kept in
 * cents. Left out on add_offer: description "", lessons 1, pay "teacher", once false, enabled true.
 */
export type OfferFields = Partial<Pick<Offer, "kind" | "name" | "description" | "lengths" | "lessons" | "pay" | "once" | "enabled">>;

export type OfferOp =
  | { op: "add_offer"; fields: OfferFields }
  | { op: "update_offer"; id: string; fields: OfferFields }
  | { op: "remove_offer"; id: string };

export const OFFER_OPS = ["add_offer", "update_offer", "remove_offer"] as const;
export const isOfferOp = (o: { op: string }): o is OfferOp => (OFFER_OPS as readonly string[]).includes(o.op);

/** Cents from dollars an agent sent (60, 49.5, "49.50"), or null. */
function centsOf(v: unknown): number | null {
  const n = typeof v === "string" && /^\d+(\.\d{1,2})?$/.test(v.trim()) ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  const cents = Math.round(n * 100);
  return Math.abs(cents - n * 100) < 1e-6 && cents <= PAGE_LIMITS.priceMaxCents ? cents : null;
}

/** The lengths an agent sent, [{ minutes, price }], in cents, or why not. */
function lengthsOf(i: number, raw: unknown): { lengths: OfferLength[] } | { reason: string } {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > OFFER_LENGTHS.length) return { reason: R.lengths(i) };
  const out: OfferLength[] = [];
  for (const l of raw) {
    if (!l || typeof l !== "object") return { reason: R.lengths(i) };
    const { minutes, price } = l as Record<string, unknown>;
    if (typeof minutes !== "number" || !(OFFER_LENGTHS as readonly number[]).includes(minutes)) return { reason: R.minutes(i, minutes) };
    if (out.some((o) => o.minutes === minutes)) return { reason: R.lengthTwice(i, minutes) };
    const cents = centsOf(price);
    if (cents === null) return { reason: R.price(i, minutes) };
    out.push({ minutes, priceCents: cents });
  }
  return { lengths: out.sort((a, b) => a.minutes - b.minutes) };
}

/** The fields of an add_offer or update_offer, or why not. Only the fields sent; each checked on its own. */
function fieldsOf(i: number, o: Record<string, unknown>): { fields: OfferFields } | { reason: string } {
  const f: OfferFields = {};
  if (o.kind !== undefined) {
    if (o.kind !== "lesson" && o.kind !== "package") return { reason: R.kind(i) };
    f.kind = o.kind;
  }
  if (o.name !== undefined) {
    if (typeof o.name !== "string" || !o.name.trim() || o.name.trim().length > PAGE_LIMITS.name) return { reason: R.name(i, PAGE_LIMITS.name) };
    f.name = o.name.trim();
  }
  if (o.description !== undefined) {
    if (typeof o.description !== "string" || o.description.trim().length > PAGE_LIMITS.description) return { reason: R.description(i, PAGE_LIMITS.description) };
    f.description = o.description.trim();
  }
  if (o.lengths !== undefined) {
    const l = lengthsOf(i, o.lengths);
    if ("reason" in l) return l;
    f.lengths = l.lengths;
  }
  if (o.lessons !== undefined) {
    if (typeof o.lessons !== "number" || !Number.isInteger(o.lessons) || o.lessons < 1 || o.lessons > PAGE_LIMITS.lessonsMax) return { reason: R.lessons(i, PAGE_LIMITS.lessonsMax) };
    f.lessons = o.lessons;
  }
  if (o.pay !== undefined) {
    if (o.pay !== "teacher" && o.pay !== "here") return { reason: R.pay(i) };
    f.pay = o.pay;
  }
  for (const k of ["once", "enabled"] as const) {
    if (o[k] === undefined) continue;
    if (typeof o[k] !== "boolean") return { reason: R.flag(i, k) };
    f[k] = o[k] as boolean;
  }
  return { fields: f };
}

/** An offer op, or why it is wrong; null when `o.op` is not an offer op. `i` counts from 1. */
export function parseOfferOp(i: number, o: Record<string, unknown>): { op: OfferOp } | { reason: string } | null {
  if (o.op === "remove_offer") return typeof o.id === "string" && o.id ? { op: { op: "remove_offer", id: o.id } } : { reason: R.noId(i) };
  if (o.op !== "add_offer" && o.op !== "update_offer") return null;
  if (o.op === "update_offer" && (typeof o.id !== "string" || !o.id)) return { reason: R.noId(i) };
  const parsed = fieldsOf(i, o);
  if ("reason" in parsed) return parsed;
  if (o.op === "update_offer") return Object.keys(parsed.fields).length ? { op: { op: "update_offer", id: o.id as string, fields: parsed.fields } } : { reason: R.nothingToChange(i) };
  if (!parsed.fields.name) return { reason: R.name(i, PAGE_LIMITS.name) };
  if (!parsed.fields.lengths) return { reason: R.lengths(i) };
  return { op: { op: "add_offer", fields: parsed.fields } };
}

/** An offer as it is kept after a change: a new one has `isNew` and an id from `newId`. */
export type ChangedOffer = Offer & { isNew?: boolean };

/**
 * The teacher's offers with the ops applied in order (`i` of each op is its number in the whole change), each checked
 * whole with `cleanOffer`, at most `PAGE_LIMITS.offers`, Pay here only when `canPay`; or the first reason it fails.
 * A new offer goes last.
 */
export function applyOfferOps(
  offers: Offer[],
  ops: { i: number; op: OfferOp }[],
  ctx: { canPay: boolean; newId: () => string },
): { ok: true; offers: ChangedOffer[] } | { ok: false; reason: string } {
  let list: ChangedOffer[] = offers.map((o) => ({ ...o, lengths: o.lengths.map((l) => ({ ...l })) }));
  for (const { i, op } of ops) {
    if (op.op === "remove_offer") {
      if (!list.some((o) => o.id === op.id)) return { ok: false, reason: R.unknownId(i, op.id) };
      list = list.filter((o) => o.id !== op.id);
      continue;
    }
    const old = op.op === "update_offer" ? list.find((o) => o.id === op.id) : undefined;
    if (op.op === "update_offer" && !old) return { ok: false, reason: R.unknownId(i, op.id) };
    if (op.op === "add_offer" && list.length >= PAGE_LIMITS.offers) return { ok: false, reason: R.tooMany(PAGE_LIMITS.offers) };
    const base = old ?? { kind: "lesson" as const, name: "", description: "", lengths: [], lessons: 1, pay: "teacher" as Pay, once: false, enabled: true };
    const merged = { ...base, ...op.fields };
    // a single lesson is one lesson; a package left without its count is refused below
    if (merged.kind === "lesson" && op.fields.lessons === undefined) merged.lessons = 1;
    if (merged.kind === "package") merged.once = false;
    if (merged.kind === "package" && merged.lengths.length !== 1) return { ok: false, reason: R.packageLength(i) };
    if (merged.kind === "package" && merged.lessons < 2) return { ok: false, reason: R.packageLessons(i, PAGE_LIMITS.lessonsMax) };
    if (merged.kind === "lesson" && merged.lessons !== 1) return { ok: false, reason: R.lessonLessons(i) };
    if (merged.pay === "here" && !ctx.canPay && (op.fields.pay === "here" || op.op === "add_offer")) return { ok: false, reason: R.payHereClosed(i) };
    if (merged.pay === "here" && merged.lengths.some((l) => l.priceCents > 0 && l.priceCents < PAGE_LIMITS.payHereMinCents)) return { ok: false, reason: R.payHereMin(i) };
    const clean = cleanOffer(merged);
    if (!clean) return { ok: false, reason: R.bad(i) };
    if (old) list = list.map((o) => (o.id === old.id ? { ...old, ...clean } : o));
    else list.push({ ...clean, id: ctx.newId(), sort: list.reduce((m, o) => Math.max(m, o.sort), 0) + 1, isNew: true });
  }
  return { ok: true, offers: list };
}
