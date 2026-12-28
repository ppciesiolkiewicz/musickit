import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { shapeFromFrets } from "@/features/exercises/cues/voicing";
import { parseTool, type PlanTool } from "./tools";
import { canTranspose, moveFrets, transposeChord, transposeTool } from "./transpose";

const tool = (raw: Record<string, unknown>): PlanTool => {
  const t = parseTool(raw);
  assert.ok(t, JSON.stringify(raw));
  return t;
};

describe("transposeChord", () => {
  it("moves the root and keeps the suffix", () => {
    assert.equal(transposeChord("Dm7", 3), "Fm7");
    assert.equal(transposeChord("G7", 5), "C7");
    assert.equal(transposeChord("Cmaj7", 5), "Fmaj7");
    assert.equal(transposeChord("D", 7), "A");
  });
  it("spells roots as the app's keys do (B♭, F♯), written ascii", () => {
    assert.equal(transposeChord("C", 10), "Bb");
    assert.equal(transposeChord("D", 4), "F#");
    assert.equal(transposeChord("Bbmaj7", 2), "Cmaj7");
  });
  it("moves a slash bass with the chord", () => {
    assert.equal(transposeChord("G/B", 2), "A/C#");
  });
  it("leaves what isn't a chord", () => {
    assert.equal(transposeChord("nope", 2), "nope");
  });
  it("spells the chord in the key it lands in", () => {
    // ii of B major is C♯m7, not D♭m7; a chord off the key keeps the app's spelling (B♭ in D minor)
    assert.equal(transposeChord("Am7", 4, 11), "C#m7");
    assert.equal(transposeChord("D7", 4, 11), "F#7");
    assert.equal(transposeChord("C", 10, 2), "Bb");
    assert.equal(transposeChord("G/B", 6, 1), "Db/F");
    assert.equal(transposeChord("G/B", 4, 11), "B/D#");
  });
});

