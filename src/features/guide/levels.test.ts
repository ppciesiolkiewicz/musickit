import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { atLeast, effectiveLevel, isLevel, levelAfterAnswers, levelForSkill, levelToOffer, resolveLevel, stepDown, stepUp } from "./levels";

describe("levels", () => {
  it("atLeast compares order", () => {
    assert.equal(atLeast("standard", "simple"), true);
    assert.equal(atLeast("simple", "standard"), false);
    assert.equal(atLeast("simple", "simple"), true);
    assert.equal(atLeast("advanced", "standard"), true);
    assert.equal(atLeast("standard", "advanced"), false);
  });
  it("isLevel validates", () => {
    assert.equal(isLevel("full"), false);
    assert.equal(isLevel(null), false);
    assert.equal(isLevel("simple"), true);
  });
  it("effectiveLevel prefers the page override", () => {
    assert.equal(effectiveLevel("simple", "standard"), "standard");
    assert.equal(effectiveLevel("simple", null), "simple");
  });
  it("resolveLevel lets a pin win over the global level and the page override", () => {
    assert.equal(resolveLevel("simple", null, "standard"), "standard");
    assert.equal(resolveLevel("simple", "simple", "standard"), "standard");
    assert.equal(resolveLevel("standard", null, "simple"), "simple");
    assert.equal(resolveLevel("simple", "standard", null), "standard");
    assert.equal(resolveLevel("simple", null, null), "simple");
  });
  it("steps clamp at the ends", () => {
    assert.equal(stepUp("advanced"), "advanced");
    assert.equal(stepUp("standard"), "advanced");
    assert.equal(stepUp("simple"), "standard");
    assert.equal(stepDown("simple"), "simple");
    assert.equal(stepDown("standard"), "simple");
  });
  it("a skill starts in its own view", () => {
    assert.equal(levelForSkill("new"), "simple");
    assert.equal(levelForSkill("beginner"), "simple");
    assert.equal(levelForSkill("intermediate"), "standard");
    assert.equal(levelForSkill("advanced"), "advanced");
  });
  it("the plan's answers raise the view to the strongest area, never lower it, and leave a hand-picked view alone", () => {
    assert.equal(levelAfterAnswers("simple", false, ["new", "intermediate"]), "standard");
    assert.equal(levelAfterAnswers("simple", false, ["beginner", "advanced"]), "advanced");
    assert.equal(levelAfterAnswers("advanced", false, ["new"]), "advanced");
    assert.equal(levelAfterAnswers("simple", true, ["advanced"]), "simple");
    assert.equal(levelAfterAnswers("simple", false, []), "simple");
  });
  it("the next view is offered once, after enough practice days", () => {
    assert.equal(levelToOffer("simple", null, 2), null);
    assert.equal(levelToOffer("simple", null, 3), "standard");
    assert.equal(levelToOffer("simple", "standard", 30), null);
    assert.equal(levelToOffer("standard", "standard", 9), null);
    assert.equal(levelToOffer("standard", "standard", 10), "advanced");
    assert.equal(levelToOffer("standard", "advanced", 99), null);
    assert.equal(levelToOffer("advanced", null, 99), null);
  });
});
