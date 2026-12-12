import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, type AdminFacts, type FactUser } from "../overview/model";
import { customerNoStatus, healthChecks, libraryInStep, pastDue, paymentsNoUser, quietReminders, settingsPresent, stuckInSetup, tally, waitingThreads, type LibraryFacts } from "./model";

const NOW = new Date("2026-12-06T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

const user = (id: string, over: Partial<FactUser> = {}): FactUser => ({ id, name: `Name ${id}`, email: `${id}@example.com`, role: "student", planId: "student", stripeCustomerId: null, subscriptionStatus: null, createdAt: ago(100), ...over });
const facts = (over: Partial<AdminFacts> = {}): AdminFacts => ({ users: [], plans: [], seen: [], practised: [], running: [], payments: [], lessons: [], threads: [], teaching: [], reminders: [], ...over });
const LIB: LibraryFacts = { seed: { blocks: ["a", "b"], choices: ["a/slow", "b/slow"], skipped: [] }, stored: { blocks: ["a", "b"], choices: ["a/slow", "b/slow"] } };
const FULL_ENV = { DATABASE_URL: "x", AUTH_URL: "x", RESEND_API_KEY: "x", SERVER_SIGNING_KEY: "x", CRON_SECRET: "x", MUSICKIT_BLOB_READ_WRITE_TOKEN: "x" };

test("setup: an account with no plan is flagged only after 7 days, oldest first, linked to its page", () => {
  const c = stuckInSetup(facts({ users: [user("new", { planId: null, createdAt: ago(6) }), user("old", { planId: null, createdAt: ago(8) }), user("older", { planId: null, createdAt: ago(30) }), user("fine", { createdAt: ago(30) })] }), NOW);
  assert.equal(c.level, "warn");
  assert.equal(c.found, "2 accounts have no plan yet.");
  assert.deepEqual(c.rows.map((r) => r.href), ["/admin/admin/users/older", "/admin/admin/users/old"]);
  assert.equal(c.rows[0].text, "Name older · older@example.com");
  assert.equal(c.rows[0].note, "Signed up 2026-11-06");
});

test("setup: nothing stuck is OK with nothing to do", () => {
  const c = stuckInSetup(facts({ users: [user("new", { planId: null, createdAt: ago(1) })] }), NOW);
  assert.deepEqual([c.level, c.todo, c.rows.length], ["ok", null, 0]);
});

test("past due: past_due and unpaid are a problem; active and cancelled are not", () => {
  const c = pastDue(facts({ users: [user("a", { subscriptionStatus: "past_due" }), user("b", { subscriptionStatus: "unpaid" }), user("c", { subscriptionStatus: "active" }), user("d", { subscriptionStatus: "canceled" })] }));
  assert.equal(c.level, "fail");
  assert.equal(c.found, "2 subscriptions have a payment that failed.");
  assert.deepEqual(c.rows.map((r) => r.note), ["Stripe status: past_due", "Stripe status: unpaid"]);
  assert.equal(pastDue(facts({ users: [user("c", { subscriptionStatus: "active" })] })).level, "ok");
});

test("a Stripe customer with no subscription status is a warning", () => {
  const c = customerNoStatus(facts({ users: [user("a", { stripeCustomerId: "cus_1" }), user("b", { stripeCustomerId: "cus_2", subscriptionStatus: "trialing" }), user("c")] }));
  assert.equal(c.level, "warn");
  assert.equal(c.found, "1 account has a Stripe customer and no subscription on record.");
  assert.deepEqual(c.rows, [
    {
      text: "Name a · a@example.com",
      note: "Customer cus_1",
      href: "/admin/admin/users/a",
      actions: [{ kind: "stripe-check", customerId: "cus_1" }, { kind: "stripe-open", customerId: "cus_1" }],
    },
  ]);
});

test("payments with no account are listed, newest first, with the amount", () => {
  const c = paymentsNoUser(facts({ payments: [{ id: "in_1", userId: null, amountCents: 1200, currency: "aud", paidAt: ago(9) }, { id: "in_2", userId: null, amountCents: 500, currency: "usd", paidAt: ago(1) }, { id: "in_3", userId: "a", amountCents: 1, currency: "aud", paidAt: ago(1) }] }));
  assert.equal(c.level, "warn");
  assert.deepEqual(c.rows, [
    { text: "in_2", note: "US$5.00 · paid 2026-12-05", actions: [{ kind: "refund", invoiceId: "in_2", amount: "US$5.00" }] },
    { text: "in_1", note: "A$12.00 · paid 2026-11-27", actions: [{ kind: "refund", invoiceId: "in_1", amount: "A$12.00" }] },
  ]);
  assert.equal(paymentsNoUser(facts()).level, "ok");
});

test("a refunded payment with no account needs nothing", () => {
  const c = paymentsNoUser(facts({ payments: [{ id: "in_1", userId: null, amountCents: 1200, currency: "aud", paidAt: ago(9), refundedAt: ago(1) }] }));
  assert.equal(c.level, "ok");
});

test("messages: an open thread the sender wrote last in, more than 2 days ago", () => {
  const thread = (id: string, over = {}) => ({ id, userId: null, email: `${id}@example.com`, status: "open", lastUserAt: ago(3), lastAdminAt: null, ...over });
  const c = waitingThreads(facts({ threads: [thread("late"), thread("fresh", { lastUserAt: ago(1) }), thread("answered", { lastAdminAt: ago(1) }), thread("closed", { status: "closed" }), thread("again", { lastUserAt: ago(5), lastAdminAt: ago(6) })] }), NOW);
  assert.equal(c.level, "warn");
  assert.equal(c.found, "2 messages are waiting for a reply.");
  assert.deepEqual(c.rows.map((r) => r.href), ["/admin/admin/messages?thread=again", "/admin/admin/messages?thread=late"]);
  assert.equal(c.rows[1].note, "Waiting since 2026-12-03");
});

test("reminders: none on is OK; all recent is OK", () => {
  assert.equal(quietReminders(facts({ reminders: [{ userId: "a", enabled: false, sentOn: null, updatedAt: ago(30) }] }), NOW).found, "No account has its daily reminder on.");
  const c = quietReminders(facts({ reminders: [{ userId: "a", enabled: true, sentOn: "2026-12-05", updatedAt: ago(30) }, { userId: "b", enabled: true, sentOn: null, updatedAt: ago(1) }] }), NOW);
  assert.equal(c.level, "ok");
  assert.equal(c.found, "2 reminders are on, and none has gone 3 days without an email.");
});

test("reminders: some quiet while others get theirs is a warning", () => {
  const c = quietReminders(facts({ users: [user("q")], reminders: [{ userId: "q", enabled: true, sentOn: "2026-11-20", updatedAt: ago(30) }, { userId: "s", enabled: true, sentOn: "2026-12-06", updatedAt: ago(30) }] }), NOW);
  assert.equal(c.level, "warn");
  assert.equal(c.found, "1 reminder is on with no email in 3 days. 1 other has had one.");
  assert.deepEqual(c.rows, [{ text: "Name q · q@example.com", note: "Last email 2026-11-20", href: "/admin/admin/users/q" }]);
});

test("reminders: quiet ones and no email to anyone is a problem with the run", () => {
  const c = quietReminders(facts({ users: [user("q")], reminders: [{ userId: "q", enabled: true, sentOn: null, updatedAt: ago(4) }] }), NOW);
  assert.equal(c.level, "fail");
  assert.equal(c.found, "1 reminder is on and no email has gone out in 3 days.");
  assert.equal(c.rows[0].note, "No email yet");
  assert.match(c.todo!, /\/api\/cron\/reminders/);
});

test("library: the same ids on both sides is OK", () => {
  const c = libraryInStep(LIB);
  assert.equal(c.level, "ok");
  assert.equal(c.found, "The database has all 2 seed exercises and 2 choices.");
});

test("library: a seed exercise or choice missing from the database is a problem; its choices aren't listed twice", () => {
  const c = libraryInStep({ seed: { blocks: ["a", "b"], choices: ["a/slow", "a/fast", "b/slow"], skipped: [] }, stored: { blocks: ["a"], choices: ["a/slow"] } });
  assert.equal(c.level, "fail");
  assert.equal(c.found, "1 seed exercise is not in the database. 1 choice is not in the database. The seed files hold 2 exercises, the database 1.");
  assert.deepEqual(c.rows, [{ text: "b", note: "Not in the database" }, { text: "a/fast", note: "Choice not in the database" }]);
  assert.equal(c.todo, "Run npm run db:seed-blocks against this database.");
});

test("library: only extras in the database is a warning", () => {
  const c = libraryInStep({ seed: LIB.seed, stored: { blocks: ["a", "b", "old"], choices: ["a/slow", "b/slow", "b/gone", "old/slow"] } });
  assert.equal(c.level, "warn");
  assert.deepEqual(c.rows, [{ text: "old", note: "No seed file" }, { text: "b/gone", note: "Choice not in its seed file" }]);
});

test("library: a seed file that doesn't read comes first", () => {
  const c = libraryInStep({ seed: { blocks: ["a"], choices: [], skipped: ["broken"] }, stored: { blocks: [], choices: [] } });
  assert.equal(c.level, "fail");
  assert.equal(c.found, "1 seed file doesn't read as an exercise.");
  assert.deepEqual(c.rows, [{ text: "broken" }]);
});

test("settings: names only, never a value", () => {
  const secret = "sk_live_do_not_show";
  const c = settingsPresent({ ...FULL_ENV, STRIPE_SECRET_KEY: secret, DATABASE_URL: "postgres://u:pw@host/db" }, true);
  assert.equal(c.level, "ok");
  const text = JSON.stringify(c);
  assert.equal(text.includes(secret), false);
  assert.equal(text.includes("postgres://"), false);
  assert.ok(c.rows.some((r) => r.text === "STRIPE_SECRET_KEY: set"));
  assert.ok(c.rows.some((r) => r.text === "GOOGLE_CLIENT_ID: not set, not needed"));
});

test("settings: a missing needed one is a problem in production and a warning elsewhere; blank counts as missing", () => {
  const env = { ...FULL_ENV, RESEND_API_KEY: " ", CRON_SECRET: undefined };
  const live = settingsPresent(env, true);
  assert.equal(live.level, "fail");
  assert.equal(live.found, "2 settings the app needs are not set: RESEND_API_KEY, CRON_SECRET.");
  assert.ok(live.rows.some((r) => r.text === "RESEND_API_KEY: not set"));
  assert.equal(settingsPresent(env, false).level, "warn");
});

test("settings: the Stripe keys are needed once payments are on; the old blob name counts", () => {
  const { MUSICKIT_BLOB_READ_WRITE_TOKEN: _gone, ...rest } = FULL_ENV;
  void _gone;
  const env = { ...rest, BLOB_READ_WRITE_TOKEN: "x" };
  assert.equal(settingsPresent(env, true).level, "ok");
  const on = settingsPresent({ ...env, STRIPE_ENABLED: "true", STRIPE_SECRET_KEY: "x" }, true);
  assert.equal(on.level, "fail");
  assert.equal(on.found, "1 setting the app needs is not set: STRIPE_WEBHOOK_SECRET.");
});

test("every check runs, in the page's order, and the tally counts them", () => {
  const checks = healthChecks(facts({ users: [user("a", { subscriptionStatus: "past_due" }), user("b", { planId: null, createdAt: ago(9) })] }), LIB, FULL_ENV, true, NOW);
  assert.deepEqual(checks.map((c) => c.id), ["setup", "past-due", "customer-no-status", "payments-no-user", "messages", "reminders", "library", "settings"]);
  assert.equal(tally(checks), "1 problem, 1 warning, 6 OK");
});

test("rows carry the buttons that deal with them", () => {
  const stuck = stuckInSetup(facts({ users: [user("s", { planId: null, createdAt: ago(30) })] }), NOW);
  assert.deepEqual(stuck.rows[0].actions, [{ kind: "class-invite", userId: "s" }]);
  const late = pastDue(facts({ users: [user("p", { stripeCustomerId: "cus_9", subscriptionStatus: "past_due" })] }));
  assert.deepEqual(late.rows[0].actions?.map((a) => a.kind), ["stripe-check", "stripe-open"]);
});
