import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { catalogue, checkLink } from "./catalogue";
import { parseBlock, parseExercise, parsePlanConfig } from "./config";
import { levelOfSteps } from "./path";
import { GLOSSARY } from "@/features/course/glossary";
import { SEED_BLOCKS, seedExercises } from "@/features/library/seed";
import { buildPrompt, weekReport } from "./prompt";
import { runChoices } from "@/features/exercises/basics/choices";
import { COMPONENT_DOCS } from "@/features/exercises/docs";

import { BOOK, STAGES } from "@/features/theory/singingMelodies";
import { pickTune } from "@/features/theory/melodyPick";
import { PROGRESSIONS, STYLES } from "@/features/backing/model";
import { KEY_PANELS, PROMPT_HIDDEN, canFollowPart, cellInterface, cellsOf, degreeSemis, linkResources, parseCellDiag, parseTool, parseToolDiag, setLevel, toolInterface, toolsOf, type Cell } from "./tools";
import { transposeTool } from "./transpose";
import { linkLabel } from "./catalogue";
import { DEFAULT_ANSWERS } from "../intake/answers";
import { addDays, dayIndex, dayOf, dayProgress, localDate, openDay, practiceDays, weekdayOf } from "./schedule";
import { cleanPracticeDays, practiceDaysWords } from "./practiceDays";
import { sanitiseState } from "./state";
import type { PlanExercise, StoredPlan } from "./types";

const entries = catalogue();
const day = (n: number, link?: string) => ({ theme: `T${n}`, exercises: [{ title: `Ex ${n}`, minutes: 10, cells: [{ type: "text", text: "do it" }], ...(link ? { exploreMore: [link] } : {}) }] });
/** Warnings without the one-block and missing-tag nags, which the fixtures all trigger. */
const real = (w: string[]) => w.filter((x) => !x.includes("one block") && !/: no [a-z, ]+ tag\.$/.test(x) && x !== "No progress summary in the reply." && !/^Day \d: \d+ exercises?; use /.test(x) && !x.endsWith(": no learnBefore link; add an attunr page to learn first."));
const week = (links: (string | undefined)[] = []) => JSON.stringify({ title: "W", days: Array.from({ length: 7 }, (_, i) => day(i + 1, links[i])) });

describe("plan links", () => {
  it("keeps attunr pages and drops the rest", () => {
    assert.equal(checkLink("/theory/notes", entries), "/theory/notes");
    assert.equal(checkLink("/theory/notes?x=1#a", entries), "/theory/notes?x=1#a");
    assert.equal(checkLink("https://www.attunr.app/tuner", entries), "/tuner");
    assert.equal(checkLink("/theory/scales/dorian/e", entries), "/theory/scales/dorian/e");
    assert.equal(checkLink("/theory/scales/nonsense/e", entries), undefined);
    assert.equal(checkLink("/made-up", entries), undefined);
    assert.equal(checkLink("https://evil.example/theory/notes", entries), undefined);
    assert.equal(checkLink("//evil.example", entries), undefined);
  });
  it("course links say what the article covers", () => {
    const home = entries.find((x) => x.href === "/course/3/home-note")!;
    // every section is written now (2026-11-27), so none says "(planned)"
    assert.match(home.desc, /^Course 3 · One note, three views: .+[^)]$/);
    assert.ok(entries.every((x) => !x.desc.endsWith("(planned)")), "a course section is still planned");
    const tab = entries.find((x) => x.href === "/course/1/tab-and-chord-boxes")!;
    assert.ok(tab.desc.startsWith("Course 1 · Guitar basics: ") && !tab.desc.endsWith("(planned)"), tab.desc);
  });
});

