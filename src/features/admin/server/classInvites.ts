import { desc, inArray } from "drizzle-orm";
import { sendMail } from "@/features/account/server/mail";
import { contactTo } from "@/features/contact/contact";
import { getDb } from "@/lib/db/client";
import { classInvites, users } from "@/lib/db/schema";
import { SITE_URL } from "@/lib/site";
import { DEFAULT_CLASS_TEXT, bookingUrl, classInviteEmail, cleanClassText, type ClassText } from "../classInvites/email";

type Env = Record<string, string | undefined>;

/** How many accounts one press of Send may email. */
export const MAX_SEND = 50;

export interface ClassInviteAccount {
  id: string;
  name: string;
  email: string;
  /** When they said yes to News and offers; null when they haven't. */
  emailUpdatesAt: string | null;
  subscriptionStatus: string | null;
  createdAt: string;
  /** Every class invite sent to them, newest first. */
  sent: string[];
}

/**
 * Every account, newest first, with the class invites each has had, and the words of the last send (the defaults
 * before the first). Null with no database.
 */
export async function classInviteAccounts(): Promise<{ accounts: ClassInviteAccount[]; words: ClassText } | null> {
  const db = getDb();
  if (!db) return null;
  const [people, sends, last] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, email: users.email, emailUpdatesAt: users.emailUpdatesAt, subscriptionStatus: users.subscriptionStatus, createdAt: users.createdAt })
      .from(users)
      .orderBy(desc(users.createdAt)),
    db.select({ userId: classInvites.userId, sentAt: classInvites.sentAt }).from(classInvites).orderBy(desc(classInvites.sentAt)),
    db.select({ words: classInvites.words }).from(classInvites).orderBy(desc(classInvites.sentAt)).limit(1),
  ]);
  const by = new Map<string, string[]>();
  for (const s of sends) by.set(s.userId, [...(by.get(s.userId) ?? []), s.sentAt.toISOString()]);
  const accounts = people.map((u) => ({
    ...u,
    emailUpdatesAt: u.emailUpdatesAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
    sent: by.get(u.id) ?? [],
  }));
  return { accounts, words: { ...DEFAULT_CLASS_TEXT, ...(last[0]?.words ?? {}) } };
}

export type SendOutcome = { id: string; email: string; ok: true } | { id: string; email: string; ok: false; error: string };
export type SendResult = { ok: true; results: SendOutcome[] } | { ok: false; status: number; error: string };

/**
 * Emails the class invite, in `input` words (`ClassText`), to each account in `ids`, one after another, and keeps a
 * `class_invites` row with the words for each email Resend took. Replies go to our contact address.
 */
export async function sendClassInvites(ids: unknown, input: unknown, env: Env = process.env): Promise<SendResult> {
  const db = getDb(env);
  if (!db) return { ok: false, status: 503, error: "No database: set DATABASE_URL." };
  const booking = bookingUrl(env);
  if (!booking) return { ok: false, status: 503, error: "There is no booking link. Set CALENDLY_CLASS_BOOKING_URL to the https address of the Calendly page, then deploy again." };
  if (!env.RESEND_API_KEY?.trim()) return { ok: false, status: 503, error: "Email is off on this server: set RESEND_API_KEY." };
  const want = Array.isArray(ids) ? [...new Set(ids.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))] : [];
  if (!want.length) return { ok: false, status: 400, error: "Tick at least one account to send to." };
  const words = cleanClassText(input);
  if (!words.ok) return { ok: false, status: 400, error: words.error };
  if (want.length > MAX_SEND) return { ok: false, status: 400, error: `Choose ${MAX_SEND} accounts or fewer at a time.` };
  const people = await db.select({ id: users.id, name: users.name, email: users.email, subscriptionStatus: users.subscriptionStatus }).from(users).where(inArray(users.id, want));
  const from = env.CONTACT_FROM_EMAIL?.trim() || env.AUTH_FROM_EMAIL?.trim() || "attunr <noreply@attunr.app>";
  const results: SendOutcome[] = [];
  for (const p of people) {
    const mail = classInviteEmail(p, words.text, booking, SITE_URL);
    try {
      await sendMail({ from, to: [p.email], reply_to: contactTo(env), ...mail }, env);
      await db.insert(classInvites).values({ userId: p.id, email: p.email, bookingUrl: booking, words: words.text });
      results.push({ id: p.id, email: p.email, ok: true });
    } catch (e) {
      console.error("[admin/class-invites] send failed", p.id, e);
      results.push({ id: p.id, email: p.email, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ok: true, results };
}
