import { test } from "node:test";
import assert from "node:assert/strict";
import { CONCEPTS } from "@/features/plan/model/concepts";
import type { PlanTool } from "@/features/plan/model/tools";
import type { StoredPlan } from "@/features/plan/model/types";
import type { ProgressEntry } from "@/features/progress/log";
import { conceptSteps, stepOf } from "./steps";
import { topicById } from "@/features/plan/intake/topics";
import { EXAMPLE_STUDENTS, entryProgress, exampleRatings, playerReach, solidRefs, stepProgress, stepRatings, studentReach, weeksBetween, type StepRating } from "./stepProgress";
import { solidRatedAt } from "@/features/plan/model/daySteps";
import { reach } from "@/features/plan/model/reach";
import { raisedAnswers } from "@/features/plan/model/topicLevels";

const tool = (t: Record<string, unknown>) => t as unknown as PlanTool;
const r = (concept: string, step: string | null, stars: 1 | 2 | 3 | 4 | 5, on: string): StepRating => ({ concept, step, stars, on });

test("an exercise's step is read from its tools: the level kept on a tool, the stage of a tune, the hardest of several", () => {
  assert.equal(stepOf("picking", [tool({ type: "picking-drill", level: "intermediate" })]), "2");
  // the spider ends at beginner: a higher level is no step
  assert.equal(stepOf("spider", [tool({ type: "finger-pattern", level: "intermediate" })]), null);
  assert.equal(stepOf("spider", [tool({ type: "finger-pattern", level: "new" }), tool({ type: "finger-pattern", level: "beginner" })]), "1");
  assert.equal(stepOf("spider", [tool({ type: "finger-pattern", fingers: "1234" }), tool({ type: "legato-trill", level: "new" })]), null);
  assert.equal(stepOf("breath", [tool({ type: "breathwork", drill: "box", level: "new" })]), null);
  assert.equal(stepOf("intervals", [tool({ type: "interval-ears", query: "", level: "advanced" })]), "5");
  assert.equal(stepOf("steps-to-leaps", [tool({ type: "melody-singer", tune: 1, key: 0 })]), "0");
  assert.equal(stepOf("caged", [tool({ type: "finger-pattern", level: "new" })]), null);
});

test("a log's ratings take their step from the plan slot they rated, one rating per concept; an old id counts for its track", () => {
  const plan = { id: "p", config: { days: [{ exercises: [{ id: "s1", title: "x", minutes: 5, cells: [{ type: "tool", tool: tool({ type: "legato-trill", level: "beginner" }) }] }] }] } } as unknown as StoredPlan;
  const entry = { id: "e", planId: "p", exerciseId: "s1", day: 0, exercise: 0, title: "x", concepts: ["hammer-pull", "spider"], stars: 4, at: "2026-11-01" } as ProgressEntry;
  assert.deepEqual(stepRatings([entry], [plan]), [r("legato", "1", 4, "2026-11-01"), r("spider", null, 4, "2026-11-01")]);
  assert.deepEqual(stepRatings([{ ...entry, planId: "gone" }], [plan]).map((x) => x.step), [null, null]);
});

test("a step is solid on a newest rating of 4 or 5, a solid step carries the easier ones, and the player is on the hardest rated step", () => {
  const p = stepProgress([
    r("picking", "0", 2, "2026-10-01"), r("picking", "1", 3, "2026-10-08"), r("picking", "1", 4, "2026-10-20"),
    r("picking", "2", 3, "2026-11-01"), r("picking", null, 5, "2026-11-02"), r("picking", "3", 5, "2026-12-01"),
  ], "2026-11-10").picking;
  assert.deepEqual(p.steps.map((s) => s.state), ["solid", "solid", "working", "none"]);
  assert.deepEqual([p.at, p.noStep, p.ratings, p.state, p.lastOn], [2, 1, 5, "solid", "2026-11-02"]);
  assert.deepEqual([p.steps[1].ratings, p.steps[1].stars, p.steps[1].firstOn, p.steps[1].lastOn], [2, 4, "2026-10-08", "2026-10-20"]);
});

