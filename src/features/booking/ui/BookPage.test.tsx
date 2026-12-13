import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import type { BookingView, PublicPage } from "../model/types";
import { BOOK_WORDS, STUDENT_WORDS as W } from "../model/words";
import { BookPageView, backFrom, offerLine, type BookPageProps } from "./BookPage";
import { MyBookingsView } from "./MyBookings";
import { OpenBookingsView } from "./OpenBookings";
import { SlotPickerView, groupByDay } from "./SlotPicker";

const noop = () => {};
const unescape = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]);
const button = (html: string, text: string) => buttons(html).find((b) => b.includes(text));
const SYD = "Australia/Sydney";

const offer = { id: "o1", kind: "lesson" as const, name: "Trial lesson", description: "A first look at your playing.", lengths: [{ minutes: 45, priceCents: 5000 }], lessons: 1, pay: "teacher" as const, once: true, enabled: true, sort: 1, used: false, lessonsLeft: null, purchaseId: null };
const here = { ...offer, id: "o2", name: "Paid lesson", once: false, pay: "here" as const, lengths: [{ minutes: 45, priceCents: 6000 }], sort: 2 };
const page = (over: Partial<PublicPage> = {}): PublicPage => ({
  teacherName: "Tess Example",
  page: { handle: "tess", enabled: true, audience: "anyone", photoUrl: null, bio: "I teach blues guitar.", styles: ["Blues"], levels: ["Beginner"], tags: ["Ear training"] },
  offers: [offer, here],
  zone: SYD,
  signedIn: false,
  own: false,
  preview: false,
  ...over,
});
const STARTS = ["2026-12-09T04:00:00.000Z", "2026-12-09T05:00:00.000Z", "2026-12-10T04:00:00.000Z"];

const view = (over: Partial<BookPageProps> = {}) => {
  const props: BookPageProps = {
    handle: "tess", load: { kind: "ready", page: page() }, offerId: "o1", minutes: null, slots: { kind: "ready", starts: STARTS }, start: null, zone: SYD,
    form: { name: "", email: "", note: "" }, sending: false, error: null, booked: null,
    onRetry: noop, onOffer: noop, onLength: noop, onStart: noop, onForm: noop, onBook: noop, onAgain: noop, ...over,
  };
  return unescape(renderToStaticMarkup(<BookPageView {...props} />));
};

test("loading, not found, off and a failed load draw their states", () => {
  assert.match(view({ load: { kind: "loading" } }), new RegExp(W.loading));
  assert.ok(view({ load: { kind: "refused", code: "not-found", error: BOOK_WORDS["not-found"] } }).includes(BOOK_WORDS["not-found"]));
  assert.ok(view({ load: { kind: "refused", code: "off", error: BOOK_WORDS.off } }).includes(BOOK_WORDS.off));
  const failed = view({ load: { kind: "failed", error: "attunr can't reach the server." } });
  assert.ok(failed.includes("attunr can't reach the server."));
  assert.ok(button(failed, W.tryAgain));
});

test("a students-only page: signed out says Log in, coming back here; signed in says it is for the teacher's students", () => {
  const out = view({ load: { kind: "refused", code: "log-in", error: BOOK_WORDS["log-in"] } });
  assert.ok(out.includes(BOOK_WORDS["log-in"]));
  assert.ok(out.includes(`href="/login?next=${encodeURIComponent("/book/tess")}"`));
  const other = view({ load: { kind: "refused", code: "students-only", error: BOOK_WORDS["students-only"] } });
  assert.ok(other.includes(BOOK_WORDS["students-only"]));
});

test("the page draws the teacher, the offers, the times with the zone, the form and Book, in that order", () => {
  const html = view();
  const at = (s: string) => html.indexOf(s);
  for (const s of ["Tess Example", "I teach blues guitar.", "Blues", "Beginner", "Ear training", "Trial lesson", W.payTeacher("Tess Example"), W.payHere, W.timesHeading, W.nameLabel, W.book]) assert.ok(at(s) >= 0, s);
  assert.ok(at("Tess Example") < at("Trial lesson") && at("Trial lesson") < at(W.timesHeading) && at(W.timesHeading) < at(W.nameLabel) && at(W.nameLabel) < at(W.book));
  assert.ok(html.includes(W.zoneLine("Australia/Sydney")));
  assert.ok(html.includes("$50") && html.includes("45 minutes"));
});

