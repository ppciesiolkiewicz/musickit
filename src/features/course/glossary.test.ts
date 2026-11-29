import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { eachLine, explain, GLOSSARY, keepTogether, type Piece } from "./glossary";
import { findSection } from "./course";

const terms = (pieces: Piece[]) => pieces.flatMap((p) => (typeof p === "string" ? [] : [`${p.term.id}:${p.text}`]));

describe("glossary", () => {
  it("every term links to a course section", () => {
    GLOSSARY.forEach((t) => {
      const m = /^\/course\/([^/]+)\/([^/]+)$/.exec(t.href);
      assert.ok(m && findSection(m[1], m[2]), t.href);
    });
  });

  it("finds plurals, inflections, multi-word and hyphenated forms, any case", () => {
    assert.deepEqual(terms(explain(["Comp with shell voicings on 8th notes, aim at the guide-tones."])[0]),
      ["comp:Comp", "shell:shell voicings", "eighths:8th notes", "guide-tones:guide-tones"]);
    assert.deepEqual(terms(explain(["Keep comping in eighths."])[0]), ["comp:comping", "eighths:eighths"]);
    assert.deepEqual(terms(explain(["Guide\nTones lead."])[0]), ["guide-tones:Guide\nTones"]);
  });

  it("finds modes, scales and chords, the longer term first", () => {
    assert.deepEqual(terms(explain(["Dorian is a mode: play the scale over a power chord, then a barre chord and its chord tones."])[0]),
      ["dorian:Dorian", "mode:mode", "scale:scale", "power-chord:power chord", "barre-chord:barre chord", "chord-tones:chord tones"]);
    assert.deepEqual(terms(explain(["A ii–V–I, then a 2-5-1 in the scale-neck."])[0]), ["ii-v-i:ii–V–I"]);
  });

  it("names every term once, each with an article", () => {
    assert.equal(new Set(GLOSSARY.map((t) => t.id)).size, GLOSSARY.length);
    GLOSSARY.forEach((t) => assert.ok(t.forms.length && t.short && t.label, t.id));
  });

  it("finds the basics words", () => {
    assert.deepEqual(terms(explain(["Hold the tonic as a drone, sing each scale degree, a half step then a whole step up to the octave."])[0]),
      ["home-note:tonic", "drone:drone", "degree:scale degree", "half-step:half step", "whole-step:whole step", "octave:octave"]);
    assert.deepEqual(terms(explain(["Count the beats of each bar, then the spider with alternate picking, a hammer-on, a pull-off: legato."])[0]),
      ["beat:beats", "bar:bar", "spider:spider", "alternate-picking:alternate picking", "hammer-on:hammer-on", "pull-off:pull-off", "legato:legato"]);
  });

  it("finds the words of melody and technique", () => {
    assert.deepEqual(terms(explain(["The tune steps up, skips to Sol, then leaps to the high Do in the new key."])[0]),
      ["step:steps", "skip:skips", "leap:leaps", "do:Do", "key:key"]);
    assert.deepEqual(terms(explain(["Strum the minor chord at a slow tempo after the count-in, then bend, slide and trill in a short phrase."])[0]),
      ["strum:Strum", "minor:minor", "chord:chord", "tempo:tempo", "count-in:count-in", "bend:bend", "slide:slide", "trill:trill", "phrase:phrase"]);
    assert.deepEqual(terms(explain(["A half step, then a whole-step bend in A harmonic minor, string skipping at 90 bpm."])[0]),
      ["half-step:half step", "whole-step:whole-step", "bend:bend", "harmonic-minor:harmonic minor", "string-skipping:string skipping", "tempo:bpm"]);
  });

  it("finds the words the plan questionnaire uses", () => {
    assert.deepEqual(terms(explain(["Open chords, then 7th chords, 9ths and 13ths, the 1-4-5 and relative keys."])[0]),
      ["open-chord:Open chords", "seventh-chord:7th chords", "extended-chord:9ths and 13ths", "one-four-five:1-4-5", "relative-key:relative keys"]);
    assert.deepEqual(terms(explain(["Slow runs stretch your range; I run out of breath."])[0]), ["vocal-run:Slow runs", "range:your range"]);
  });

  it("finds a string by its short name and in the plural", () => {
    assert.deepEqual(terms(explain(["Mute the low E and A strings, keep the G and B strings and the high e strings."])[0]),
      ["low-e-string:low E", "a-string:A strings", "b-string:B strings", "high-e-string:high e strings"]);
    assert.deepEqual(terms(explain(["Low E first, then the high e."])[0]), ["high-e-string:high e"]);
  });

  it("marks a string's name at every use, other words once", () => {
    assert.deepEqual(explain(["Leave out the high e string and the chord.", "Stop before the high e and the chord."]).map((t) => terms(t)),
      [["high-e-string:high e string", "chord:chord"], ["high-e-string:high e"]]);
  });

  it("finds a movable shape", () => {
    assert.deepEqual(terms(explain(["Plain F is a movable shape, and so are the movable chord shapes after it."])[0]),
      ["movable-shape:movable shape"]);
  });

  it("bar stays out of longer words", () => {
    assert.deepEqual(terms(explain(["A barre chord, then a 12-bar blues on the root note."])[0]), ["barre-chord:barre chord", "twelve-bar:12-bar blues", "root:root"]);
    assert.deepEqual(terms(explain(["Play a bar chord at fret 5."])[0]), ["barre-chord:bar chord"]);
  });

  it("marks Do the note, not do the verb", () => {
    assert.deepEqual(terms(explain(["Do it slowly, then come back to Do."])[0]), ["do:Do"]);
    assert.equal(explain(["Sing along, then come back to Do."])[0].map((p) => (typeof p === "string" ? p : `[${p.text}]`)).join(""), "Sing along, then come back to [Do].");
    assert.deepEqual(terms(explain(["Do Re Mi, up from home."])[0]), ["do:Do"]);
    assert.deepEqual(terms(explain(["What do you hear? Does it rest? Do the run again.\nDo a few more."])[0]), []);
    assert.deepEqual(terms(explain(["Hear it by relative pitch, from Do."])[0]), ["relative-pitch:relative pitch", "do:Do"]);
  });

  it("leaves other words alone", () => {
    assert.deepEqual(terms(explain(["Compare the compass, a computer and comp-style."])[0]), []);
  });

  it("marks a term once across all texts and keeps the text intact", () => {
    const out = explain(["Comp here.", "Comp again, then comps."]);
    assert.deepEqual(out.map(terms), [["comp:Comp"], []]);
    assert.equal(out[0].map((p) => (typeof p === "string" ? p : p.text)).join(""), "Comp here.");
  });

  it("marks each sound to sing on once, with its own line", () => {
    const out = explain(['Sing it on "la", then on "oo".', 'Again on "LA".']);
    assert.deepEqual(out.map(terms), [['sing-on:on "la"', 'sing-on:on "oo"'], []]);
    const found = out[0].filter((p) => typeof p !== "string");
    assert.match(eachLine(found[0]) ?? "", /la la la/);
    assert.match(eachLine(found[1]) ?? "", /oo oo oo/);
    GLOSSARY.forEach((t) => Object.keys(t.each ?? {}).forEach((k) => assert.ok(t.forms.includes(k), k)));
  });

  it("keeps a sound on the line of its \"on\"", () => {
    assert.equal(keepTogether('sing it on "la" and on "oo"'), 'sing it on\u00a0"la" and on\u00a0"oo"');
    assert.equal(keepTogether("go on to the next"), "go on to the next");
  });
});
