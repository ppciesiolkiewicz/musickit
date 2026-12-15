import { test } from "node:test";
import assert from "node:assert/strict";
import type { Plan } from "../plans";
import { authDeps, choosePlan, toAccount } from "./auth";
import { memoryRepo } from "./repo.memory";
import type Stripe from "stripe";
import { recordInvoice, syncSubscription } from "./stripe";

const plan = (id: string, role: Plan["role"] = "student"): Plan => ({
  id, name: id, role, monthCents: 599, yearCents: 3600, trialDays: 30, students: role === "teacher" ? 15 : 0, extraStudents: 0,
  autoplansPerMonth: 0, batch: false, enabled: true, sort: 0,
});
const PLANS = [{ ...plan("free"), monthCents: 0, yearCents: 0, trialDays: 0 }, plan("student"), plan("teacher-basic", "teacher")];

async function userOn(planId: string, exempt: boolean) {
  const store = memoryRepo(PLANS);
  const deps = authDeps(store.repo);
  const u = (await store.repo.createUser({ email: "a@example.com", name: "A", role: "student" }, new Date()))!;
  await store.repo.setUserPlan(u.id, planId, "year", "student", new Date());
  if (exempt) store.users.find((x) => x.id === u.id)!.paymentExempt = true;
  return { store, deps, id: u.id };
}

test("payments on: an unpaid account is on Free, not held on setup; an exempt one isn't; a live subscription lets it in", async () => {
  const { store, id } = await userOn("student", false);
  const row = () => store.users.find((x) => x.id === id)!;
  assert.equal(toAccount(row(), false).needsSetup, false, "payments off: as before");
  assert.deepEqual([toAccount(row(), true).needsSetup, toAccount(row(), true).needsPayment, toAccount(row(), true).paidTools], [false, true, false]);
  await store.repo.setSubscription(id, "sub_1", "trialing", true, new Date());
  assert.deepEqual([toAccount(row(), true).needsSetup, toAccount(row(), true).subscribed], [false, true]);
  row().paymentExempt = true;
  row().subscriptionStatus = "canceled";
  assert.equal(toAccount(row(), true).needsSetup, false, "exempt keeps the plan free");
});

test("an exempt account moving to another paid plan has to pay; a subscriber is sent to the billing portal", async () => {
  const { store, deps, id } = await userOn("student", true);
  const moved = await choosePlan(deps, toAccount(store.users[0], true), "teacher-basic", "year", true);
  assert.ok(moved, "the move goes through; the gate then sends it to Checkout");
  assert.equal(store.users.find((x) => x.id === id)!.paymentExempt, false);
  await store.repo.setSubscription(id, "sub_1", "active", true, new Date());
  assert.equal(await choosePlan(deps, toAccount(store.users[0], true), "student", "month", true), null);
});

test("a paid invoice is kept once as an order, with the plan its price names", async () => {
  const { store, deps, id } = await userOn("student", false);
  await store.repo.setStripeCustomer(id, "cus_1", new Date());
  const invoice = {
    id: "in_1", customer: "cus_1", amount_paid: 299, currency: "usd", billing_reason: "subscription_cycle", number: "A-1",
    hosted_invoice_url: "https://invoice.stripe.com/i/1", status_transitions: { paid_at: 1_790_000_000 },
    parent: { subscription_details: { subscription: "sub_1" } },
    lines: { data: [{ pricing: { price_details: { price: { metadata: { planId: "teacher-basic", billing: "month" } } } } }] },
  } as unknown as Stripe.Invoice;
  await recordInvoice(deps, invoice);
  await recordInvoice(deps, invoice);
  const rows = await store.repo.paymentsOf(id);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].planId, rows[0].billing, rows[0].amountCents, rows[0].stripeSubscriptionId], ["teacher-basic", "month", 299, "sub_1"]);
  assert.equal(rows[0].paidAt.getTime(), 1_790_000_000_000);
});

const sub = (id: string, status: string) => ({ id, status, customer: "cus_1", metadata: {}, items: { data: [] } }) as unknown as Stripe.Subscription;

