import { test } from "node:test";
import assert from "node:assert/strict";
import { isFreePlanId, isLive, mustPay, offersCheckout, onPlanNow, paidThroughCheckout } from "./billing";
import { FREE_PLAN_ID, INDIEAPPCIRCLE_PLAN_ID, type Plan } from "./plans";

const plan = (id: string, over: Partial<Plan> = {}): Plan => ({
  id, name: id, role: "student", monthCents: 599, yearCents: 3600, trialDays: 30, students: 0, extraStudents: 0,
  autoplansPerMonth: 0, batch: false, enabled: true, sort: 0, ...over,
});

test("payments off: nobody must pay", () => {
  assert.equal(mustPay({ planId: "student", paymentExempt: false, subscriptionStatus: null }, false), false);
});

test("payments on: a paid plan with no live subscription must pay; exempt, live or free plans don't", () => {
  const u = { planId: "student", paymentExempt: false, subscriptionStatus: null };
  assert.equal(mustPay(u, true), true);
  assert.equal(mustPay({ ...u, paymentExempt: true }, true), false, "had a plan before payments");
  assert.equal(mustPay({ ...u, subscriptionStatus: "trialing" }, true), false);
  assert.equal(mustPay({ ...u, subscriptionStatus: "past_due" }, true), false, "Stripe is still retrying");
  assert.equal(mustPay({ ...u, subscriptionStatus: "canceled" }, true), true);
  assert.equal(mustPay({ ...u, planId: "taught" }, true), false);
  assert.equal(mustPay({ ...u, planId: null }, true), false, "no plan yet is setup, not payment");
});

test("which plans go through Checkout", () => {
  assert.equal(paidThroughCheckout(plan("student"), "month"), true);
  assert.equal(paidThroughCheckout(plan("teacher-unlimited", { students: null, monthCents: 0, yearCents: 0 }), "year"), false);
  assert.equal(paidThroughCheckout(plan("personal-demo"), "year"), false);
  assert.equal(paidThroughCheckout(plan("x", { monthCents: 0 }), "month"), false);
  assert.ok(isFreePlanId("teacher-demo"));
  assert.ok(!isLive(null) && isLive("active") && !isLive("incomplete"));
});

test("free plan never goes through Checkout", () => {
  assert.equal(isFreePlanId(FREE_PLAN_ID), true);
  assert.equal(mustPay({ planId: FREE_PLAN_ID, paymentExempt: false, subscriptionStatus: null }, true), false);
});

test("an ended code plan reads as Free", () => {
  const u = { planId: INDIEAPPCIRCLE_PLAN_ID, planEndsAt: new Date("2026-01-01") };
  assert.equal(onPlanNow(u, new Date("2026-02-01")).planId, FREE_PLAN_ID);
  assert.equal(onPlanNow(u, new Date("2025-12-01")).planId, INDIEAPPCIRCLE_PLAN_ID);
});

test("Pay for … shows for a move, an exempt account or a lapsed payer, and never for a free pick", () => {
  const base = { pays: true, changes: false };
  assert.equal(offersCheckout(base), false, "same plan, nothing special");
  assert.equal(offersCheckout({ ...base, changes: true }), true);
  assert.equal(offersCheckout({ ...base, paymentExempt: true }), true);
  assert.equal(offersCheckout({ ...base, needsPayment: true }), true, "lapsed: the way back to paying");
  assert.equal(offersCheckout({ pays: false, changes: true, needsPayment: true }), false, "a plan with nothing to pay");
});
