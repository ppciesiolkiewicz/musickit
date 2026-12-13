import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultAvailability } from "./availability";
import { AI_TRIES, MAX_OPS } from "./changes";
import { buildPrompt, calendar } from "./prompt";

const av = defaultAvailability("Australia/Sydney");
const input = {
  ask: "Take off the week of the 17th, and add Wednesday 3-7pm for two weeks.",
  today: "2026-12-02",
  av,
  link: "https://example.com/api/availability/abc123",
  expires: "2026-12-09",
};

describe("buildPrompt", () => {
  const p = buildPrompt(input);

  it("holds the ask, today, the zone, the link and the expiry", () => {
    for (const s of [input.ask, input.today, "Australia/Sydney", input.link, input.expires]) assert.ok(p.includes(s), s);
  });

  it("names every op", () => {
    for (const op of ["set_weekly", "add_hours", "add_hours_range", "remove_hours", "add_days_off", "remove_days_off"]) assert.ok(p.includes(op), op);
  });

  it("says a GET on the link returns the current availability", () => {
    assert.match(p, /GET/);
  });

  it("gives the steps in order", () => {
    const at = (re: RegExp) => {
      const i = p.search(re);
      assert.ok(i >= 0, String(re));
      return i;
    };
    const order = [at(/unclear/i), at(/Preview the change/), at(/plain words/i), at(/Wait for the teacher to say yes/), at(/Save the change/), at(/print only the JSON/i)];
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.ok(p.includes(`${input.link}?preview=1`), "the preview link");
    assert.match(p, /never work one out yourself/);
  });

  it("matches what the link does: POST with JSON, the body shape, the limit, 20 minutes, one save, the tries", () => {
    assert.ok(p.includes(`at most ${MAX_OPS} changes`), "the limit comes from MAX_OPS");
    assert.ok(p.includes('{ "changes": [...] }'));
    assert.match(p, /Content-Type: application\/json/);
    assert.match(p, /20 minutes/);
    assert.match(p, /saves one change/i);
    assert.ok(p.includes(`${AI_TRIES} `), "the tries");
    assert.match(p, /GET[^\n]*changes nothing/i);
  });

  it("asks the teacher before sending, and holds nothing about the teacher but the hours", () => {
    assert.match(p, /Wait for the teacher to say yes/);
    assert.doesNotMatch(p, /@|example\.com\/book/);
  });
});

describe("the card, the offers and the guide in the prompt", () => {
  it("has the card as Markdown when the link's answer carried one, and leaves it out when not", () => {
    const card = "**Your booking page now**\n\nToday is Wed 2 Dec 2026 (Australia/Sydney).";
    const p = buildPrompt({ ...input, card });
    assert.ok(p.includes(`\n\n${card}\n\n---`));
    assert.ok(p.indexOf(card) < p.indexOf("The current availability"));
    assert.doesNotMatch(buildPrompt(input), /worked out by attunr/);
  });

  it("has the offers with their ids, whether Pay here is open, the offer ops and the guide", () => {
    const offer = { id: "o1", kind: "lesson" as const, name: "Guitar lesson", description: "", lengths: [{ minutes: 60, priceCents: 6000 }], lessons: 1, pay: "teacher" as const, once: false, enabled: true, sort: 1 };
    const p = buildPrompt({ ...input, offers: [offer], canTakePayment: false });
    assert.ok(p.includes('"id":"o1"') && p.includes('"lengths":[{"minutes":60,"priceCents":6000}]'));
    assert.match(p, /can't take payment through attunr yet/);
    for (const op of ["add_offer", "update_offer", "remove_offer"]) assert.ok(p.includes(op), op);
    assert.match(p, /30, 45, 60 or 90 minutes/);
    assert.match(p, /one question at a time/);
    assert.match(p, /offers and hours go together/i);
    assert.match(p, /Booking page settings tab/);
    assert.ok(p.indexOf("The guide") < p.indexOf("Steps, in this order"));
  });

  it("starts from the guide when the teacher asked for nothing", () => {
    assert.match(buildPrompt({ ...input, ask: "" }), /What the teacher asked for:\n\(Nothing yet\. Start with the guide below\.\)/);
  });
});

describe("calendar", () => {
  it("gives each date its weekday, one week to a line, from today to a Sunday", () => {
    const c = calendar("2026-12-13", 20);
    assert.equal(c[0], "Sun 2026-12-13");
    assert.equal(c[1], "Mon 2026-12-14, Tue 2026-12-15, Wed 2026-12-16, Thu 2026-12-17, Fri 2026-12-18, Sat 2026-12-19, Sun 2026-12-20");
    assert.match(c[c.length - 1], /^Mon .* Sun \d{4}-\d{2}-\d{2}$/);
    assert.ok(c.join(" ").includes("Fri 2027-01-01"), "1 January 2027 is a Friday");
  });

  it("is in the prompt, with today's weekday, as far as the booking horizon and at least two months", () => {
    const p = buildPrompt({ ...input, av: { ...av, horizon: 30 } });
    assert.match(p, /Today is Wednesday 2026-12-02\./);
    assert.match(p, /never work one out yourself/);
    assert.ok(p.includes("Sun 2027-02-07"), "62 days from 2 Dec 2026 runs into February");
    assert.ok(buildPrompt({ ...input, av: { ...av, horizon: 120 } }).includes("2027-03-31"));
  });
});
