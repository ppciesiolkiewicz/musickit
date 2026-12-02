import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultAvailability } from "./availability";
import { AI_TRIES, MAX_OPS } from "./changes";
import { buildPrompt } from "./prompt";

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
    for (const op of ["set_weekly", "add_hours", "remove_hours", "add_days_off", "remove_days_off"]) assert.ok(p.includes(op), op);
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
    const order = [at(/unclear/i), at(/plain words/i), at(/\byes\b/i), at(/POST/), at(/cannot send a request/i)];
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.match(p, /print only the JSON/i);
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
