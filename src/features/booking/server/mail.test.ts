import assert from "node:assert/strict";
import { test } from "node:test";
import type { BookingView } from "../model/types";
import { adminAddress, bookedStudentEmail, cancelledEmail, bookedTeacherEmail, latePaymentEmail, paidAdminEmail, paymentProblemEmail } from "./mail";

const B: BookingView = {
  id: "b1", teacherName: "Tess Teacher", studentName: "Nina New", studentEmail: "nina@example.com", offerName: "First lesson", minutes: 45,
  start: "2026-12-09T04:00:00.000Z", end: "2026-12-09T04:45:00.000Z", state: "booked", pay: "teacher", priceCents: 5000, paid: false,
  note: "I'd like to work on blues.", receiptUrl: null, refund: "none", cancelledBy: null, package: null,
};
const ENV = {};

test("the student's email: offer, teacher, local time with the zone's name, payment and the link", () => {
  const link = "https://attunr.test/bookings/open?token=abc";
  const m = bookedStudentEmail(B, "nina@example.com", "America/New_York", link, ENV, true);
  assert.deepEqual(m.to, ["nina@example.com"]);
  assert.match(m.subject, /Tess Teacher/);
  assert.match(m.text, /First lesson/);
  assert.match(m.text, /Tess Teacher/);
  assert.match(m.text, /Tuesday 8 December 2026, 11:00 pm \(Eastern Standard Time\)/);
  assert.match(m.text, /\$50/);
  assert.ok(m.text.includes(link));
  assert.ok(m.html.includes(link.replace(/&/g, "&amp;")));
  assert.match(m.text, /7 days/);
});

test("an existing account's email links to log in, and says nothing about a sign-in link", () => {
  const link = "https://attunr.test/login?next=/bookings";
  const m = bookedStudentEmail(B, "nina@example.com", "Australia/Sydney", link, ENV, false);
  assert.ok(m.text.includes(link));
  assert.doesNotMatch(m.text, /7 days|only once/);
  assert.match(m.text, /Wednesday 9 December 2026, 3:00 pm \(Australian Eastern Daylight Time\)/);
});

test("the payment line: free, pay the teacher, paid here", () => {
  const free = bookedStudentEmail({ ...B, priceCents: 0 }, "n@example.com", "UTC", "https://attunr.test/x", ENV, false);
  assert.match(free.text, /free/i);
  const here = bookedStudentEmail({ ...B, pay: "here", paid: true }, "n@example.com", "UTC", "https://attunr.test/x", ENV, false);
  assert.match(here.text, /Paid through attunr: \$50/);
});

test("the teacher's email: the student's name and email, the time in the teacher's zone, the note and /booking", () => {
  const m = bookedTeacherEmail(B, "tess@example.com", "Australia/Sydney", "https://attunr.test/booking", ENV);
  assert.deepEqual(m.to, ["tess@example.com"]);
  assert.equal(m.reply_to, "nina@example.com");
  assert.match(m.text, /Nina New/);
  assert.match(m.text, /nina@example.com/);
  assert.match(m.text, /3:00 pm \(Australian Eastern Daylight Time\)/);
  assert.match(m.text, /blues/);
  assert.ok(m.text.includes("https://attunr.test/booking"));
});

test("the HTML escapes a name with <", () => {
  const evil = { ...B, studentName: "<script>x</script>", teacherName: "T <b>", note: "<img src=x>" };
  const s = bookedStudentEmail(evil, "n@example.com", "UTC", "https://attunr.test/x", ENV, false);
  const t = bookedTeacherEmail(evil, "t@example.com", "UTC", "https://attunr.test/booking", ENV);
  for (const html of [s.html, t.html]) {
    assert.ok(!html.includes("<script>"));
    assert.ok(!html.includes("<img src=x>"));
    assert.ok(!html.includes("T <b>"));
  }
  assert.ok(t.html.includes("&lt;script&gt;"));
});

test("adminAddress: BOOKING_ADMIN_EMAIL, then CONTACT_TO_EMAIL, then the contact default", () => {
  assert.equal(adminAddress({ BOOKING_ADMIN_EMAIL: " a@example.com ", CONTACT_TO_EMAIL: "c@example.com" }), "a@example.com");
  assert.equal(adminAddress({ CONTACT_TO_EMAIL: "c@example.com" }), "c@example.com");
  assert.ok(adminAddress({}).includes("@"));
});

test("the payment emails: the admin's paid line, the late payment to the student and the admin, and a mismatch", () => {
  const P = { ...B, pay: "here" as const, paid: true, studentName: "<b>Nina</b>" };
  const paid = paidAdminEmail(P, "admin@example.com", ENV, { teacherEmail: "tess@example.com", paymentId: "pi_1", zone: "Australia/Sydney", base: "https://attunr.test" });
  assert.deepEqual(paid.to, ["admin@example.com"]);
  assert.match(paid.text, /paid \$50 through attunr for a lesson with Tess Teacher \(tess@example.com\)/);
  assert.match(paid.text, /Stripe payment: pi_1/);
  assert.ok(!paid.html.includes("<b>Nina</b>") && paid.html.includes("&lt;b&gt;Nina&lt;/b&gt;"));
  const late = { ...P, state: "cancelled" as const, refund: "owed" as const, cancelledBy: "system" as const };
  const student = latePaymentEmail(late, "student", "nina@example.com", "UTC", ENV, "https://attunr.test");
  assert.match(student.text, /isn't booked/);
  assert.match(student.text, /full refund/);
  assert.doesNotMatch(student.text, /pi_1|within|days/);
  const admin = latePaymentEmail(late, "admin", "admin@example.com", "UTC", ENV, "https://attunr.test", { paymentId: "pi_1" });
  assert.match(admin.subject, /Refund owed/);
  assert.match(admin.text, /pi_1/);
  const problem = paymentProblemEmail({ sessionId: "cs_1", bookingId: "b1", paymentId: null, reason: "paid 100 aud", base: "https://attunr.test" }, "admin@example.com", ENV);
  assert.match(problem.text, /cs_1/);
  assert.match(problem.text, /paid 100 aud/);
});

test("a cancelled package lesson: the goes-back line only for an active package, nothing about a package for a held or closed one", () => {
  const opts = { line: "", base: "https://attunr.test" };
  const lesson = (active: boolean): BookingView => ({ ...B, state: "cancelled", cancelledBy: "student", pay: "here", priceCents: 20000, paid: true, offerName: "Starter pack", package: { name: "Starter pack", lesson: 0, of: 5, active } });
  for (const to of ["student", "teacher"] as const) {
    assert.match(cancelledEmail(lesson(true), to, "x@example.com", "Australia/Sydney", ENV, opts).text, /goes back to the package/, to);
    const closed = cancelledEmail(lesson(false), to, "x@example.com", "Australia/Sydney", ENV, opts);
    assert.doesNotMatch(closed.text, /goes back|booked again|package/i, to);
    assert.doesNotMatch(closed.html, /goes back/, to);
    assert.doesNotMatch(closed.text, /refund/i, to);
  }
  assert.doesNotMatch(cancelledEmail(lesson(true), "admin", "admin@example.com", "Australia/Sydney", ENV, opts).text, /goes back/);
});
