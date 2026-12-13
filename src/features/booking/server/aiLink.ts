import { can, type Account } from "@/features/account/model";
import { hashToken, toAccount } from "@/features/account/server/auth";
import { validZone } from "@/features/reminders/model";
import { LIMITS, defaultAvailability, localDate, type Availability } from "../model/availability";
import { AI_BODY_MAX, AI_LINK_MINUTES, AI_TRIES, applyChange, describeChange, offerOps, parseChange, type ChangeOp } from "../model/changes";
import { hoursCard, type CardHeading } from "../model/card";
import { applyOfferOps, type ChangedOffer } from "../model/offerChanges";
import { canTakePayment } from "../model/page";
import type { Offer } from "../model/types";
import { calendarFor, changeFormat } from "../model/prompt";
import { REASONS } from "../model/words";
import type { OfferRow } from "./repo";
import { saveAvailability, writeOffers, type BookingDeps } from "./setup";

/**
 * Availability in words: a link the teacher's own AI agent uses for 20 minutes (`/api/booking/ai/<token>`), and the
 * result the teacher pastes when their agent can't send requests. No HTTP here, and no AI: the agent is the teacher's.
 *
 * The link's token is an `auth_tokens` row of kind `availability`, stored as its hash, naming the teacher by email. It
 * reads that teacher's hours any number of times, and saves one change: the spend is `takeToken`, one conditional write,
 * and the save follows only a spend that went through, so two POSTs at once save once. A bad change counts a try
 * (`failToken`) and spends nothing; the try that reaches `AI_TRIES` ends the link.
 */

export { AI_BODY_MAX, AI_TRIES };
const MINUTE = 60_000;
export const AI_LINK_TTL = AI_LINK_MINUTES * MINUTE;
const KIND = "availability" as const;

/** `left` (with a bad change by link): the bad changes the link still takes. */
/**
 * `spent`: the change fitted when checked, the token was spent, and then it no longer fitted the hours as they are (the
 * teacher saved meanwhile). Nothing is saved and the link is dead: the route answers it as `gone`, with the reason.
 */
export type AiSave = { ok: true; changed: string; outside: number; card: string } | { ok: false; code: "gone" | "bad-change" | "too-many-tries" | "spent"; reason: string; left?: number };

/** A token from a URL could be one of ours (`newToken`: 43 base64url characters); anything else makes no query. */
const plausible = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(token);

const gone = (): AiSave => ({ ok: false, code: "gone", reason: "" });

/**
 * A new link for the teacher, ending their earlier unused ones. With no page yet, the page is made first through
 * `saveAvailability` (off, the default hours in `zone`, the device's), so the agent reads and saves in the right zone.
 */
export async function newAiLink(d: BookingDeps, teacher: Account, now: Date, zone?: string): Promise<{ token: string; expiresAt: Date }> {
  if (!can(teacher, "students")) throw new Error("newAiLink for an account that is not a teacher");
  if (!(await d.repo.pageOf(teacher.id)) && validZone(zone)) {
    const made = await saveAvailability(d, teacher, defaultAvailability(zone), "teacher", now);
    if (!made.ok) throw new Error(`newAiLink could not make the page: ${made.error}`);
  }
  await d.auth.repo.endTokens(teacher.email, KIND, now);
  const token = d.auth.token();
  const expiresAt = new Date(now.getTime() + AI_LINK_TTL);
  await d.auth.repo.createToken({ kind: KIND, tokenHash: hashToken(token), codeHash: null, email: teacher.email, name: null, role: null, provider: null, providerAccountId: null, next: null, expiresAt }, now);
  return { token, expiresAt };
}

/** The teacher of a live token, still a teacher; null for anything else. Reads only: nothing is spent or counted. */
async function teacherOf(d: BookingDeps, token: unknown, now: Date): Promise<Account | null> {
  if (!plausible(token)) return null;
  const row = await d.auth.repo.peekToken(hashToken(token), KIND, now);
  if (!row) return null;
  const user = await d.auth.repo.userByEmail(row.email);
  if (!user) return null;
  const account = toAccount(user, false, now);
  return can(account, "students") ? account : null;
}

async function hoursOf(d: BookingDeps, teacherId: string): Promise<Availability> {
  return (await d.repo.pageOf(teacherId))?.availability ?? defaultAvailability("UTC");
}

const DAY_MS = 86_400_000;
const toOffer = (r: OfferRow): Offer => ({ id: r.id, kind: r.kind, name: r.name, description: r.description, lengths: r.lengths.map((l) => ({ ...l })), lessons: r.lessons, pay: r.pay, once: r.once, enabled: r.enabled, sort: r.sort });

/** The teacher's offers as the link shows them: the fields an agent reads and names by id. */
export async function offersFor(d: BookingDeps, teacherId: string): Promise<Offer[]> {
  return (await d.repo.offersOf(teacherId)).map(toOffer);
}

/**
 * The card (`hoursCard`) for `av` and `offers` (the teacher's as they are when left out), around the lessons already
 * booked, with whether the page is on and has a photo or bio. Reads only.
 */
export async function cardOf(d: BookingDeps, teacherId: string, av: Availability, now: Date, heading: CardHeading, offers?: Offer[]): Promise<string> {
  const [page, list, busy] = await Promise.all([
    d.repo.pageOf(teacherId),
    offers ? Promise.resolve(offers) : offersFor(d, teacherId),
    d.repo.busyOf(teacherId, new Date(now.getTime() - DAY_MS), new Date(now.getTime() + (av.horizon + 1) * DAY_MS), now),
  ]);
  return hoursCard(av, { now, busy, heading, offers: list, page: { enabled: !!page?.enabled, profile: !!(page?.photoUrl || page?.bio) } });
}