describe("tools", () => {
  it("pinned keeps the parts a tool can follow and notes the rest", () => {
    const p = parseToolDiag({ type: "scale-neck", scale: "minor-pentatonic", key: "g", pinned: ["key", "bpm", "nope"] });
    assert.deepEqual(p.tool?.pinned, ["key"]);
    assert.ok(p.notes.some((n) => n.includes("cannot follow (scale-neck: bpm, nope)")), p.notes.join("|"));
    assert.equal(parseToolDiag({ type: "note-finder", query: "c", pinned: ["key"] }).tool?.pinned, undefined);
    assert.equal(parseToolDiag({ type: "scale-neck", scale: "minor-pentatonic", key: "g" }).tool?.pinned, undefined);
  });
  it("stub tools parse and drop junk", () => {
    assert.deepEqual(parseTool({ type: "finger-pattern", fingers: "1324", bpm: 60 }), { type: "finger-pattern", fingers: "1324", fret: 1, bpm: 60 });
    assert.deepEqual(parseTool({ type: "finger-pattern", fingers: 1234, fret: 5, strings: [1, 6, 6, 9], bpm: "fast" }), { type: "finger-pattern", fingers: "1234", fret: 5, strings: [6, 1], bpm: 80 });
    assert.equal(parseTool({ type: "finger-pattern", fingers: "1155", bpm: 60 }), null);
    assert.deepEqual(parseTool({ type: "finger-pattern", fingers: "1234", show: "finger", bpm: 60 }), { type: "finger-pattern", fingers: "1234", fret: 1, show: "finger", bpm: 60 });
    assert.deepEqual(parseTool({ type: "finger-pattern", fingers: "1234", show: "both", bpm: 60 }), { type: "finger-pattern", fingers: "1234", fret: 1, bpm: 60 });
    assert.equal(parseTool({ type: "finger-pattern", fingers: "1", bpm: 60 }), null);
    assert.deepEqual(parseTool({ type: "picking-drill", strokes: "du", bpm: 90, skip: true }), { type: "picking-drill", strokes: "DU", notesPerString: 4, skip: true, bpm: 90 });
    assert.equal(parseTool({ type: "picking-drill", strokes: "DX", bpm: 90 }), null);
    assert.equal(parseTool({ type: "picking-drill", strokes: "DUDUDUDUD", bpm: 90 }), null);
    assert.deepEqual(parseTool({ type: "legato-trill", fingers: "13", string: 3, fret: 5, bpm: 70 }), { type: "legato-trill", fingers: "13", string: 3, fret: 5, bpm: 70 });
    assert.equal(parseTool({ type: "legato-trill", fingers: "13", string: 9, fret: 5, bpm: 70 }), null);
    assert.equal(parseTool({ type: "legato-trill", fingers: "11", string: 3, fret: 5, bpm: 70 }), null);
  });
  it("stub tools are in the prompt's tool list", () => {
    const list = toolInterface().join("\n");
    ["finger-pattern", "picking-drill", "legato-trill"].forEach((n) => assert.ok(list.includes(n), n));
  });
  it("parses each tool, set up for the exercise", () => {
    assert.deepEqual(parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", boxes: [2, 1, 9] }), { type: "scale-neck", scale: "minor-pentatonic", key: 9, boxes: [1, 2] });
    assert.deepEqual(parseTool({ type: "position-neck", scale: "minor-pentatonic", key: "a", cross: { from: 1, to: 2, string: 9 }, placement: { by: "open" }, picker: false }), { type: "position-neck", scale: "minor-pentatonic", key: 9, cross: { from: 1, to: 2 }, picker: false });
    assert.deepEqual(parseTool({ type: "position-neck", scale: "dorian", key: "d", positions: [3, 1], cross: { from: 2, to: 2 }, outside: "hidden" }), { type: "position-neck", scale: "dorian", key: 2, positions: [1, 3], outside: "hidden" });
    assert.deepEqual(parseTool({ type: "scale-neck", scale: "minor-blues", key: "a", boxes: [1], add: ["c#", "C-sharp", "zz"], enable: ["1", "b3"], highlight: ["1"], others: "hidden" }), { type: "scale-neck", scale: "minor-blues", key: 9, boxes: [1], add: [1], enable: [0, 3], highlight: [0], others: "hidden" });
    assert.deepEqual(parseTool({ type: "chord-shapes", chords: ["G", "Em", "nonsense!", 3], voicing: "barre" }), { type: "chord-shapes", chords: ["G", "Em"], voicing: "barre" });
    assert.deepEqual(parseTool({ type: "staff", scale: "major-ionian", key: "c", voice: "alto" }), { type: "staff", scale: "major-ionian", key: 0, voice: "alto" });
    assert.deepEqual(parseTool({ type: "backing-band", bpm: 70, key: "e", parts: ["drone", "drone", "kazoo"] }), { type: "backing-band", bpm: 70, key: 4, parts: { drone: "on" } });
    assert.deepEqual(parseTool({ type: "backing-band", bpm: 70, key: "e", parts: { drone: "always", click: "off", bass: "loud", kazoo: "on" } }), { type: "backing-band", bpm: 70, key: 4, parts: { drone: "always", click: "off" } });
    assert.deepEqual(parseTool({ type: "backing-band", bpm: 70, key: "e", parts: {} }), { type: "backing-band", bpm: 70, key: 4, parts: { click: "on" } });
    assert.deepEqual(parseTool({ type: "note-finder", strings: "56", from: 0, to: 5 }), { type: "note-finder", query: "strings=56&from=0&to=5" });
    assert.deepEqual(parseTool({ type: "arpeggio-neck", chord: "Am", boxes: [2, 3], part: ["1", "b3", "zz"], highlight: ["1"] }), { type: "arpeggio-neck", chord: "Am", boxes: [2, 3], part: ["1", "b3"], highlight: [0] });
    assert.equal(parseTool({ type: "arpeggio-neck", chord: "nonsense!" }), null);
    assert.deepEqual(parseTool({ type: "melody-singer", tune: 1, key: "d", voice: "tenor" }), { type: "melody-singer", tune: 1, key: 2, voice: "tenor" });
    assert.equal(parseTool({ type: "melody-singer", tune: 9999, key: "d" }), null);
    const picked = parseTool({ type: "melody-singer", pick: { difficulty: "easy" }, key: "a" });
    assert.deepEqual(picked, { type: "melody-singer", tune: pickTune(BOOK, { difficulty: "easy" })!.n, key: 9 });
    assert.ok(!("pick" in picked!));
    assert.deepEqual(parseTool({ type: "run-singer", run: runChoices()[0].id, key: "c" }), { type: "run-singer", run: runChoices()[0].id });
  });
  it("reads a video by its library id; the AI is not offered videos", () => {
    assert.deepEqual(parseTool({ type: "video", video: "c-major-first-steps" }), { type: "video", video: "c-major-first-steps" });
    assert.match(parseToolDiag({ type: "video", video: "c-major-do-re-mi-long" }).dropped ?? "", /not published/);
    assert.deepEqual(parseToolDiag({ type: "video", video: "c-major-do-re-mi-long" }, { stored: true }).tool, { type: "video", video: "c-major-do-re-mi-long" });
    assert.match(parseToolDiag({ type: "video", video: "nope" }).dropped ?? "", /unreadable video/);
    assert.equal(toolInterface().find((l) => l.startsWith("- video ")), undefined);
  });
  it("keeps a singer's chords on unless turned off", () => {
    const run = runChoices()[0].id;
    assert.deepEqual(parseTool({ type: "run-singer", run, key: "c", chords: false }), { type: "run-singer", run, chords: false });
    assert.deepEqual(parseTool({ type: "run-singer", run, key: "c", chords: true }), { type: "run-singer", run });
    assert.deepEqual(parseTool({ type: "run-singer", run, key: "c", chords: "no" }), { type: "run-singer", run });
    assert.deepEqual(parseTool({ type: "melody-singer", tune: 1, key: "c", chords: false }), { type: "melody-singer", tune: 1, key: 0, chords: false });
    assert.deepEqual(parseTool({ type: "melody-singer", tune: 1, key: "c" }), { type: "melody-singer", tune: 1, key: 0 });
  });
  it("keeps a melody's metronome off and the open strings' on unless changed", () => {
    assert.deepEqual(parseTool({ type: "melody-singer", tune: 1, key: "c", metronome: true }), { type: "melody-singer", tune: 1, key: 0, metronome: true });
    assert.deepEqual(parseTool({ type: "melody-singer", tune: 1, key: "c", metronome: false }), { type: "melody-singer", tune: 1, key: 0 });
    assert.deepEqual(parseTool({ type: "string-singer", metronome: false }), { type: "string-singer", metronome: false });
    assert.deepEqual(parseTool({ type: "string-singer", metronome: true }), { type: "string-singer" });
  });
  it("parses the tuning-by-ear tools", () => {
    assert.deepEqual(parseTool({ type: "string-singer" }), { type: "string-singer" });
    assert.deepEqual(parseTool({ type: "string-singer", drill: "strings", voice: "alto" }), { type: "string-singer" });
    assert.deepEqual(parseTool({ type: "string-singer", drill: "pairs" }), { type: "string-singer", drill: "pairs" });
    assert.deepEqual(parseTool({ type: "breathwork" }), { type: "breathwork" });
    assert.deepEqual(parseTool({ type: "lip-roll", shape: "siren", speed: "slow", play: "always", span: 9 }), { type: "lip-roll", shape: "siren", speed: "slow", play: "always" });
    assert.deepEqual(parseTool({ type: "lip-roll", shape: "hold", speed: "fast", play: "echo", seconds: 4 }), { type: "lip-roll", shape: "hold", seconds: 4 });
    assert.deepEqual(parseTool({ type: "breathwork", drill: "farinelli", from: 3, to: 7, rounds: 2 }), { type: "breathwork", from: 3, to: 7 });
    assert.deepEqual(parseTool({ type: "breathwork", from: 6, to: 4 }), { type: "breathwork", from: 6 });
    assert.deepEqual(parseTool({ type: "breathwork", drill: "sss-zzz", seconds: 5, rounds: 2, from: 3 }), { type: "breathwork", drill: "sss-zzz", seconds: 5, rounds: 2 });
    assert.deepEqual(parseTool({ type: "breathwork", drill: "nope", seconds: 99 }), { type: "breathwork" });
    assert.deepEqual(parseTool({ type: "string-singer", drill: "nope", voice: "x" }), { type: "string-singer" });
    assert.deepEqual(parseTool({ type: "interval-singer" }), { type: "interval-singer", key: 0 });
    assert.deepEqual(parseTool({ type: "interval-singer", key: "g", intervals: [7, 7, 4, 30], dir: "both", dot: false }), { type: "interval-singer", key: 7, intervals: [4, 7], dir: "both", dot: false });
    assert.deepEqual(parseTool({ type: "interval-singer", keys: ["c", "f", "g"] }), { type: "interval-singer", key: 0, keys: [0, 5, 7] });
    // what plays: only "both" is kept (Do alone is the default), and the Plays switch only when it is turned off
    assert.deepEqual(parseTool({ type: "interval-singer", play: "both", playSwitch: false }), { type: "interval-singer", key: 0, play: "both", playSwitch: false });
    assert.deepEqual(parseTool({ type: "interval-singer", play: "do", playSwitch: true }), { type: "interval-singer", key: 0 });
    assert.deepEqual(parseTool({ type: "interval-singer", key: "random" }), { type: "interval-singer", key: 0, keys: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] });
  });
  it("reads degrees for highlighting and showing only chosen notes", () => {
    assert.equal(degreeSemis("b7"), 10);
    assert.equal(degreeSemis("♭3"), 3);
    assert.equal(degreeSemis("#4"), 6);
    assert.equal(degreeSemis("x"), null);
    assert.deepEqual(parseTool({ type: "scale-neck", scale: "mixolydian", key: "a", highlight: ["1", "3", "5", "b7", "zz"] }), { type: "scale-neck", scale: "mixolydian", key: 9, highlight: [0, 4, 7, 10] });
    assert.deepEqual(parseTool({ type: "staff", scale: "mixolydian", key: "a", notes: ["1", "3", "5", "♭7"] }), { type: "staff", scale: "mixolydian", key: 9, voice: "tenor", notes: [0, 4, 7, 10] });
    assert.equal((parseTool({ type: "staff", scale: "mixolydian", key: "a", notes: ["1"] }) as { notes?: number[] }).notes, undefined);
  });
  it("staff carries its own drone and click, the click's bpm defaulting to 60", () => {
    assert.deepEqual(parseTool({ type: "staff", scale: "major-ionian", key: "c", voice: "tenor", drone: true }), { type: "staff", scale: "major-ionian", key: 0, voice: "tenor", drone: true });
    assert.deepEqual(parseTool({ type: "staff", scale: "major-ionian", key: "c", voice: "tenor", drone: true, click: true }), { type: "staff", scale: "major-ionian", key: 0, voice: "tenor", drone: true, click: true, bpm: 60 });
    assert.deepEqual(parseTool({ type: "staff", scale: "major-ionian", key: "c", voice: "tenor", click: true, bpm: 300, drone: "yes" }), { type: "staff", scale: "major-ionian", key: 0, voice: "tenor", click: true, bpm: 60 });
  });
  it("highlights by note name, mutes, hides; dimmed reads as muted", () => {
    const sn = (t: Record<string, unknown>) => parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", ...t }) as Record<string, unknown>;
    assert.deepEqual(sn({ add: ["c-sharp"], highlight: ["c-sharp"] }), { type: "scale-neck", scale: "minor-pentatonic", key: 9, add: [1], highlight: [4] });
    assert.deepEqual(sn({ highlight: ["b3"] }).highlight, [3]);
    const m = sn({ enable: ["1", "b3"], mute: ["5"], hide: ["b7"], others: "hidden" });
    assert.deepEqual([m.mute, m.hide, m.others], [[7], [10], "hidden"]);
    assert.deepEqual((parseTool({ type: "arpeggio-neck", chord: "A7", highlight: ["c-sharp", "g"] }) as { highlight?: number[] }).highlight, [4, 10]);
    assert.equal((parseTool({ type: "staff", scale: "major-ionian", key: "c", enable: ["3"], others: "dimmed" }) as { others?: string }).others, "muted");
    const pa = parseTool({ type: "guitar-play-along", bpm: 70, shape: { shape: "progression", key: "a", chords: ["A7", "D7"], bars: 2 }, enable: ["1", "3"], others: "dimmed" }) as { enable?: string[]; others?: string };
    assert.deepEqual([pa.enable, pa.others], [["1", "3"], "muted"]);
  });
  it("enable and highlight are two layers: a highlight alone keeps every note in play", () => {
    const sn = (t: Record<string, unknown>, stored = false) => parseTool({ type: "scale-neck", scale: "major-ionian", key: "c", ...t }, { stored }) as Record<string, unknown>;
    assert.deepEqual(sn({ enable: ["1", "3"], highlight: ["3"] }), { type: "scale-neck", scale: "major-ionian", key: 0, enable: [0, 4], highlight: [4] });
    assert.deepEqual(sn({ highlight: ["3"], others: "normal" }), { type: "scale-neck", scale: "major-ionian", key: 0, highlight: [4] });
    // written before `enable`: a highlight that muted or hid the rest was the set in play
    assert.deepEqual(sn({ highlight: [3], others: "dimmed" }, true), { type: "scale-neck", scale: "major-ionian", key: 0, enable: [3], others: "muted" });
    assert.deepEqual(sn({ highlight: ["1"], others: "hidden" }), { type: "scale-neck", scale: "major-ionian", key: 0, enable: [0], others: "hidden" });
    // and it reads back the same once stored
    assert.deepEqual(sn(sn({ highlight: ["1"], others: "hidden" }), true), sn({ highlight: ["1"], others: "hidden" }));
    const pa = (t: Record<string, unknown>) => parseTool({ type: "guitar-play-along", bpm: 70, shape: { shape: "progression", key: "a", chords: ["A7", "D7"], bars: 2 }, ...t }) as Record<string, unknown>;
    assert.deepEqual([pa({ highlight: ["1"], others: "hidden" }).enable, pa({ highlight: ["1"], others: "hidden" }).highlight], [["1"], undefined]);
    assert.deepEqual([pa({ enable: ["1", "3", "5"], highlight: ["3"] }).enable, pa({ enable: ["1", "3", "5"], highlight: ["3"] }).highlight], [["1", "3", "5"], ["3"]]);
  });
  it("others without an enable is dropped: it means nothing and would blank or fade the view", () => {
    for (const stored of [true, false]) {
      assert.equal((parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", others: "dimmed" }, { stored }) as { others?: string }).others, undefined);
      assert.equal((parseTool({ type: "arpeggio-neck", chord: "A7", others: "hidden" }, { stored }) as { others?: string }).others, undefined);
    }
    assert.equal((parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", highlight: ["b9"], others: "hidden" }) as { others?: string }).others, undefined);
  });
  it("a bare number is never a note name: 9 and 11 are not pitch classes", () => {
    const h = (highlight: unknown[]) => (parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", highlight }) as { highlight?: number[] }).highlight;
    assert.equal(h(["9", "11"]), undefined);
    assert.deepEqual((parseTool({ type: "arpeggio-neck", chord: "C7", highlight: ["9", "3"] }) as { highlight?: number[] }).highlight, [4]);
  });
  it("a strum-along keeps a pattern that fills the bar, written by beat", () => {
    assert.deepEqual(parseTool({ type: "strum-along", chords: ["G"], bpm: 70, pattern: "d . d u . u d u" }), { type: "strum-along", chords: ["G"], bpm: 70, pattern: "D . | D U | . U | D U" });
    assert.deepEqual(parseTool({ type: "strum-along", chords: ["G"], bpm: 70, beats: 3, pattern: "D D U D U" }), { type: "strum-along", chords: ["G"], bpm: 70, beats: 3 });
  });
  it("play-along bpm/repeats inside the shape are a fallback; top-level wins", () => {
    const inner = parseTool({ type: "guitar-play-along", shape: { shape: "progression", key: "g", chords: ["G", "C"], bars: 4, bpm: 70, repeats: 6 } });
    assert.ok(inner && inner.type === "guitar-play-along");
    assert.equal(inner.bpm, 70);
    assert.equal(inner.repeats, 6);
    const top = parseTool({ type: "guitar-play-along", bpm: 90, repeats: 2, shape: { shape: "progression", key: "g", chords: ["G", "C"], bars: 4, bpm: 70, repeats: 6 } });
    assert.ok(top && top.type === "guitar-play-along");
    assert.equal(top.bpm, 90);
    assert.equal(top.repeats, 2);
  });
  it("numeric degrees: semitones in stored plans, dropped from pasted input", () => {
    const raw = { type: "scale-neck", scale: "mixolydian", key: "a", highlight: [3, "5"] };
    assert.deepEqual((parseTool(raw) as { highlight?: number[] }).highlight, [7]);
    assert.deepEqual((parseTool(raw, { stored: true }) as { highlight?: number[] }).highlight, [3, 7]);
    const p = JSON.parse(week());
    p.days[0].exercises[0] = { title: "x", minutes: 5, cells: [{ type: "tool", tool: raw }] };
    const r = parsePlanConfig(JSON.stringify(p), entries);
    assert.ok(r.ok);
    assert.deepEqual((r.config.days[0].exercises[0].cells[0] as { tool: { highlight?: number[] } }).tool.highlight, [7]);
  });
  it("placement: boxes win; by chords resolves from the exercise's chords", () => {
    const both = parseTool({ type: "scale-neck", scale: "minor-pentatonic", key: "a", boxes: [2], placement: { by: "open" } }) as Record<string, unknown>;
    assert.deepEqual([both.boxes, both.placement], [[2], undefined]);
    assert.deepEqual((parseTool({ type: "arpeggio-neck", chord: "A7", placement: { by: "root", string: 5 } }) as { placement?: unknown }).placement, { by: "root", string: 5 });
    const neck = { type: "tool", tool: { type: "scale-neck", scale: "minor-pentatonic", key: "a", add: ["c-sharp"], placement: { by: "chords" } } };
    const placed = (sections: unknown[]) => {
      const p = JSON.parse(week());
      p.days[0].exercises[0] = { title: "x", minutes: 5, cells: sections };
      const r = parsePlanConfig(JSON.stringify(p), entries);
      assert.ok(r.ok);
      const s = r.config.days[0].exercises[0].cells.find((x) => x.type === "tool" && x.tool.type === "scale-neck") as { tool: { placement?: unknown } };
      return s.tool.placement;
    };
    assert.deepEqual(placed([{ type: "tool", tool: { type: "chord-shapes", chords: ["A7", "D7", "E7"] } }, neck]), { by: "open" });
    assert.deepEqual(placed([{ type: "tool", tool: { type: "chord-shapes", chords: ["A7"], voicing: "barre" } }, neck]), { by: "fret", fret: 5 });
    assert.deepEqual(placed([{ type: "tool", tool: { type: "guitar-play-along", bpm: 80, shape: { shape: "progression", key: "a", chords: ["A7", "D7"], bars: 2, voicing: "barre" } } }, neck]), { by: "fret", fret: 5 });
    assert.equal(placed([neck]), undefined);
  });
  it("a backing-track needs a known progression and a key, keeps a known style, clamps its tempo", () => {
    assert.deepEqual(parseTool({ type: "backing-track", progression: "blues", key: "a", style: "shuffle", bpm: 90 }), { type: "backing-track", progression: "blues", key: 9, style: "shuffle", bpm: 90 });
    assert.deepEqual(parseTool({ type: "backing-track", progression: "Minor-Blues", key: "e", style: "polka", bpm: 500 }), { type: "backing-track", progression: "minor-blues", key: 4, bpm: 220 });
    assert.deepEqual(parseTool({ type: "backing-track", progression: "dorian", key: "d" }), { type: "backing-track", progression: "dorian", key: 2 });
    assert.equal(parseTool({ type: "backing-track", progression: "giant-steps", key: "b" }), null);
    assert.equal(parseTool({ type: "backing-track", progression: "blues" }), null);
  });

  it("the backing-track doc names every curated progression and style", () => {
    const doc = COMPONENT_DOCS.find((d) => d.name === "backing-track");
    const prop = (n: string) => doc?.props.find((p) => p.name === n)?.description ?? "";
    for (const p of PROGRESSIONS) assert.match(prop("progression"), new RegExp(`"${p.id}"`), p.id);
    for (const st of STYLES) assert.match(prop("style"), new RegExp(`"${st.id}"`), st.id);
  });

  it("a backing-track plays the lesson's own chords as numerals in its key, with its parts", () => {
    assert.deepEqual(parseTool({ type: "backing-track", key: "c", chords: ["Dm7", "G7", "Cmaj7", "zz"], mute: ["bass", "tuba"] }), { type: "backing-track", numerals: ["ii7", "V7", "Imaj7"], key: 0, parts: { drums: "on", bass: "off", keys: "on" } });
    assert.deepEqual(parseTool({ type: "backing-track", progression: "blues", key: "a", parts: { drums: "always", bass: "on", tuba: "on", keys: "loud" } }), { type: "backing-track", progression: "blues", key: 9, parts: { drums: "always", bass: "on" } });
    assert.deepEqual(parseTool({ type: "backing-track", progression: "blues", key: "a", parts: { drums: "on", bass: "on", keys: "on" } }), { type: "backing-track", progression: "blues", key: 9 });
    assert.deepEqual(parseTool({ type: "backing-track", chords: ["Bb", "F", "Gm", "Eb"] }), { type: "backing-track", numerals: ["I", "V", "vi", "IV"], key: 10 });
    assert.deepEqual(parseTool({ type: "backing-track", key: "a", numerals: ["i", "bVII", "nope", "V7"], style: "ballad", bpm: 70 }), { type: "backing-track", numerals: ["i", "bVII", "V7"], key: 9, style: "ballad", bpm: 70 });
    assert.deepEqual(parseTool({ type: "backing-track", progression: "blues", key: "a", numerals: ["I"] }), { type: "backing-track", progression: "blues", key: 9 });
    assert.equal(parseTool({ type: "backing-track", numerals: ["I", "V"] }), null);
    assert.equal(parseTool({ type: "backing-track", key: "d", numerals: ["nope"] }), null);
  });
  it("parses a play-along by its shape", () => {
    const shape = { shape: "chord-steps", chords: [{ chord: "G", steps: ["strum", "1", "6", "1"] }, { chord: "D", steps: ["strum", "4", "5", "4"] }], voicing: "barre" };
    const t = parseTool({ type: "guitar-play-along", bpm: 70, shape });
    assert.ok(t);
    assert.deepEqual(t, { type: "guitar-play-along", bpm: 70, shape });
    assert.deepEqual(parseTool(t), t);
    assert.equal(parseTool({ type: "guitar-play-along", bpm: 70, shape: { ...shape, shape: "nonsense" } }), null);
  });
  it("a song-chart: sections and a form, the band's style and tempo, and nothing dropped without a word", () => {
    const sections = [{ name: "Verse", bars: ["G", "G", "C", "G"] }, { name: "Chorus", bars: ["C", "D", "G", " Em  D "] }];
    const plain = parseToolDiag({ type: "song-chart", key: "g", sections });
    assert.deepEqual(plain.tool, { type: "song-chart", key: 7, sections: [sections[0], { name: "Chorus", bars: ["C", "D", "G", "Em D"] }], style: "pop", bpm: STYLES.find((s) => s.id === "pop")!.bpm });
    assert.deepEqual(plain.notes, []);
    const full = parseTool({ type: "song-chart", sections, form: ["Verse", "Chorus", "Verse"], style: "rock", bpm: 96, repeat: 2, parts: { drums: "always", bass: "on" }, hide: true })!;
    assert.deepEqual(full, { type: "song-chart", key: 7, sections: [sections[0], { name: "Chorus", bars: ["C", "D", "G", "Em D"] }], form: ["Verse", "Chorus", "Verse"], style: "rock", bpm: 96, repeat: 2, parts: { drums: "always", bass: "on" }, hide: true });
    // stored, it reads back the same
    assert.deepEqual(parseTool(full, { stored: true }), full);
    // what it can't read is defaulted and said
    const p = parseToolDiag({ type: "song-chart", key: "h", sections, form: ["Verse", "Solo"], style: "polka", bpm: 400, repeat: 99 });
    assert.deepEqual(p.tool, { type: "song-chart", key: 7, sections: [sections[0], { name: "Chorus", bars: ["C", "D", "G", "Em D"] }], form: ["Verse"], style: "pop", bpm: 220 });
    assert.equal(p.notes.length, 5, p.notes.join(" | "));
    // a bar it can't read is never dropped (the bars after it would move off their bar lines): the chart is refused, and says which bar
    const bad = parseToolDiag({ type: "song-chart", key: "g", sections: [{ name: "Verse", bars: ["G", "V7/V", "C"] }] });
    assert.equal(bad.tool, null);
    assert.match(bad.dropped!, /bar 2 of "Verse" is "V7\/V"/);
    assert.match(parseToolDiag({ type: "song-chart", key: "g", sections: [{ name: "Verse", bars: ["G C D"] }] }).dropped!, /bar 1 of "Verse"/);
    assert.match(parseToolDiag({ type: "song-chart", key: "g", sections: [] }).dropped!, /no sections/);
    assert.match(parseToolDiag({ type: "song-chart", key: "g", sections: [{ name: "Verse", bars: [] }] }).dropped!, /has no bars/);
    assert.match(parseToolDiag({ type: "song-chart", key: "g", sections: [{ name: "Verse", bars: Array(16).fill("G") }], form: Array(7).fill("Verse") }).dropped!, /112 bars long/);
    // chords over another bass note and a bracketed major 7th are read, kept as written, and say nothing: the band voices them
    const slash = parseToolDiag({ type: "song-chart", key: "c", sections: [{ name: "Verse", bars: ["C", "G/B", "Am", "Am(maj7)"] }] });
    assert.deepEqual(slash.tool && slash.tool.type === "song-chart" && slash.tool.sections[0].bars, ["C", "G/B", "Am", "Am(maj7)"]);
    assert.deepEqual(slash.notes, []);
    // a tempo choice and a key choice move it: the key and every chord, the names and the form stay
    assert.equal(canFollowPart(full, "bpm"), true);
    assert.equal(canFollowPart(full, "key"), true);
    assert.equal(canFollowPart(full, "level"), false);
    const up = transposeTool(full, 2);
    assert.ok(up.type === "song-chart");
    assert.equal(up.key, 9);
    assert.deepEqual(up.sections, [{ name: "Verse", bars: ["A", "A", "D", "A"] }, { name: "Chorus", bars: ["D", "E", "A", "F#m E"] }]);
    assert.deepEqual(up.form, full.form);
    assert.deepEqual(parseTool(up, { stored: true }), up);
  });
  it("a clap-along: a level picks the rhythm, a written pattern wins, the rest has defaults", () => {
    assert.deepEqual(parseTool({ type: "clap-along" }), { type: "clap-along", pattern: "quarters", bpm: 80 });
    assert.deepEqual(parseToolDiag({ type: "clap-along" }).notes, []);
    assert.deepEqual(parseTool({ type: "clap-along", level: "beginner", bpm: 70 }), { type: "clap-along", pattern: "eighths", bpm: 70, level: "beginner" });
    assert.deepEqual(parseTool({ type: "clap-along", level: "intermediate" }), { type: "clap-along", pattern: "sixteenths", bpm: 80, level: "intermediate" });
    assert.deepEqual(parseTool({ type: "clap-along", level: "new", pattern: "folk", bars: 8, input: "mic" }), { type: "clap-along", pattern: "folk", bpm: 80, bars: 8, input: "mic", level: "new" });
    // what it can't read is defaulted and said
    const p = parseToolDiag({ type: "clap-along", pattern: "waltz", bpm: 400, bars: 99, input: "feet" });
    assert.deepEqual(p.tool, { type: "clap-along", pattern: "quarters", bpm: 80 });
    assert.equal(p.notes.length, 4);
    // stored, it reads back the same
    const stored = parseTool({ type: "clap-along", level: "advanced", bpm: 90, bars: 8 })!;
    assert.deepEqual(stored, { type: "clap-along", pattern: "push", bpm: 90, bars: 8, level: "advanced" });
    assert.deepEqual(parseTool(stored, { stored: true }), stored);
    // a level choice moves the rhythm and keeps the tempo; a tempo choice moves it; it has no key
    assert.deepEqual(setLevel(stored, "beginner"), { type: "clap-along", pattern: "eighths", bpm: 90, bars: 8, level: "beginner" });
    assert.equal(canFollowPart(stored, "bpm"), true);
    assert.equal(canFollowPart(stored, "level"), true);
    assert.equal(canFollowPart(stored, "key"), false);
  });
  it("a staff-reading: a level picks the notes, written notes win, the clef and the notes have defaults", () => {
    assert.deepEqual(parseTool({ type: "staff-reading" }), { type: "staff-reading", clef: "treble", notes: "lines" });
    assert.deepEqual(parseToolDiag({ type: "staff-reading" }).notes, []);
    assert.deepEqual(parseTool({ type: "staff-reading", level: "beginner" }), { type: "staff-reading", clef: "treble", notes: "spaces", level: "beginner" });
    assert.deepEqual(parseTool({ type: "staff-reading", level: "intermediate", clef: "bass", mic: true }), { type: "staff-reading", clef: "bass", notes: "ledger", mic: true, level: "intermediate" });
    assert.deepEqual(parseTool({ type: "staff-reading", level: "beginner", notes: "staff" }), { type: "staff-reading", clef: "treble", notes: "staff", level: "beginner" });
    assert.deepEqual(parseTool({ type: "staff-reading", notes: "all", mic: false }), { type: "staff-reading", clef: "treble", notes: "all" });
    // what it can't read is defaulted and said
    const p = parseToolDiag({ type: "staff-reading", clef: "alto", notes: "sharps" });
    assert.deepEqual(p.tool, { type: "staff-reading", clef: "treble", notes: "lines" });
    assert.equal(p.notes.length, 2);
    // stored, it reads back the same
    const stored = parseTool({ type: "staff-reading", level: "advanced", clef: "bass" })!;
    assert.deepEqual(stored, { type: "staff-reading", clef: "bass", notes: "all", level: "advanced" });
    assert.deepEqual(parseTool(stored, { stored: true }), stored);
    // a level choice moves the notes and keeps the clef; it has no key and no tempo
    assert.deepEqual(setLevel(stored, "new"), { type: "staff-reading", clef: "bass", notes: "lines", level: "new" });
    assert.equal(canFollowPart(stored, "level"), true);
    assert.equal(canFollowPart(stored, "key"), false);
    assert.equal(canFollowPart(stored, "bpm"), false);
  });
  it("a vowel-guide: a level picks the climb, a written climb wins, all five vowels and 3 seconds are the defaults", () => {
    assert.deepEqual(parseTool({ type: "vowel-guide" }), { type: "vowel-guide", climb: "one-note" });
    assert.deepEqual(parseToolDiag({ type: "vowel-guide" }).notes, []);
    assert.deepEqual(parseTool({ type: "vowel-guide", level: "new" }), { type: "vowel-guide", climb: "one-note", level: "new" });
    assert.deepEqual(parseTool({ type: "vowel-guide", level: "beginner" }), { type: "vowel-guide", climb: "one-note", level: "beginner" });
    assert.deepEqual(parseTool({ type: "vowel-guide", level: "intermediate", voice: "alto", seconds: 4 }), { type: "vowel-guide", climb: "to-break", seconds: 4, voice: "alto", level: "intermediate" });
    assert.deepEqual(parseTool({ type: "vowel-guide", level: "advanced", vowels: ["ah", "oo"] }), { type: "vowel-guide", climb: "across-break", vowels: ["ah", "oo"], level: "advanced" });
    assert.deepEqual(parseTool({ type: "vowel-guide", level: "advanced", climb: "to-break" }), { type: "vowel-guide", climb: "to-break", level: "advanced" });
    // all five in their own order is the default and is not stored; another order is; a vowel twice is once
    assert.deepEqual(parseTool({ type: "vowel-guide", vowels: ["ah", "eh", "ee", "oh", "oo"] }), { type: "vowel-guide", climb: "one-note" });
    assert.deepEqual(parseTool({ type: "vowel-guide", vowels: ["oo", "ee", "oo"] }), { type: "vowel-guide", climb: "one-note", vowels: ["oo", "ee"] });
    // seconds out of 2-6 are left out (the tool's 3); what it can't read is defaulted or left out, and said
    assert.deepEqual(parseTool({ type: "vowel-guide", seconds: 30 }), { type: "vowel-guide", climb: "one-note" });
    assert.deepEqual(parseTool({ type: "vowel-guide", seconds: 6 }), { type: "vowel-guide", climb: "one-note", seconds: 6 });
    const p = parseToolDiag({ type: "vowel-guide", climb: "top", vowels: ["ah", "uh"], voice: "robot" });
    assert.deepEqual(p.tool, { type: "vowel-guide", climb: "one-note", vowels: ["ah"] });
    assert.equal(p.notes.length, 2);
    // stored, it reads back the same
    const stored = parseTool({ type: "vowel-guide", level: "intermediate", vowels: ["ee", "oo"], voice: "bass" })!;
    assert.deepEqual(parseTool(stored, { stored: true }), stored);
    // a level choice moves the climb and keeps the rest; it has no key and no tempo
    assert.deepEqual(setLevel(stored, "advanced"), { type: "vowel-guide", climb: "across-break", vowels: ["ee", "oo"], voice: "bass", level: "advanced" });
    assert.equal(canFollowPart(stored, "level"), true);
    assert.equal(canFollowPart(stored, "key"), false);
    assert.equal(canFollowPart(stored, "bpm"), false);
  });
  it("a guitar-play-along interval shape: kept as written, refused with the reason when it can't be played", () => {
    const shape = { shape: "interval", key: "g", intervals: ["octave"], strings: "64" };
    assert.deepEqual(parseTool({ type: "guitar-play-along", shape, bpm: 60 }), { type: "guitar-play-along", bpm: 60, shape });
    assert.deepEqual(parseToolDiag({ type: "guitar-play-along", shape, bpm: 60 }).notes, []);
    const bad = parseToolDiag({ type: "guitar-play-along", shape: { ...shape, strings: "65" }, bpm: 60 });
    assert.equal(bad.tool, null);
    assert.match(bad.dropped ?? "", /its interval shape can't be played: strings 65 don't hold octaves within 4 frets/);
    // a melody an octave higher is kept in a key where it fits, refused where it leaves the neck
    assert.ok(parseTool({ type: "guitar-play-along", shape: { shape: "melody", tune: 100, key: "g", octave: 1 }, bpm: 60 }));
    assert.equal(parseTool({ type: "guitar-play-along", shape: { shape: "melody", tune: 100, key: "c", octave: 1 }, bpm: 60 }), null);
  });
  it("a double-stops-neck: the interval is asked for, the scale and strings have defaults, a level sets the frets", () => {
    assert.deepEqual(parseTool({ type: "double-stops-neck", key: "g", interval: "3rds" }), { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "3rds", strings: "32" });
    assert.deepEqual(parseToolDiag({ type: "double-stops-neck", key: "g", interval: "3rds" }).notes, []);
    assert.deepEqual(parseTool({ type: "double-stops-neck", key: "c", interval: "6ths", level: "beginner" }), { type: "double-stops-neck", scale: "major-ionian", key: 0, interval: "6ths", strings: "31", to: 7, level: "beginner" });
    assert.deepEqual(parseTool({ type: "double-stops-neck", key: "a", scale: "natural-minor-aeolian", interval: "3rds", strings: "21", level: "intermediate" }), { type: "double-stops-neck", scale: "natural-minor-aeolian", key: 9, interval: "3rds", strings: "21", to: 12, level: "intermediate" });
    // frets written beside a level win; the whole neck stores no frets
    assert.deepEqual(parseTool({ type: "double-stops-neck", key: "g", interval: "3rds", level: "beginner", from: 5, to: 12 }), { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "3rds", strings: "32", from: 5, to: 12, level: "beginner" });
    assert.deepEqual(parseTool({ type: "double-stops-neck", key: "g", interval: "3rds", level: "advanced" }), { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "3rds", strings: "32", level: "advanced" });
    // no interval, or one it does not draw: dropped, and said
    assert.equal(parseTool({ type: "double-stops-neck", key: "g" }), null);
    assert.match(parseToolDiag({ type: "double-stops-neck", key: "g", interval: "5ths" }).dropped!, /interval/);
    assert.equal(parseTool({ type: "double-stops-neck", interval: "3rds" }), null);
    // strings that can't hold the interval, and frets with no room, are defaulted and said
    const p = parseToolDiag({ type: "double-stops-neck", key: "g", interval: "6ths", strings: "32", from: 9, to: 11 });
    assert.deepEqual(p.tool, { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "6ths", strings: "31" });
    assert.equal(p.notes.length, 2);
    // stored, it reads back the same
    const stored = parseTool({ type: "double-stops-neck", key: "g", interval: "3rds", level: "beginner" })!;
    assert.deepEqual(parseTool(stored, { stored: true }), stored);
    // a level choice moves the frets and keeps the rest; a key and a scale choice move it; it has no tempo
    assert.deepEqual(setLevel(stored, "intermediate"), { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "3rds", strings: "32", to: 12, level: "intermediate" });
    assert.deepEqual(setLevel(stored, "advanced"), { type: "double-stops-neck", scale: "major-ionian", key: 7, interval: "3rds", strings: "32", level: "advanced" });
    assert.equal(canFollowPart(stored, "level"), true);
    assert.equal(canFollowPart(stored, "key"), true);
    assert.equal(canFollowPart(stored, "scale"), true);
    assert.equal(canFollowPart(stored, "bpm"), false);
    assert.equal((transposeTool(stored, 5) as { key: number }).key, 0);
  });
  it("ears stay inside an octave unless wide", () => {
    assert.deepEqual(parseTool({ type: "interval-ears", set: [3, 4, 7, 10], dir: "down" }), { type: "interval-ears", query: "set=3%2C4%2C7%2C10&dir=down" });
    assert.deepEqual(parseTool({ type: "interval-ears", level: 2, wide: true }), { type: "interval-ears", query: "level=2&wide=1", wide: true });
  });
  it("ears: a chord change has its own levels, as a number or a word, and a stage moves it by them", () => {
    assert.deepEqual(parseTool({ type: "interval-ears", kind: "change", level: 2 }), { type: "interval-ears", query: "level=2&kind=change" });
    assert.deepEqual(parseTool({ type: "interval-ears", kind: "change" }), { type: "interval-ears", query: "kind=change" });
    const word = parseTool({ type: "interval-ears", kind: "change", level: "intermediate" })!;
    assert.deepEqual(word, { type: "interval-ears", query: "level=2&kind=change", level: "intermediate" });
    assert.deepEqual(parseTool({ type: "interval-ears", kind: "change", level: "new" }), { type: "interval-ears", query: "level=1&kind=change", level: "new" });
    // stored: the query is kept as it is
    assert.deepEqual(parseTool(word, { stored: true }), word);
    assert.deepEqual(setLevel(word, "advanced"), { type: "interval-ears", query: "level=5&kind=change", level: "advanced" });
    // the interval game keeps its own ladder
    assert.deepEqual(parseTool({ type: "interval-ears", level: "intermediate" }), { type: "interval-ears", query: "level=4", level: "intermediate" });
    assert.deepEqual(parseToolDiag({ type: "interval-ears", kind: "changes" }).notes, ['interval-ears had kind "changes" (it is "interval", "chord" or "change"); used "interval".']);
  });
  it("ears: the chord quiz takes the chord kinds to ask, and names the ones it does not know", () => {
    assert.deepEqual(parseTool({ type: "interval-ears", kind: "chord", qualities: ["maj", "min", "dim", "aug"] }), { type: "interval-ears", query: "kind=chord&qualities=maj%2Cmin%2Cdim%2Caug" });
    assert.deepEqual(parseTool({ type: "interval-ears", kind: "chord" }), { type: "interval-ears", query: "kind=chord" });
    const p = parseToolDiag({ type: "interval-ears", kind: "chord", qualities: ["sus4", "m6", "maj"] });
    assert.deepEqual(p.tool, { type: "interval-ears", query: "kind=chord&qualities=sus4%2Cmaj" });
    assert.deepEqual(p.notes, ['interval-ears "qualities" had entries it could not read ("m6"); left them out.']);
  });
  it("refuses what it can't show", () => {
    assert.equal(parseTool({ type: "scale-neck", scale: "nope", key: "a" }), null);
    assert.equal(parseTool({ type: "scale-neck", scale: "dorian", key: "zz" }), null);
    assert.equal(parseTool({ type: "chord-shapes", chords: [] }), null);
    assert.equal(parseTool({ type: "kazoo" }), null);
  });
  it("a seed play-along exercise keeps its minutes after derivation", () => {
    const ex = SEED_BLOCKS.flatMap((f) => seedExercises(f) as unknown as { minutes: number; cells: { tool?: { type: string } }[] }[]).find((e) => cellsOf(e.cells as Cell[]).some((s) => s.type === "tool" && s.tool.type === "guitar-play-along"))!;
    const p = JSON.parse(week());
    p.days[0].exercises[0] = ex;
    const r = parsePlanConfig(JSON.stringify(p), entries);
    assert.ok(r.ok);
    assert.equal(r.config.days[0].exercises[0].minutes, ex.minutes);
  });
  const one = (ex: object) => {
    const p = JSON.parse(week());
    p.days[0].exercises[0] = ex;
    const r = parsePlanConfig(JSON.stringify(p), entries);
    assert.ok(r.ok);
    return r;
  };
  it("an exercise with a play-along repeats keeps its written minutes", () => {
    const tool = { type: "guitar-play-along", bpm: 70, repeats: 2, shape: { shape: "progression", key: "g", chords: ["G", "C"], bars: 4 } };
    const r = one({ title: "t", minutes: 10, cells: [{ type: "heading", text: "A", minutes: 5 }, { type: "tool", tool }, { type: "heading", text: "B", minutes: 5 }, { type: "text", text: "x" }] });
    assert.equal(r.config.days[0].exercises[0].minutes, 10);
  });
  it("paste warns on a 12-minute exercise with one block", () => {
    const r = one({ title: "t", minutes: 12, cells: [{ type: "text", text: "x" }] });
    assert.ok(r.warnings.some((w) => w.includes("over 5 minutes in one block")));
  });
  it("warns when a melody pick matched no tune exactly, and stores no pick", () => {
    const r = one({ title: "t", minutes: 4, cells: [{ type: "tool", tool: { type: "melody-singer", pick: { difficulty: "easy", stage: "nope" }, key: "c" } }] });
    assert.ok(r.warnings.some((w) => w.includes("no tune matched the pick exactly; used tune")));
    assert.ok(!JSON.stringify(r.config).includes("pick"));
  });
});

describe("cells", () => {
  const cells = [
    { type: "text", text: "Listen to the chords" },
    { type: "tool", tool: { type: "guitar-play-along", bpm: 80, shape: { shape: "progression", key: "a", chords: ["Am", "F"], bars: 2 } } },
    { type: "section", heading: "Now sing", minutes: 3, choice: { options: [{ key: "d" }, { key: "a" }] }, cells: [
      { type: "list", items: ["a", "", "b"] },
      { type: "tool", tool: { type: "scale-neck", scale: "nope", key: "a" } },
      { type: "section", heading: "Deeper", cells: [{ type: "text", text: "no" }] },
      { type: "notice", notice: "headphones" },
    ] },
    { type: "heading", text: "Old" },
    { type: "link", href: "/theory/ears" },
    { type: "text", text: "" },
  ];
  const plan = (ex: object) => {
    const p = JSON.parse(week());
    p.days[0].exercises[0] = { title: "T", minutes: 5, ...ex };
    return parsePlanConfig(JSON.stringify(p), entries);
  };
  it("parses each kind, a section with its choice and cells, and says what it left out", () => {
    const got = cells.map((c) => parseCellDiag(c));
    assert.deepEqual(got.map((p) => p.cell?.type ?? null), ["text", "tool", "section", null, null, null]);
    const section = got[2].cell as Extract<Cell, { type: "section" }>;
    assert.equal(section.heading, "Now sing");
    assert.equal(section.minutes, 3);
    assert.deepEqual(section.choice, { options: [{ key: 2 }, { key: 9 }] });
    assert.deepEqual(section.cells, [{ type: "list", items: ["a", "b"] }, { type: "notice", notice: "headphones" }]);
    assert.ok(got[2].notes.includes('"Now sing": left out a scale-neck (unknown scale "nope").'), got[2].notes.join("|"));
    assert.ok(got[2].notes.includes('"Now sing": left out a section inside a section.'), got[2].notes.join("|"));
    assert.equal(got[3].dropped, 'a cell of type "heading" (write a section instead)');
    assert.equal(got[4].dropped, 'a cell of unknown type "link"');
    assert.equal(got[5].dropped, "a text (it was empty)");
    assert.equal(parseCellDiag({ type: "notice", notice: "coffee" }).dropped, 'a notice of unknown kind "coffee"');
    assert.equal(parseCellDiag({ type: "section", heading: "", cells: [{ type: "text", text: "x" }] }).dropped, "a section with no heading");
    assert.equal(parseCellDiag({ type: "section", heading: "H", cells: [{ type: "text", text: "" }] }).dropped, 'the section "H" (no cell in it could be shown)');
    assert.deepEqual(toolsOf([cells[1], got[2].cell!] as Cell[]).map((t) => t.type), ["guitar-play-along"]);
    assert.deepEqual(cellsOf([got[0].cell!, got[2].cell!]).map((c) => c.type), ["text", "list", "notice"]);
  });
  it("in a plan: keeps the order, drops what can't be shown and says so", () => {
    const r = plan({ cells });
    assert.ok(r.ok);
    const got = r.config.days[0].exercises[0].cells;
    assert.deepEqual(got.map((s) => s.type), ["text", "tool", "section"]);
    assert.ok(r.warnings.includes('Day 1, exercise 1: "Now sing": left out a scale-neck (unknown scale "nope").'), r.warnings.join("\n"));
    assert.ok(r.warnings.includes("Day 1, exercise 1: left out a text (it was empty)."));
    assert.ok(r.warnings.includes('Day 1, exercise 1: left out a cell of type "heading" (write a section instead).'));
  });
  it("a reply still written with sections gets its title as one text cell and a warning saying so", () => {
    const r = plan({ sections: [{ type: "text", text: "x" }] });
    assert.ok(r.ok);
    assert.deepEqual(r.config.days[0].exercises[0].cells, [{ type: "text", text: "T" }]);
    assert.ok(r.warnings.includes('Day 1, exercise 1: has no cells (did you write "sections"?).'), r.warnings.join("\n"));
  });
  it("level and area: kept when known, and a missing tag warns", () => {
    const r = plan({ level: "beginner", area: "voice", tags: ["sing"], topic: "voice-pitch", cells: [{ type: "text", text: "Sing." }] });
    assert.ok(r.ok);
    const ex = r.config.days[0].exercises[0];
    assert.equal(ex.level, "beginner");
    assert.equal(ex.area, "voice");
    assert.ok(!r.warnings.some((w) => /^Day 1, exercise 1: no (level|area|kind|topic)/.test(w)));
    const bad = plan({ level: "expert", area: "drums", cells: [{ type: "text", text: "Play." }] });
    assert.ok(bad.ok);
    assert.equal(bad.config.days[0].exercises[0].level, undefined);
    assert.equal(bad.config.days[0].exercises[0].area, undefined);
    assert.ok(bad.warnings.includes("Day 1, exercise 1: no level, area, kind, topic tag."));
  });
  it("tags: known ones, plus multi-octave from a wide ears tool, also inside a section", () => {
    const r = plan({ tags: ["ear", "made-up"], cells: [{ type: "section", heading: "H", cells: [{ type: "tool", tool: { type: "interval-ears", level: 2, wide: true } }] }] });
    assert.ok(r.ok);
    assert.deepEqual(r.config.days[0].exercises[0].tags, ["ear", "multi-octave"]);
    const plain = plan({ cells: [{ type: "tool", tool: { type: "interval-ears", level: 2 } }] });
    assert.ok(plain.ok);
    assert.equal(plain.config.days[0].exercises[0].tags, undefined);
  });
  it("more than 24 cells are cut, sections' cells counted", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ type: "text", text: `t${i}` }));
    const r = plan({ cells: [{ type: "section", heading: "H", cells: many.slice(0, 20) }, ...many.slice(20)] });
    assert.ok(r.ok);
    assert.equal(cellsOf(r.config.days[0].exercises[0].cells).length, 24);
    assert.ok(r.warnings.includes("Day 1, exercise 1: kept the first 24 of 30 cells."));
  });
});

describe("link slots", () => {
  const plan = (ex: object) => {
    const p = JSON.parse(week());
    p.days[0].exercises[0] = { title: "T", minutes: 5, cells: [{ type: "text", text: "x" }], ...ex };
    const r = parsePlanConfig(JSON.stringify(p), entries);
    assert.ok(r.ok);
    return r;
  };
  it("pasted slots are checked, deduped, capped at 3; a link in both stays in Learn before", () => {
    const r = plan({ learnBefore: ["/course/2/one-minute-changes", "/nope", "/course/2/one-minute-changes"], exploreMore: ["/course/2/one-minute-changes", "/theory/scales/dorian/d", "/theory/ears", "/theory/chords", "/tuner"] });
    const ex = r.config.days[0].exercises[0];
    assert.deepEqual(ex.learnBefore, ["/course/2/one-minute-changes"]);
    assert.deepEqual(ex.exploreMore, ["/theory/scales/dorian/d", "/theory/ears", "/theory/chords"]);
    assert.ok(r.warnings.some((w) => w.includes('"/nope"')));
  });
  it("no slots: no fields", () => {
    const ex = plan({}).config.days[0].exercises[0];
    assert.equal(ex.learnBefore, undefined);
    assert.equal(ex.exploreMore, undefined);
  });
  it("links show the page's real name", () => {
    assert.equal(linkLabel("/course/2/one-minute-changes", entries), "One-minute changes");
    assert.match(linkLabel("/theory/scales/minor-pentatonic/f-sharp", entries) ?? "", / in F♯$/);
    assert.equal(linkLabel("/nope", entries), undefined);
    assert.equal(linkLabel("/course/1/spider", entries, true), "The spider");
    assert.equal(linkLabel("/course/2/one-minute-changes", entries, true), "One-minute changes");
  });
});

describe("the interface the prompt lists", () => {
  it("every section has a schema; the tools are the components' docs", () => {
    assert.equal(cellInterface().length, 5);
    const tools = toolInterface().join("\n");
    const listed = [...tools.matchAll(/^- (\S+) : /gm)].map((m) => m[1]).sort();
    const docs = COMPONENT_DOCS.filter((d) => d.kind !== "shape" && d.name !== "step-choice" && !PROMPT_HIDDEN.includes(d.name as never)).map((d) => d.name).sort(); // step-choice is a choice now, no tool (its component is renamed in Task 10)
    assert.deepEqual(listed, docs);
    for (const d of COMPONENT_DOCS.filter((d) => d.kind === "shape")) assert.ok(tools.includes(d.name), d.name);
    assert.ok(tools.includes(STAGES[0].title));
    assert.match(tools, /highlight/);
    assert.match(tools, /wide/);
  });
  it("links are a few templates, not a line per page", () => {
    const lines = linkResources(entries);
    // pages, scales, and a line per course stage: the twelve guitar stages and, outside a production build, the stowed singing stage
    assert.ok(lines.length < 16);
    assert.ok(lines.some((l) => l.startsWith("- /theory/scales/{scale}/{key}") && l.includes("dorian")));
    assert.ok(lines.some((l) => l.includes("/theory/ears")));
    assert.ok(lines.join("\n").length < entries.map((e) => `${e.href} : ${e.label} (${e.desc})`).join("\n").length / 2);
  });
});

describe("parsePlanConfig", () => {
  it("reads a fenced reply with prose around it", () => {
    const r = parsePlanConfig(`Here you go!\n\`\`\`json\n${week()}\n\`\`\`\nEnjoy`, entries);
    assert.ok(r.ok);
    assert.equal(r.config.days.length, 7);
    assert.deepEqual(real(r.warnings), []);
  });
  it("drops unknown links with a warning, keeps the exercise", () => {
    const r = parsePlanConfig(week(["/nope", "/theory/ears"]), entries);
    assert.ok(r.ok);
    assert.equal(r.config.days[0].exercises[0].exploreMore, undefined);
    assert.deepEqual(r.config.days[1].exercises[0].exploreMore, ["/theory/ears"]);
    assert.equal(real(r.warnings).length, 1);
  });
  it("refuses a plan with no days, empty days and bad JSON; a plan of fewer than seven days is read", () => {
    assert.equal(parsePlanConfig(JSON.stringify({ days: [] }), entries).ok, false);
    assert.equal(parsePlanConfig(JSON.stringify({ days: [day(1)] }), entries).ok, true);
    const empty = JSON.parse(week());
    empty.days[3].exercises = [];
    assert.equal(parsePlanConfig(JSON.stringify(empty), entries).ok, false);
    assert.equal(parsePlanConfig("{ nope", entries).ok, false);
    assert.equal(parsePlanConfig("hello", entries).ok, false);
  });
  it("clamps minutes", () => {
    const p = JSON.parse(week());
    p.days[0].exercises[0].minutes = 999;
    p.days[1].exercises[0].minutes = "x";
    const r = parsePlanConfig(JSON.stringify(p), entries);
    assert.ok(r.ok);
    assert.equal(r.config.days[0].exercises[0].minutes, 120);
    assert.equal(r.config.days[1].exercises[0].minutes, 10);
  });
});

describe("schedule", () => {
  const r = parsePlanConfig(week(), entries);
  assert.ok(r.ok);
  const plan: StoredPlan = { id: "a", config: r.config, startedOn: "2026-10-26", done: {} };
  it("counts days from the start, across months", () => {
    assert.equal(dayIndex("2026-10-26", "2026-10-26"), 0);
    assert.equal(dayIndex("2026-10-30", "2026-11-02"), 3);
    assert.equal(dayIndex("2026-10-26", "2026-10-20"), 0);
    assert.equal(localDate(new Date(2026, 0, 5)), "2026-01-05");
  });
  it("a day is all done once each exercise is ticked", () => {
    const done = { ...plan, done: { "6:0": true as const } };
    assert.equal(dayProgress(done, 6), 1);
  });
  it("the next prompt reports last week", () => {
    const done = { ...plan, done: { "0:0": true as const }, feedback: "too easy" };
    assert.match(weekReport(done), /\[done\] Ex 1/);
    assert.match(weekReport(done), /\[skipped\] Ex 2/);
    const prompt = buildPrompt(DEFAULT_ANSWERS, entries, [done]);
    assert.match(prompt, /This week, by topic/);
    assert.match(prompt, /\[done\] Ex 1/);
    assert.match(prompt, /too easy/);
    assert.match(prompt, /\/theory\/notes/);
    assert.match(prompt, /"type":\s*"backing-band"/);
    assert.match(prompt, /"type":\s*"guitar-play-along"/);
    assert.ok(!prompt.includes("chord-backing"));
    assert.match(prompt, /"type":\s*"backing-track"/);
    assert.match(prompt, /Never write frets or note lists the app can compute/);
    for (const old of ["band", "comp", "sing", "scale", "chords"]) assert.ok(!prompt.includes(`"type": "${old}"`), old);
    assert.match(prompt, /Notes outside the scale/);
    assert.match(prompt, /two scale-neck tools in that order/);
    assert.match(prompt, /inputSchema/);
    assert.match(prompt, /Rules for good exercises/);
    assert.match(prompt, /multi-octave/);
    for (const t of GLOSSARY) assert.ok(prompt.includes(t.forms[0]), t.id);
    assert.doesNotMatch(buildPrompt(DEFAULT_ANSWERS, entries), /Earlier weeks/);
  });
  it("lists common mistakes with placement and note-name highlights", () => {
    const prompt = buildPrompt(null, []);
    assert.match(prompt, /## Common mistakes/);
    assert.ok(prompt.includes('"placement"'));
    assert.ok(prompt.includes('"c-sharp"'));
    assert.ok(prompt.includes('"view": "tab"'));
    assert.ok(prompt.includes("{{b7}}"));
  });
});

describe("the seed blocks", () => {
  it("every seed exercise parses, its play-alongs keep their minutes", () => {
    for (const ex of SEED_BLOCKS.flatMap((f) => seedExercises(f) as unknown as { title: string; minutes: number }[])) {
      const p = JSON.parse(week());
      p.days[0].exercises[0] = ex;
      const r = parsePlanConfig(JSON.stringify(p), entries);
      assert.ok(r.ok, ex.title);
      assert.equal(real(r.warnings).length, 0, ex.title);
      assert.equal(r.config.days[0].exercises[0].minutes, ex.minutes, ex.title);
    }
  });
  it("play-along's under is kept when known, dropped when not", () => {
    const base = { type: "guitar-play-along", bpm: 70, shape: { shape: "progression", key: "a", chords: ["A7"], bars: 1, steps: ["3"] } };
    assert.equal((parseTool({ ...base, under: "drone" }) as { under?: string }).under, "drone");
    assert.equal((parseTool({ ...base, under: "loud" }) as { under?: string }).under, undefined);
  });
});

describe("parseExercise", () => {
  const ex = (raw: object) => parseExercise({ minutes: 4, cells: [{ type: "text", text: "x" }], learnBefore: ["/theory/notes"], ...raw }, "Ex", entries);
  it("reads the title's hashtags into area, level and kind tags; a field written as a field wins", () => {
    const r = ex({ title: "Barre drill #guitar #beginner #technique", topic: "guitar-scales" });
    assert.equal(r.block?.title, "Barre drill");
    assert.equal(r.block?.area, "guitar");
    assert.equal(r.block?.level, "beginner");
    assert.deepEqual(r.block?.tags, ["technique"]);
    assert.ok(!r.warnings.some((w) => /no (level|area|kind|topic)/.test(w)), r.warnings.join("\n"));
    const both = ex({ title: "Drill #voice #beginner", area: "guitar", level: "advanced", tags: ["ear"] });
    assert.equal(both.block?.area, "guitar");
    assert.equal(both.block?.level, "advanced");
    assert.deepEqual(both.block?.tags, ["ear"]);
    const unknown = ex({ title: "Drill #foo #ear" });
    assert.equal(unknown.block?.title, "Drill");
    assert.deepEqual(unknown.block?.tags, ["ear"]);
    assert.ok(unknown.warnings.includes("Ex: dropped unknown kind tags: foo."), unknown.warnings.join("\n"));
  });
  it("reads a choice on the block, and warns about tools written in another value than an open one", () => {
    const r = ex({ title: "T", choice: { key: "a" }, cells: [{ type: "tool", tool: { type: "staff", scale: "major-ionian", key: "g", voice: "tenor" } }] });
    assert.deepEqual(r.block?.choice, { open: { key: 9 } });
    assert.ok(r.warnings.includes("Ex: the block: staff written in G under a choice in A; it will follow A."), r.warnings.join("\n"));
    const bad = ex({ title: "T", choice: { scale: "nope" } });
    assert.equal(bad.block?.choice, undefined);
    assert.ok(bad.warnings.some((w) => w.includes('left out a choice with no part it could read')), bad.warnings.join("\n"));
  });
  it("reads steps: unknown refs and steps of another topic dropped with a warning, the level from the steps, a missing track of its topic added", () => {
    const r = ex({ title: "T", area: "guitar", level: "new", topic: "guitar-barre-chords", steps: ["barre:2", "barre:1", "nope:9", "triads:1", "barre:2"] });
    assert.deepEqual(r.block?.steps, ["barre:2", "barre:1"]);
    assert.deepEqual(r.block?.concepts, ["barre"]);
    assert.equal(r.block?.level, levelOfSteps(["barre:1", "barre:2"]));
    assert.ok(r.warnings.includes("Ex: left out unknown steps: nope:9."), r.warnings.join("\n"));
    assert.ok(r.warnings.includes("Ex: left out steps of a track that is not one of its concepts: triads:1."), r.warnings.join("\n"));
    const none = ex({ title: "T", area: "guitar", level: "beginner", steps: "barre:1" });
    assert.equal(none.block?.steps, undefined);
    assert.equal(none.block?.level, "beginner");
  });
  it("no title: no block", () => {
    assert.equal(parseExercise({ minutes: 4 }, "Ex", entries).block, null);
    assert.equal(parseExercise({ title: "#foo" }, "Ex", entries).block?.title, "foo");
  });
  it("section minutes are scaled to the exercise's, and over 5 minutes wants two timed sections", () => {
    const r = ex({ title: "T", minutes: 10, cells: [{ type: "section", heading: "A", minutes: 2, cells: [{ type: "text", text: "a" }] }, { type: "section", heading: "B", minutes: 2, cells: [{ type: "text", text: "b" }] }] });
    assert.deepEqual(r.block?.cells.map((c) => (c.type === "section" ? c.minutes : 0)), [5, 5]);
    assert.ok(r.warnings.includes("Ex: section minutes didn't add up to 10; scaled them."));
    const one = ex({ title: "T", minutes: 8 });
    assert.ok(one.warnings.includes("Ex: over 5 minutes in one block; split it into sections with minutes."));
  });
});

describe("key panel tools", () => {
  it("every key panel parses like scale-neck", () => {
    for (const type of KEY_PANELS) {
      assert.deepEqual(parseTool({ type, key: "a", scale: "dorian" }), { type, key: 9, scale: "dorian" });
      assert.match(parseToolDiag({ type, key: "a" }).dropped ?? "", /\(no scale\)/);
      assert.match(parseToolDiag({ type, scale: "dorian" }).dropped ?? "", /\(no key\)/);
    }
  });
  it("a pentatonic scale is kept as written", () => {
    assert.deepEqual(parseTool({ type: "triads", key: "a", scale: "minor-pentatonic" }), { type: "triads", key: 9, scale: "minor-pentatonic" });
  });
  it("chord-circle degree", () => {
    assert.equal((parseTool({ type: "chord-circle", key: "c", scale: "major-ionian", degree: 5 }) as { degree: number }).degree, 5);
    const nine = parseToolDiag({ type: "chord-circle", key: "c", scale: "major-ionian", degree: 9 });
    assert.equal((nine.tool as { degree: number }).degree, 1);
    assert.ok(nine.notes.some((n) => n.includes("degree")));
    assert.equal((parseTool({ type: "chord-circle", key: "c", scale: "major-ionian" }) as { degree: number }).degree, 1);
  });
  it("caged-neck shapes", () => {
    assert.deepEqual((parseTool({ type: "caged-neck", key: "c", scale: "major-ionian", shapes: ["E", "C", "E"] }) as { shapes?: string[] }).shapes, ["C", "E"]);
    const x = parseToolDiag({ type: "caged-neck", key: "c", scale: "major-ionian", shapes: ["X"] });
    assert.deepEqual(x.tool, { type: "caged-neck", key: 0, scale: "major-ionian" });
    assert.ok(x.notes.some((n) => n.includes("shapes")));
  });
  it("the master moves a key panel", () => {
    const t = parseTool({ type: "chord-circle", key: "a", scale: "natural-minor-aeolian", degree: 2 })!;
    assert.deepEqual(transposeTool(t, 6 - 9), { type: "chord-circle", key: 6, scale: "natural-minor-aeolian", degree: 2 });
    assert.equal((transposeTool(parseTool({ type: "caged-neck", key: "c", scale: "major-ionian" })!, 2) as { key: number }).key, 2);
  });
  it("a choice's scale and key move a key panel", () => {
    const t = parseTool({ type: "triads", key: "c", scale: "major-ionian" })!;
    assert.equal(canFollowPart(t, "scale"), true);
    assert.equal(canFollowPart(t, "key"), true);
  });
});

describe("position-neck kind 3nps", () => {
  const p = (extra: Record<string, unknown>) => parseToolDiag({ type: "position-neck", key: "c", scale: "major-ionian", kind: "3nps", ...extra });
  it("keeps the kind and a position up to 7", () => {
    assert.deepEqual(p({ positions: [7] }).tool, { type: "position-neck", key: 0, scale: "major-ionian", kind: "3nps", positions: [7] });
  });
  it("a position past 7 is position 1, with a note", () => {
    const r = p({ positions: [8] });
    assert.deepEqual((r.tool as { positions?: number[] }).positions, [1]);
    assert.ok(r.notes.some((n) => n.includes("positions")));
  });
  it("one position at a time: the first is kept", () => {
    const r = p({ positions: [2, 3] });
    assert.deepEqual((r.tool as { positions?: number[] }).positions, [2]);
    assert.ok(r.notes.some((n) => n.includes("one position")));
  });
  it("a crossing is dropped, with a note", () => {
    const r = p({ positions: [2], cross: { from: 1, to: 2 } });
    assert.equal((r.tool as { cross?: unknown }).cross, undefined);
    assert.ok(r.notes.some((n) => n.includes("cross")));
  });
  it("an unknown kind is left out, with a note", () => {
    const r = parseToolDiag({ type: "position-neck", key: "c", scale: "major-ionian", kind: "other", positions: [1] });
    assert.equal((r.tool as { kind?: string }).kind, undefined);
    assert.ok(r.notes.some((n) => n.includes("kind")));
  });
});

describe("arpeggio-neck views", () => {
  const p = (extra: Record<string, unknown>, chord = "Am") => parseToolDiag({ type: "arpeggio-neck", chord, ...extra });
  it("keeps show and root strings", () => {
    const t = p({ show: ["neck", "positions"], roots: [6, 5] }).tool as { show?: string[]; roots?: number[] };
    assert.deepEqual(t.show, ["neck", "positions"]);
    assert.deepEqual(t.roots, [6, 5]);
  });
  it("drops a root string outside 2-6, with a note", () => {
    const r = p({ show: ["neck"], roots: [1, 5] });
    assert.deepEqual((r.tool as { roots?: number[] }).roots, [5]);
    assert.ok(r.notes.some((n) => n.includes("roots")));
  });
  it("roots without show are left out", () => {
    assert.equal((p({ roots: [5] }).tool as { roots?: number[] }).roots, undefined);
  });
  it("a chord the arpeggios page can't draw keeps the box view, with a note", () => {
    const r = p({ show: ["neck"] }, "C13");
    assert.equal((r.tool as { show?: string[] }).show, undefined);
    assert.ok(r.notes.some((n) => n.includes("show")));
  });
});

describe("notes: videos, drafts and cell ids", () => {
  it("the prompt names no video tool; the parser still reads one", () => {
    assert.ok(!toolInterface().some((l) => l.startsWith("- video ")));
    assert.equal(parseToolDiag({ type: "video", ref: { source: "recording", id: "r1", title: "Take 1" } }).tool?.type, "video");
    assert.equal(parseToolDiag({ type: "video", ref: { source: "placeholder", text: "Show the slide" } }).tool?.type, "video");
    assert.ok(parseToolDiag({ type: "video", ref: { source: "nope" } }).dropped);
  });
  it("a draft keeps an empty text and a section with no heading; a cell keeps its id", () => {
    assert.deepEqual(parseCellDiag({ type: "text", text: "" }, { draft: true }).cell, { type: "text", text: "" });
    assert.equal(parseCellDiag({ type: "text", text: "" }).cell, null);
    assert.deepEqual(parseCellDiag({ type: "section", heading: "", cells: [] }, { draft: true }).cell, { type: "section", heading: "", cells: [] });
    assert.deepEqual(parseCellDiag({ type: "text", text: "Hi", id: "abc123" }).cell, { type: "text", text: "Hi", id: "abc123" });
    assert.deepEqual(parseCellDiag({ type: "text", text: "Hi", id: "no spaces!" }).cell, { type: "text", text: "Hi" });
  });
  it("parseBlock reads a note: title, key, cells", () => {
    const r = parseBlock({ title: "T", choice: { open: { key: "a", scale: "dorian" } }, cells: [{ type: "text", text: "" }] }, { draft: true });
    assert.equal(r.block.title, "T");
    assert.deepEqual(r.block.choice, { open: { key: 9, scale: "dorian" } });
    assert.equal(r.block.cells.length, 1);
    assert.deepEqual(parseBlock(null).block, { title: "", cells: [] });
  });
});

describe("an old whole-plan review", () => {
  it("sanitiseState drops a stored review from current, history and given plans", () => {
    const AT = "2026-11-15T10:00:00.000Z";
    const reviewed = (id: string) => ({ id, startedOn: "2026-11-01", done: {}, config: { title: "W", days: [] }, review: { stars: 2, why: "slow", at: AT } });
    const s = sanitiseState({ current: reviewed("c"), history: [reviewed("h1"), { ...reviewed("h2"), review: { stars: 9 } }], given: [{ ...reviewed("g1"), from: "inv" }] });
    assert.equal(s.current?.id, "c");
    assert.equal("review" in s.current!, false);
    assert.deepEqual(s.history.map((p) => ["review" in p, p.id]), [[false, "h1"], [false, "h2"]]);
    assert.deepEqual(s.given.map((p) => ["review" in p, p.id]), [[false, "g1"]]);
  });
});

describe("dates and the moved-over answers history", () => {
  const stored = (startedOn: string): StoredPlan => ({ id: `p${startedOn}`, config: { title: "W", days: [day(1) as never] } as never, startedOn, done: {} });
  it("dayOf: a bare date is kept, an ISO datetime becomes its local date", () => {
    assert.equal(dayOf("2026-11-01"), "2026-11-01");
    assert.equal(dayOf("2026-11-12T12:00:00.000Z"), "2026-11-12"); // noon UTC: the same date in every zone from -11 to +11
  });
  it("addDays crosses a month", () => assert.equal(addDays("2026-10-30", 3), "2026-11-02"));
  it("sanitiseState moves stored answers over: one entry dated the earliest plan's startedOn", () => {
    const s = sanitiseState({ answers: { areas: ["guitar"], topics: { "guitar-caged": 1 }, minutes: 20, styles: "", notes: "" }, current: stored("2026-11-08"), history: [stored("2026-10-25"), stored("2026-11-01")] });
    assert.deepEqual(s.answersHistory, [{ at: "2026-10-25", topics: { "guitar-caged": 1 } }]);
  });
  it("sanitiseState makes no entry without answers or without a plan, and keeps a stored history as it is", () => {
    assert.deepEqual(sanitiseState({ answers: null, current: stored("2026-11-08") }).answersHistory, []);
    assert.deepEqual(sanitiseState({ answers: { areas: ["guitar"], topics: { "guitar-caged": 1 } } }).answersHistory, []);
    const kept = [{ at: "2026-11-02T10:00:00.000Z", topics: { "guitar-caged": 3 } }];
    assert.deepEqual(sanitiseState({ answers: { areas: ["guitar"], topics: { "guitar-caged": 1 } }, current: stored("2026-11-08"), answersHistory: kept }).answersHistory, kept);
  });
});

describe("practice days", () => {
  const stored = (lengths: number[]): StoredPlan => ({ id: "w", startedOn: "2026-11-16", done: {}, config: { title: "", days: lengths.map((n) => ({ theme: "", exercises: Array.from({ length: n }, () => ({ title: "x", minutes: 5, cells: [] }) as unknown as PlanExercise) })) } });
  it("weekdayOf counts from Monday", () => {
    assert.equal(weekdayOf("2026-11-16"), 0);
    assert.equal(weekdayOf("2026-11-18"), 2);
    assert.equal(weekdayOf("2026-11-22"), 6);
  });
  it("cleanPracticeDays keeps whole weekdays once, in order; none or all seven is not set", () => {
    assert.deepEqual(cleanPracticeDays([4, 0, 2, 2, 9, 1.5, "3"]), [0, 2, 4]);
    assert.equal(cleanPracticeDays([]), undefined);
    assert.equal(cleanPracticeDays([0, 1, 2, 3, 4, 5, 6]), undefined);
    assert.equal(cleanPracticeDays("mon"), undefined);
    assert.equal(practiceDaysWords([0, 2, 4]), "Monday, Wednesday and Friday");
    assert.equal(practiceDaysWords(undefined), "every day");
  });
  it("a week shows the days that hold exercises, and opens on today or the practice day before it", () => {
    const w = stored([2, 0, 2, 0, 2, 0, 0]);
    assert.deepEqual(practiceDays(w), [0, 2, 4]);
    assert.equal(openDay(w, 2), 2);
    assert.equal(openDay(w, 3), 2, "a rest day: the practice day before it");
    assert.equal(openDay(stored([0, 2, 2]), 0), 1, "before the first practice day: the first one");
    assert.deepEqual(practiceDays(stored([0, 0])), [0, 1], "nothing anywhere: every day");
  });
  it("a parsed plan may have fewer than seven days, never none", () => {
    const three = parsePlanConfig(JSON.stringify({ title: "W", days: [1, 2, 3].map((n) => ({ theme: `D${n}`, exercises: [{ title: "E", minutes: 5, cells: [{ type: "text", text: "Play." }] }] })) }), catalogue());
    assert.ok(three.ok && three.config.days.length === 3);
    assert.equal(parsePlanConfig(JSON.stringify({ title: "W", days: [] }), catalogue()).ok, false);
  });
  it("sanitiseState keeps clean practice days and drops the rest", () => {
    assert.deepEqual(sanitiseState({ practiceDays: [5, 1, 1] }).practiceDays, [1, 5]);
    assert.equal("practiceDays" in sanitiseState({ practiceDays: [0, 1, 2, 3, 4, 5, 6] }), false);
  });
});