async function subscriber(exempt = false, role: "student" | "owner" = "student") {
  const made = await userOn("student", exempt);
  await made.store.repo.setStripeCustomer(made.id, "cus_1", new Date());
  await made.store.repo.setSubscription(made.id, "sub_1", "active", false, new Date());
  const row = made.store.users.find((x) => x.id === made.id)!;
  row.role = role;
  return { ...made, row };
}

test("an ended subscription moves the account to Free, an owner staying owner", async () => {
  for (const status of ["canceled", "unpaid", "incomplete_expired"]) {
    const { deps, row } = await subscriber();
    await syncSubscription(deps, sub("sub_1", status));
    assert.deepEqual([row.planId, row.billing, row.role], ["free", "month", "student"], status);
  }
  const { deps, row } = await subscriber(false, "owner");
  await syncSubscription(deps, sub("sub_1", "canceled"));
  assert.deepEqual([row.planId, row.role], ["free", "owner"]);
});

test("a past_due subscription keeps the plan", async () => {
  const { deps, row } = await subscriber();
  await syncSubscription(deps, sub("sub_1", "past_due"));
  assert.equal(row.planId, "student");
});

test("an older cancelled subscription leaves a live newer one alone", async () => {
  const { deps, row } = await subscriber();
  await syncSubscription(deps, sub("sub_0", "canceled"));
  assert.deepEqual([row.planId, row.stripeSubscriptionId], ["student", "sub_1"]);
});

test("an exempt account stays on its plan when a subscription ends", async () => {
  const { deps, row } = await subscriber(true);
  row.paymentExempt = true;
  await syncSubscription(deps, sub("sub_1", "canceled"));
  assert.equal(row.planId, "student");
});

test("with no Free row the plan stays", async () => {
  const store = memoryRepo([plan("student")]);
  const deps = authDeps(store.repo);
  const u = (await store.repo.createUser({ email: "b@example.com", name: "B", role: "student" }, new Date()))!;
  await store.repo.setUserPlan(u.id, "student", "year", "student", new Date());
  await store.repo.setStripeCustomer(u.id, "cus_1", new Date());
  await syncSubscription(deps, sub("sub_1", "canceled"));
  assert.equal(store.users[0].planId, "student");
});

test("a subscriber who moved to a plan that never takes payment keeps it, and its role, when the subscription ends", async () => {
  const { deps, row } = await subscriber();
  row.planId = "teacher-demo";
  row.role = "teacher";
  await syncSubscription(deps, sub("sub_1", "canceled"));
  assert.deepEqual([row.planId, row.role], ["teacher-demo", "teacher"]);
  const code = await subscriber();
  code.row.planId = "indieappcircle-student";
  await syncSubscription(code.deps, sub("sub_1", "canceled"));
  assert.equal(code.row.planId, "indieappcircle-student");
});

test("a late cancel of an older subscription, while the current one is incomplete, leaves the plan and the current subscription", async () => {
  const { deps, row, store, id } = await subscriber();
  await store.repo.setSubscription(id, "sub_2", "incomplete", false, new Date());
  await syncSubscription(deps, sub("sub_1", "canceled"));
  await syncSubscription(deps, sub("sub_1", "canceled"));
  assert.deepEqual([row.planId, row.stripeSubscriptionId, row.subscriptionStatus], ["student", "sub_2", "incomplete"]);
});

test("payments on: a live subscriber can't choose Free; they cancel in Stripe instead", async () => {
  const { deps, store, row } = await subscriber();
  row.stripeSubscriptionId = "sub_1";
  row.subscriptionStatus = "active";
  assert.equal(await choosePlan(deps, toAccount(store.users[0], true), "free", "month", true), null);
  assert.equal(row.planId, "student");
  row.subscriptionStatus = "canceled";
  assert.ok(await choosePlan(deps, toAccount(store.users[0], true), "free", "month", true), "once it has ended, Free is a choice");
});
