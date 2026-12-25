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

test("explainChord: a chord of the key, its number and its place", () => {
  const em = explainChord("Em", E_MINOR)!;
  assert.equal(em.roman, "i");
  assert.deepEqual(em.lines, [
    "The Em chord is the 1st chord of E minor, with E at its root note.",
    "It's the home chord, so songs in this key often end on it.",
  ]);
  const g7 = explainChord("G7", C_MAJOR)!;
  assert.equal(g7.roman, "V7");
  assert.ok(g7.lines.includes("The 7 adds the ♭7 note."));
  assert.ok(g7.lines.includes("It pulls back to the 1st chord, C."));
  assert.equal(explainChord("G", E_MINOR)!.lines[0], "The G chord is the 3rd chord of E minor, with G at its root note.");
});

test("explainChord: a chord outside the key says each reason it could be there", () => {
  const bb = explainChord("Bb", C_MAJOR)!;
  assert.equal(bb.roman, "♭VII");
  assert.deepEqual(bb.lines, [
    "The B♭ chord is not in C major: B♭ is not one of its notes.",
    "It could be borrowed from C minor, which sounds darker.",
    "It could be a passing chord between the 6th and 7th chords, a half step from each.",
  ]);
  const e = explainChord("E7", C_MAJOR)!;
  assert.deepEqual(e.lines.slice(1, 3), [
    "In C major it's normally Em.",
    "It could lead to the 6th chord, Am, the way the 5th chord leads to the 1st.",
  ]);
  assert.ok(!explainChord("Em", E_MINOR)!.lines.some((l) => l.includes("It could")));
});

test("explainChord: a chord played another way than the key's own says what it normally is", () => {
  const fs = explainChord("F#", { pc: 11, minor: true })!;
  assert.equal(fs.roman, "V");
  assert.deepEqual(fs.lines, [
    "The F♯ chord is the 5th chord of B minor, with F♯ at its root note.",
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

test("analyse: a tab marked G major with Gm, E♭ and Cm is likely G minor", () => {
  const a = analyse({ tonality: "G", chords: ["Gm", "Gm", "Gm", "Eb", "Cm", "Gm", "Eb", "Bb", "Cm", "Gm"] });
  assert.equal(a.shapes?.name, "G major");
  assert.equal(a.likely?.name, "G minor");
});

test("analyse: no likely key when the tab's key holds the chords, or names their relative key", () => {
  assert.equal(analyse({ tonality: "G", chords: ["G", "C", "D", "Em", "G"] }).likely, null);
  assert.equal(analyse({ tonality: "Em", chords: ["G", "C", "D", "G"] }).likely, null);
  assert.equal(analyse({ chords: ["Gm", "Eb", "Cm"] }).likely, null); // a guessed key is already the best fit
});

// Myslovitz, Scenariusz dla moich sąsiadów (UG tab 2077075, no key given): verse A C#m/G# G F E, chorus C E F F C E,
// back to A. Home is A: the song starts and ends on it and every E goes to A. E major used to win a tie on chords in
// its scale (A, C#m and E) and on how often E is played.
const SCENARIUSZ = ("A C#m/G# G F E ".repeat(6) + "C E F F C E F F C E " + "A C#m G F E ".repeat(2) + "A C#m/G# G F E ".repeat(4) +
  "C E F F C E F F C E A C#m/G# G F E A C#m/G# G F E C E F F C E F F C E C E F F C E F F C E A C#m/G# G F E A").split(" ").filter(Boolean);

test("analyse: a guessed key is the one the song comes home to, not the chord it plays most", () => {
  const a = analyse({ tuning: "E A D G B E", chords: SCENARIUSZ });
  assert.equal(a.keyFrom, "guess");
  assert.equal(a.shapes?.name, "A major");
  assert.deepEqual(Object.fromEntries(a.chords.map((c) => [c.sym, c.roman])), { A: "I", "C#m/G#": "iii", "C#m": "iii", G: "♭VII", F: "♭VI", E: "V", C: "♭III" });
});

test("analyse: guesses common progressions' keys", () => {
  const guess = (s: string) => analyse({ chords: s.split(" ") }).shapes?.name;
  assert.equal(guess("A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7"), "A major"); // a blues: the 7ths don't move it to D
  assert.equal(guess("D C G D D C G D"), "D major");
  assert.equal(guess("Am G F E Am G F E Am"), "A minor");
  assert.equal(guess("Em C G D Em C G D"), "E minor");
  assert.equal(guess("C G Am F C G Am F"), "C major");
  assert.equal(guess("E A B7 E"), "E major");
});

test("analyse: a key you choose replaces the tab's or the guessed one, which stays in auto", () => {
  const a = analyse({ chords: SCENARIUSZ, key: "Am" });
  assert.equal(a.keyFrom, "user");
  assert.equal(a.shapes?.name, "A minor");
  assert.equal(a.auto?.name, "A major");
  assert.equal(a.auto?.from, "guess");
  assert.equal(a.likely, null);
  assert.deepEqual(a.candidates[0], { name: "A major", pc: 9, minor: false });
  assert.equal(a.chords.find((c) => c.sym === "G")?.outside.length, 0); // G is in A minor
  const ug = analyse({ tonality: "G", chords: ["Gm", "Eb", "Cm", "Gm"], key: "Gm" });
  assert.equal(ug.keyFrom, "user");
  assert.equal(ug.auto?.from, "ug");
  assert.equal(analyse({ chords: ["G", "C"], key: "nonsense" }).keyFrom, "guess");
});
