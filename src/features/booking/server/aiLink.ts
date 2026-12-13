import { can, type Account } from "@/features/account/model";
import { hashToken, toAccount } from "@/features/account/server/auth";
import { validZone } from "@/features/reminders/model";
import { LIMITS, defaultAvailability, localDate, type Availability } from "../model/availability";
import { AI_BODY_MAX, AI_LINK_MINUTES, AI_TRIES, applyChange, describeChange, parseChange, type AvailabilityOp } from "../model/changes";
import { CARD_MINUTES_DEFAULT, hoursCard, type CardHeading } from "../model/card";
import { calendarFor, changeFormat } from "../model/prompt";
import { REASONS } from "../model/words";
import { saveAvailability, type BookingDeps } from "./setup";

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

/**
 * The hours card (`hoursCard`) for `av`: the first free time is for the teacher's shortest enabled offer (or
 * `CARD_MINUTES_DEFAULT` with none), around the lessons already booked. Reads only.
 */
export async function cardOf(d: BookingDeps, teacherId: string, av: Availability, now: Date, heading: CardHeading): Promise<string> {
  const [offers, busy] = await Promise.all([
    d.repo.offersOf(teacherId),
    d.repo.busyOf(teacherId, new Date(now.getTime() - DAY_MS), new Date(now.getTime() + (av.horizon + 1) * DAY_MS), now),
  ]);
  const lengths = offers.filter((o) => o.enabled).flatMap((o) => o.lengths.map((l) => l.minutes));
  return hoursCard(av, { now, busy, minutes: lengths.length ? Math.min(...lengths) : CARD_MINUTES_DEFAULT, heading });
}

/** What a GET on the link answers: the teacher's hours, today in their zone, the calendar ahead, the hours card and the change format. Changes nothing. */
export async function readByToken(d: BookingDeps, token: unknown, now: Date): Promise<{ availability: Availability; today: string; calendar: string[]; card: string; format: string } | null> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher) return null;
  const availability = await hoursOf(d, teacher.id);
  const today = localDate(now, availability.zone);
  return { availability, today, calendar: calendarFor(today, availability), card: await cardOf(d, teacher.id, availability, now, "now"), format: changeFormat() };
}

/**
 * A preview on the link (`POST …?preview=1`): the change checked against the hours, read back as a line and as the
 * hours card after it. Saves nothing, spends nothing and counts no try, like a GET: the agent shows the card to the
 * teacher before they say yes. `gone` for a link that no longer works.
 */
export async function previewByToken(d: BookingDeps, token: unknown, raw: unknown, now: Date): Promise<{ ok: true; changed: string; card: string } | { ok: false; code: "gone" | "bad-change"; reason: string }> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher) return { ok: false, code: "gone", reason: "" };
  const checked = check(raw, await hoursOf(d, teacher.id));
  if (!checked.ok) return { ok: false, code: "bad-change", reason: checked.reason };
  return { ok: true, changed: describeChange(checked.ops), card: await cardOf(d, teacher.id, checked.next, now, "after") };
}

/** The ops of a change and the hours they make from `av`, or why not. */
function check(raw: unknown, av: Availability): { ok: true; ops: AvailabilityOp[]; next: Availability } | { ok: false; reason: string } {
  if (typeof raw === "string" && raw.length > AI_BODY_MAX) return { ok: false, reason: REASONS.tooLong(AI_BODY_MAX) };
  const parsed = parseChange(raw);
  if (!parsed.ok) return parsed;
  const next = applyChange(av, parsed.ops);
  return next ? { ok: true, ops: parsed.ops, next } : { ok: false, reason: REASONS.tooBig(LIMITS) };
}

/**
 * A POST on the link. Checked against the hours first; a bad change counts a try and keeps the link (the last try ends
 * it). A good one spends the token (`takeToken`, one conditional write: the loser of two at once is `gone`), then is
 * applied to the hours as they are after the spend and saved by `{ ai: line }`, keeping the old hours for Undo.
 */
export async function saveByToken(d: BookingDeps, token: unknown, raw: unknown, now: Date): Promise<AiSave> {
  const teacher = await teacherOf(d, token, now);
  if (!teacher || !plausible(token)) return gone();
  const hash = hashToken(token);
  const first = check(raw, await hoursOf(d, teacher.id));
  if (!first.ok) {
    const tried = await d.auth.repo.failToken(hash, KIND, AI_TRIES, now);
    if (!tried) return gone();
    return tried.ended ? { ok: false, code: "too-many-tries", reason: first.reason } : { ok: false, code: "bad-change", reason: first.reason, left: AI_TRIES - tried.tries };
  }
  if (!(await d.auth.repo.takeToken(hash, KIND, now))) return gone();
  // the hours may have changed since the check (the teacher's own save): apply the change to them as they are now
  const now2 = check(raw, await hoursOf(d, teacher.id));
  // the link is spent: saying "send it again" would point at a dead link
  if (!now2.ok) return { ok: false, code: "spent", reason: now2.reason };
  return save(d, teacher, now2.ops, now2.next, now);
}

/** The teacher pasted what their agent printed: the same check and save, with no link and no tries. */
export async function savePasted(d: BookingDeps, teacher: Account, raw: unknown, now: Date): Promise<AiSave> {
  if (!can(teacher, "students")) throw new Error("savePasted for an account that is not a teacher");
  const checked = check(typeof raw === "string" ? raw : "", await hoursOf(d, teacher.id));
  if (!checked.ok) return { ok: false, code: "bad-change", reason: checked.reason };
  return save(d, teacher, checked.ops, checked.next, now);
}

async function save(d: BookingDeps, teacher: Account, ops: AvailabilityOp[], next: Availability, now: Date): Promise<AiSave> {
  const changed = describeChange(ops);
  const saved = await saveAvailability(d, teacher, next, { ai: changed }, now);
  if (!saved.ok) throw new Error(`saveAvailability refused a checked change: ${saved.error}`);
  return { ok: true, changed, outside: saved.setup.outside, card: await cardOf(d, teacher.id, next, now, "saved") };
}
