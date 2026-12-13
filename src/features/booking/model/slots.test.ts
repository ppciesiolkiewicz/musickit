import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultAvailability } from "./availability";
import { hoursOn, slotsFor } from "./slots";

const SYD = "Australia/Sydney";
const wedAv = (over = {}) => {
  const d = defaultAvailability(SYD);
  return { ...d, weekly: { ...d.weekly, wed: [{ from: "15:00", to: "19:00" }] }, ...over };
};
const now = new Date("2026-12-07T00:00:00Z");
const iso = (ds: Date[]) => ds.map((d) => d.toISOString());

test("weekly Wednesday 15:00 to 19:00 Sydney, 60 minutes, step 30", () => {
  const got = iso(slotsFor(wedAv(), { minutes: 60, busy: [], now })).filter((s) => s.startsWith("2026-12-09"));
  assert.equal(got.length, 7);
  assert.equal(got[0], "2026-12-09T04:00:00.000Z");
  assert.equal(got[6], "2026-12-09T07:00:00.000Z");
});

test("slots are ascending", () => {
  const got = slotsFor(wedAv(), { minutes: 60, busy: [], now });
  assert.deepEqual(got, [...got].sort((a, b) => a.getTime() - b.getTime()));
});

test("a Wednesday starts at 15:00 local either side of the clocks changing", () => {
  const got = iso(slotsFor(wedAv(), { minutes: 60, busy: [], now: new Date("2026-09-28T00:00:00Z") }));
  assert.ok(got.includes("2026-09-30T05:00:00.000Z"));
  assert.ok(got.includes("2026-10-07T04:00:00.000Z"));
});

test("an extra range on a date with no weekly hours gives slots", () => {
  const av = { ...defaultAvailability(SYD), extra: [{ date: "2026-12-10", from: "10:00", to: "11:00" }] };
  assert.deepEqual(iso(slotsFor(av, { minutes: 60, busy: [], now })), ["2026-12-09T23:00:00.000Z"]);
});

test("an off span removes the date, extras included", () => {
  const av = wedAv({ extra: [{ date: "2026-12-09", from: "10:00", to: "11:00" }], off: [{ from: "2026-12-09", to: "2026-12-09" }] });
  assert.deepEqual(hoursOn(av, "2026-12-09"), []);
  assert.ok(!iso(slotsFor(av, { minutes: 60, busy: [], now })).some((s) => s.startsWith("2026-12-09")));
  assert.equal(hoursOn(wedAv(), "2026-12-09").length, 1);
});

test("hoursOn joins weekly and extra hours", () => {
  const av = wedAv({ extra: [{ date: "2026-12-09", from: "10:00", to: "11:00" }] });
  assert.deepEqual(hoursOn(av, "2026-12-09"), [{ from: "10:00", to: "11:00" }, { from: "15:00", to: "19:00" }]);
});

test("a lesson 16:00 to 17:00 with a 15 minute gap removes starts from 15:00 to 17:00: the gap is on both sides", () => {
  const busy = [{ start: new Date("2026-12-09T05:00:00Z"), end: new Date("2026-12-09T06:00:00Z") }]; // 16:00-17:00 Sydney
  const got = iso(slotsFor(wedAv({ gap: 15 }), { minutes: 60, busy, now })).filter((s) => s.startsWith("2026-12-09"));
  // kept: 17:30, 18:00 (06:30Z, 07:00Z); 15:00 would end at 16:00, with no 15 minutes before the lesson
  assert.deepEqual(got, ["2026-12-09T06:30:00.000Z", "2026-12-09T07:00:00.000Z"]);
});

test("the gap before a later lesson: booked 10:00 to 11:00, gap 15, a 60-minute lesson can't start at 09:00", () => {
  const d = defaultAvailability(SYD);
  const av = { ...d, weekly: { ...d.weekly, wed: [{ from: "08:00", to: "13:00" }] }, gap: 15 };
  const busy = [{ start: new Date("2026-12-08T23:00:00Z"), end: new Date("2026-12-09T00:00:00Z") }]; // Wed 10:00-11:00 Sydney
  const got = iso(slotsFor(av, { minutes: 60, busy, now }));
  assert.ok(!got.includes("2026-12-08T22:00:00.000Z"), "09:00 ends at 10:00, inside the gap");
  assert.ok(got.includes("2026-12-08T21:30:00.000Z"), "08:30 ends at 09:30, 30 minutes before");
  assert.ok(!got.includes("2026-12-09T00:00:00.000Z"), "11:00 starts inside the gap after");
  assert.ok(got.includes("2026-12-09T00:30:00.000Z"), "11:30 is 30 minutes after");
});