test("signed out: name, email and the free-account line with the terms and privacy links; signed in: none of them", () => {
  const out = view();
  assert.ok(out.includes(W.nameLabel) && out.includes(W.emailLabel) && out.includes(W.account));
  assert.ok(out.includes('href="/terms"') && out.includes('href="/privacy"'));
  const inn = view({ load: { kind: "ready", page: page({ signedIn: true }) } });
  assert.ok(!inn.includes(W.nameLabel) && !inn.includes(W.emailLabel) && !inn.includes(W.account));
  assert.ok(!inn.includes('href="/terms"'));
  assert.ok(inn.includes(W.noteLabel("Tess Example")));
});

test("Book waits for a time, then names what is being booked", () => {
  assert.match(button(view(), W.book) ?? "", / disabled=""/);
  assert.ok(view().includes(W.chooseTime));
  const chosen = view({ start: STARTS[0], form: { name: "Ann", email: "ann@example.com", note: "" } });
  assert.doesNotMatch(button(chosen, W.book) ?? "", / disabled=""/);
  assert.ok(chosen.includes("Trial lesson, 45 minutes, Wed 9 Dec, 3:00 pm"));
});

test("a used once-offer shows as used and can't be chosen", () => {
  const html = view({ load: { kind: "ready", page: page({ signedIn: true, offers: [{ ...offer, used: true }, here] }) }, offerId: "o2" });
  assert.ok(html.includes(W.used.lesson));
  assert.match(button(html, "Trial lesson") ?? "", / disabled=""/);
});

test("own page: says so, links to Booking, and Book is disabled with why; preview says the page is off", () => {
  const own = view({ load: { kind: "ready", page: page({ signedIn: true, own: true }) }, start: STARTS[0] });
  assert.ok(own.includes(W.own) && own.includes(BOOK_WORDS["own-page"]));
  assert.match(button(own, W.book) ?? "", / disabled=""/);
  assert.ok(!own.includes(W.preview));
  const pre = view({ load: { kind: "ready", page: page({ signedIn: true, own: true, preview: true }) } });
  assert.ok(pre.includes(W.preview) && pre.includes('href="/booking"'));
});

test("a refused booking shows its line by Book; a field's line by its field", () => {
  const taken = view({ error: { code: "slot-taken", error: BOOK_WORDS["slot-taken"] } });
  assert.ok(taken.includes(BOOK_WORDS["slot-taken"]));
  const email = view({ error: { code: "email", error: BOOK_WORDS.email }, form: { name: "Ann", email: "ann", note: "" } });
  assert.ok(email.indexOf(BOOK_WORDS.email) < email.indexOf(W.book));
  assert.match(email, /aria-invalid="true"/);
  const pay = view({ offerId: "o2", start: STARTS[0], error: { code: "pay-here-closed", error: BOOK_WORDS["pay-here-closed"] } });
  assert.ok(pay.includes(BOOK_WORDS["pay-here-closed"]));
});

test("times loading, failed and none draw their lines", () => {
  assert.ok(view({ slots: { kind: "loading" } }).includes(W.loadingTimes));
  const failed = view({ slots: { kind: "failed", error: "attunr couldn't do that." } });
  assert.ok(failed.includes("attunr couldn't do that.") && button(failed, W.tryAgain));
  assert.ok(view({ slots: { kind: "ready", starts: [] } }).includes(W.noTimes));
});

const bookingView = (over: Partial<BookingView> = {}): BookingView => ({
  id: "b1", teacherName: "Tess Example", studentName: "Ann", studentEmail: "ann@example.com", offerName: "Trial lesson", minutes: 45,
  start: STARTS[0], end: "2026-12-09T04:45:00.000Z", state: "booked", pay: "teacher", priceCents: 5000, paid: false, note: "", receiptUrl: null,
  refund: "none", cancelledBy: null, package: null, ...over,
});

