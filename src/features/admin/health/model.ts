import { DAY_MS, money, waitingOnUs, type AdminFacts } from "../overview/model";

/**
 * The checks on /admin/admin/health: each reads plain rows (`AdminFacts`), the seed files against the stored library,
 * or the names of the server's settings, and answers one row: how it stands, what it found and what to do. Pure: no
 * database, no clock but the `now` it is given. A setting's value is never read past "is it there".
 */

export type Level = "ok" | "warn" | "fail";

/** What the page writes for each level. */
export const LEVEL_LABEL: Record<Level, string> = { ok: "OK", warn: "Warning", fail: "Problem" };

/**
 * A button on a row that deals with it, drawn by `RowActions`: bring the account in step with Stripe, open the customer
 * in Stripe, close a waiting thread, send the free class invite, or refund a payment.
 */
export type RowAction =
  | { kind: "stripe-check"; customerId: string }
  | { kind: "stripe-open"; customerId: string }
  | { kind: "close-thread"; threadId: string }
  | { kind: "class-invite"; userId: string }
  | { kind: "refund"; invoiceId: string; amount: string };

export interface CheckRow {
  text: string;
  /** A second, quieter line: a date, an amount, what a setting is for. */
  note?: string;
  href?: string;
  actions?: RowAction[];
}

export interface Check {
  id: string;
  title: string;
  level: Level;
  found: string;
  /** What to do about it; null when there is nothing to do. */
  todo: string | null;
  rows: CheckRow[];
}

const n = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);
const day = (at: Date) => at.toISOString().slice(0, 10);
const userHref = (id: string) => `/admin/admin/users/${id}`;
const olderThan = (at: Date, now: Date, days: number) => at.getTime() < now.getTime() - days * DAY_MS;

export const SETUP_DAYS = 7;
export const REPLY_DAYS = 2;
export const REMINDER_DAYS = 3;

/** Accounts that signed up more than a week ago and still have no plan. */
export function stuckInSetup(facts: AdminFacts, now: Date): Check {
  const stuck = facts.users.filter((u) => !u.planId && olderThan(u.createdAt, now, SETUP_DAYS)).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return {
    id: "setup",
    title: `Accounts in setup for more than ${SETUP_DAYS} days`,
    level: stuck.length ? "warn" : "ok",
    found: stuck.length ? `${n(stuck.length, "account has", "accounts have")} no plan yet.` : `No account has waited more than ${SETUP_DAYS} days to choose a plan.`,
    todo: stuck.length ? "Each signed up and stopped at choosing a plan. Send them the free class invite, or delete the accounts that won't come back from Users." : null,
    rows: stuck.map((u) => ({ text: `${u.name || "No name"} · ${u.email}`, note: `Signed up ${day(u.createdAt)}`, href: userHref(u.id), actions: [{ kind: "class-invite", userId: u.id }] })),
  };
}

const stripeActions = (customerId: string | null): RowAction[] =>
  customerId ? [{ kind: "stripe-check", customerId }, { kind: "stripe-open", customerId }] : [];

/** Subscriptions whose last payment failed (`past_due`, or `unpaid` once Stripe has stopped retrying). */
export function pastDue(facts: AdminFacts): Check {
  const late = facts.users.filter((u) => u.subscriptionStatus === "past_due" || u.subscriptionStatus === "unpaid");
  return {
    id: "past-due",
    title: "Subscriptions past due",
    level: late.length ? "fail" : "ok",
    found: late.length ? `${n(late.length, "subscription has", "subscriptions have")} a payment that failed.` : "No subscription has a failed payment.",
    todo: late.length ? "Press Check with Stripe to load what Stripe has now. When the payment still failed, open the customer in Stripe, then write to the player." : null,
    rows: late.map((u) => ({ text: `${u.name || "No name"} · ${u.email}`, note: `Stripe status: ${u.subscriptionStatus}`, href: userHref(u.id), actions: stripeActions(u.stripeCustomerId) })),
  };
}

