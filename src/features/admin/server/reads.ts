import { and, eq, isNotNull, max, sql } from "drizzle-orm";
import { auth } from "@/features/account/server/http";
import { curatedBlocks } from "@/features/userData/server/seedBlocks";
import { getDb } from "@/lib/db/client";
import { blocks, bookingPurchases, bookings, choices, messageThreads, payments, planDayTimes, progressEntries, reminders, sessions, teacherStudents, userDocuments, users } from "@/lib/db/schema";
import type { LibraryFacts } from "../health/model";
import type { AdminFacts } from "../overview/model";
import type { TransactionFacts } from "../transactions/model";

/**
 * What the overview and the health page read from the database: every account and plan through `AuthRepo`, and the
 * rest (payments, paid lessons, threads, reminders, who practised, who teaches whom) as a few plain selects, since no
 * repo lists them across accounts. Read-only. Null when the site has no database.
 */

/** How long a read may take before the page says it failed. */
const READ_MS = 20_000;

function inTime<T>(work: Promise<T>, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} took more than ${READ_MS / 1000}s`)), READ_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

const newest = (rows: { userId: string; at: Date | null }[]) => {
  const by = new Map<string, Date>();
  for (const r of rows) if (r.at && (by.get(r.userId)?.getTime() ?? 0) < r.at.getTime()) by.set(r.userId, r.at);
  return [...by].map(([userId, at]) => ({ userId, at }));
};

export async function adminFacts(): Promise<AdminFacts | null> {
  const db = getDb();
  const deps = auth();
  if (!db || !deps) return null;
  const paid = { paidCents: bookings.paidCents, currency: bookings.currency, paidAt: bookings.paidAt, refundOwedAt: bookings.refundOwedAt, refundedAt: bookings.refundedAt };
  const paidPackage = { paidCents: bookingPurchases.paidCents, currency: bookingPurchases.currency, paidAt: bookingPurchases.paidAt, refundOwedAt: bookingPurchases.refundOwedAt, refundedAt: bookingPurchases.refundedAt };
  const [userRows, plans, seen, progress, timed, running, paymentRows, lessonRows, packageRows, threads, teaching, reminderRows] = await inTime(
    Promise.all([
      deps.repo.listUsers(),
      deps.repo.listPlans(),
      db.select({ userId: sessions.userId, at: max(sessions.lastSeenAt) }).from(sessions).groupBy(sessions.userId),
      db.select({ userId: progressEntries.userId, at: max(progressEntries.updatedAt) }).from(progressEntries).groupBy(progressEntries.userId),
      db.select({ userId: planDayTimes.userId, at: max(planDayTimes.updatedAt) }).from(planDayTimes).groupBy(planDayTimes.userId),
      // the document is never loaded: only whether it holds a running plan
      db.select({ userId: userDocuments.userId }).from(userDocuments).where(and(eq(userDocuments.kind, "plan"), sql`jsonb_typeof(${userDocuments.data} -> 'current') = 'object'`)),
      db.select({ id: payments.id, userId: payments.userId, amountCents: payments.amountCents, currency: payments.currency, paidAt: payments.paidAt, refundedAt: payments.refundedAt }).from(payments),
      // a lesson of a package is paid for by the package, so it has no `paid_at` of its own
      db.select(paid).from(bookings).where(isNotNull(bookings.paidAt)),
      db.select(paidPackage).from(bookingPurchases).where(isNotNull(bookingPurchases.paidAt)),
      db
        .select({ id: messageThreads.id, userId: messageThreads.userId, email: sql<string | null>`coalesce(${users.email}, ${messageThreads.email})`, status: messageThreads.status, lastUserAt: messageThreads.lastUserAt, lastAdminAt: messageThreads.lastAdminAt })
        .from(messageThreads)
        .leftJoin(users, eq(users.id, messageThreads.userId)),
      db.select({ teacherId: teacherStudents.teacherId, studentId: teacherStudents.studentId }).from(teacherStudents),
      db.select({ userId: reminders.userId, enabled: reminders.enabled, sentOn: reminders.sentOn, updatedAt: reminders.updatedAt }).from(reminders),
    ]),
    "Reading the database",
  );
  return {
    users: userRows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, planId: u.planId, stripeCustomerId: u.stripeCustomerId, subscriptionStatus: u.subscriptionStatus, createdAt: u.createdAt })),
    plans: plans.map((p) => ({ id: p.id, name: p.name })),
    seen: newest(seen),
    practised: newest([...progress, ...timed]),
    running: running.map((r) => r.userId),
    payments: paymentRows,
    lessons: [...lessonRows, ...packageRows].map((l) => ({ ...l, paidAt: l.paidAt! })),
    threads,
    teaching,
    reminders: reminderRows,
  };
}

/** The seed files' exercises and choices beside the curated ones the database holds, by id. Null with no database. */
export async function libraryFacts(): Promise<LibraryFacts | null> {
  const db = getDb();
  if (!db) return null;
  const seed = curatedBlocks();
  const [storedBlocks, storedChoices] = await inTime(
    Promise.all([
      db.select({ id: blocks.id }).from(blocks).where(eq(blocks.kind, "curated")),
      db.select({ id: choices.id }).from(choices),
    ]),
    "Reading the library",
  );
  return {
    seed: { blocks: seed.blocks.map((b) => b.id), choices: seed.blocks.flatMap((b) => b.choices.map((c) => c.id)), skipped: seed.skipped },
    stored: { blocks: storedBlocks.map((b) => b.id), choices: storedChoices.map((c) => c.id) },
  };
}

/** The paid invoices with their account's name and email, the plans, and each account's plan, for /admin/admin/transactions. Null with no database. */
export async function transactionFacts(): Promise<TransactionFacts | null> {
  const db = getDb();
  const deps = auth();
  if (!db || !deps) return null;
  const [rows, plans, accounts] = await inTime(
    Promise.all([
      db
        .select({
          id: payments.id,
          userId: payments.userId,
          name: users.name,
          email: users.email,
          planId: payments.planId,
          billing: payments.billing,
          amountCents: payments.amountCents,
          currency: payments.currency,
          reason: payments.reason,
          number: payments.number,
          invoiceUrl: payments.invoiceUrl,
          paidAt: payments.paidAt,
          refundedAt: payments.refundedAt,
        })
        .from(payments)
        .leftJoin(users, eq(users.id, payments.userId)),
      deps.repo.listPlans(),
      deps.repo.listUsers(),
    ]),
    "Reading the transactions",
  );
  return {
    transactions: rows.map((r) => ({ ...r, billing: r.billing ?? null })),
    plans: plans.map((p) => ({ id: p.id, name: p.name })),
    accountPlans: accounts.map((u) => u.planId),
  };
}
