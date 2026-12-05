import { describe, it, test } from "node:test";
import assert from "node:assert/strict";
import { explain } from "@/features/course/glossary";
import { inlineChord, inlineNote, markRuns, namedChord, noteRootFor, splitNotes, stringId, stringText } from "./noteText";
import type { PlainCell as Section } from "./tools";

describe("note text", () => {
  it("marks what is written between underscores, across notes and explained words", () => {
    assert.deepEqual(markRuns(["Sing it. _Don't reach for high notes._ Go on."]), [
      { marked: false, parts: ["Sing it. "] }, { marked: true, parts: ["Don't reach for high notes."] }, { marked: false, parts: [" Go on."] },
    ]);
    const note = { note: "5" };
    assert.deepEqual(markRuns<{ note: string }>(["_Stop at ", note, "._\nThen rest."]), [{ marked: true, parts: ["Stop at ", note, "."] }, { marked: false, parts: ["\nThen rest."] }]);
    // an odd underscore is not markup, and a text with none is one plain run
    assert.deepEqual(markRuns(["a_b and c"]), [{ marked: false, parts: ["a_b and c"] }]);
    assert.deepEqual(markRuns(["plain"]), [{ marked: false, parts: ["plain"] }]);
  });

  it("splits {{...}} note tokens out of text", () => {
    assert.deepEqual(splitNotes("Sing {{1}} {{3}} {{5}} {{b7}} up and back"), ["Sing ", { note: "1" }, " ", { note: "3" }, " ", { note: "5" }, " ", { note: "b7" }, " up and back"]);
    assert.deepEqual(splitNotes("{{c-sharp}}, then C"), [{ note: "c-sharp" }, ", then C"]);
    assert.deepEqual(splitNotes("{{x9}} stays"), ["{{x9}} stays"]);
    assert.deepEqual(splitNotes("the {{9}} stays"), ["the {{9}} stays"]);
    assert.deepEqual(splitNotes("no tokens"), ["no tokens"]);
  });

  it("reads a token as a degree, else a note name, against the root", () => {
    assert.deepEqual(inlineNote("3", { root: 9 }), { semi: 4, name: "C♯", degreeText: "3", degree: 2, midi: 61, keyed: true });
    const b7 = inlineNote("b7", { root: 9 })!;
    assert.deepEqual([b7.semi, b7.name, b7.degree], [10, "G", 6]);
    assert.equal(inlineNote("c-sharp", { root: 9 })!.semi, 4);
    assert.equal(inlineNote("c-sharp", { root: 9 })!.degree, 2);
    // a note outside the major scale takes the colour of the degree it is a flat of: C over A is the ♭3
    assert.equal(inlineNote("c", { root: 9 })!.degree, 2);
    assert.equal(inlineNote("g", { root: 9 })!.degree, 6);
    assert.equal(inlineNote("c-sharp", null), null);
    assert.equal(inlineNote("3", null)!.name, "3");
    assert.equal(inlineNote("3", null)!.keyed, false);
    assert.equal(inlineNote("zz", { root: 0 }), null);
  });

  it("spells a degree by letter from the key, and a note name as written", () => {
    assert.equal(inlineNote("b3", { root: 0 })!.name, "E♭");
    assert.equal(inlineNote("b7", { root: 0 })!.name, "B♭");
    assert.equal(inlineNote("#4", { root: 0 })!.name, "F♯");
    assert.equal(inlineNote("3", { root: 4 })!.name, "G♯");
    assert.equal(inlineNote("3", { root: 8 })!.name, "C");
    assert.equal(inlineNote("e-flat", { root: 0 })!.name, "E♭");
    assert.equal(inlineNote("d-sharp", { root: 0 })!.name, "D♯");
  });

  it("takes the root from the tool after the text, else the one before", () => {
    const text: Section = { type: "text", text: "x" };
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "scale-neck", scale: "minor-pentatonic", key: 9 } }], 0), { root: 9 });
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "staff", scale: "major-ionian", key: "c" } as never }], 0), { root: 0 });
    // piano-keys (any tool with a key) counts, so a later staff in G doesn't colour the notes above a C piano
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "piano-keys", key: "c" } as never }, { type: "tool", tool: { type: "staff", scale: "major-ionian", key: "g" } as never }], 0), { root: 0 });
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "interval-singer", key: "random" } as never }, { type: "tool", tool: { type: "triads", key: "f-sharp" } as never }], 0), { root: 6 });
    assert.deepEqual(noteRootFor([{ type: "tool", tool: { type: "arpeggio-neck", chord: "D7" } }, text], 1), { root: 2 });
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "chord-shapes", chords: ["E7"] } }], 0), { root: 4 });
    assert.deepEqual(noteRootFor([text, { type: "tool", tool: { type: "note-finder", query: "" } }], 0), null);
    assert.equal(noteRootFor([text], 0), null);
  });

  it("glossary matching leaves tokens alone", () => {
    const pieces = explain(["{{3}} is a chord tone"])[0];
    assert.equal(typeof pieces[0], "string");
    assert.ok((pieces[0] as string).startsWith("{{3}}"));
  });
});