test("booked: what was booked, and the email on its way or not, without saying whether an account was made", () => {
  const out = view({ booked: { booking: bookingView(), account: "email", mail: "sent", package: null } });
  assert.ok(out.includes(W.bookedHeading) && out.includes("Trial lesson") && out.includes("Wednesday 9 December 2026, 3:00 pm"));
  assert.ok(out.includes(W.mailSent.email("ann@example.com")));
  const failed = view({ booked: { booking: bookingView(), account: "email", mail: "failed", package: null } });
  assert.ok(failed.includes(W.mailFailed.email("ann@example.com")));
  const signedIn = view({ booked: { booking: bookingView(), account: "signed-in", mail: "sent", package: null } });
  assert.ok(signedIn.includes(W.mailSent["signed-in"]("ann@example.com")) && signedIn.includes('href="/bookings"'));
});

test("slots spanning midnight UTC group under the right local days in America/New_York", () => {
  // 23:00 UTC on the 9th is 18:00 on the 9th in New York; 03:00 UTC on the 10th is 22:00 on the 9th; 15:00 UTC on the 10th is 10:00 on the 10th
  const days = groupByDay(["2026-12-09T23:00:00.000Z", "2026-12-10T03:00:00.000Z", "2026-12-10T15:00:00.000Z"], "America/New_York");
  assert.deepEqual(days.map((d) => [d.date, d.times.map((t) => t.label)]), [["2026-12-09", ["6:00 pm", "10:00 pm"]], ["2026-12-10", ["10:00 am"]]]);
});

test("the slot picker opens the first day with a time, and a day with none can't be chosen", () => {
  const html = unescape(renderToStaticMarkup(<SlotPickerView starts={STARTS} zone={SYD} chosen={null} onChoose={noop} />));
  // Mon 7 Dec has no time; Wed 9 Dec is open with its two times
  assert.match(button(html, "Mon") ?? "", / disabled=""/);
  assert.match(button(html, "Wed") ?? "", /aria-pressed="true"/);
  assert.ok(button(html, "3:00 pm") && button(html, "4:00 pm"));
});

const mine = (over: Partial<Parameters<typeof MyBookingsView>[0]> = {}) => unescape(renderToStaticMarkup(<MyBookingsView state={{ kind: "ready", upcoming: [], past: [] }} zone={SYD} onRetry={noop} {...over} />));

test("My bookings: empty, upcoming (Cancel only when wired) and past", () => {
  assert.ok(mine().includes(W.empty));
  assert.ok(mine({ state: { kind: "loading" } }).includes(W.loadingMine));
  const up = mine({ state: { kind: "ready", upcoming: [bookingView({ note: "Blues please" })], past: [bookingView({ id: "b2", state: "cancelled", cancelledBy: "teacher", start: "2026-11-02T04:00:00.000Z" })] } });
  assert.ok(up.includes("Trial lesson") && up.includes("Tess Example") && up.includes("Wednesday 9 December 2026, 3:00 pm") && up.includes("Blues please"));
  assert.ok(up.includes(W.pastHeading(1)) && up.includes(W.cancelledBy.teacher("Tess Example")));
  assert.ok(!button(up, W.cancel));
  const wired = mine({ state: { kind: "ready", upcoming: [bookingView()], past: [] }, onCancel: noop });
  assert.ok(button(wired, W.cancel));
});

test("the sign-in link page: one button, and a dead link says so with Log in", () => {
  const ready = unescape(renderToStaticMarkup(<OpenBookingsView state={{ kind: "ready", name: "Ann", signedInAs: null, sending: false, error: null }} onOpen={noop} onRetry={noop} />));
  assert.equal(buttons(ready).length, 1);
  assert.ok(button(ready, W.openButton));
  const gone = unescape(renderToStaticMarkup(<OpenBookingsView state={{ kind: "gone", error: BOOK_WORDS.gone }} onOpen={noop} onRetry={noop} />));
  assert.ok(gone.includes(BOOK_WORDS.gone) && gone.includes(`href="/login?next=${encodeURIComponent("/bookings")}"`));
});

