import { test } from "node:test";
import assert from "node:assert/strict";
import { holdLite, liteState } from "./cvLite";

test("a read says frets found, markers only, or nothing", () => {
  assert.equal(liteState({ neck: true, markers: 2 }), "found");
  assert.equal(liteState({ neck: false, markers: 1 }), "markers");
  assert.equal(liteState({ neck: false, markers: 0 }), "none");
});

test("the dot shows the first read at once, then moves only when two reads agree", () => {
  assert.equal(holdLite(null, ["none"]), "none");
  assert.equal(holdLite("found", ["found", "none"]), "found");
  assert.equal(holdLite("found", ["found", "none", "none"]), "none");
  assert.equal(holdLite("none", ["none", "found", "markers"]), "none");
  assert.equal(holdLite("markers", []), "markers");
});
