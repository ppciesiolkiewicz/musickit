import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultAvailability, type Availability } from "./availability";
import { CARD_DAYS, fromToday, hoursCard, type CardInput } from "./card";

// Sunday 13 Dec 2026, 10:00 in Sydney
const NOW = new Date("2026-12-12T23:00:00.000Z");
const base = defaultAvailability("Australia/Sydney");
const WED: Availability = { ...base, weekly: { ...base.weekly, wed: [{ from: "15:00", to: "19:00" }] } };
const LESSON: CardInput["offers"][number] = { kind: "lesson", name: "Guitar lesson", lengths: [{ minutes: 45, priceCents: 5000 }], lessons: 1, pay: "teacher", enabled: true };
const card = (av: Availability, over: Partial<CardInput> = {}) => hoursCard(av, { now: NOW, busy: [], heading: "after", offers: [LESSON], page: { enabled: true, profile: true }, ...over });
/** The rows of the Markdown table under a bold heading, as [cell, cell] lists. */
const rows = (c: string, heading: string) => c.split(`**${heading}**\n\n`)[1].split("\n\n")[0].split("\n").slice(2).map((r) => r.slice(2, -2).split(" | "));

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
  it("names today and the first free time for each length offered, with how far away it is", () => {
    const c = card(WED, { offers: [{ ...LESSON, lengths: [{ minutes: 30, priceCents: 3500 }, { minutes: 90, priceCents: 9000 }] }] });
    assert.match(c, /^\*\*Your booking page after this change\*\*\n/);
    assert.ok(c.includes("Today is Sun 13 Dec 2026 (Australia/Sydney)."));
    assert.ok(c.includes("- First free time for a 30-minute lesson: Wed 16 Dec 2026 at 3pm, in 3 days."), c);
    assert.ok(c.includes("- First free time for a 90-minute lesson: Wed 16 Dec 2026 at 3pm, in 3 days."), c);
    assert.ok(!c.includes("45-minute"), "only the lengths offered");
  });

  it("skips a booked lesson and a day off for the first free time", () => {
    const booked = [{ start: new Date("2026-12-16T04:00:00.000Z"), end: new Date("2026-12-16T08:00:00.000Z") }]; // Wed 3pm to 7pm Sydney
    const c = card({ ...WED, off: [{ from: "2026-12-22", to: "2027-01-05" }] }, { busy: booked });
    assert.ok(c.includes("First free time for a 45-minute lesson: Wed 6 Jan 2027 at 3pm, in 3 weeks."), c);
    assert.ok(c.includes("**Days off ahead**\n\n- Tue 22 Dec 2026 to Tue 5 Jan 2027, in 9 days"), c);
  });

  it("with no offer that is on, gives the first open hour and says an offer is still to add", () => {
    const c = card(WED, { offers: [{ ...LESSON, enabled: false }] });
    assert.ok(c.includes("- First open hour: Wed 16 Dec 2026 at 3pm, in 3 days. Students can book it once you have an offer."), c);
    assert.ok(c.includes("- To do: Add an offer, like a 45-minute lesson."));
    assert.ok(card(WED, { offers: [] }).includes("No offers yet."));
  });

  it("lists the offers as a table: lengths and prices, a package's lessons, how it is paid and whether it is on", () => {
    const pack = { kind: "package" as const, name: "Starter | pack", lengths: [{ minutes: 45, priceCents: 20000 }], lessons: 5, pay: "here" as const, enabled: false };
    const t = rows(card(WED, { offers: [{ ...LESSON, lengths: [{ minutes: 30, priceCents: 0 }, { minutes: 60, priceCents: 6000 }] }, pack] }), "What students can book");
    assert.deepEqual(t, [
      ["Guitar lesson (single lesson)", "30 min free, 60 min $60", "to you", "yes"],
      ["Starter   pack (package)", "5 lessons of 45 minutes, $200 in all", "through attunr", "no"],
    ]);
  });

  it("lists the steps before students can book, as the Booking page settings tab does", () => {
    const todo = card(base, { offers: [], page: { enabled: false, profile: false } });
    for (const s of ["To do: Add an offer", "To do: Set the hours you teach.", "To do: Switch your page on", "To do: Add a photo and a bio"]) assert.ok(todo.includes(s), s);
    const done = card(WED);
    for (const s of ["Done: You have an offer that is on.", "Done: Your hours are set.", "Done: Your booking page is on.", "Done: Your profile has a photo or a bio."]) assert.ok(done.includes(s), s);
  });

  it("lists the next days with their hours, today and tomorrow marked", () => {
    const days = rows(card({ ...WED, extra: [{ date: "2026-12-14", from: "09:00", to: "10:30" }], off: [{ from: "2026-12-23", to: "2026-12-23" }] }), `The next ${CARD_DAYS} days`);
    assert.equal(days.length, CARD_DAYS);
    assert.deepEqual(days[0], ["Sun 13 Dec 2026 (today)", "no hours"]);
    assert.deepEqual(days[1], ["Mon 14 Dec 2026 (tomorrow)", "9am to 10:30am"]);
    assert.deepEqual(days[3], ["Wed 16 Dec 2026", "3pm to 7pm"]);
    assert.deepEqual(days[10], ["Wed 23 Dec 2026", "day off"]);
  });

  it("says when there is no free time, and how far ahead students can book", () => {
    const c = card(base);
    assert.ok(c.includes("No free time for a 45-minute lesson in the next 60 days."));
    assert.ok(c.includes("Students can book up to Thu 11 Feb 2027, 60 days ahead."), c);
    assert.ok(c.includes("A lesson can be booked until 12 hours before it starts."));
  });
});
