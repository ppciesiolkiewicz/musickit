import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { defaultAvailability } from "./availability";
import { hoursOn } from "./slots";
import { applyChange, describeChange, MAX_OPS, parseChange, type AvailabilityOp } from "./changes";

const av = defaultAvailability("Australia/Sydney");

describe("applyChange", () => {
  it("adds two extra dates for 'next 2 weeks Wednesday 3-7pm'", () => {
    const ops: AvailabilityOp[] = [
      { op: "add_hours", date: "2026-12-09", from: "15:00", to: "19:00" },
      { op: "add_hours", date: "2026-12-16", from: "15:00", to: "19:00" },
    ];
    const out = applyChange(av, ops);
    assert.deepEqual(out?.extra, [
      { date: "2026-12-09", from: "15:00", to: "19:00" },
      { date: "2026-12-16", from: "15:00", to: "19:00" },
    ]);
  });

  it("add_days_off adds one span and the dates inside have no hours", () => {
    const withWeekly = { ...av, weekly: { ...av.weekly, tue: [{ from: "09:00", to: "12:00" }] } };
    const out = applyChange(withWeekly, [{ op: "add_days_off", from: "2026-11-17", to: "2026-12-20" }]);
    assert.deepEqual(out?.off, [{ from: "2026-11-17", to: "2026-12-20" }]);
    assert.deepEqual(hoursOn(out!, "2026-12-01"), []);
    assert.deepEqual(hoursOn(out!, "2026-11-17"), []);
  });

  it("set_weekly replaces a day and [] clears it", () => {
    const a = applyChange(av, [{ op: "set_weekly", day: "wed", ranges: [{ from: "09:00", to: "12:00" }] }])!;
    assert.deepEqual(a.weekly.wed, [{ from: "09:00", to: "12:00" }]);
    const b = applyChange(a, [{ op: "set_weekly", day: "wed", ranges: [] }])!;
    assert.deepEqual(b.weekly.wed, []);
  });

  it("remove_hours drops every extra on that date only", () => {
    const start = { ...av, extra: [
      { date: "2026-12-09", from: "15:00", to: "16:00" },
      { date: "2026-12-09", from: "17:00", to: "18:00" },
      { date: "2026-12-10", from: "15:00", to: "16:00" },
    ] };
    const out = applyChange(start, [{ op: "remove_hours", date: "2026-12-09" }])!;
    assert.deepEqual(out.extra, [{ date: "2026-12-10", from: "15:00", to: "16:00" }]);
  });

  it("remove_days_off drops only spans wholly inside the range", () => {
    const start = { ...av, off: [
      { from: "2026-12-01", to: "2026-12-05" },
      { from: "2026-12-08", to: "2026-12-20" },
    ] };
    const out = applyChange(start, [{ op: "remove_days_off", from: "2026-11-30", to: "2026-12-10" }])!;
    assert.deepEqual(out.off, [{ from: "2026-12-08", to: "2026-12-20" }]);
  });

  it("does not change its input", () => {
    const copy = JSON.stringify(av);
    applyChange(av, [{ op: "add_days_off", from: "2026-12-01", to: "2026-12-02" }]);
    assert.equal(JSON.stringify(av), copy);
  });

  it("is null when the result fails cleanAvailability", () => {
    const ops: AvailabilityOp[] = Array.from({ length: 7 }, (_, i) => ({
      op: "add_hours" as const, date: "2026-12-09", from: `0${i + 1}:00`, to: `0${i + 1}:15`,
    }));
    const many: AvailabilityOp[] = Array.from({ length: 101 }, () => ({
      op: "add_days_off" as const, from: `2027-01-01`, to: "2027-01-02",
    }));
    assert.ok(applyChange(av, ops));
    assert.equal(applyChange(av, many), null);
  });
});

describe("parseChange", () => {
  const good = { changes: [{ op: "add_hours", date: "2026-12-09", from: "15:00", to: "19:00" }] };

  it("accepts an object and a JSON string", () => {
    assert.deepEqual(parseChange(good), { ok: true, ops: good.changes });
    assert.deepEqual(parseChange(JSON.stringify(good)), { ok: true, ops: good.changes });
  });

  it("accepts JSON wrapped in a Markdown code fence", () => {
    const fenced = "```json\n" + JSON.stringify(good) + "\n```";
    assert.deepEqual(parseChange(fenced), { ok: true, ops: good.changes });
    assert.deepEqual(parseChange("```\n" + JSON.stringify(good) + "\n```"), { ok: true, ops: good.changes });
  });

  it("takes the fenced JSON out of an agent's answer with prose around it, and a one-line fence", () => {
    const said = "Here is the change for you to paste:\n\n```json\n" + JSON.stringify(good, null, 2) + "\n```\n\nPaste it into Paste the result.";
    assert.deepEqual(parseChange(said), { ok: true, ops: good.changes });
    assert.deepEqual(parseChange("```json " + JSON.stringify(good) + "```"), { ok: true, ops: good.changes });
    assert.deepEqual(parseChange("Sure: ```" + JSON.stringify(good) + "``` Done."), { ok: true, ops: good.changes });
    const r = parseChange("Here it is ```json\nnot json\n```");
    assert.equal(r.ok, false);
  });

  it("quotes at most a short piece of a bad value, never the whole body", () => {
    const long = "x".repeat(5000);
    const r = parseChange({ changes: [{ op: long }] });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.reason.length < 300, r.reason);
    const d = parseChange({ changes: [{ op: "add_hours", date: long, from: "15:00", to: "19:00" }] });
    if (!d.ok) assert.ok(d.reason.length < 300, d.reason);
  });

  const bad = (raw: unknown, match: RegExp) => {
    const r = parseChange(raw);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.reason, match);
  };

  it("names the fault", () => {
    bad("not json at all", /JSON/);
    bad({ changes: [] }, /empty|at least one/i);
    bad({ changes: Array.from({ length: MAX_OPS + 1 }, () => good.changes[0]) }, /51/);
    bad({ changes: [{ op: "delete_all" }] }, /delete_all/);
    bad({ changes: [{ op: "add_days_off", from: "2026-12-20", to: "2026-12-01" }] }, /from.*after|before/i);
    bad({ changes: [{ op: "add_hours", date: "2026-12-09", from: "25:00", to: "26:00" }] }, /25:00/);
    bad({ changes: [{ op: "add_hours", date: "17 Nov", from: "09:00", to: "10:00" }] }, /17 Nov/);
  });

  it("rejects hours that end before they start, an unknown day and a missing changes list", () => {
    bad({ changes: [{ op: "add_hours", date: "2026-12-09", from: "19:00", to: "15:00" }] }, /Change 1/);
    bad({ changes: [{ op: "set_weekly", day: "funday", ranges: [] }] }, /funday/);
    bad({ ops: [] }, /changes/);
    bad(null, /changes/);
  });

  it("gives no partial result: one bad op fails them all", () => {
    const r = parseChange({ changes: [good.changes[0], { op: "remove_hours", date: "nope" }] });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.reason, /Change 2/);
  });
});

