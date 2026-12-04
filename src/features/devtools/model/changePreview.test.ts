import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { changeRuns, isChangeName, parseChangePreview, partsOf } from "./changePreview";

const ok = { title: "Fixes", date: "2026-12-03", items: [{ where: "/plan · The spider", title: "No hand line", now: { text: "a ~~b~~" }, after: [{ text: "a" }, { block: "x" }] }] };

describe("change preview", () => {
  it("reads a well-formed file", () => {
    const r = parseChangePreview(ok);
    assert.equal(r.ok, true);
  });

  it("says what is wrong", () => {
    const bad = (over: object) => {
      const r = parseChangePreview({ ...ok, ...over });
      return r.ok ? "" : r.error;
    };
    assert.match(bad({ title: "" }), /title/);
    assert.match(bad({ date: "3 Dec" }), /date/);
    assert.match(bad({ items: [] }), /items/);
    assert.match(bad({ items: [{ where: "a", title: "b" }] }), /now or after/);
    assert.match(bad({ items: [{ where: "a", title: "b", now: { text: "x", block: "y" } }] }), /exactly one/);
    assert.match(bad({ items: [{ where: "a", title: "b", after: { seed: { exercise: {} } } }] }), /seed/);
    assert.match(bad({ items: [{ where: "a", title: "b", after: { rows: [["a", 1]] } }] }), /rows/);
    assert.match(bad({ items: [{ where: "a", title: "b", link: "https://example.com", now: { text: "x" } }] }), /link/);
    assert.equal(bad({ items: [{ where: "a", title: "b", link: "/learn/x", now: { text: "x" } }] }), "");
    assert.match(bad({ questions: [1] }), /questions/);
    assert.match(bad({ also: [{ what: "a", where: "b" }] }), /also/);
  });

  it("takes one part or a list as a side", () => {
    assert.equal(partsOf(undefined).length, 0);
    assert.equal(partsOf({ text: "a" }).length, 1);
    assert.equal(partsOf([{ text: "a" }, { text: "b" }]).length, 2);
  });

  it("splits a line into what stays, goes and is new", () => {
    assert.deepEqual(changeRuns("Pick once, ~~hammer on~~ ++play a hammer-on++ now. **Rule.**"), [
      { text: "Pick once, " },
      { text: "hammer on", mark: "gone" },
      { text: " " },
      { text: "play a hammer-on", mark: "new" },
      { text: " now. " },
      { text: "Rule.", mark: "bold" },
    ]);
    assert.deepEqual(changeRuns("plain"), [{ text: "plain" }]);
  });

  it("only takes plain file names", () => {
    assert.equal(isChangeName("content-fixes-2026-12-03"), true);
    assert.equal(isChangeName("../secrets"), false);
    assert.equal(isChangeName("A"), false);
  });
});
