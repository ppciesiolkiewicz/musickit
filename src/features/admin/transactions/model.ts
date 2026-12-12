import { money, sumByCurrency, type Count, type Money } from "../overview/model";

/** One paid invoice as the payments table holds it, with its account's name and email (null once the account is deleted). */
export interface FactTransaction {
  id: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  planId: string | null;
  billing: "month" | "year" | null;
  amountCents: number;
  currency: string;
  reason: string | null;
  number: string | null;
  invoiceUrl: string | null;
  paidAt: Date;
  refundedAt: Date | null;
}

export interface TransactionFacts {
  transactions: FactTransaction[];
  /** The plans, in the order the plans table lists them. */
  plans: { id: string; name: string }[];
  /** Each account's plan (null before it chooses one). */
  accountPlans: (string | null)[];
}

export interface TransactionRow {
  id: string;
  userId: string | null;
  paidAt: Date;
  who: string;
  email: string | null;
  planName: string;
  billing: string;
  amount: string;
  reason: string;
  number: string | null;
  invoiceUrl: string | null;
  /** When it was refunded from here; null while it stands. */
  refundedAt: Date | null;
}

export interface Transactions {
  rows: TransactionRow[];
  /** Everything paid, summed by currency (trial invoices at 0 are not counted). */
  totals: Money[];
  /** Accounts on each plan; the first is those still in setup, with no plan chosen. */
  plans: Count[];
}

const REASON_LABELS: Record<string, string> = {
  subscription_create: "New subscription",
  subscription_cycle: "Renewal",
  subscription_update: "Plan change",
};

const BILLING_LABELS: Record<string, string> = { month: "Monthly", year: "Yearly" };

/** Paid invoices, newest first, and the accounts on each plan. A trial's $0 invoice marks the start and is left out. */
export function transactions(facts: TransactionFacts): Transactions {
  const planName = new Map(facts.plans.map((p) => [p.id, p.name]));
  const paid = facts.transactions.filter((t) => t.amountCents > 0).sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());

  const rows: TransactionRow[] = paid.map((t) => ({
    id: t.id,
    userId: t.userId,
    paidAt: t.paidAt,
    who: t.userId ? (t.name ?? "") : "Deleted account",
    email: t.email,
    planName: t.planId ? (planName.get(t.planId) ?? t.planId) : "Unknown plan",
    billing: t.billing ? (BILLING_LABELS[t.billing] ?? t.billing) : "",
    amount: money(t.amountCents, t.currency),
    reason: t.reason ? (REASON_LABELS[t.reason] ?? t.reason) : "",
    number: t.number,
    invoiceUrl: t.invoiceUrl,
    refundedAt: t.refundedAt,
  }));

  const counts = new Map<string, number>();
  for (const p of facts.accountPlans) counts.set(p ?? "", (counts.get(p ?? "") ?? 0) + 1);
  const plans: Count[] = [
    { key: "", label: "Still in setup, with no plan chosen", count: counts.get("") ?? 0 },
    ...facts.plans.map((p) => ({ key: p.id, label: p.name, count: counts.get(p.id) ?? 0 })),
  ];
  // an account on a plan the table no longer lists still counts
  for (const [id, count] of counts) if (id && !planName.has(id)) plans.push({ key: id, label: id, count });

  return {
    rows,
    totals: sumByCurrency(paid.map((t) => ({ cents: t.amountCents, currency: t.currency }))),
    plans,
  };
}
