import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, chordBox, explainChord, findShift, noteName, parseKey, transposeChord, tuningShift } from "./entry";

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

const E_MINOR = { pc: 4, minor: true };
const C_MAJOR = { pc: 0, minor: false };

test("explainChord: a chord of the key, its number and why the case", () => {
  const em = explainChord("Em", E_MINOR)!;
  assert.equal(em.roman, "i");
  assert.deepEqual(em.lines, [
    "The Em chord is the 1st chord of E minor, built on the E note.",
    "It's minor, so its number is lower case.",
    "It's the home chord, so songs in this key often end on it.",
  ]);
  const g7 = explainChord("G7", C_MAJOR)!;
  assert.equal(g7.roman, "V7");
  assert.ok(g7.lines.includes("The 7 adds the ♭7 note."));
  assert.ok(g7.lines.includes("It pulls back to the 1st chord, C."));
});

test("explainChord: a ♭ numeral says what the ♭ means", () => {
  const g = explainChord("G", E_MINOR)!;
  assert.equal(g.roman, "♭III");
  assert.equal(g.lines[0], "The G chord is the 3rd chord of E minor, built on the G note.");
  assert.equal(g.lines[1], "The numbers count from E major, where the 3rd note is a half step higher, so this number has a ♭.");
  const bb = explainChord("Bb", C_MAJOR)!;
  assert.equal(bb.roman, "♭VII");
  assert.deepEqual(bb.lines.slice(0, 2), [
    "The B♭ chord is built on the B♭ note, which is not in C major.",
    "The numbers count from C major, where B♭ is a half step below the 7th note, so this number has a ♭.",
  ]);
});

test("explainChord: a chord played another way than the key's own says what it normally is", () => {
  const fs = explainChord("F#", { pc: 11, minor: true })!;
  assert.equal(fs.roman, "V");
  assert.deepEqual(fs.lines, [
    "The F♯ chord is the 5th chord of B minor, built on the F♯ note.",
    "It's major, so its number is upper case.",
    "In B minor it's normally F♯m. Songs make it major so it pulls harder back to the 1st chord, Bm.",
  ]);
  assert.ok(explainChord("D", C_MAJOR)!.lines.includes("In C major it's normally Dm."));
  assert.ok(!explainChord("Dm", C_MAJOR)!.lines.some((l) => l.includes("normally")));
  assert.ok(!explainChord("A7sus4", E_MINOR)!.lines.some((l) => l.includes("normally")));
});

test("explainChord: a sus chord is neither major nor minor", () => {
  const a = explainChord("A7sus4", E_MINOR)!;
  assert.equal(a.roman, "IV7sus4");
  assert.ok(!a.lines.some((l) => l.includes("major chord")));
  assert.ok(a.lines.includes("The 7sus4 swaps the 3rd for the 4th note and adds the ♭7."));
});

test("chordBox: an open chord when one fits, else a movable shape", () => {
  assert.deepEqual(chordBox("Em")?.frets, [0, 2, 2, 0, 0, 0]);
  assert.deepEqual(chordBox("C")?.frets, [null, 3, 2, 0, 1, 0]);
  const fsm = chordBox("F#m")!;
  assert.ok(fsm.frets.every((f) => f === null || f >= 1));
  assert.equal(chordBox("C/G"), null); // no shape in the library has G at the bottom
  assert.equal(chordBox("N.C."), null);
});
