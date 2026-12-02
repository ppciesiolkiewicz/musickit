import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import type { BookingView } from "../model/types";
import { BookingsListView } from "./BookingsList";
import { MonthCalendar, bookingsByDay, monthGrid, shiftMonth } from "./MonthCalendar";

const noop = () => {};
const SYD = "Australia/Sydney";
const view = (id: string, start: string, over: Partial<BookingView> = {}): BookingView => ({
  id, teacherName: "Tess Teacher", studentName: "Sam Student", studentEmail: "sam@example.com", offerName: "One lesson", minutes: 30, start, end: new Date(Date.parse(start) + 30 * 60_000).toISOString(),
  state: "booked", pay: "teacher", priceCents: 5000, paid: false, note: "", receiptUrl: null, refund: "none", cancelledBy: null, package: null, ...over,
});
const unescape = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

test("a booking at 23:30 Sydney is on its Sydney day, whatever zone the browser is in", () => {
  const late = view("a", "2026-12-09T12:30:00.000Z"); // 23:30 on the 9th in Sydney
  const early = view("b", "2026-12-09T13:30:00.000Z"); // 00:30 on the 10th in Sydney, still the 9th in UTC
  const days = bookingsByDay([late, early], SYD);
  assert.deepEqual([...days.keys()], ["2026-12-09", "2026-12-10"]);
  assert.deepEqual(days.get("2026-12-10")?.map((b) => b.id), ["b"]);
  assert.deepEqual([...bookingsByDay([early], "UTC").keys()], ["2026-12-09"]);
});

