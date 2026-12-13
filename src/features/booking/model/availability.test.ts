import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanAvailability, defaultAvailability, LIMITS, localDate, weekdayOf, zonedToUtc } from "./availability";

const base = () => ({ ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] } });

test("a good config comes back clean", () => {
  assert.deepEqual(cleanAvailability(base()), base());
});

test("defaults", () => {
  const d = defaultAvailability("Australia/Sydney");
  assert.equal(d.step, 30);
  assert.equal(d.notice, 12);
  assert.equal(d.horizon, 60);
  assert.equal(d.gap, 0);
  assert.deepEqual(d.weekly.mon, []);
});

test("bad fields give null", () => {
  assert.equal(cleanAvailability({ ...base(), zone: "Mars/Olympus" }), null);
  const wed = (r: unknown[]) => ({ ...base(), weekly: { ...base().weekly, wed: r } });
  assert.equal(cleanAvailability(wed([{ from: "25:00", to: "26:00" }])), null);
  assert.equal(cleanAvailability(wed([{ from: "16:00", to: "15:00" }])), null);
  assert.equal(cleanAvailability(wed([{ from: "15:00", to: "15:00" }])), null);
  assert.equal(cleanAvailability(wed([{ from: "15:10", to: "16:00" }])), null);
  assert.equal(cleanAvailability({ ...base(), step: 20 }), null);
  assert.equal(cleanAvailability({ ...base(), off: [{ from: "2026-12-10", to: "2026-12-09" }] }), null);
  assert.equal(cleanAvailability({ ...base(), off: [{ from: "2026-02-30", to: "2026-03-01" }] }), null);
  assert.equal(cleanAvailability({ ...base(), notice: LIMITS.noticeMax + 1 }), null);
  assert.equal(cleanAvailability({ ...base(), horizon: 0 }), null);
  assert.equal(cleanAvailability({ ...base(), gap: -1 }), null);
  assert.equal(cleanAvailability({ ...base(), extra: [{ date: "nope", from: "10:00", to: "11:00" }] }), null);
  assert.equal(cleanAvailability(null), null);
  assert.equal(cleanAvailability("x"), null);
  const seven = Array.from({ length: LIMITS.rangesPerDay + 1 }, (_, i) => ({ from: `${String(i * 2).padStart(2, "0")}:00`, to: `${String(i * 2).padStart(2, "0")}:30` }));
  assert.equal(cleanAvailability(wed(seven)), null);
  assert.ok(cleanAvailability(wed(seven.slice(0, LIMITS.rangesPerDay))));
});

test("touching and overlapping ranges merge, and ranges sort", () => {
  const got = cleanAvailability({ ...base(), weekly: { ...base().weekly, wed: [{ from: "16:00", to: "19:00" }, { from: "15:00", to: "16:00" }, { from: "08:00", to: "09:00" }, { from: "17:00", to: "20:00" }] } });
  assert.deepEqual(got?.weekly.wed, [{ from: "08:00", to: "09:00" }, { from: "15:00", to: "20:00" }]);
});

test("zonedToUtc reads the zone's offset", () => {
  assert.equal(zonedToUtc("2026-12-09", "15:00", "Australia/Sydney")?.toISOString(), "2026-12-09T04:00:00.000Z");
  assert.equal(zonedToUtc("2026-09-30", "15:00", "Australia/Sydney")?.toISOString(), "2026-09-30T05:00:00.000Z");
  assert.equal(zonedToUtc("2026-12-09", "15:00", "America/Los_Angeles")?.toISOString(), "2026-12-09T23:00:00.000Z");
});

test("zonedToUtc gives null for the hour skipped at the change", () => {
  assert.equal(zonedToUtc("2026-10-04", "02:30", "Australia/Sydney"), null);
  assert.ok(zonedToUtc("2026-10-04", "03:00", "Australia/Sydney"));
});

test("localDate and weekdayOf", () => {
  assert.equal(localDate(new Date("2026-12-08T20:00:00Z"), "Australia/Sydney"), "2026-12-09");
  assert.equal(localDate(new Date("2026-12-08T20:00:00Z"), "UTC"), "2026-12-08");
  assert.equal(weekdayOf("2026-12-09"), "wed");
  assert.equal(weekdayOf("2026-12-13"), "sun");
  assert.equal(weekdayOf("2026-12-07"), "mon");
});

test("closed start times: left out when missing or empty, sorted and de-duplicated, null when bad", () => {
  const d = defaultAvailability("Australia/Sydney");
  assert.equal("closed" in cleanAvailability(d)!, false);
  assert.equal("closed" in cleanAvailability({ ...d, closed: [] })!, false);
  const c = cleanAvailability({ ...d, closed: [{ date: "2026-12-10", at: "09:00" }, { date: "2026-12-09", at: "16:00" }, { date: "2026-12-10", at: "09:00" }] })!;
  assert.deepEqual(c.closed, [{ date: "2026-12-09", at: "16:00" }, { date: "2026-12-10", at: "09:00" }]);
  assert.equal(cleanAvailability({ ...d, closed: [{ date: "2026-12-09", at: "25:00" }] }), null);
  assert.equal(cleanAvailability({ ...d, closed: "16:00" }), null);
  assert.equal(cleanAvailability({ ...d, closed: Array.from({ length: LIMITS.closed + 1 }, (_, i) => ({ date: "2026-12-09", at: `${String(i % 24).padStart(2, "0")}:00` })) }), null);
});
