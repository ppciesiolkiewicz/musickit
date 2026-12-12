/**
 * The numbers on /admin/admin/overview, worked out from plain rows (`AdminFacts`, read by `server/reads.ts`). Pure: no
 * database, no clock but the `now` it is given.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface FactUser {
  id: string;
  name: string;
  email: string;
  role: string;
  /** Null until the account chooses a plan on /account/setup. */
  planId: string | null;
  stripeCustomerId: string | null;
  subscriptionStatus: string | null;
  createdAt: Date;
}

export interface FactPayment {
  id: string;
  userId: string | null;
  amountCents: number;
  currency: string;
  paidAt: Date;
  /** When it was refunded from /admin/admin/transactions; null or missing while it stands. */
  refundedAt?: Date | null;
}

/** A paid lesson or package (`bookings` or `booking_purchases` with `paid_at`). */
export interface FactLesson {
  paidCents: number | null;
  currency: string | null;
  paidAt: Date;
  refundOwedAt: Date | null;
  refundedAt: Date | null;
}

export interface FactThread {
  id: string;
  userId: string | null;
  /** The sender's email: the account's, or the one a visitor typed in the contact form. */
  email: string | null;
  status: string;
  lastUserAt: Date | null;
  lastAdminAt: Date | null;
}

export interface FactReminder {
  userId: string;
  enabled: boolean;
  /** The local date (yyyy-mm-dd) the email last went out. */
  sentOn: string | null;
  updatedAt: Date;
}

/** Everything the overview and the health checks read from the database. */
export interface AdminFacts {
  users: FactUser[];
  plans: { id: string; name: string }[];
  /** When each account was last seen: the newest `last_seen_at` of its sessions. */
  seen: { userId: string; at: Date }[];
  /** When each account last practised: its newest progress entry or day-timer save. */
  practised: { userId: string; at: Date }[];
  /** The accounts whose plan document holds a running plan. */
  running: string[];
  payments: FactPayment[];
  lessons: FactLesson[];
  threads: FactThread[];
  /** One row per teacher and student pair. */
  teaching: { teacherId: string; studentId: string }[];
  reminders: FactReminder[];
}

export interface Count {
  key: string;
  label: string;
  count: number;
}

export interface Money {
  currency: string;
  cents: number;
}

export interface Overview {
  accounts: { total: number; week: number; month: number; inSetup: number; byRole: Count[]; byPlan: Count[] };
  subscriptions: Count[];
  payments: { month: Money[]; monthCount: number; all: Money[]; allCount: number };
  lessons: { sold: number; soldMonth: number; paid: Money[]; refundOwed: number; refunded: number };
  use: { seenWeek: number; seenMonth: number; practisedWeek: number; practisedMonth: number; running: number };
  inbox: { open: number; waiting: number };
  teachers: { count: number; withStudents: number; students: number; list: { id: string; name: string; students: number }[] };
  /** The last 12 weeks, oldest first; a week starts on Monday (UTC). */
  signUps: { weekOf: string; count: number }[];
}

const ROLE_LABELS: Record<string, string> = { student: "Student", teacher: "Teacher", owner: "Owner" };

/** Stripe's statuses in the order the page lists them, with the words it shows. Any other status is shown as Stripe writes it. */
export const SUBSCRIPTION_LABELS: Record<string, string> = {
  trialing: "Trialing",
  active: "Active",
  past_due: "Past due",
  canceled: "Cancelled",
};

/** "A$12.50", "US$5.00", "EUR 9.00": cents as money, the currency always named. */
export function money(cents: number, currency: string): string {
  const code = currency.toUpperCase();
  const amount = (cents / 100).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (code === "AUD") return `A$${amount}`;
  if (code === "USD") return `US$${amount}`;
  return `${code} ${amount}`;
}