describe("describeChange", () => {
  it("gives one line per op, joined with '; '", () => {
    const text = describeChange([
      { op: "add_hours", date: "2026-12-09", from: "15:00", to: "19:00" },
      { op: "add_days_off", from: "2026-11-17", to: "2026-12-20" },
      { op: "set_weekly", day: "wed", ranges: [] },
      { op: "remove_hours", date: "2026-12-10" },
      { op: "remove_days_off", from: "2026-12-01", to: "2026-12-02" },
    ]);
    const parts = text.split("; ");
    assert.equal(parts.length, 5);
    assert.match(parts[0], /Wed 9 Dec 2026/);
    assert.match(parts[0], /3pm/);
    assert.match(parts[0], /7pm/);
    assert.match(parts[1], /17 Nov 2026/);
    assert.match(parts[2], /Wednesday/);
  });

  it("gives a run of daily hours one line", () => {
    const ops: AvailabilityOp[] = Array.from({ length: 31 }, (_, i) => ({ op: "add_hours", date: `2027-01-${String(i + 1).padStart(2, "0")}`, from: "11:00", to: "18:00" }));
    assert.equal(describeChange(ops), "Add hours every day, Fri 1 Jan 2027 to Sun 31 Jan 2027: 11am to 6pm");
  });

  it("gives the same weekday week after week one line, and ends a run where the times or the step change", () => {
    const text = describeChange([
      { op: "add_hours", date: "2026-12-09", from: "15:00", to: "19:00" },
      { op: "add_hours", date: "2026-12-16", from: "15:00", to: "19:00" },
      { op: "add_hours", date: "2026-12-23", from: "15:00", to: "19:00" },
      { op: "add_hours", date: "2026-12-24", from: "15:00", to: "19:00" },
      { op: "add_hours", date: "2026-12-25", from: "10:00", to: "12:00" },
    ]);
    assert.deepEqual(text.split("; "), [
      "Add hours every Wednesday, Wed 9 Dec 2026 to Wed 23 Dec 2026: 3pm to 7pm",
      "Add hours on Thu 24 Dec 2026: 3pm to 7pm",
      "Add hours on Fri 25 Dec 2026: 10am to 12pm",
    ]);
  });
});

describe("add_hours_range", () => {
  const range = (extra: Record<string, unknown>) => parseChange({ changes: [{ op: "add_hours_range", start_date: "2027-01-01", end_date: "2027-01-31", from: "11:00", to: "18:00", ...extra }] });

  it("adds the hours on every date of the range when days is left out", () => {
    const p = range({});
    assert.ok(p.ok);
    const out = applyChange(av, p.ops);
    assert.equal(out?.extra.length, 31);
    assert.deepEqual(out?.extra[0], { date: "2027-01-01", from: "11:00", to: "18:00" });
    assert.equal(out?.extra[30].date, "2027-01-31");
    assert.equal(describeChange(p.ops), "Add hours every day, Fri 1 Jan 2027 to Sun 31 Jan 2027: 11am to 6pm");
  });

  it("works out the weekdays itself: Mondays and Wednesdays of January 2027", () => {
    const p = range({ days: ["wed", "mon"] });
    assert.ok(p.ok);
    const dates = applyChange(av, p.ops)?.extra.map((e) => e.date);
    assert.deepEqual(dates, ["2027-01-04", "2027-01-06", "2027-01-11", "2027-01-13", "2027-01-18", "2027-01-20", "2027-01-25", "2027-01-27"]);
    assert.equal(describeChange(p.ops), "Add hours every Monday and Wednesday, Fri 1 Jan 2027 to Sun 31 Jan 2027: 11am to 6pm");
  });

  it("refuses a bad range with a reason that names the field", () => {
    for (const [extra, re] of [
      [{ start_date: "2027-02-01" }, /start_date.*after.*end_date/],
      [{ end_date: "2027-13-01" }, /end_date/],
      [{ days: ["monday"] }, /"days"/],
      [{ days: [] }, /"days"/],
      [{ end_date: "2028-06-01" }, /more than 366 days/],
      [{ end_date: "2027-01-02", days: ["wed"] }, /no date/],
      [{ from: "18:00", to: "11:00" }, /before the end/],
    ] as const) {
      const p = range(extra);
      assert.ok(!p.ok, JSON.stringify(extra));
      assert.match(p.reason, re);
    }
  });
});