test("Pay here: the line by Book lesson says who is paid, where, in what, and the hold", () => {
  const paid = view({ offerId: "o2", start: STARTS[0] });
  assert.ok(paid.includes(W.payNote));
  assert.match(W.payNote, /Stripe/);
  assert.match(W.payNote, /attunr/);
  assert.match(W.payNote, /Australian dollars, GST included/);
  assert.ok(!view({ offerId: "o1", start: STARTS[0] }).includes(W.payNote));
  assert.ok(!view({ offerId: "o2", load: { kind: "ready", page: page({ offers: [offer, { ...here, lengths: [{ minutes: 45, priceCents: 0 }] }] }) } }).includes(W.payNote), "a free lesson has nothing to pay");
  const going = view({ offerId: "o2", start: STARTS[0], paying: true });
  assert.match(button(going, W.toPayment) ?? "", / disabled=""/);
});

test("back from Stripe: booked and paid, not received, left without paying, and paid too late", () => {
  const paid = view({ back: { kind: "paid" }, load: { kind: "ready", page: page({ signedIn: true }) } });
  assert.ok(paid.includes(W.bookedHeading) && paid.includes(W.paidLead) && paid.includes('href="/bookings"') && button(paid, W.bookAnother));
  assert.ok(view({ back: { kind: "unpaid" } }).includes(W.unpaidLead));
  assert.ok(view({ back: { kind: "left", free: null } }).includes(W.leftChecking));
  assert.ok(view({ back: { kind: "left", free: true } }).includes(W.leftLead));
  assert.ok(view({ back: { kind: "left", free: false } }).includes(W.leftHeld));
  const late = view({ back: { kind: "late" } });
  assert.ok(late.includes(W.lateLead) && button(late, W.chooseAgain));
  assert.ok(!late.includes('href="/bookings"'), "signed out: no link to a list they can't open");
  assert.deepEqual(backFrom("?booked=b1"), { back: { kind: "paid" }, leftId: null });
  assert.deepEqual(backFrom("?left=b1"), { back: { kind: "left", free: null }, leftId: "b1" });
  assert.deepEqual(backFrom("?unpaid=1"), { back: { kind: "unpaid" }, leftId: null });
  assert.deepEqual(backFrom("?late=1"), { back: { kind: "late" }, leftId: null });
  assert.equal(backFrom(""), null);
});

test("My bookings: paid, refund owed and refunded, and the receipt only as an https link", () => {
  const html = mine({ state: { kind: "ready", upcoming: [bookingView({ pay: "here", paid: true, receiptUrl: "https://pay.stripe.com/receipts/r1" })], past: [
    bookingView({ id: "b2", pay: "here", paid: true, state: "cancelled", cancelledBy: "student", refund: "owed", receiptUrl: "javascript:alert(1)" }),
    bookingView({ id: "b3", pay: "here", paid: true, state: "cancelled", cancelledBy: "teacher", refund: "done" }),
  ] } });
  assert.ok(html.includes(W.paidHere) && html.includes(W.refundOwed) && html.includes(W.refunded));
  assert.ok(html.includes('href="https://pay.stripe.com/receipts/r1"'));
  assert.ok(!html.includes("javascript:"));
  assert.equal((html.match(new RegExp(`>${W.receipt}<`, "g")) ?? []).length, 1);
});

const pack = { ...offer, id: "o3", kind: "package" as const, name: "Starter pack", description: "", lessons: 5, lengths: [{ minutes: 45, priceCents: 20000 }], once: false, sort: 3 };

test("a package shows what is included, its price and the price per lesson; signed out, a way to log in to use lessons left", () => {
  const html = view({ load: { kind: "ready", page: page({ offers: [pack] }) }, offerId: "o3", start: STARTS[0] });
  assert.ok(html.includes(`${W.packageIncludes(5, 45)} · $200 · ${W.perLesson("$40")}`));
  assert.ok(html.includes(W.packageLogIn));
  assert.ok(html.includes(`href="/login?next=${encodeURIComponent("/book/tess")}"`));
  assert.ok(html.includes(W.buyNote(4)));
  assert.ok(!html.includes(W.fromLessonsNote));
});

