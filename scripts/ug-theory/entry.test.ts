import { test } from "node:test";
import assert from "node:assert/strict";
import { KEY_SCALES, analyse, chordBox, chordBoxes, explainChord, findShift, keyLabelOf, keySteps, noteName, numberChords, parseKey, readHz, resolveChoice, sanitiseChoice, songTuning, transposeChord, tuningShift } from "./entry";
import { instrumentById } from "../../src/features/theory/tunings";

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
    "This is the 1st chord of E minor, the home chord that songs in this key often end on.",
  ]);
  const g7 = explainChord("G7", C_MAJOR)!;
  assert.equal(g7.roman, "V7");
  assert.ok(g7.lines.includes("The 7 adds the F note."));
  assert.ok(g7.lines.includes("It pulls back to the home chord, C."));
  assert.equal(explainChord("G", E_MINOR)!.lines[0], "This is the 3rd chord of E minor.");
});

test("explainChord: a chord outside the key says each reason it could be there", () => {
  const bb = explainChord("Bb", C_MAJOR)!;
  assert.equal(bb.roman, "♭VII");
  assert.deepEqual(bb.lines, [
    "This chord is from outside C major.",
    "It's a chord of C minor, which sounds darker.",
  ]);
  const e = explainChord("E7", C_MAJOR)!;
  assert.deepEqual(e.lines, [
    "In C major the 3rd chord is normally Em.",
    "It can lead to the 6th chord, Am.",
    "The 7 adds the D note.",
  ]);
  assert.deepEqual(explainChord("Fm", C_MAJOR)!.lines, ["In C major the 4th chord is normally F.", "It's a chord of C minor, which sounds darker."]);
  assert.deepEqual(explainChord("Db", C_MAJOR)!.lines, ["This chord is from outside C major.", "It can move down a half step to the home chord, C."]);
  assert.deepEqual(explainChord("Gb", C_MAJOR)!.lines, ["This chord is from outside C major.", "It can be a passing chord between F and G."]);
  assert.ok(!explainChord("Em", E_MINOR)!.lines.some((l) => l.includes("It can")));
});

test("explainChord: a chord played another way than the key's own says what it normally is", () => {
  const fs = explainChord("F#", { pc: 11, minor: true })!;
  assert.equal(fs.roman, "V");
  assert.deepEqual(fs.lines, [
    "In B minor the 5th chord is normally F♯m.",
    "Played major, it pulls harder back to the home chord, Bm.",
  ]);
  assert.ok(explainChord("D", C_MAJOR)!.lines.includes("In C major the 2nd chord is normally Dm."));
  assert.ok(!explainChord("Dm", C_MAJOR)!.lines.some((l) => l.includes("normally")));
  assert.ok(!explainChord("A7sus4", E_MINOR)!.lines.some((l) => l.includes("normally")));
});

test("explainChord: a sus chord is neither major nor minor", () => {
  const a = explainChord("A7sus4", E_MINOR)!;
  assert.equal(a.roman, "IV7sus4");
  assert.ok(!a.lines.some((l) => l.includes("major chord")));
  assert.ok(a.lines.includes("The D note replaces the 3rd, so the chord is neither major nor minor. The 7 adds the G note."));
});

test("chordBox: an open chord when one fits, else a movable shape", () => {
  assert.deepEqual(chordBox("Em")?.frets, [0, 2, 2, 0, 0, 0]);
  assert.deepEqual(chordBox("C")?.frets, [null, 3, 2, 0, 1, 0]);
  const fsm = chordBox("F#m")!;
  assert.ok(fsm.frets.every((f) => f === null || f >= 1));
  assert.deepEqual(chordBox("C/G")?.frets, [3, 3, 2, 0, 1, 0]); // the open C with a G under it
  assert.deepEqual(chordBox("D/F#")?.frets, [2, null, 0, 2, 3, 2]);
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
  assert.equal(guess("Am G F E Am G F E Am"), "A minor");
  assert.equal(guess("Em C G D Em C G D"), "E minor");
  assert.equal(guess("C G Am F C G Am F"), "C major");
  assert.equal(guess("E A B7 E"), "E major");
});

