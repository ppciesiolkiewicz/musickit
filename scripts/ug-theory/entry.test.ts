import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, findShift, noteName, parseKey, transposeChord, tuningShift } from "./entry";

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

test("tuningShift: standard, drop, a half step down, open", () => {
  assert.equal(tuningShift(""), 0);
  assert.equal(tuningShift("E A D G B E"), 0);
  assert.equal(tuningShift("D A D G B E"), 0);
  assert.equal(tuningShift("Eb Ab Db Gb Bb Eb"), -1);
  assert.equal(tuningShift("Db Ab Db Gb Bb Eb"), -1);
  assert.equal(tuningShift("D G C F A D"), -2);
  assert.equal(tuningShift("D G D G B D"), null);
});

test("analyse: a tab a half step down counts from the shapes key", () => {
  // Heart-Shaped Box on UG: Drop D♭, key G♯m (the sound), chords named as shapes.
  const a = analyse({ tonality: "G#m", tuning: "Db Ab Db Gb Bb Eb", chords: ["A5", "F5", "D5", "A5", "F5", "D7", "A", "F", "D", "Am"] });
  assert.equal(a.shapes?.name, "A minor");
  assert.equal(a.sounding?.pc, 8);
  assert.equal(a.tuningShift, -1);
  assert.deepEqual(a.chords.slice(0, 3).map((c) => c.roman), ["I5", "♭VI5", "IV5"]);
});

test("noteName spells for the key", () => {
  assert.equal(noteName(47, parseKey("Bm")), "B");
  assert.equal(noteName(66, parseKey("Bm")), "F#");
  assert.equal(noteName(70, parseKey("F")), "Bb");
  assert.equal(noteName(70, parseKey("Gm")), "Bb");
  assert.equal(noteName(61, null), "C#");
});