/** The Monday (UTC) of the week `at` is in, as yyyy-mm-dd. */
export function weekOf(at: Date): string {
  const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Sums by currency, largest first. Currency codes are compared in upper case. */
export function sumByCurrency(rows: { cents: number; currency: string }[]): Money[] {
  const by = new Map<string, number>();
  for (const r of rows) by.set(r.currency.toUpperCase(), (by.get(r.currency.toUpperCase()) ?? 0) + r.cents);
  return [...by].map(([currency, cents]) => ({ currency, cents })).sort((a, b) => b.cents - a.cents || a.currency.localeCompare(b.currency));
}

const since = (now: Date, days: number) => now.getTime() - days * DAY_MS;
const within = (at: Date, now: Date, days: number) => at.getTime() >= since(now, days);

/** A thread we haven't answered: open, and the sender wrote last. */
export const waitingOnUs = (t: FactThread): boolean => t.status === "open" && !!t.lastUserAt && (!t.lastAdminAt || t.lastAdminAt.getTime() < t.lastUserAt.getTime());

export function overview(facts: AdminFacts, now: Date): Overview {
  const { users } = facts;

  const byRole: Count[] = Object.keys(ROLE_LABELS)
    .map((key) => ({ key, label: ROLE_LABELS[key], count: users.filter((u) => u.role === key).length }))
    .filter((c) => c.count > 0);

  const planName = new Map(facts.plans.map((p) => [p.id, p.name]));
  const planCounts = new Map<string, number>();
  for (const u of users) if (u.planId) planCounts.set(u.planId, (planCounts.get(u.planId) ?? 0) + 1);
  const byPlan: Count[] = [...planCounts]
    .map(([key, count]) => ({ key, label: planName.get(key) ?? key, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const statusCounts = new Map<string, number>();
  for (const u of users) if (u.subscriptionStatus) statusCounts.set(u.subscriptionStatus, (statusCounts.get(u.subscriptionStatus) ?? 0) + 1);
  const known = Object.keys(SUBSCRIPTION_LABELS);
  const subscriptions: Count[] = [
    ...known.map((key) => ({ key, label: SUBSCRIPTION_LABELS[key], count: statusCounts.get(key) ?? 0 })),
    ...[...statusCounts].filter(([key]) => !known.includes(key)).map(([key, count]) => ({ key, label: key, count })).sort((a, b) => a.key.localeCompare(b.key)),
  ];

  // a trial's first invoice is paid at 0 and kept as the record of its start: it is no payment received
  const paid = facts.payments.filter((p) => p.amountCents > 0);
  const paidMonth = paid.filter((p) => within(p.paidAt, now, 30));
  const cents = (rows: FactPayment[]) => sumByCurrency(rows.map((p) => ({ cents: p.amountCents, currency: p.currency })));

  const lessons = facts.lessons;
  const lessonMoney = sumByCurrency(lessons.filter((l) => l.paidCents && l.currency).map((l) => ({ cents: l.paidCents!, currency: l.currency! })));

  const count = (rows: { at: Date }[], days: number) => rows.filter((r) => within(r.at, now, days)).length;

  const students = new Map<string, number>();
  for (const t of facts.teaching) students.set(t.teacherId, (students.get(t.teacherId) ?? 0) + 1);
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const list = [...students]
    .map(([id, n]) => ({ id, name: nameOf.get(id) ?? "", students: n }))
    .sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));

  const weeks = Array.from({ length: 12 }, (_, i) => weekOf(new Date(now.getTime() - (11 - i) * 7 * DAY_MS)));
  const perWeek = new Map<string, number>();
  for (const u of users) perWeek.set(weekOf(u.createdAt), (perWeek.get(weekOf(u.createdAt)) ?? 0) + 1);

  return {
    accounts: {
      total: users.length,
      week: users.filter((u) => within(u.createdAt, now, 7)).length,
      month: users.filter((u) => within(u.createdAt, now, 30)).length,
      inSetup: users.filter((u) => !u.planId).length,
      byRole,
      byPlan,
    },
    subscriptions,
    payments: { month: cents(paidMonth), monthCount: paidMonth.length, all: cents(paid), allCount: paid.length },
    lessons: {
      sold: lessons.length,
      soldMonth: lessons.filter((l) => within(l.paidAt, now, 30)).length,
      paid: lessonMoney,
      refundOwed: lessons.filter((l) => l.refundOwedAt && !l.refundedAt).length,
      refunded: lessons.filter((l) => l.refundedAt).length,
    },
    use: {
      seenWeek: count(facts.seen, 7),
      seenMonth: count(facts.seen, 30),
      practisedWeek: count(facts.practised, 7),
      practisedMonth: count(facts.practised, 30),
      running: facts.running.length,
    },
    inbox: { open: facts.threads.filter((t) => t.status === "open").length, waiting: facts.threads.filter(waitingOnUs).length },
    teachers: { count: users.filter((u) => u.role === "teacher").length, withStudents: list.length, students: facts.teaching.length, list },
    signUps: weeks.map((w) => ({ weekOf: w, count: perWeek.get(w) ?? 0 })),
  };
}
