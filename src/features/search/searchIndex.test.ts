import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ARP_QUALITIES, buildArpeggio } from "@/lib/chordKit/arpeggios";
import { readArpeggiosLink, readCagedLink } from "@/lib/chordKit/toolLinks";
import { makeKeyContext } from "@/features/theory/theory";
import { musicEntries } from "./musicEntries";
import { searchEntries, searchFor } from "./searchIndex";

const entries = searchEntries();

describe("spotlight search", () => {
  it("lists the pages for an empty query", () => {
    const r = searchFor(entries, "  ");
    assert.ok(r.length > 10);
    assert.ok(r.every((e) => e.group === "Pages"));
  });

  it("puts a label that starts with the query first", () => {
    assert.equal(searchFor(entries, "tuner")[0].href, "/tuner");
    assert.equal(searchFor(entries, "tune b")[0].href, "/theory/tune-by-ear");
  });

  it("finds scales by name and alias, ignoring accents", () => {
    assert.ok(searchFor(entries, "dorian").some((e) => e.href.startsWith("/theory/scales/dorian/")));
    assert.ok(searchFor(entries, "egyptian").some((e) => e.href.includes("suspended-pentatonic")));
    assert.ok(searchFor(entries, "hirajoshi").some((e) => e.href.includes("hirajoshi")));
  });

  it("needs every word to match", () => {
    assert.deepEqual(searchFor(entries, "tuner zzzz"), []);
  });

  it("includes every course section", () => {
    assert.ok(entries.filter((e) => e.group === "Course").length > 0);
  });

  const labels = (q: string, n = 8) => searchFor(entries, q).slice(0, n).map((e) => e.label);

  it("puts a tool before a course section that matches as well", () => {
    for (const q of ["arpeggios", "intervals", "triads", "pentatonic", "chords", "ear", "singing"]) assert.notEqual(searchFor(entries, q)[0].group, "Course", q);
    assert.ok(searchFor(entries, "arpeggio").some((e) => e.group === "Course"), "the sections are still listed");
  });

  it("offers the scale, arpeggio, chord, triads and CAGED shapes of a key", () => {
    const r = labels("a minor");
    for (const l of ["A minor scale", "Am arpeggio", "Am chord", "Am triads", "A minor CAGED shapes", "Sing A minor"]) assert.ok(r.includes(l), `${l} in ${r}`);
    assert.equal(r[0], "A minor scale");
  });

  it("reads a chord symbol, a sharp or flat, and a key at the end", () => {
    assert.deepEqual(labels("F#m7"), ["F♯m7 arpeggio", "F♯m7 chord"]);
    assert.equal(labels("am arpeggio")[0], "Am arpeggio");
    assert.equal(labels("b flat major")[0], "B♭ major scale");
    assert.deepEqual(labels("dorian in d", 2), ["D Dorian scale", "D Dorian arpeggios"]);
    assert.equal(labels("e minor pentatonic")[0], "E minor pentatonic scale");
  });

  it("opens the arpeggio and CAGED pages on what the label says", () => {
    const query = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);
    for (const e of musicEntries(9).filter((e) => e.href.startsWith("/theory/arpeggios") && !e.byName)) {
      const { tonicPc, scale, kind } = readArpeggiosLink(query(e.href));
      const semis = buildArpeggio(makeKeyContext(tonicPc, scale.familyIndex, scale.modeIndex), 0, kind).notes.map((n) => (n.pc - 9 + 12) % 12);
      assert.deepEqual(semis, ARP_QUALITIES.find((q) => q.id === e.chord)!.semis, e.label);
    }
    assert.deepEqual(readCagedLink(query(searchFor(entries, "a minor caged")[0].href)), { rootPc: 9, quality: "minor" });
  });

  it("gives every result its own row key", () => {
    for (const q of ["a", "a minor", "minor", "scale"]) {
      const keys = searchFor(entries, q, 500).map((e) => e.href + e.label);
      assert.equal(new Set(keys).size, keys.length, q);
    }
  });
});
