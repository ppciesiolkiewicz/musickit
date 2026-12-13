import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultAvailability, type Availability } from "./availability";
import { CARD_DAYS, fromToday, hoursCard } from "./card";

// Sunday 13 Dec 2026, 10:00 in Sydney
const NOW = new Date("2026-12-12T23:00:00.000Z");
const base = defaultAvailability("Australia/Sydney");
const WED: Availability = { ...base, weekly: { ...base.weekly, wed: [{ from: "15:00", to: "19:00" }] } };
const card = (av: Availability, busy: { start: Date; end: Date }[] = []) => hoursCard(av, { now: NOW, busy, minutes: 45, heading: "after" });

describe("fromToday", () => {
  it("says today, tomorrow, days, weeks and months", () => {
    assert.equal(fromToday("2026-12-13", "2026-12-13"), "today");
    assert.equal(fromToday("2026-12-13", "2026-12-14"), "tomorrow");
    assert.equal(fromToday("2026-12-13", "2026-12-16"), "in 3 days");
    assert.equal(fromToday("2026-12-13", "2026-12-20"), "in 7 days");
    assert.equal(fromToday("2026-12-13", "2026-12-27"), "in 2 weeks");
    assert.equal(fromToday("2026-12-13", "2027-03-13"), "in 3 months");
  });
});

describe("hoursCard", () => {
  it("names today and the first free time with how far away it is", () => {
    const c = card(WED);
    assert.match(c, /^Your hours after this change\n/);
    assert.ok(c.includes("Today is Sun 13 Dec 2026 (Australia/Sydney)."));
    assert.ok(c.includes("First free time for a 45-minute lesson: Wed 16 Dec 2026 at 3pm, in 3 days."), c);
  });

  it("skips a booked lesson and a day off for the first free time", () => {
    const booked = [{ start: new Date("2026-12-16T04:00:00.000Z"), end: new Date("2026-12-16T08:00:00.000Z") }]; // Wed 3pm to 7pm Sydney
    const c = card({ ...WED, off: [{ from: "2026-12-22", to: "2027-01-05" }] }, booked);
    assert.ok(c.includes("First free time for a 45-minute lesson: Wed 6 Jan 2027 at 3pm, in 3 weeks."), c);
    assert.ok(c.includes("Days off ahead:\nTue 22 Dec 2026 to Tue 5 Jan 2027, in 9 days"), c);
  });

  it("lists the next days with their hours, today and tomorrow marked", () => {
    const c = card({ ...WED, extra: [{ date: "2026-12-14", from: "09:00", to: "10:30" }], off: [{ from: "2026-12-23", to: "2026-12-23" }] });
    const days = c.split("The next 14 days:\n")[1].split("\n\n")[0].split("\n");
    assert.equal(days.length, CARD_DAYS);
    assert.equal(days[0], "Sun 13 Dec 2026 (today): no hours");
    assert.equal(days[1], "Mon 14 Dec 2026 (tomorrow): 9am to 10:30am");
    assert.equal(days[3], "Wed 16 Dec 2026: 3pm to 7pm");
    assert.equal(days[10], "Wed 23 Dec 2026: day off");
  });

  it("says when there is no free time, and how far ahead students can book", () => {
    const c = card(base);
    assert.ok(c.includes("No free time for a 45-minute lesson in the next 60 days."));
    assert.ok(c.includes("Students can book up to Thu 11 Feb 2027, 60 days ahead."), c);
    assert.ok(c.includes("A lesson can be booked until 12 hours before it starts."));
  });
});