describe("transposeTool", () => {
  it("moves a staff's key; degrees stay", () => {
    const t = transposeTool(tool({ type: "staff", scale: "major-ionian", key: "d", voice: "tenor", notes: ["1", "3", "5"], drone: true }), 7);
    assert.ok(t.type === "staff");
    assert.equal(t.key, 9);
    assert.deepEqual(t.notes, [0, 4, 7]);
  });
  it("moves a scale-neck's key and its added notes", () => {
    const t = transposeTool(tool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", add: ["c-sharp"] }), 3);
    assert.ok(t.type === "scale-neck");
    assert.equal(t.key, 0);
    assert.deepEqual(t.add, [4]);
  });
  it("moves a backing-track's key; its numerals go with it", () => {
    const t = transposeTool(tool({ type: "backing-track", key: "c", chords: ["Dm7", "G7", "Cmaj7"], bpm: 72 }), 5);
    assert.ok(t.type === "backing-track");
    assert.deepEqual(t.numerals, ["ii7", "V7", "Imaj7"]);
    assert.equal(t.key, 5);
  });
  it("moves a melody-singer, an arpeggio-neck and strum-along chords", () => {
    const m = transposeTool(tool({ type: "melody-singer", tune: 1, key: "d" }), 3);
    assert.ok(m.type === "melody-singer" && m.key === 5);
    const a = transposeTool(tool({ type: "arpeggio-neck", chord: "Am7" }), 2);
    assert.ok(a.type === "arpeggio-neck" && a.chord === "Bm7");
    const s = transposeTool(tool({ type: "strum-along", chords: ["G", "C", "D"], bpm: 80 }), 2);
    assert.ok(s.type === "strum-along");
    assert.deepEqual(s.chords, ["A", "D", "E"]);
  });
  it("an interval shape moves its key; its strings and its frets stay", () => {
    const p = transposeTool(tool({ type: "guitar-play-along", bpm: 60, shape: { shape: "interval", key: "g", intervals: ["octave"], strings: "64", from: 0, to: 7 } }), 2);
    assert.ok(p.type === "guitar-play-along");
    assert.deepEqual(p.shape, { shape: "interval", key: "a", intervals: ["octave"], strings: "64", from: 0, to: 7 });
  });
  it("moves a play-along shape's key and chords at any depth", () => {
    const p = transposeTool(tool({ type: "guitar-play-along", bpm: 70, shape: { shape: "solo-over", key: "a", scale: "minor-pentatonic", chords: [{ chord: "Am7", target: ["1"] }, { chord: "D7", target: ["3"] }] } }), 2);
    assert.ok(p.type === "guitar-play-along");
    const sh = p.shape as unknown as { key: string; chords: { chord: string }[] };
    assert.equal(sh.key, "b");
    assert.deepEqual(sh.chords.map((c) => c.chord), ["Bm7", "E7"]);
  });
  it("moves a grip's fret with its chord, an octave down past fret 15", () => {
    const grip = (fret: number) => ({ grip: ["1", "b3", "5"], strings: "321", fret });
    const p = transposeTool(tool({ type: "guitar-play-along", bpm: 70, shape: { shape: "chord-steps", chords: [{ chord: "Am", steps: [grip(5), "1"] }, { chord: "G", steps: [grip(12), "1"] }] } }), 5);
    assert.ok(p.type === "guitar-play-along");
    const sh = p.shape as unknown as { chords: { chord: string; steps: ({ fret: number } | string)[] }[] };
    assert.deepEqual(sh.chords.map((c) => c.chord), ["Dm", "C"]);
    assert.deepEqual(sh.chords.map((c) => (c.steps[0] as { fret: number }).fret), [10, 5]);
  });
  it("by 0 or 12 is the same tool; keyless tools can't move", () => {
    const t = tool({ type: "staff", scale: "major-ionian", key: "d", voice: "tenor" });
    assert.equal(transposeTool(t, 0), t);
    assert.equal(transposeTool(t, 12), t);
    assert.equal(canTranspose(tool({ type: "interval-ears", level: 1 })), false);
    const clap = tool({ type: "clap-along", level: "new" });
    assert.equal(canTranspose(clap), false);
    assert.equal(transposeTool(clap, 5), clap);
    const reading = tool({ type: "staff-reading", level: "new" });
    assert.equal(canTranspose(reading), false);
    assert.equal(transposeTool(reading, 5), reading);
    const vowels = tool({ type: "vowel-guide", level: "intermediate" });
    assert.equal(canTranspose(vowels), false);
    assert.equal(transposeTool(vowels, 5), vowels);
    assert.equal(canTranspose(t), true);
  });
});



describe("written frets", () => {
  it("move with the chord, an octave down past fret 15, and keep only fingers a move leaves true", () => {
    assert.equal(moveFrets("x x x 2 1 0", 2), "x x x 4 3 2");
    assert.equal(moveFrets("x x x 12 12 10", 5), "x x x 5 5 3");
    assert.equal(moveFrets("x 3 2 x 1 x | x 3 2 x 1 x", 2), "x 5 4 x 3 x | x 3 2 x 1 x");
    assert.equal(moveFrets("x 0 2 2 1 0 | x 0 2 3 1 0", 1), "x 1 3 3 2 1");
  });
  it("play their chord in every key", () => {
    const boxes = [["Am", "x x x 2 1 0"], ["D", "x x x 2 3 2"], ["G", "x x x 4 3 3"], ["G", "x x x 12 12 10"], ["G", "x x x 12 12 x"]];
    const t = tool({ type: "chord-shapes", chords: boxes.map((b) => b[0]), frets: boxes.map((b) => b[1]) });
    for (let by = 1; by < 12; by++) {
      const m = transposeTool(t, by) as Extract<PlanTool, { type: "chord-shapes" }>;
      m.chords.forEach((c, i) => assert.ok(shapeFromFrets(c, m.frets![i]!), `${c} ${m.frets![i]}`));
    }
  });
});