test("hoursOn merges touching and overlapping ranges: weekly 15:00 to 16:00 and an extra 16:00 to 17:00 give a lesson at 15:30", () => {
  const d = defaultAvailability(SYD);
  const av = { ...d, weekly: { ...d.weekly, wed: [{ from: "15:00", to: "16:00" }] }, extra: [{ date: "2026-12-09", from: "16:00", to: "17:00" }, { date: "2026-12-09", from: "16:30", to: "17:30" }] };
  assert.deepEqual(hoursOn(av, "2026-12-09"), [{ from: "15:00", to: "17:30" }]);
  assert.ok(iso(slotsFor(av, { minutes: 60, busy: [], now })).includes("2026-12-09T04:30:00.000Z"));
});

test("with no gap a lesson may start as the last one ends", () => {
  const busy = [{ start: new Date("2026-12-09T05:00:00Z"), end: new Date("2026-12-09T06:00:00Z") }];
  const got = iso(slotsFor(wedAv(), { minutes: 60, busy, now }));
  assert.ok(got.includes("2026-12-09T04:00:00.000Z"));
  assert.ok(got.includes("2026-12-09T06:00:00.000Z"));
  assert.ok(!got.includes("2026-12-09T04:30:00.000Z"));
  assert.ok(!got.includes("2026-12-09T05:30:00.000Z"));
});

test("nothing before now plus the notice", () => {
  // first slot 04:00Z; notice 24 h from Tuesday 04:30Z hides it, notice 24 h from Tuesday 04:00Z keeps it
  const at = (n: string) => iso(slotsFor(wedAv({ notice: 24 }), { minutes: 60, busy: [], now: new Date(n) })).filter((s) => s.startsWith("2026-12-09"));
  assert.equal(at("2026-12-08T04:00:00Z")[0], "2026-12-09T04:00:00.000Z");
  assert.equal(at("2026-12-08T04:30:00Z")[0], "2026-12-09T04:30:00.000Z");
});

test("nothing after now plus the horizon", () => {
  const got = iso(slotsFor(wedAv({ horizon: 1 }), { minutes: 60, busy: [], now }));
  assert.deepEqual(got, []);
  const wide = iso(slotsFor(wedAv({ horizon: 8 }), { minutes: 60, busy: [], now }));
  assert.ok(wide.some((s) => s.startsWith("2026-12-09")));
  assert.ok(!wide.some((s) => s.startsWith("2026-12-16")));
});

test("a lesson that does not fit the range gives no slot", () => {
  assert.deepEqual(slotsFor(wedAv(), { minutes: 300, busy: [], now }), []);
});

test("a start in the hour skipped at the clocks change is left out", () => {
  const av = { ...defaultAvailability(SYD), extra: [{ date: "2026-10-04", from: "02:00", to: "04:00" }], notice: 0 };
  const got = iso(slotsFor(av, { minutes: 30, busy: [], now: new Date("2026-10-01T00:00:00Z") }));
  assert.deepEqual(got, ["2026-10-03T16:00:00.000Z", "2026-10-03T16:30:00.000Z"]);
});

test("a start taken off a date (closed) gives no slot there, and other dates keep it", () => {
  const av = wedAv({ closed: [{ date: "2026-12-09", at: "16:00" }] });
  const got = iso(slotsFor(av, { minutes: 60, busy: [], now }));
  assert.ok(!got.includes("2026-12-09T05:00:00.000Z"), "16:00 Sydney on Wed 9 Dec is taken off");
  assert.ok(got.includes("2026-12-09T04:30:00.000Z"), "15:30 stays");
  assert.ok(got.includes("2026-12-16T05:00:00.000Z"), "16:00 on the next Wednesday stays");
});
