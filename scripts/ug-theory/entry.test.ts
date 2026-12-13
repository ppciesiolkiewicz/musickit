import { test } from "node:test";
import assert from "node:assert/strict";
import { findShift, transposeChord } from "./entry";

const written = ["D", "Dm", "C", "C", "Cmaj7", "C7", "F", "Fm", "C", "Am", "Dm", "G7"];

test("findShift: a run from the middle of the tab is not a transpose", () => {
  assert.equal(findShift(written, ["Cmaj7", "C7", "F", "Fm"]), 0);
  assert.equal(findShift(written, ["C", "Am", "Dm"]), 0);
});

test("findShift: the shown chords moved up", () => {
  assert.equal(findShift(written, ["F", "Fm", "Eb"]), 3);
  assert.equal(findShift(written, ["Am", "Dm", "G7"].map((c) => transposeChord(c, 2, null))), 2);
});

test("findShift: keeps the last answer when a short run fits it", () => {
  assert.equal(findShift(written, ["C"], 5), 5);
  assert.equal(findShift(written, [], 4), 4);
});

test("findShift: null when nothing fits", () => {
  assert.equal(findShift(["C", "G", "Am", "F"], ["C", "D", "E", "F#", "G#"]), null);
});

test("transposeChord spells for the key", () => {
  assert.equal(transposeChord("D/F#", 3, { pc: 5, minor: false }), "F/A");
  assert.equal(transposeChord("A7sus4", 1, { pc: 10, minor: false }), "Bb7sus4");
  assert.equal(transposeChord("A7sus4", 1, { pc: 11, minor: false }), "A#7sus4");
  assert.equal(transposeChord("Em", 1, { pc: 0, minor: true }), "Fm");
  assert.equal(transposeChord("N.C.", 2, null), "N.C.");
  assert.equal(transposeChord("G", 12, null), "G");
});
