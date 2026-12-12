import { test } from "node:test";
import assert from "node:assert/strict";
import { transactions, type FactTransaction } from "./model";

const pay = (id: string, over: Partial<FactTransaction> = {}): FactTransaction => ({
  id,
  userId: "u1",
  name: "Ann",
  email: "ann@example.com",
  planId: "student",
  billing: "month",
  amountCents: 1200,
  currency: "aud",
  reason: "subscription_cycle",
  number: "INV-1",
  invoiceUrl: "https://example.com/i",
  paidAt: new Date("2026-12-01T00:00:00Z"),
  refundedAt: null,
  ...over,
});

const facts = {
  plans: [
    { id: "student", name: "Student" },
    { id: "teacher", name: "Teacher" },
  ],
  accountPlans: ["student", "student", "teacher", null],
};

test("lists only paid invoices, newest first, with names and amounts", () => {
  const v = transactions({
    ...facts,
    transactions: [
      pay("old", { paidAt: new Date("2026-11-01T00:00:00Z") }),
      pay("trial", { amountCents: 0, reason: "subscription_create" }),
      pay("new", { paidAt: new Date("2026-12-05T00:00:00Z"), planId: "teacher", billing: "year", amountCents: 9900, reason: "subscription_create" }),
    ],
  });
  assert.deepEqual(v.rows.map((r) => r.id), ["new", "old"]);
  assert.equal(v.rows[0].planName, "Teacher");
  assert.equal(v.rows[0].billing, "Yearly");
  assert.equal(v.rows[0].reason, "New subscription");
  assert.equal(v.rows[0].amount, "A$99.00");
  assert.equal(v.rows[1].who, "Ann");
});

test("a deleted account's payment says so and has no link", () => {
  const v = transactions({ ...facts, transactions: [pay("x", { userId: null, name: null, email: null })] });
  assert.equal(v.rows[0].who, "Deleted account");
  assert.equal(v.rows[0].userId, null);
});

test("totals sum paid invoices by currency, not the trial", () => {
  const v = transactions({
    ...facts,
    transactions: [pay("a", { amountCents: 1000 }), pay("b", { amountCents: 500 }), pay("c", { amountCents: 0 }), pay("d", { currency: "usd", amountCents: 300 })],
  });
  assert.deepEqual(v.totals, [
    { currency: "AUD", cents: 1500 },
    { currency: "USD", cents: 300 },
  ]);
});

test("accounts per plan include no plan yet and a plan no longer listed", () => {
  const v = transactions({ ...facts, accountPlans: [...facts.accountPlans, "gone"], transactions: [] });
  assert.deepEqual(v.plans, [
    { key: "", label: "Still in setup, with no plan chosen", count: 1 },
    { key: "student", label: "Student", count: 2 },
    { key: "teacher", label: "Teacher", count: 1 },
    { key: "gone", label: "gone", count: 1 },
  ]);
});