test("analyse: a guessed major key is Mixolydian when the chords use the ♭7", () => {
  const guess = (s: string) => analyse({ chords: s.split(" ") }).shapes?.name;
  assert.equal(guess("D C G D D C G D"), "D Mixolydian");
  assert.equal(guess("D C G A D C G A D"), "D Mixolydian"); // as many C chords as A chords
  assert.equal(guess("A E D A G D A E D A E A"), "A major"); // one G among many E chords
  assert.equal(guess("C F G C"), "C major");
  assert.equal(guess("C F C F C"), "C major"); // neither 7th
  assert.equal(guess("C Eb F C"), "C major"); // the ♭7 is only in a chord outside Mixolydian too
  const a = analyse({ chords: "D C G D".split(" ") });
  assert.deepEqual(a.candidates.slice(0, 2).map((k) => k.name), ["D Mixolydian", "D major"]);
  assert.equal(a.chords.find((c) => c.sym === "C")?.outside.length, 0);
  // a key the tab gives stays
  const ug = analyse({ tonality: "D", chords: "D C G D".split(" ") });
  assert.equal(ug.shapes?.name, "D major");
  assert.equal(ug.likely, null);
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

test("explainChord: a chord UG spells apart from the key says which note it is", () => {
  // theory -- scale Ab minor: A♭ B♭ C♭ D♭ E♭ F♭ G♭, and its 6th chord is F♭
  const e = explainChord("E", parseKey("Abm")!)!;
  assert.equal(e.roman, "♭VI");
  assert.deepEqual(e.lines, ["This is the 6th chord of A♭ minor.", "The key's 6th note is F♭, the same note as E."]);
  // a chord it leads to is named the way UG writes it
  assert.ok(explainChord("B7", parseKey("Abm")!)!.lines.every((l) => !l.includes("F♭")));
  assert.deepEqual(explainChord("Cdim7", C_MAJOR)!.lines.at(-1), "The 7 adds the B♭♭ (A) note.");
});

test("chordBoxes: every shape, once each, with the chord's notes and nothing else", () => {
  const OPEN = [4, 9, 2, 7, 11, 4];
  for (const [sym, pcs] of [["C", [0, 4, 7]], ["F#m", [6, 9, 1]], ["Bb", [10, 2, 5]], ["E/G#", [4, 8, 11]], ["Am/G", [9, 0, 4, 7]]] as const) {
    const all = chordBoxes(sym);
    assert.ok(all.length > 1, sym);
    assert.equal(new Set(all.map((b) => b.frets.join())).size, all.length);
    for (const b of all) {
      const notes = b.frets.flatMap((f, i) => (f === null ? [] : [(OPEN[i] + f) % 12]));
      assert.deepEqual([...new Set(notes)].sort(), [...pcs].sort(), `${sym} ${b.frets}`);
      if (sym === "E/G#") assert.equal(notes[0], 8);
      if (sym === "Am/G") assert.equal(notes[0], 7);
    }
  }
  assert.deepEqual(chordBoxes("N.C."), []);
});

test("parseKey: saved keys read as before, and a key can name a scale", () => {
  assert.deepEqual(parseKey("A"), { pc: 9, minor: false });
  assert.deepEqual(parseKey("C#m"), { pc: 1, minor: true });
  assert.deepEqual(parseKey("C# minor"), { pc: 1, minor: true });
  assert.deepEqual(parseKey("D dorian"), { pc: 2, minor: true, mode: "dorian" });
  assert.deepEqual(parseKey("E phrygian-dominant"), { pc: 4, minor: false, mode: "phrygian-dominant" });
  assert.equal(parseKey("D nonsense"), null);
  assert.equal(keyLabelOf(parseKey("A harmonic-minor")!), "A harmonic minor");
  assert.equal(keyLabelOf(parseKey("Bb mixolydian")!), "B♭ Mixolydian");
  // every scale the picker offers reads back as itself
  for (const { id } of KEY_SCALES.flatMap((g) => g.scales)) {
    const k = parseKey({ major: "A", minor: "Am" }[id] ?? `A ${id}`)!;
    assert.equal(k.mode ?? (k.minor ? "minor" : "major"), id);
  }
});

test("a mode numbers its own chords as the theory calculator does", () => {
  // npm run -s theory -- scale <key> "<mode>"
  const own: [string, string, string][] = [
    ["D dorian", "Dm Em F G Am Bdim C", "i ii ♭III IV v vi° ♭VII"],
    ["E phrygian", "Em F G Am Bdim C Dm", "i ♭II ♭III iv v° ♭VI ♭vii"],
    ["F lydian", "F G Am Bdim C Dm Em", "I II iii ♯iv° V vi vii"],
    ["G mixolydian", "G Am Bdim C Dm Em F", "I ii iii° IV v vi ♭VII"],
    ["B locrian", "Bdim C Dm Em F G Am", "i° ♭II ♭iii iv ♭V ♭VI ♭vii"],
    ["A harmonic-minor", "Am Bdim Dm E F G#dim", "i ii° iv V ♭VI vii°"],
    ["A melodic-minor", "Am Bm D E F#dim G#dim", "i ii IV V vi° vii°"],
    ["E phrygian-dominant", "E F G#dim Am Bdim Dm", "I ♭II iii° iv v° ♭vii"],
  ];
  for (const [key, syms, romans] of own) {
    const nums = numberChords(syms.split(" "), parseKey(key)!);
    assert.equal(syms.split(" ").map((s) => nums[s].roman).join(" "), romans, key);
    assert.ok(Object.values(nums).every((n) => n.inKey), key);
  }
  assert.deepEqual(keySteps(parseKey("D dorian")!), [0, 2, 3, 5, 7, 9, 10]);
  assert.deepEqual(numberChords(["Bdim"], parseKey("F lydian")!).Bdim.notes[0], { name: "B", degree: "♯4" });
});

test("explainChord: harmonic minor has the major 5th chord, natural minor doesn't", () => {
  const e = explainChord("E", parseKey("A harmonic-minor")!)!;
  assert.ok(e.inKey);
  assert.deepEqual(e.lines, ["This is the 5th chord of A harmonic minor.", "It pulls back to the home chord, Am."]);
  assert.deepEqual(explainChord("E", parseKey("Am")!)!.outside, ["G♯"]);
  assert.deepEqual(explainChord("G", parseKey("A harmonic-minor")!)!.lines, ["This chord is from outside A harmonic minor.", "It's a chord of A minor."]);
});

test("analyse: a chosen mode carries through the sound, the scales and the solo scale", () => {
  const a = analyse({ capo: 2, chords: ["Dm", "G", "C", "Dm"], key: "D dorian" });
  assert.equal(a.shapes?.name, "D Dorian");
  assert.equal(a.sounding?.name, "E Dorian");
  assert.equal(a.sounding?.mode, "dorian");
  assert.equal(a.fits[0].name, "D Dorian");
  assert.equal(a.pentatonic?.name, "D minor pentatonic");
  assert.ok(a.chords.every((c) => !c.outside.length));
  assert.ok(a.candidates.every((k) => !k.mode) && !a.auto?.mode); // a guess is only ever major or minor
  // the minor pentatonic's G isn't in A harmonic minor (A B C D E F G♯), so the scale itself is offered
  assert.equal(analyse({ chords: ["Am", "E"], key: "A harmonic-minor" }).pentatonic?.name, "A harmonic minor");
});

test("spelling: a mode takes sharps or flats from the major key with its notes", () => {
  assert.equal(noteName(70, parseKey("G dorian")), "Bb"); // F major's notes
  assert.equal(noteName(66, parseKey("E dorian")), "F#"); // D major's
  assert.equal(transposeChord("A", 1, parseKey("C dorian")), "Bb"); // B♭ major's
  assert.equal(transposeChord("Dm", 1, parseKey("D harmonic-minor")), "Ebm"); // D minor's, F major's
});

test("G♯ and C♯ minor are named with sharps, unless the tab writes flats", () => {
  // Heart-Shaped Box (ver 2) on UG: G#5 E5 C#5 in standard tuning
  const a = analyse({ tonality: "G#m", chords: ["G#5", "E5", "C#5", "G#m", "E"] });
  assert.equal(a.shapes?.name, "G♯ minor");
  assert.ok([...a.fits, ...a.closest].every((s) => s.name.startsWith("G♯ ") && s.href.endsWith("/a-flat")));
  assert.equal(a.pentatonic?.name, "G♯ minor pentatonic");
  assert.equal(analyse({ tonality: "G#m", tuning: "Db Ab Db Gb Bb Eb", chords: ["A5", "F5", "D5", "Am"] }).sounding?.name, "G♯ minor");
  // theory -- scale G# minor: G♯ A♯ B C♯ D♯ E F♯, so E needs no second name
  assert.deepEqual(explainChord("E", parseKey("G#m")!)!.lines, ["This is the 6th chord of G♯ minor."]);
  assert.equal(analyse({ chords: ["Abm", "E", "Gb", "Abm"] }).shapes?.name, "A♭ minor");
  assert.equal(analyse({ chords: ["Abm", "E", "Gb", "Abm"] }).candidates[0].name, "A♭ minor");
  assert.equal(analyse({ tonality: "Dbm", chords: ["E", "A", "B"] }).shapes?.name, "D♭ minor");
  assert.equal(analyse({ tonality: "Ab", chords: ["Ab", "Db", "Eb", "Ab"] }).shapes?.name, "A♭ major");
  assert.equal(analyse({ chords: ["C#m", "F#", "B"], key: "C# dorian" }).shapes?.name, "C♯ Dorian");
});

test("songTuning: finds the tuner's preset by the notes, whatever the tab calls it", () => {
  const c = songTuning({ name: "Tuned way down", value: "C F A# D# G C" });
  assert.equal(c.name, "C standard");
  assert.equal(c.notes, "C F A♯ D♯ G C");
  assert.equal(c.tuning?.id, "c-standard");
  assert.deepEqual(c.strings.map((x) => x.move), [-4, -4, -4, -4, -4, -4]);
  assert.deepEqual(c.strings.map((x) => x.number), [6, 5, 4, 3, 2, 1]);
  assert.equal(songTuning({ value: "Eb Ab Db Gb Bb Eb" }).tuning?.id, "half-down");
  assert.equal(songTuning({ value: "Eb Ab Db Gb Bb Eb" }).notes, "E♭ A♭ D♭ G♭ B♭ E♭");
  assert.deepEqual(songTuning({ value: "D A D G B E" }).strings.map((x) => x.move), [-2, 0, 0, 0, 0, 0]);
});

test("songTuning: every guitar preset reads back as itself", () => {
  for (const t of instrumentById("guitar")!.tunings) {
    const r = songTuning({ value: t.strings.map((x) => x.name).join(" ") });
    assert.equal(r.tuning?.id, t.id);
    // the octaves worked out from the notes alone are the preset's
    assert.ok(r.strings.every((x) => x.move >= -8 && x.move <= 3), t.id);
  }
});

test("songTuning: none given is standard for the instrument, marked as assumed", () => {
  const g = songTuning(null);
  assert.deepEqual([g.name, g.notes, g.assumed, g.tuning?.id], ["Standard", "E A D G B E", true, "standard"]);
  assert.equal(songTuning({ name: "Standard", value: "E A D G B E" }).assumed, false);
  assert.deepEqual([songTuning(null, "Ukulele Chords").notes, songTuning(null, "Ukulele Chords").instrument], ["G C E A", "ukulele"]);
  assert.deepEqual([songTuning(null, "Bass Tabs").notes, songTuning(null, "Bass Tabs").instrument], ["E A D G", "bass"]);
  assert.equal(songTuning({ value: "G C E A" }).instrument, "ukulele");
  assert.equal(songTuning({ value: "D A D G" }).instrument, "bass");
});

test("songTuning: a tuning with no preset still sets the tuner, and is never saved", () => {
  const odd = songTuning({ name: "C G D G B E", value: "C G D G B E" });
  assert.equal(odd.name, "Custom tuning");
  assert.equal(odd.tuning?.id, "song");
  assert.deepEqual(odd.tuning?.strings.map((x) => x.midi), [36, 43, 50, 55, 59, 64]);
  const choice = { instrument: "guitar" as const, tuning: "standard", a4: 440, song: odd.tuning! };
  assert.equal(resolveChoice(choice).tuning?.strings.length, 6);
  assert.equal(readHz(65.4, choice).name, "C");
  assert.equal(readHz(65.4, choice).string, 0);
  assert.deepEqual(sanitiseChoice(choice), { instrument: "guitar", tuning: "standard", a4: 440 });
  assert.equal(songTuning({ value: "B E A D G B E" }).name, "Standard");
  assert.equal(songTuning({ name: "Odd", value: "X Y Z" }).tuning, null);
  assert.equal(songTuning({ name: "Odd", value: "D A D" }).name, "Odd");
});
