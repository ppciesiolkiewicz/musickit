import { test } from "node:test";
import assert from "node:assert/strict";
import { matchRuns, readCovers, tint, tintPicture } from "./cvCovers";
import { STRIP_HALF, wireMm, type Carry, type Strip } from "./cvFrets";
import { COVER_BANDS, LAYOUTS, MARKER_MM, OFF_BOARD, STICKER_HEX, bandsFromLowE, buttonsOf, layoutOf, markersOf, type Cover } from "./layouts";
import { A3_BUTTONS, A3_MARKERS, DEFAULT_FX, readFx } from "./fx";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test("the cover colours read apart, and maple and the dark background don't count", () => {
  assert.equal(tint(...(rgb(STICKER_HEX.Magenta) as [number, number, number])), 1);
  assert.equal(tint(...(rgb(STICKER_HEX.Cyan) as [number, number, number])), 2);
  assert.equal(tint(...(rgb(STICKER_HEX.Blue) as [number, number, number])), 3);
  assert.equal(tint(...(rgb(STICKER_HEX.Violet) as [number, number, number])), 3);
  assert.equal(tint(215, 190, 150), 0); // maple
  assert.equal(tint(30, 26, 22), 0); // dark cloth
  // skin, from tanned to pink in cool light: never magenta
  for (const [r, g, b] of [[224, 172, 138], [198, 134, 110], [230, 160, 170], [200, 120, 140], [180, 100, 95]]) assert.equal(tint(r, g, b), 0, `${r}, ${g}, ${b}`);
});

test("a pink hand across a fret space is not a cover", () => {
  const covers = layoutOf("covers").covers;
  const { st, rgba, carry, wireCols } = paint([], "top");
  // fret space 5, filled with the most magenta a hand reads as
  for (let c = wireCols[4] + 2; c < wireCols[5] - 2; c++) for (let r = 100; r < 200; r++) rgba.set([214, 40, 150], 4 * (r * st.len + c));
  assert.deepEqual(readCovers(st, rgba, carry, wireCols, covers).seen, []);
});

test("a turned cover's bands run the other way", () => {
  assert.deepEqual(bandsFromLowE({ fret: 1, bands: COVER_BANDS, turned: true }), [...COVER_BANDS].reverse());
  assert.deepEqual(bandsFromLowE({ fret: 3, bands: COVER_BANDS, turned: false }), COVER_BANDS);
});

test("the covers layout: markers typed as before, every second cover turned", () => {
  const l = layoutOf("covers");
  assert.equal(markersOf(l), "56@0/30+20, 97@7, 107@9, 51@19");
  assert.equal(buttonsOf(l), "");
  assert.deepEqual(l.covers.map((c) => c.fret), [1, 3, 5, 8, 12]);
  assert.deepEqual(l.covers.map((c) => c.turned), [true, false, true, false, true]);
  // the A3 layout is typed as it always was
  assert.equal(A3_MARKERS, "56@0/30+8, 62@1, 70@3, 87@5, 97@7, 107@9, 51@19");
  assert.equal(A3_BUTTONS, "52=mono, 53=neon");
  assert.equal(MARKER_MM.get(107), 16);
  assert.deepEqual([...OFF_BOARD], [51]);
  assert.equal(new Set(LAYOUTS.map((x) => x.id)).size, LAYOUTS.length);
});

test("settings default to the covers layout and keep a stored one", () => {
  assert.equal(DEFAULT_FX.layout, "covers");
  assert.equal(readFx({}).layout, "covers");
  assert.equal(readFx({ layout: "a3" }).layout, "a3");
  assert.equal(readFx({ layout: "nope" }).layout, "covers");
});

test("runs match covers in order; a stray run and a missing cover are left out", () => {
  const spans = [{ from: 0, to: 50 }, { from: 100, to: 145 }, { from: 200, to: 240 }];
  assert.deepEqual(matchRuns([{ from: 2, to: 49 }, { from: 160, to: 165 }, { from: 203, to: 238 }], spans), [[0, 0], [2, 2]]);
  // the wires a little off: still the nearest in order
  assert.deepEqual(matchRuns([{ from: 20, to: 66 }, { from: 118, to: 160 }], spans), [[0, 0], [1, 1]]);
});

/** A strip with the board between rows 100 and 200 and wires every `space` columns from column 50, covers painted in. */
function paint(covers: Cover[], lowE: "top" | "bottom", space = 40) {
  const W = 60 + 22 * space, H = 2 * STRIP_HALF, rgba = new Uint8Array(W * H * 4).fill(30);
  const wireCols = Array.from({ length: 23 }, (_, f) => 50 + f * space);
  for (let r = 100; r < 200; r++) for (let c = 0; c < W; c++) {
    const i = 4 * (r * W + c);
    rgba.set([215, 190, 150], i);
  }
  for (const cv of covers) {
    const bands = bandsFromLowE(cv), order = lowE === "top" ? bands : [...bands].reverse();
    for (let c = wireCols[cv.fret - 1] + 2; c < wireCols[cv.fret] - 2; c++) for (let r = 100; r < 200; r++) {
      rgba.set(rgb(STICKER_HEX[order[Math.floor((r - 100) / (100 / 6))]]), 4 * (r * W + c));
    }
  }
  const st: Strip = { start: -10, len: W, toFrame: [1, 0, 0, 0, 1, 0] };
  const carry: Carry = { top: [0, 100], bottom: [0, 200] };
  return { st, rgba, carry, wireCols };
}

test("the covers are found in their fret spaces and say where the low E string is", () => {
  const covers = layoutOf("covers").covers;
  for (const side of ["top", "bottom"] as const) {
    const { st, rgba, carry, wireCols } = paint(covers, side);
    const read = readCovers(st, rgba, carry, wireCols, covers);
    assert.deepEqual(read.seen.map((s) => s.fret), [1, 3, 5, 8, 12]);
    assert.equal(read.lowE, side);
    // each cover's ends: board mm from the nut near its wires, at the columns it was painted from
    assert.equal(read.anchors.length, 10);
    assert.ok(Math.abs(read.anchors[0].x - (wireMm(0) + 1.25)) < 1e-9);
    assert.ok(Math.abs(read.anchors[0].s - (wireCols[0] + 2 + st.start)) <= 1);
    // its middle: halfway between its wires, halfway across the board
    assert.ok(Math.abs(read.seen[0].mid.x - (wireCols[0] + wireCols[1]) / 2) <= 1);
    assert.equal(read.seen[0].mid.y, 150);
  }
});

test("with no cover in view nothing is read", () => {
  const covers = layoutOf("covers").covers;
  const { st, rgba, carry, wireCols } = paint([], "top");
  const read = readCovers(st, rgba, carry, wireCols, covers);
  assert.deepEqual(read, { seen: [], lowE: null, anchors: [] });
});

test("tintPicture draws cover colours bright and the rest dim grey", () => {
  const out = tintPicture([255, 0, 255, 255, 0, 255, 255, 255, 120, 120, 120, 255], new Uint8ClampedArray(12));
  assert.deepEqual([...out.slice(0, 4)], [255, 40, 220, 255]);
  assert.deepEqual([...out.slice(4, 8)], [40, 230, 255, 255]);
  assert.deepEqual([...out.slice(8, 12)], [42, 42, 42, 255]);
});
