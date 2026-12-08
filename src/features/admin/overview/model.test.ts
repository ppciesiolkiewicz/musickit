import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, money, overview, sumByCurrency, waitingOnUs, weekOf, type AdminFacts, type FactUser } from "./model";

// a Sunday, so "this week" started on Monday 2026-11-30
const NOW = new Date("2026-12-06T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

export const user = (id: string, over: Partial<FactUser> = {}): FactUser => ({
  id,
  name: `Name ${id}`,
  email: `${id}@example.com`,
  role: "student",
  planId: "student",
  stripeCustomerId: null,
  subscriptionStatus: null,
  createdAt: ago(100),
  ...over,
});

export const facts = (over: Partial<AdminFacts> = {}): AdminFacts => ({
  users: [],
  plans: [{ id: "student", name: "Player" }, { id: "teacher-basic", name: "Teacher Solo" }],
  seen: [],
  practised: [],
  running: [],
  payments: [],
  lessons: [],
  threads: [],
  teaching: [],
  reminders: [],
  ...over,
});

test("accounts: total, new in 7 and 30 days, still in setup, by role and by plan", () => {
  const o = overview(
    facts({
      users: [
        user("a", { createdAt: ago(1) }),
        user("b", { createdAt: ago(10), planId: null }),
        user("c", { createdAt: ago(40), role: "teacher", planId: "teacher-basic" }),
        user("d", { createdAt: ago(400), planId: "gone-plan" }),
      ],
    }),
    NOW,
  );
  assert.equal(o.accounts.total, 4);
  assert.equal(o.accounts.week, 1);
  assert.equal(o.accounts.month, 2);
  assert.equal(o.accounts.inSetup, 1);
  assert.deepEqual(o.accounts.byRole, [{ key: "student", label: "Student", count: 3 }, { key: "teacher", label: "Teacher", count: 1 }]);
  // an account in setup is in no plan's count; a plan with no row keeps its id as its name
  assert.deepEqual(o.accounts.byPlan, [
    { key: "gone-plan", label: "gone-plan", count: 1 },
    { key: "student", label: "Player", count: 1 },
    { key: "teacher-basic", label: "Teacher Solo", count: 1 },
  ]);
});

test("subscriptions: the four statuses always, in order, then any other Stripe status", () => {
  const o = overview(
    facts({ users: [user("a", { subscriptionStatus: "active" }), user("b", { subscriptionStatus: "active" }), user("c", { subscriptionStatus: "canceled" }), user("d", { subscriptionStatus: "unpaid" }), user("e")] }),
    NOW,
  );
  assert.deepEqual(o.subscriptions.map((s) => [s.label, s.count]), [["Trialing", 0], ["Active", 2], ["Past due", 0], ["Cancelled", 1], ["unpaid", 1]]);
});

test("payments: summed by currency for 30 days and all time; a trial's 0 invoice is not a payment", () => {
  const pay = (id: string, amountCents: number, currency: string, days: number) => ({ id, userId: "a", amountCents, currency, paidAt: ago(days) });
  const o = overview(facts({ payments: [pay("1", 1200, "aud", 2), pay("2", 800, "AUD", 29), pay("3", 500, "usd", 3), pay("4", 9900, "aud", 60), pay("5", 0, "aud", 1)] }), NOW);
  assert.deepEqual(o.payments.month, [{ currency: "AUD", cents: 2000 }, { currency: "USD", cents: 500 }]);
  assert.equal(o.payments.monthCount, 3);
  assert.deepEqual(o.payments.all, [{ currency: "AUD", cents: 11900 }, { currency: "USD", cents: 500 }]);
  assert.equal(o.payments.allCount, 4);
});

test("paid lessons: sold, sold this month, what was paid, refund owed and refunded", () => {
  const lesson = (days: number, over = {}) => ({ paidCents: 5000, currency: "aud", paidAt: ago(days), refundOwedAt: null, refundedAt: null, ...over });
  const o = overview(facts({ lessons: [lesson(1), lesson(45), lesson(5, { refundOwedAt: ago(2) }), lesson(6, { refundOwedAt: ago(4), refundedAt: ago(3) })] }), NOW);
  assert.deepEqual(o.lessons, { sold: 4, soldMonth: 3, paid: [{ currency: "AUD", cents: 20000 }], refundOwed: 1, refunded: 1 });
});

test("use: seen and practiced within 7 and 30 days, and plans running", () => {
  const o = overview(
    facts({
      seen: [{ userId: "a", at: ago(1) }, { userId: "b", at: ago(8) }, { userId: "c", at: ago(31) }],
      practised: [{ userId: "a", at: ago(6) }, { userId: "b", at: ago(29) }],
      running: ["a", "b", "c"],
    }),
    NOW,
  );
  assert.deepEqual(o.use, { seenWeek: 1, seenMonth: 2, practisedWeek: 1, practisedMonth: 2, running: 3 });
});

test("inbox: open threads, and those where the sender wrote last", () => {
  const thread = (id: string, over = {}) => ({ id, userId: null, email: "v@example.com", status: "open", lastUserAt: ago(1), lastAdminAt: null, ...over });
  const answered = thread("2", { lastAdminAt: ago(0.5) });
  const closed = thread("3", { status: "closed" });
  const again = thread("4", { lastUserAt: ago(1), lastAdminAt: ago(2) });
  const o = overview(facts({ threads: [thread("1"), answered, closed, again] }), NOW);
  assert.deepEqual(o.inbox, { open: 3, waiting: 2 });
  assert.equal(waitingOnUs(answered), false);
  assert.equal(waitingOnUs(closed), false);
});

test("teachers: how many, how many teach, and students per teacher, most first", () => {
  const o = overview(
    facts({
      users: [user("t1", { role: "teacher", name: "Ann" }), user("t2", { role: "teacher", name: "Bo" }), user("t3", { role: "teacher" }), user("s1"), user("s2"), user("s3")],
      teaching: [{ teacherId: "t1", studentId: "s1" }, { teacherId: "t2", studentId: "s2" }, { teacherId: "t2", studentId: "s3" }],
    }),
    NOW,
  );
  assert.equal(o.teachers.count, 3);
  assert.equal(o.teachers.withStudents, 2);
  assert.equal(o.teachers.students, 3);
  assert.deepEqual(o.teachers.list, [{ id: "t2", name: "Bo", students: 2 }, { id: "t1", name: "Ann", students: 1 }]);
});

test("sign-ups: the last 12 weeks, oldest first, each starting on Monday", () => {
  const o = overview(facts({ users: [user("a", { createdAt: new Date("2026-12-06T11:00:00Z") }), user("b", { createdAt: new Date("2026-11-30T00:00:00Z") }), user("c", { createdAt: new Date("2026-11-29T23:59:00Z") }), user("d", { createdAt: ago(200) })] }), NOW);
  assert.equal(o.signUps.length, 12);
  assert.equal(o.signUps[0].weekOf, "2026-09-14");
  assert.deepEqual(o.signUps.slice(-2), [{ weekOf: "2026-11-23", count: 1 }, { weekOf: "2026-11-30", count: 2 }]);
  assert.equal(o.signUps.reduce((sum, w) => sum + w.count, 0), 3);
});

test("weekOf is the Monday of the week, in UTC", () => {
  assert.equal(weekOf(new Date("2026-12-06T23:59:59Z")), "2026-11-30");
  assert.equal(weekOf(new Date("2026-12-07T00:00:00Z")), "2026-12-07");
  assert.equal(weekOf(new Date("2027-01-01T10:00:00Z")), "2026-12-28");
});

test("money names the currency", () => {
  assert.equal(money(1250, "aud"), "A$12.50");
  assert.equal(money(123456, "USD"), "US$1,234.56");
  assert.equal(money(900, "eur"), "EUR 9.00");
  assert.equal(money(0, "AUD"), "A$0.00");
});

test("sumByCurrency: largest first, nothing for no rows", () => {
  assert.deepEqual(sumByCurrency([]), []);
  assert.deepEqual(sumByCurrency([{ cents: 1, currency: "usd" }, { cents: 5, currency: "aud" }, { cents: 2, currency: "USD" }]), [{ currency: "AUD", cents: 5 }, { currency: "USD", cents: 3 }]);
});

test("an empty database is all zeros", () => {
  const o = overview(facts({ plans: [] }), NOW);
  assert.equal(o.accounts.total, 0);
  assert.deepEqual(o.accounts.byPlan, []);
  assert.deepEqual(o.payments, { month: [], monthCount: 0, all: [], allCount: 0 });
  assert.deepEqual(o.signUps.map((w) => w.count), Array(12).fill(0));
});