test("a concept whose steps are all planned keeps its own state and tracks no step", () => {
  const p = stepProgress([r("caged", null, 3, "2026-11-01")], "2026-11-10");
  assert.deepEqual([p.caged.state, p.caged.at, p.caged.noStep, p.caged.steps.every((s) => s.state === "none")], ["working", null, 1, true]);
  assert.equal(p["open-chords"].state, "not-yet");
});

test("weeks are whole weeks", () => {
  assert.deepEqual([weeksBetween("2026-11-01", "2026-11-07"), weeksBetween("2026-11-01", "2026-11-22"), weeksBetween("2026-11-09", "2026-11-01")], [0, 3, 0]);
});

test("the example students name real concepts and real steps of them", () => {
  const ids = new Set(CONCEPTS.map((c) => c.id)), steps = conceptSteps();
  for (const s of EXAMPLE_STUDENTS) {
    for (const x of exampleRatings(s, "2026-11-15")) {
      assert.ok(ids.has(x.concept), `${s.id}: ${x.concept}`);
      if (x.step) assert.ok(steps[x.concept]?.steps.some((st) => st.key === x.step), `${s.id}: ${x.concept} ${x.step}`);
    }
  }
});

test("example students answer only topics that exist, each with a line 0 to 3", () => {
  for (const st of EXAMPLE_STUDENTS) {
    for (const [t, r] of Object.entries(st.topics)) assert.ok(topicById(t) && r >= 0 && r <= 3, `${st.id}: ${t}`);
  }
});

test("studentReach: a solid step is known, and every example student has something within reach", () => {
  const today = "2026-11-16";
  for (const st of EXAMPLE_STUDENTS) {
    const progress = stepProgress(exampleRatings(st, today), today);
    const marks = studentReach(st.topics, progress);
    for (const ref of solidRefs(progress)) assert.equal(marks.get(ref)?.mark, "known", `${st.id}: ${ref}`);
    assert.ok([...marks.values()].some((m) => m.mark === "reach"), st.id);
  }
});

// --- the player in this browser: the composer's rule (solidRatedAt + reach)

const pe = (id: string, steps: string[], stars: 1 | 2 | 3 | 4 | 5, at: string, concepts?: string[]): ProgressEntry =>
  ({ id, planId: "p", exerciseId: id, day: 0, exercise: 0, title: id, steps, stars, at, ...(concepts ? { concepts } : {}) }) as ProgressEntry;

test("entryProgress: a step is solid exactly when the composer has it solid; a newer low rating is not covered by a harder solid step", () => {
  const entries = [pe("a", ["picking:3"], 5, "2026-11-01T10:00:00Z"), pe("b", ["picking:1"], 2, "2026-11-05T10:00:00Z"), pe("c", [], 5, "2026-11-06T10:00:00Z", ["string-skipping"])];
  const p = entryProgress(entries).picking;
  assert.deepEqual(p.steps.map((s) => s.state), ["working", "solid", "solid", "none"]);
  assert.equal(p.at, 2);
  assert.equal(p.noStep, 1);
  assert.deepEqual([p.steps[0].ratings, p.steps[0].stars, p.steps[0].firstOn, p.steps[0].lastOn], [2, 2, "2026-11-01", "2026-11-05"]);
  assert.deepEqual(solidRefs(entryProgress(entries)).sort(), [...solidRatedAt(entries).keys()].sort());
});

test("playerReach: the marks the composer works from (answers' topics raised by the ratings, and solidRatedAt)", () => {
  const entries = [pe("a", ["spider:3"], 5, "2026-11-01T10:00:00Z"), pe("b", ["spider:1"], 2, "2026-11-05T10:00:00Z")];
  const topics = { "guitar-techniques": 1 } as const;
  const answers = { areas: [], topics, minutes: 0, styles: "", notes: "" };
  assert.deepEqual([...playerReach(topics, entries, "2026-11-18")], [...reach({ topics: raisedAnswers(answers, entries, "2026-11-18").topics, solid: solidRatedAt(entries).keys() })]);
});
