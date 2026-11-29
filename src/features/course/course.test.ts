import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ALL_SECTIONS, COURSE, GUITAR_COURSE, byTopic, courseName, findSection, isIndexed, nextSection, prevSection } from "./course";
import { TOPICS, pcAt } from "./model";
import { DOC_VERSIONS } from "../library/seed/versions";

describe("course structure", () => {
  it("stages run 0–11 with the singing stage after them, and the course opens on how it works", () => {
    assert.deepEqual(COURSE[0].sections.map((x) => x.slug), ["how-this-course-works", "fretboard-big-picture"]);
    assert.deepEqual(GUITAR_COURSE.map((s) => s.slug), ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    assert.deepEqual(COURSE.map((s) => s.slug), [...GUITAR_COURSE.map((s) => s.slug), "singing"]);
  });
  it("position 1 and first open chords have the agreed sections", () => {
    const slugs = (st: string) => COURSE.find((s) => s.slug === st)!.sections.map((x) => x.slug);
    assert.deepEqual(slugs("5"), ["chords", "triads", "fifths", "power-chords", "arpeggios", "chords-from-scale", "one-four-five", "hearing-changes", "pentatonic", "major-pentatonic", "soloing", "bends-and-slides", "move-it"]);
    assert.deepEqual(slugs("2"), ["em-and-am", "c-d-g", "e-a-dm", "one-minute-changes", "all-downstrums", "island-strum", "sixteenths", "first-songs", "what-is-a-chord"]);
  });
  it("planned basics sit where the design puts them", () => {
    const slugs = (st: string) => COURSE.find((s) => s.slug === st)!.sections.map((x) => x.slug);
    assert.deepEqual(slugs("1"), ["strings-and-tuning", "tab-and-chord-boxes", "notes-on-e-and-a", "steady-beat", "spider"]);
    assert.deepEqual(slugs("3"), ["piano-and-guitar", "solfege", "home-note", "do-re-mi", "staff", "step-melodies", "do-mi-sol", "intervals", "hearing-do-fa-sol", "la-minor-home", "major-or-minor", "major-and-minor-scales"]);
    assert.deepEqual(slugs("4"), ["melodies", "sing-then-find", "do-mi-sol-neck", "legato"]);
    const s5 = slugs("5");
    assert.equal(s5.indexOf("chords-from-scale") + 1, s5.indexOf("one-four-five"));
    assert.equal(s5.indexOf("hearing-changes") - 1, s5.indexOf("one-four-five"));
    const s7 = slugs("7");
    assert.equal(s7.indexOf("ti-do") - 1, s7.indexOf("hearing-sevenths"));
    const s8 = slugs("8");
    assert.equal(s8.indexOf("do-mi-sol-shapes") - 1, s8.indexOf("one-arpeggio"));
    assert.equal(s8.at(-1), "string-skipping");
    assert.equal(findSection("3", "solfege")!.section.title, "Introduction to solfège");
    [["1", "spider"], ["4", "legato"], ["8", "string-skipping"]].forEach(([st, sec]) => assert.equal(findSection(st, sec)!.section.topic, "technique"));
  });
  it("every section says what it is about", () => {
    ALL_SECTIONS.forEach(({ stage, section }) => assert.ok(section.about?.trim().length > 10, `${stage.slug}/${section.slug}`));
  });
  it("section slugs are unique within a stage and URL-safe", () => {
    COURSE.forEach((s) => {
      const slugs = s.sections.map((x) => x.slug);
      assert.equal(new Set(slugs).size, slugs.length, s.slug);
      slugs.forEach((x) => assert.match(x, /^[a-z0-9-]+$/));
    });
  });
  it("every section has a known topic", () => {
    const ids = new Set(TOPICS.map((t) => t.id));
    COURSE.forEach((s) => s.sections.forEach((x) => assert.ok(ids.has(x.topic), `${s.slug}/${x.slug}`)));
  });
  it("next and previous cross stage boundaries and stop at the ends", () => {
    assert.equal(nextSection("1", "spider")?.section.slug, "em-and-am");
    assert.equal(nextSection("11", "guide-tones"), undefined);
    assert.equal(prevSection("singing", "matching-a-pitch"), undefined);
    assert.equal(nextSection("singing", "improvising-a-melody"), undefined);
    assert.equal(prevSection("0", "how-this-course-works"), undefined);
    assert.equal(prevSection("1", "strings-and-tuning")?.section.slug, "fretboard-big-picture");
    assert.equal(prevSection("2", "em-and-am")?.section.slug, "spider");
  });
  it("unknown stages and sections are not found", () => {
    assert.equal(findSection("5", "nope"), undefined);
    assert.equal(findSection("12", "chords"), undefined);
  });
  it("topic view starts with basics and gathers the strumming sections", () => {
    const groups = byTopic();
    assert.equal(groups[0].topic.id, "basics");
    assert.deepEqual(groups.find((g) => g.topic.id === "strumming")!.items.map((i) => i.section.slug), ["all-downstrums", "island-strum", "sixteenths"]);
  });
  it("the guitar course has no sung section: no page of it listens for a voice or asks for singing", () => {
    const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.map(text).join(" ") : v && typeof v === "object" ? Object.values(v).map(text).join(" ") : "");
    GUITAR_COURSE.forEach((stage) => stage.sections.forEach((x) => {
      const at = `${stage.slug}/${x.slug}`;
      // steady-beat opens the mic for strums, not for a voice
      if (x.slug !== "steady-beat") assert.ok(!x.article?.sings, at);
      assert.doesNotMatch(text([x.blocks, x.article?.blocks]), /\b(sing (it|along|the|do|each|back)|hum (it|the|a)|your voice|microphone)\b/i, at);
      assert.doesNotMatch(JSON.stringify(x.article?.blocks ?? []), /"type":"(melody-singer|interval-singer|string-singer|run-singer|lip-roll|breathwork|voice-hill|vowel-guide)"/, at);
    }));
  });
  it("the singing stage is its own course, in progress: only its sections rewritten since are indexed", () => {
    const singing = COURSE.find((s) => s.slug === "singing")!;
    assert.equal(singing.inProgress, true);
    assert.equal(courseName(singing), "Singing Course");
    assert.equal(courseName(GUITAR_COURSE[0]), "Guitar Course");
    const at = (teaching: number) => ({ ...singing.sections[0], blocks: [], article: { ...singing.sections[0].article!, versions: { ...singing.sections[0].article!.versions, teaching } } });
    assert.equal(isIndexed(singing, at(singing.indexFrom!)), true);
    assert.equal(isIndexed(singing, at(singing.indexFrom! + 3)), true);
    assert.equal(isIndexed(singing, at(singing.indexFrom! - 1)), false);
    // a guitar section is indexed once written, whatever rules it was written to
    const old = GUITAR_COURSE.flatMap((s) => s.sections.map((x) => ({ s, x }))).find(({ x }) => x.article && x.article.versions.teaching < DOC_VERSIONS.teaching)!;
    assert.equal(isIndexed(old.s, old.x), true);
  });
  it("pcAt reads pitch classes off the neck (string 0 = low E)", () => {
    assert.equal(pcAt(0, 3), 7);
    assert.equal(pcAt(2, 0), 2);
    assert.equal(pcAt(5, 0), 4);
  });
});