test("splitNotes: a chord numeral is a chord part; an unreadable one stays in the text", () => {
  assert.deepEqual(splitNotes("From {{chord:ii7}} to {{chord:V7}}, not {{chord:xx}}."), ["From ", { chord: "ii7" }, " to ", { chord: "V7" }, ", not {{chord:xx}}."]);
});

test("inlineChord: the numeral named in the key, with its number and the syllable of its root", () => {
  assert.deepEqual(inlineChord("ii7", { root: 0 }), { name: "Dm7", numeral: "ii7", key: "C", number: 2, ordinal: "2nd", syllable: "Re" });
  assert.equal(inlineChord("ii7", { root: 7 })?.name, "Am7");
  assert.equal(inlineChord("Imaj7", { root: 7 })?.name, "Gmaj7");
  assert.equal(inlineChord("V7", { root: 5 })?.name, "C7");
  assert.equal(inlineChord("ii7", { root: 10 })?.name, "Cm7");
  assert.equal(inlineChord("I", { root: 10 })?.name, "B♭");
  assert.equal(inlineChord("bVII", { root: 0 })?.syllable, "Te");
  assert.equal(inlineChord("ii7", null), null);
});

test("splitNotes: a letter says what it is: {{note:A}}, {{chord:A}}, {{string:A}}", () => {
  assert.deepEqual(splitNotes("Play {{note:A}} on the {{string:A}}, then the {{chord:A}} chord."), ["Play ", { note: "A" }, " on the ", { string: "a-string" }, ", then the ", { named: "A" }, " chord."]);
  // a list of strings is one token, so "string" is said once: "the G, B and high e strings"
  assert.deepEqual(splitNotes("on the {{strings:G,B,e}}"), ["on the ", { strings: ["g-string", "b-string", "high-e-string"] }]);
  assert.deepEqual(splitNotes("the {{strings: E and A}}"), ["the ", { strings: ["low-e-string", "a-string"] }]);
  assert.deepEqual(splitNotes("{{strings:G}} {{strings:G,H}}"), ["{{strings:G}} {{strings:G,H}}"]);
  assert.equal(stringText(["a-string"]), "A string");
  assert.equal(stringText(["low-e-string", "a-string"]), "low E and A strings");
  assert.equal(stringText(["g-string", "b-string", "high-e-string"]), "G, B and high e strings");
  assert.deepEqual(splitNotes("{{chord:Gm7b5}} and {{chord:F#m}}, {{chord:Bb}}"), [{ named: "Gm7♭5" }, " and ", { named: "F♯m" }, ", ", { named: "B♭" }]);
  // a numeral stays a numeral, and what reads as nothing stays in the text
  assert.deepEqual(splitNotes("{{chord:bVII}} {{string:H}} {{note:x}}"), [{ chord: "bVII" }, " {{string:H}} {{note:x}}"]);
  assert.deepEqual([stringId("E"), stringId("e"), stringId("low-e"), stringId("high e"), stringId("6"), stringId("g")], ["low-e-string", "high-e-string", "low-e-string", "high-e-string", "low-e-string", "g-string"]);
  assert.equal(namedChord("ii7"), null);
  assert.equal(inlineNote("A", { root: 9 })!.semi, 0);
});

test("explain leaves the words inside a token alone", () => {
  assert.deepEqual(explain(["Play the {{chord:A}} chord on the {{string:G}} string."])[0].map((p) => (typeof p === "string" ? p : `<${p.text}>`)), ["Play the {{chord:A}} ", "<chord>", " on the {{string:G}} string."]);
});