/** Accounts with a Stripe customer (made at their first Checkout) and no subscription status on record. */
export function customerNoStatus(facts: AdminFacts): Check {
  const open = facts.users.filter((u) => u.stripeCustomerId && !u.subscriptionStatus);
  return {
    id: "customer-no-status",
    title: "Stripe customers with no subscription",
    level: open.length ? "warn" : "ok",
    found: open.length
      ? `${n(open.length, "account has", "accounts have")} a Stripe customer and no subscription on record.`
      : "Every account with a Stripe customer has a subscription on record.",
    todo: open.length ? "Each opened Checkout. Either they left before paying, or Stripe's message about the subscription never arrived. Press Check with Stripe to load what Stripe has: a row that stays here left before paying." : null,
    rows: open.map((u) => ({ text: `${u.name || "No name"} · ${u.email}`, note: `Customer ${u.stripeCustomerId}`, href: userHref(u.id), actions: stripeActions(u.stripeCustomerId) })),
  };
}

/** Payments whose account is gone, or was never matched. */
export function paymentsNoUser(facts: AdminFacts): Check {
  const loose = facts.payments.filter((p) => !p.userId && !p.refundedAt).sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());
  return {
    id: "payments-no-user",
    title: "Payments with no account",
    level: loose.length ? "warn" : "ok",
    found: loose.length ? `${n(loose.length, "payment has", "payments have")} no account.` : "Every payment has its account.",
    todo: loose.length ? "A payment keeps its record when its account is deleted, so an old one needs nothing. For a new one, look the invoice up in Stripe to see who paid, and refund it when they ask." : null,
    rows: loose.map((p) => ({
      text: p.id,
      note: `${money(p.amountCents, p.currency)} · paid ${day(p.paidAt)}`,
      ...(p.amountCents > 0 ? { actions: [{ kind: "refund" as const, invoiceId: p.id, amount: money(p.amountCents, p.currency) }] } : {}),
    })),
  };
}

/** Open threads where the sender wrote last, more than two days ago. */
export function waitingThreads(facts: AdminFacts, now: Date): Check {
  const late = facts.threads.filter((t) => waitingOnUs(t) && olderThan(t.lastUserAt!, now, REPLY_DAYS)).sort((a, b) => a.lastUserAt!.getTime() - b.lastUserAt!.getTime());
  return {
    id: "messages",
    title: `Messages waiting more than ${REPLY_DAYS} days`,
    level: late.length ? "warn" : "ok",
    found: late.length ? `${n(late.length, "message is", "messages are")} waiting for a reply.` : `No message has waited more than ${REPLY_DAYS} days for a reply.`,
    todo: late.length ? "Open each one in Messages and reply, or press Close when there is nothing to answer." : null,
    rows: late.map((t) => ({ text: t.email ?? "No email", note: `Waiting since ${day(t.lastUserAt!)}`, href: `/admin/admin/messages?thread=${t.id}`, actions: [{ kind: "close-thread", threadId: t.id }] })),
  };
}

/**
 * Daily reminders that are on, were set more than three days ago and have had no email in three days. One such
 * reminder is often a player with nothing left to practice that day; none sent at all means the run has stopped.
 */
export function quietReminders(facts: AdminFacts, now: Date): Check {
  const cut = day(new Date(now.getTime() - REMINDER_DAYS * DAY_MS));
  const on = facts.reminders.filter((r) => r.enabled);
  const sent = on.filter((r) => r.sentOn && r.sentOn >= cut);
  const quiet = on.filter((r) => (!r.sentOn || r.sentOn < cut) && olderThan(r.updatedAt, now, REMINDER_DAYS));
  const by = new Map(facts.users.map((u) => [u.id, u]));
  const stopped = quiet.length > 0 && sent.length === 0;
  const title = "Daily reminders";
  if (!on.length) return { id: "reminders", title, level: "ok", found: "No account has its daily reminder on.", todo: null, rows: [] };
  if (!quiet.length) {
    return { id: "reminders", title, level: "ok", found: `${n(on.length, "reminder is", "reminders are")} on, and none has gone ${REMINDER_DAYS} days without an email.`, todo: null, rows: [] };
  }
  return {
    id: "reminders",
    title,
    level: stopped ? "fail" : "warn",
    found: stopped
      ? `${n(on.length, "reminder is", "reminders are")} on and no email has gone out in ${REMINDER_DAYS} days.`
      : `${n(quiet.length, "reminder is", "reminders are")} on with no email in ${REMINDER_DAYS} days. ${n(sent.length, "other has", "others have")} had one.`,
    todo: stopped
      ? "The reminder run may have stopped. Check that the scheduler still calls /api/cron/reminders, and that CRON_SECRET, SERVER_SIGNING_KEY and RESEND_API_KEY are set."
      : "A player with nothing left to practice that day gets no email, so this can be right. Open the account to see if they have a plan.",
    rows: quiet.map((r) => {
      const u = by.get(r.userId);
      return { text: u ? `${u.name || "No name"} · ${u.email}` : r.userId, note: r.sentOn ? `Last email ${r.sentOn}` : "No email yet", href: userHref(r.userId) };
    }),
  };
}

