import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SEG, STROKE_R, followSeed, maskCut, maskMiddle, placeSeed, pointOnPicture, readSeg, strokeAround } from "./segment";

test("kept settings are checked: bad seeds dropped, one a part, the rest defaulted", () => {
  assert.deepEqual(readSeg(null), DEFAULT_SEG);
  const s = readSeg({ seeds: [{ part: "neck", x: 0.2, y: 0.3 }, { part: "neck", x: 0.9, y: 0.9 }, { part: "strap", x: 0.1, y: 0.1 }, { part: "body", x: 2, y: 0 }], opacity: 0.8 });
  assert.deepEqual(s.seeds, [{ part: "neck", x: 0.2, y: 0.3 }]);
  assert.equal(s.opacity, 0.8);
  assert.equal(s.follow, true);
});

test("placing a seed replaces its part's point", () => {
  const seeds = placeSeed([{ part: "neck", x: 0.1, y: 0.1 }, { part: "body", x: 0.5, y: 0.5 }], { part: "neck", x: 0.4, y: 0.4 });
  assert.deepEqual(seeds, [{ part: "body", x: 0.5, y: 0.5 }, { part: "neck", x: 0.4, y: 0.4 }]);
});

test("the cut fits the mask's values: category, byte confidence or float", () => {
  assert.equal(maskCut([0, 1, 1, 0], false), 1);
  assert.equal(maskCut([0, 200, 30], false), 128);
  assert.equal(maskCut([0.1, 0.9], true), 0.5);
});

test("a mask's middle and share", () => {
  // 4 × 2, the right half on
  const m = [0, 0, 1, 1, 0, 0, 1, 1];
  const mid = maskMiddle(m, 4, 2, 1)!;
  assert.equal(mid.share, 0.5);
  assert.equal(mid.x, 0.75);
  assert.equal(mid.y, 0.5);
  assert.equal(maskMiddle([0, 0], 2, 1, 1), null);
});

test("a seed follows its mask's middle only when the mask is believable and the middle is on it", () => {
  const seed = { part: "neck" as const, x: 0.5, y: 0.5 };
  const on = () => true, off = () => false;
  assert.deepEqual(followSeed(seed, { share: 0.05, x: 0.6, y: 0.4 }, on), { part: "neck", x: 0.6, y: 0.4 });
  assert.deepEqual(followSeed(seed, { share: 0.05, x: 0.6, y: 0.4 }, off), seed);
  assert.deepEqual(followSeed(seed, { share: 0.0001, x: 0.6, y: 0.4 }, on), seed);
  assert.deepEqual(followSeed(seed, { share: 0.9, x: 0.6, y: 0.4 }, on), seed);
  assert.deepEqual(followSeed(seed, null, on), seed);
});

test("a click on a covered or letterboxed picture lands on the picture's own point", () => {
  // a 16:9 picture covering a square element: cropped at the sides
  assert.deepEqual(pointOnPicture(50, 50, 100, 100, 160, 90, "cover"), { x: 0.5, y: 0.5 });
  const left = pointOnPicture(0, 50, 100, 100, 160, 90, "cover")!;
  assert.ok(Math.abs(left.x - (1 - 90 / 160) / 2) < 1e-9);
  // contained: bars above and below, a click there is off the picture
  assert.equal(pointOnPicture(50, 2, 100, 100, 160, 90, "contain"), null);
});

test("a seed's stroke is a small ring, round on a wide picture, kept on the picture", () => {
  const ring = strokeAround({ part: "neck", x: 0.5, y: 0.5 }, 16 / 9);
  assert.equal(ring.length, 8);
  const across = Math.max(...ring.map((p) => p.x)) - 0.5, down = Math.max(...ring.map((p) => p.y)) - 0.5;
  assert.ok(Math.abs(across - STROKE_R) < 1e-9);
  assert.ok(Math.abs(down - STROKE_R * 16 / 9) < 1e-9);
  assert.ok(strokeAround({ part: "body", x: 0, y: 1 }, 16 / 9).every((p) => p.x >= 0 && p.y <= 1));
});