test("the month grid starts on Monday, pads with nulls and has every day once", () => {
  const weeks = monthGrid("2026-12");
  assert.ok(weeks.every((w) => w.length === 7));
  assert.deepEqual(weeks[0], [null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
  assert.equal(weeks.flat().filter(Boolean).length, 31);
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
});

test("the calendar marks days with bookings and today, names them for a screen reader, and chosen day is pressed", () => {
  const html = unescape(renderToStaticMarkup(
    <MonthCalendar month="2026-12" days={bookingsByDay([view("a", "2026-12-09T12:30:00.000Z")], SYD)} today="2026-12-02" chosen="2026-12-09" onMonth={noop} onChoose={noop} />,
  ));
  assert.match(html, /December 2026/);
  assert.match(html, /aria-label="Wed 9 Dec, 1 booking"[^>]*aria-pressed="true"/);
  assert.match(html, /aria-label="Wed 2 Dec, today, no bookings"/);
  assert.match(html, /Previous month/);
  assert.match(html, /Next month/);
});

const ready = { kind: "ready" as const, upcoming: [view("u1", "2026-12-09T04:00:00.000Z", { note: "Blues please", pay: "here", paid: true }), view("u2", "2026-12-16T04:00:00.000Z", { priceCents: 0 })], past: [view("p1", "2026-11-01T04:00:00.000Z")], cancelled: [view("c1", "2026-12-20T04:00:00.000Z", { state: "cancelled", cancelledBy: "student", refund: "owed" })] };
const list = (state: Parameters<typeof BookingsListView>[0]["state"]) =>
  unescape(renderToStaticMarkup(<BookingsListView state={state} zone={SYD} now={new Date("2026-12-02T00:00:00Z")} month="2026-12" chosen={null} onMonth={noop} onChoose={noop} onCancel={noop} onRetry={noop} />));

test("the list: date and time in the teacher's zone, who, offer, payment, note, Cancel; past and cancelled folded", () => {
  const html = list(ready);
  assert.match(html, /Wednesday 9 December 2026, 3:00 pm/);
  assert.match(html, /Sam Student \(sam@example.com\)/);
  assert.match(html, /One lesson, 30 minutes/);
  assert.match(html, /Paid here/);
  assert.match(html, /Free/);
  assert.match(html, /Their note: Blues please/);
  assert.equal((html.match(/>Cancel</g) ?? []).length, 2);
  assert.match(html, /Past \(1\)/);
  assert.match(html, /Cancelled \(1\)/);
  assert.match(html, /Cancelled by Sam Student/);
  assert.match(html, /Refund owed/);
  assert.ok(html.indexOf("Wednesday 9 December") < html.indexOf("Wednesday 16 December"));
});

test("the list: loading, failed with Try again, and the empty state", () => {
  assert.match(list({ kind: "loading" }), /Loading your bookings/);
  const failed = list({ kind: "failed", code: "failed", error: "Something went wrong." });
  assert.match(failed, /Something went wrong\./);
  assert.match(failed, /Try again/);
  assert.match(list({ kind: "ready", upcoming: [], past: [], cancelled: [] }), /No bookings yet/);
});

test("the chosen day lists that day's bookings; a day with none says so", () => {
  const withDay = (chosen: string) => unescape(renderToStaticMarkup(
    <BookingsListView state={ready} zone={SYD} now={new Date("2026-12-02T00:00:00Z")} month="2026-12" chosen={chosen} onMonth={noop} onChoose={noop} onCancel={noop} onRetry={noop} />,
  ));
  assert.match(withDay("2026-12-16"), /Bookings on Wed 16 Dec/);
  assert.match(withDay("2026-12-17"), /No bookings on this day\./);
});

test("a package lesson names its package, and the folded list has the packages students hold", async () => {
  const { BOOKINGS_WORDS: W } = await import("../model/words");
  const a = view("a", "2026-12-09T04:00:00.000Z", { offerName: "Starter pack", priceCents: 20000, package: { name: "Starter pack", lesson: 2, of: 5, active: true } });
  const html = unescape(renderToStaticMarkup(
    <BookingsListView state={{ kind: "ready", upcoming: [a], past: [], cancelled: [], packages: [{ studentName: "Sam Student", studentEmail: "sam@example.com", name: "Starter pack", left: 3, of: 5, priceCents: 20000, pay: "teacher" }] }}
      zone={SYD} now={new Date("2026-12-02T00:00:00.000Z")} month="2026-12" chosen={null} onMonth={noop} onChoose={noop} onCancel={noop} onRetry={noop} />,
  ));
  assert.ok(html.includes("Starter pack, lesson 2 of 5"));
  assert.ok(html.includes(W.packagesHeading(1)));
  assert.ok(html.includes(W.heldPackage("Starter pack", 3, 5)));
});

test("a lesson of a package has no price line; the package's price and how it is paid show once, on the package", async () => {
  const { BOOKINGS_WORDS: W } = await import("../model/words");
  const lesson = (id: string, n: number, start: string) => view(id, start, { offerName: "Starter pack", priceCents: 20000, package: { name: "Starter pack", lesson: n, of: 5, active: true } });
  const held = (pay: "teacher" | "here") => ({ studentName: "Sam Student", studentEmail: "sam@example.com", name: "Starter pack", left: 3, of: 5, priceCents: 20000, pay });
  const draw = (pay: "teacher" | "here") => unescape(renderToStaticMarkup(
    <BookingsListView state={{ kind: "ready", upcoming: [lesson("a", 1, "2026-12-09T04:00:00.000Z"), lesson("b", 2, "2026-12-16T04:00:00.000Z")], past: [], cancelled: [], packages: [held(pay)] }}
      zone={SYD} now={new Date("2026-12-02T00:00:00.000Z")} month="2026-12" chosen={null} onMonth={noop} onChoose={noop} onCancel={noop} onRetry={noop} />,
  ));
  const html = draw("teacher");
  assert.ok(html.includes("Starter pack, lesson 1 of 5") && html.includes("Starter pack, lesson 2 of 5"));
  assert.equal(html.split("$200").length - 1, 1, "the price once");
  assert.ok(html.includes(`${W.packagePrice("$200")} · ${W.payTeacher}`));
  assert.ok(draw("here").includes(`${W.packagePrice("$200")} · ${W.paidHere}`));
});

test("a held lesson (being paid for) has no Cancel; a booked one does", () => {
  const html = list({ kind: "ready", upcoming: [view("h1", "2026-12-09T04:00:00.000Z", { state: "held", pay: "here" }), view("b1", "2026-12-16T04:00:00.000Z")], past: [], cancelled: [] });
  assert.equal((html.match(/>Cancel</g) ?? []).length, 1);
  assert.ok(html.indexOf(">Cancel<") > html.indexOf("Wednesday 16 December"));
});

test("the Cancel question: a lesson of an active package goes back; of a held or closed one says nothing about the package or a refund", async () => {
  const { askText } = await import("./CancelModal");
  const { BOOKINGS_WORDS: W } = await import("../model/words");
  const pkg = (active: boolean, paid: boolean) => view("p", "2026-12-09T04:00:00.000Z", { pay: "here", priceCents: 20000, paid, package: { name: "Starter pack", lesson: 1, of: 5, active } });
  for (const as of ["student", "teacher"] as const) {
    assert.equal(askText(pkg(true, true), as, SYD).refund, W.askBack, as);
    assert.equal(askText(pkg(false, true), as, SYD).refund, null, `closed, ${as}`);
    assert.equal(askText(pkg(false, false), as, SYD).refund, null, `held, ${as}`);
  }
});
