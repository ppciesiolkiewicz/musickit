import { test } from "node:test";
import assert from "node:assert/strict";
import { TOPICS } from "@/features/plan/intake/topics";
import { allComments, userPlans } from "./userPlans";

const ex = (title: string) => ({ title, cells: [] });
const plan = (id: string, startedOn: string, extra: Record<string, unknown> = {}) => ({
  id,
  startedOn,
  done: {},
  config: { title: `Plan ${id}`, days: [{ theme: "", exercises: [ex("One"), ex("Two")] }, { theme: "", exercises: [ex("Three")] }] },
  ...extra,
});

test("userPlans: every plan, newest start first, with its kind, ratings, comments and an old review", () => {
  const doc = {
    answers: { areas: ["guitar"], topics: {}, minutes: 20, styles: "", notes: " Left-handed. " },
    current: plan("a", "2026-11-20", { rated: { "0:1": { stars: 2, at: "2026-11-20T09:00:00Z" }, "1:0": { stars: 5, at: "2026-11-21T09:00:00Z" } } }),
    history: [plan("b", "2026-11-01", { feedback: "Too long.", review: { stars: 2, why: "Too fast", at: "2026-11-08T10:00:00Z" } })],
    given: [
      plan("c", "2026-11-25", { teacher: { madeAt: "2026-11-24T10:00:00Z", comment: "Rushes the changes" } }),
      plan("d", "2026-11-10", { from: "share-1", sharedBy: "Kim" }),
    ],
  };
  const u = userPlans(doc);
  assert.deepEqual(u.plans.map((p) => [p.id, p.kind]), [["c", "teacher"], ["a", "own"], ["d", "shared"], ["b", "own"]]);
  const by = new Map(u.plans.map((p) => [p.id, p]));
  assert.deepEqual(by.get("a")!.rated, [
    { day: 0, title: "Two", stars: 2, at: "2026-11-20T09:00:00Z" },
    { day: 1, title: "Three", stars: 5, at: "2026-11-21T09:00:00Z" },
  ]);
  assert.equal(by.get("a")!.exercises, 3);
  assert.equal(by.get("a")!.days, 2);
  assert.equal(by.get("d")!.sharedBy, "Kim");
  const untitled = userPlans({ current: { ...plan("x", "2026-11-01"), config: { title: " ", days: [] } }, given: [{ ...plan("y", "2026-11-02", { teacher: { madeAt: "2026-11-01T10:00:00Z" } }), config: { title: "", days: [] } }] });
  assert.deepEqual(untitled.plans.map((p) => p.title), ["Week from their teacher", "Untitled plan"]);
  assert.deepEqual(by.get("b")!.review, { stars: 2, why: "Too fast", at: "2026-11-08T10:00:00Z" });
  assert.deepEqual(by.get("b")!.comments.map((c) => c.kind), ["feedback", "review"]);
  assert.deepEqual(allComments(u), [
    { where: "Questionnaire", kind: "notes", text: "Left-handed." },
    { where: "Plan c, started 2026-11-25", kind: "teacher", text: "Rushes the changes" },
    { where: "Plan b, started 2026-11-01", kind: "feedback", text: "Too long." },
    { where: "Plan b, started 2026-11-01", kind: "review", text: "Too fast" },
  ]);
});

test("userPlans: every finished questionnaire, newest first, in the questionnaire's own words", () => {
  const t = TOPICS[0];
  const u = userPlans({
    answers: { areas: [t.area], topics: { [t.id]: 1 }, minutes: 20, styles: "", notes: "" },
    answersHistory: [{ at: "2026-11-01T10:00:00Z", topics: { [t.id]: 0 } }, { at: "2026-11-15T10:00:00Z", topics: { [t.id]: 1, gone: 2 } }],
  });
  assert.deepEqual(u.answered.map((a) => a.at), ["2026-11-15T10:00:00Z", "2026-11-01T10:00:00Z"]);
  assert.deepEqual(u.answered.map((a) => a.lines.map((l) => l.line)), [[t.lines[1]], [t.lines[0]]]);
  assert.ok(u.answered[0].lines[0].label.endsWith(t.label));
  assert.deepEqual(allComments(u), []);
});

test("userPlans: no document is an empty page", () => {
  assert.deepEqual(userPlans(null), { answers: null, answered: [], plans: [] });
});