/** The ids of the seed files' exercises and choices, and of the curated ones the database holds. */
export interface LibraryFacts {
  seed: { blocks: string[]; choices: string[]; skipped: string[] };
  stored: { blocks: string[]; choices: string[] };
}

const missing = (want: string[], have: string[]) => {
  const set = new Set(have);
  return want.filter((id) => !set.has(id));
};

/** The exercise library in the database against the seed files (`npm run db:seed-blocks` writes one from the other). */
export function libraryInStep(lib: LibraryFacts): Check {
  const title = "Exercise library";
  const { seed, stored } = lib;
  if (seed.skipped.length) {
    return {
      id: "library",
      title,
      level: "fail",
      found: `${n(seed.skipped.length, "seed file doesn't", "seed files don't")} read as an exercise.`,
      todo: "Fix the files in src/features/library/seed/blocks. Until then npm run db:seed-blocks writes nothing.",
      rows: seed.skipped.map((id) => ({ text: id })),
    };
  }
  const noBlock = missing(seed.blocks, stored.blocks);
  const noChoice = missing(seed.choices, stored.choices).filter((id) => !noBlock.some((b) => id.startsWith(`${b}/`)));
  const extraBlock = missing(stored.blocks, seed.blocks);
  const extraChoice = missing(stored.choices, seed.choices).filter((id) => !extraBlock.some((b) => id.startsWith(`${b}/`)));
  const rows: CheckRow[] = [
    ...noBlock.map((id) => ({ text: id, note: "Not in the database" })),
    ...noChoice.map((id) => ({ text: id, note: "Choice not in the database" })),
    ...extraBlock.map((id) => ({ text: id, note: "No seed file" })),
    ...extraChoice.map((id) => ({ text: id, note: "Choice not in its seed file" })),
  ];
  if (!rows.length) {
    return { id: "library", title, level: "ok", found: `The database has all ${n(seed.blocks.length, "seed exercise", "seed exercises")} and ${n(seed.choices.length, "choice", "choices")}.`, todo: null, rows };
  }
  const gone = noBlock.length + noChoice.length;
  const parts = [
    ...(noBlock.length ? [`${n(noBlock.length, "seed exercise is", "seed exercises are")} not in the database`] : []),
    ...(noChoice.length ? [`${n(noChoice.length, "choice is", "choices are")} not in the database`] : []),
    ...(extraBlock.length ? [`${n(extraBlock.length, "exercise in the database has", "exercises in the database have")} no seed file`] : []),
    ...(extraChoice.length ? [`${n(extraChoice.length, "choice in the database is", "choices in the database are")} not in a seed file`] : []),
  ];
  return {
    id: "library",
    title,
    level: gone ? "fail" : "warn",
    found: `${parts.join(". ")}. The seed files hold ${n(seed.blocks.length, "exercise", "exercises")}, the database ${stored.blocks.length}.`,
    todo: "Run npm run db:seed-blocks against this database.",
    rows,
  };
}

/** One server setting the check looks for, by name. */
export interface Setting {
  name: string;
  /** Another name that does the same job. */
  or?: string;
  what: string;
  /** "always": the app needs it. "payments": needed once STRIPE_ENABLED is true. "optional": the app runs without it. */
  need: "always" | "payments" | "optional";
}

