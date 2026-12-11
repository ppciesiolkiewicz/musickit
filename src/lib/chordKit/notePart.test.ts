import { test } from "node:test";
import assert from "node:assert/strict";
import { notePart } from "./notePart";

const o = { root: "F♯", chord: "F♯7", degree: 5 };

test("notePart: names each chord note from the root", () => {
  assert.equal(notePart("F♯", 0, 0, o).label, "R");
  assert.equal(notePart("A♯", 2, 4, o).label, "3");
  assert.equal(notePart("C♯", 4, 7, o).label, "5");
  const sev = notePart("E", 6, 10, { ...o, degree: 4 });
  assert.equal(sev.label, "♭7");
  assert.equal(sev.tip, "E is the ♭7 of F♯7, a minor 7th above F♯. It is note 4 of the scale.");
});

test("notePart: diminished 5th and 7th, and a stacked 9", () => {
  assert.equal(notePart("F", 4, 6, o).label, "♭5");
  assert.match(notePart("A♭", 6, 9, o).tip, /a diminished 7th/);
  const nine = notePart("G♯", 1, 2, { ...o, chord: "F♯9", stacked: true });
  assert.equal(nine.label, "9");
  assert.match(nine.tip, /a major 9th above F♯\. It is the 2nd put one octave up\./);
  assert.match(notePart("B", 3, 6, o).tip, /an augmented 4th/);
});