/** What a GET on the link answers: the card, the offers, the hours, today in their zone, the calendar ahead and the change format. Changes nothing. */
export async function readByToken(d: BookingDeps, token: unknown, now: Date): Promise<{ availability: Availability; offers: Offer[]; canTakePayment: boolean; today: string; calendar: string[]; card: string; format: string } | null> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher) return null;
  const availability = await hoursOf(d, teacher.id);
  const offers = await offersFor(d, teacher.id);
  const today = localDate(now, availability.zone);
  return { availability, offers, canTakePayment: canTakePayment(teacher, d.env), today, calendar: calendarFor(today, availability), card: await cardOf(d, teacher.id, availability, now, "now", offers), format: changeFormat() };
}

/**
 * A preview on the link (`POST …?preview=1`): the change checked against the hours and offers, read back as a line and
 * as the card after it. Saves nothing, spends nothing and counts no try, like a GET: the agent shows the card to the
 * teacher before they say yes. `gone` for a link that no longer works.
 */
export async function previewByToken(d: BookingDeps, token: unknown, raw: unknown, now: Date): Promise<{ ok: true; changed: string; card: string } | { ok: false; code: "gone" | "bad-change"; reason: string }> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher) return { ok: false, code: "gone", reason: "" };
  const checked = await check(d, teacher, raw);
  if (!checked.ok) return { ok: false, code: "bad-change", reason: checked.reason };
  return { ok: true, changed: describeChange(checked.ops, checked.before), card: await cardOf(d, teacher.id, checked.next, now, "after", checked.offers ?? checked.before) };
}

type Checked = {
  ok: true;
  ops: ChangeOp[];
  next: Availability;
  /** The offers before the change. */
  before: Offer[];
  /** The offers after it; null when the change has no offer op. */
  offers: ChangedOffer[] | null;
};

/** The ops of a change and the hours and offers they make from the teacher's as they are now, or why not. */
async function check(d: BookingDeps, teacher: Account, raw: unknown): Promise<Checked | { ok: false; reason: string }> {
  if (typeof raw === "string" && raw.length > AI_BODY_MAX) return { ok: false, reason: REASONS.tooLong(AI_BODY_MAX) };
  const parsed = parseChange(raw);
  if (!parsed.ok) return parsed;
  const [av, before] = await Promise.all([hoursOf(d, teacher.id), offersFor(d, teacher.id)]);
  const next = applyChange(av, parsed.ops);
  if (!next) return { ok: false, reason: REASONS.tooBig(LIMITS) };
  const ops = offerOps(parsed.ops);
  if (!ops.length) return { ok: true, ops: parsed.ops, next, before, offers: null };
  const offers = applyOfferOps(before, ops, { canPay: canTakePayment(teacher, d.env), newId: d.newId });
  if (!offers.ok) return offers;
  return { ok: true, ops: parsed.ops, next, before, offers: offers.offers };
}

/**
 * A POST on the link. Checked against the hours and offers first; a bad change counts a try and keeps the link (the
 * last try ends it). A good one spends the token (`takeToken`, one conditional write: the loser of two at once is
 * `gone`), then is checked again against the hours and offers as they are after the spend and saved by `{ ai: line }`,
 * keeping the old hours and offers for Undo.
 */
export async function saveByToken(d: BookingDeps, token: unknown, raw: unknown, now: Date): Promise<AiSave> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher || !plausible(token)) return gone();
  const hash = hashToken(token);
  const first = await check(d, teacher, raw);
  if (!first.ok) {
    const tried = await d.auth.repo.failToken(hash, KIND, AI_TRIES, now);
    if (!tried) return gone();
    return tried.ended ? { ok: false, code: "too-many-tries", reason: first.reason } : { ok: false, code: "bad-change", reason: first.reason, left: AI_TRIES - tried.tries };
  }
  if (!(await d.auth.repo.takeToken(hash, KIND, now))) return gone();
  // the hours or offers may have changed since the check (the teacher's own save): apply the change to them as they are now
  const now2 = await check(d, teacher, raw);
  // the link is spent: saying "send it again" would point at a dead link
  if (!now2.ok) return { ok: false, code: "spent", reason: now2.reason };
  return save(d, teacher, now2, now);
}

/** The teacher pasted what their agent printed: the same check and save, with no link and no tries. */
export async function savePasted(d: BookingDeps, teacher: Account, raw: unknown, now: Date): Promise<AiSave> {
  if (!can(teacher, "students")) throw new Error("savePasted for an account that is not a teacher");
  const checked = await check(d, teacher, typeof raw === "string" ? raw : "");
  if (!checked.ok) return { ok: false, code: "bad-change", reason: checked.reason };
  return save(d, teacher, checked, now);
}

/**
 * Saves a checked change: the hours by `{ ai: line }` (keeping the old hours, and the old offers when it changed any,
 * for Undo), then the offers: gone ones deleted, new and changed ones written; then the page goes off when nothing is
 * left to book (`offIfNothingToBook`).
 */
async function save(d: BookingDeps, teacher: Account, c: Checked, now: Date): Promise<AiSave> {
  const changed = describeChange(c.ops, c.before);
  const saved = await saveAvailability(d, teacher, c.next, { ai: changed, prevOffers: c.offers ? c.before : null }, now);
  if (!saved.ok) throw new Error(`saveAvailability refused a checked change: ${saved.error}`);
  if (c.offers) await writeOffers(d, teacher.id, c.before, c.offers, now);
  return { ok: true, changed, outside: saved.setup.outside, card: await cardOf(d, teacher.id, c.next, now, "saved") };
}