export const SETTINGS: Setting[] = [
  { name: "DATABASE_URL", what: "The database: accounts and everything they save.", need: "always" },
  { name: "AUTH_URL", what: "The site's address in emailed links and in Stripe's way back.", need: "always" },
  { name: "RESEND_API_KEY", what: "Sends email: log-in codes, daily reminders, messages.", need: "always" },
  { name: "SERVER_SIGNING_KEY", what: "Signs the turn-off link in a reminder email. Without it no reminder goes out.", need: "always" },
  { name: "CRON_SECRET", what: "Lets the scheduler start the reminder run.", need: "always" },
  { name: "MUSICKIT_BLOB_READ_WRITE_TOKEN", or: "BLOB_READ_WRITE_TOKEN", what: "The file store: players' videos and teachers' photos.", need: "always" },
  { name: "STRIPE_ENABLED", what: "Payments are on when it is true.", need: "optional" },
  { name: "STRIPE_SECRET_KEY", what: "Talks to Stripe: Checkout, subscriptions, paid lessons.", need: "payments" },
  { name: "STRIPE_WEBHOOK_SECRET", what: "Proves a message about a payment came from Stripe.", need: "payments" },
  { name: "STRIPE_EARLY_COUPON", what: "The coupon that takes the early price off at Checkout.", need: "optional" },
  { name: "CALENDLY_CLASS_BOOKING_URL", what: "The Calendly page the free class invite links to (/admin/admin/class-invites).", need: "optional" },
  { name: "GOOGLE_CLIENT_ID", what: "Log in with Google.", need: "optional" },
  { name: "GOOGLE_CLIENT_SECRET", what: "Log in with Google.", need: "optional" },
];

type Env = Record<string, string | undefined>;
const has = (env: Env, name?: string) => !!name && !!env[name]?.trim();

/**
 * Which settings the server has, by name only. A missing one the app needs is a problem in production and a warning
 * elsewhere (a development machine often runs without email or the file store); the Stripe ones are needed once
 * `STRIPE_ENABLED` is true.
 */
export function settingsPresent(env: Env, production: boolean, settings: Setting[] = SETTINGS): Check {
  const paying = env.STRIPE_ENABLED?.trim() === "true";
  const needed = (s: Setting) => s.need === "always" || (s.need === "payments" && paying);
  const state = settings.map((s) => ({ s, set: has(env, s.name) || has(env, s.or), needed: needed(s) }));
  const gone = state.filter((x) => x.needed && !x.set);
  return {
    id: "settings",
    title: "Server settings",
    level: gone.length ? (production ? "fail" : "warn") : "ok",
    found: gone.length
      ? `${n(gone.length, "setting the app needs is", "settings the app needs are")} not set: ${gone.map((x) => x.s.name).join(", ")}.`
      : `Every setting the app needs is set${paying ? "" : ". Payments are off, so the Stripe keys aren't needed"}.`,
    todo: gone.length ? (production ? "Add each one to the server's environment and deploy again." : "This server is not the live one, where some may be left out on purpose. On the live site, add each one and deploy again.") : null,
    rows: state.map(({ s, set, needed }) => ({ text: `${s.name}: ${set ? "set" : needed ? "not set" : "not set, not needed"}`, note: s.what })),
  };
}

/** Every check, in the order the page lists them. */
export function healthChecks(facts: AdminFacts, library: LibraryFacts, env: Env, production: boolean, now: Date): Check[] {
  return [
    stuckInSetup(facts, now),
    pastDue(facts),
    customerNoStatus(facts),
    paymentsNoUser(facts),
    waitingThreads(facts, now),
    quietReminders(facts, now),
    libraryInStep(library),
    settingsPresent(env, production),
  ];
}

/** "2 problems, 1 warning, 5 OK": the line over the list. */
export function tally(checks: Check[]): string {
  const of = (level: Level) => checks.filter((c) => c.level === level).length;
  const parts = [
    ...(of("fail") ? [n(of("fail"), "problem", "problems")] : []),
    ...(of("warn") ? [n(of("warn"), "warning", "warnings")] : []),
    ...(of("ok") ? [`${of("ok")} OK`] : []),
  ];
  return parts.join(", ");
}
