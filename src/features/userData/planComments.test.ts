import { test } from "node:test";
import assert from "node:assert/strict";
import { commentsOn, oldReview, planComments, rawPlans } from "./planComments";

test("planComments: the teacher's comment, the player's notes and an old review's why, blank ones left out", () => {
  const doc = {
    current: { id: "a", feedback: "  Hard week.  " },
    history: [{ id: "b", review: { stars: 2, why: "Too fast", at: "2026-11-01T10:00:00Z" } }, { id: "c", feedback: "   " }],
    given: [{ id: "d", teacher: { madeAt: "2026-11-02T10:00:00Z", comment: "Rushes the changes" } }, { id: "e", teacher: { madeAt: "2026-11-09T10:00:00Z" } }],
  };
  assert.deepEqual(planComments(doc), [
    { planId: "a", kind: "feedback", text: "Hard week." },
    { planId: "b", kind: "review", text: "Too fast" },
    { planId: "d", kind: "teacher", text: "Rushes the changes" },
  ]);
});

test("planComments: a broken document has none", () => {
  for (const raw of [null, "x", [], { current: "x", history: 3, given: [null, 4] }]) {
    assert.deepEqual(planComments(raw), []);
    assert.deepEqual(rawPlans(raw), []);
  }
  assert.deepEqual(commentsOn({ id: 5, teacher: "x", feedback: 7, review: [] }), []);
});

test("oldReview: needs valid stars and a date; the why is trimmed and left out when blank", () => {
  assert.deepEqual(oldReview({ review: { stars: 4, why: " ", at: "2026-11-01" } }), { stars: 4, at: "2026-11-01" });
  assert.deepEqual(oldReview({ review: { stars: 1, why: " No time ", at: "2026-11-01" } }), { stars: 1, why: "No time", at: "2026-11-01" });
  assert.equal(oldReview({ review: { stars: 9, at: "2026-11-01" } }), null);
  assert.equal(oldReview({ review: { stars: 3 } }), null);
  assert.equal(oldReview({}), null);
});
