import { test } from "node:test";
import assert from "node:assert/strict";
import { isTrimmed, moveTrim } from "./trim";

test("an end moves inside the clip and keeps the shortest part", () => {
  const all = { start: 0, end: 10 };
  assert.deepEqual(moveTrim(all, "start", 2, 10), { start: 2, end: 10 });
  assert.deepEqual(moveTrim(all, "start", -3, 10), all);
  assert.deepEqual(moveTrim(all, "start", 12, 10), { start: 9.5, end: 10 });
  assert.deepEqual(moveTrim(all, "end", 0, 10), { start: 0, end: 0.5 });
  assert.deepEqual(moveTrim(all, "end", 20, 10), all);
});

test("a clip shorter than the shortest part is kept whole", () => {
  assert.deepEqual(moveTrim({ start: 0, end: 0.3 }, "end", 0, 0.3), { start: 0, end: 0.3 });
});

test("trimmed only when an end has moved", () => {
  assert.equal(isTrimmed({ start: 0, end: 10 }, 10), false);
  assert.equal(isTrimmed({ start: 1, end: 10 }, 10), true);
  assert.equal(isTrimmed({ start: 0, end: 9 }, 10), true);
});