test("a signed-in buyer with lessons left sees n of m lessons left and books with no payment step", () => {
  const mine = { ...pack, pay: "here" as const, lessonsLeft: 3, purchaseId: "p1" };
  const html = view({ load: { kind: "ready", page: page({ offers: [mine], signedIn: true }) }, offerId: "o3", start: STARTS[0] });
  assert.ok(html.includes(W.lessonsLeft(3, 5)));
  assert.ok(html.includes(W.fromLessonsNote));
  assert.ok(!html.includes(W.payNote));
  assert.ok(!html.includes(W.buyNote(4)));
  assert.ok(!html.includes(W.packageLogIn));
});

test("booked from a package: which lesson, how many are left, and no payment line", () => {
  const b: BookingView = {
    id: "b1", teacherName: "Tess Example", studentName: "Sam", studentEmail: "sam@example.com", offerName: "Starter pack", minutes: 45, start: STARTS[0], end: STARTS[1],
    state: "booked", pay: "teacher", priceCents: 20000, paid: false, note: "", receiptUrl: null, refund: "none", cancelledBy: null, package: { name: "Starter pack", lesson: 2, of: 5, active: true },
  };
  const html = view({ booked: { booking: b, account: "signed-in", mail: "sent", package: { left: 3, bought: false } } });
  assert.ok(html.includes("Package: Starter pack, lesson 2 of 5"));
  assert.ok(html.includes("3 of 5 lessons left."));
  assert.ok(html.includes("This lesson is part of your package."));
  assert.ok(!html.includes("$200"));
});

test("My bookings lists the packages held with lessons left, the price once, and a link to the teacher's page", () => {
  const lesson = (id: string, n: number) => bookingView({ id, offerName: "Starter pack", priceCents: 20000, package: { name: "Starter pack", lesson: n, of: 5, active: true } });
  const draw = (pay: "teacher" | "here") => unescape(renderToStaticMarkup(
    <MyBookingsView state={{ kind: "ready", upcoming: [lesson("a", 1), lesson("b", 2)], past: [], packages: [{ teacherName: "Tess", handle: "tess", name: "Starter pack", left: 3, of: 5, priceCents: 20000, pay }] }} zone={SYD} onRetry={noop} />,
  ));
  const html = draw("teacher");
  assert.ok(html.includes(W.packagesHeading));
  assert.ok(html.includes(W.lessonsLeft(3, 5)));
  assert.ok(html.includes(`href="/book/tess"`));
  assert.ok(html.includes(W.packageLesson("Starter pack", 1, 5)) && html.includes(W.packageLesson("Starter pack", 2, 5)));
  assert.equal(html.split("$200").length - 1, 1, "the price once, on the package");
  assert.ok(html.includes(`${W.packagePrice("$200")} · ${W.payTeacher("Tess")}`));
  assert.ok(draw("here").includes(`${W.packagePrice("$200")} · ${W.paidHere}`));
});

test("My bookings: a held lesson (being paid for) has no Cancel", () => {
  const html = mine({ state: { kind: "ready", upcoming: [bookingView({ state: "held", pay: "here" })], past: [] }, onCancel: noop });
  assert.ok(html.includes(W.waiting));
  assert.ok(!button(html, W.cancel));
});

test("an offer in several lengths: its line names them and the lowest price, and Choose a length shows each with its price", () => {
  const many = { ...offer, id: "o9", once: false, lengths: [{ minutes: 30, priceCents: 3500 }, { minutes: 60, priceCents: 6000 }] };
  assert.equal(offerLine(many, "Tess"), "30 or 60 minutes · from $35 · You pay Tess directly");
  const html = view({ offerId: "o9", minutes: 60, load: { kind: "ready", page: page({ offers: [many] }) } });
  assert.ok(html.includes(W.lengthHeading));
  assert.ok(html.includes("30 minutes, $35") && html.includes("60 minutes, $60"));
  assert.ok(!view().includes(W.lengthHeading), "one length: no choice to make");
});
