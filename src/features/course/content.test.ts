import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { THEORY_SECTIONS } from "../theory/sections";
import { lessonShape } from "./visuals";
import { tabFor } from "@/lib/chordKit/tab";
import { ALL_SECTIONS, findSection } from "./course";
import { pcAt, type CourseSection } from "./model";
import { STRUMS } from "./strum";
import { parseTool } from "@/features/plan/model/tools";
import { ARTICLES } from "@/features/articles";
import { ARTICLE_VOICE_VERSION, type ArticleBlock } from "@/features/articles/model";
import { DOC_VERSIONS } from "@/features/library/seed/versions";

/** Stages whose content is written; each content task adds its stages here. Sections with no blocks yet are planned. */
const DONE = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"];

const sec = (stage: string, section: string) => {
  const r = findSection(stage, section);
  assert.ok(r, `${stage}/${section}`);
  return r.section;
};
const visuals = (s: CourseSection) => s.blocks.flatMap((b) => (b.kind === "visual" ? [b.visual] : []));
const necks = (s: CourseSection) => visuals(s).flatMap((v) => (v.kind === "neck" ? [v] : []));
const chordNames = (s: CourseSection) => visuals(s).flatMap((v) => (v.kind === "chords" ? v.chords.map((c) => c.name) : []));
const pcs = (s: CourseSection) => necks(s).flatMap((n) => n.dots.map((d) => pcAt(d.string, d.fret)));
const linkOk = (href: string) => {
  const path = href.split(/[?#]/)[0];
  const m = /^\/course\/([^/]+)\/([^/]+)$/.exec(path);
  if (m) return !!findSection(m[1], m[2]);
  return THEORY_SECTIONS.some((s) => { const p = s.href.split(/[?#]/)[0]; return path === p || path.startsWith(`${p}/`); });
};

describe("course content: every stage", () => {
  it("neck dots and path points sit on the drawn frets; paths have at least two points", () => {
    ALL_SECTIONS.forEach(({ stage, section }) => necks(section).forEach((n) => {
      [...n.dots, ...(n.paths ?? []).flatMap((p) => p.points)].forEach((d) =>
        assert.ok(d.string >= 0 && d.string < 6 && d.fret >= n.from && d.fret <= n.to, `${stage.slug}/${section.slug} ${d.string}:${d.fret}`));
      (n.paths ?? []).forEach((p) => assert.ok(p.points.length >= 2, `${stage.slug}/${section.slug}`));
    }));
  });
  it("every chord box has a shape, of the asked-for kind", () => {
    ALL_SECTIONS.forEach(({ section }) => visuals(section).forEach((v) => {
      if (v.kind !== "chords") return;
      v.chords.forEach((c) => {
        const shape = lessonShape(c.name, c.prefer, c.voicing, c.rootString);
        assert.ok(shape, c.name);
        if (c.prefer && !c.voicing) assert.ok(shape.shape.tags.includes(c.prefer), `${c.name} ${c.prefer}`);
        if (c.voicing) assert.equal(shape.shape.v, c.voicing, c.name);
      });
    }));
  });
  it("strum blocks name real patterns, melodies fit the guitar", () => {
    ALL_SECTIONS.forEach(({ section }) => section.blocks.forEach((b) => {
      if (b.kind === "strum") assert.ok(b.pattern in STRUMS);
      if (b.kind === "melody") assert.doesNotThrow(() => tabFor(b.melody.notes, b.melody.position), b.melody.title);
    }));
  });
  it("links go to real pages", () => {
    ALL_SECTIONS.forEach(({ section }) => section.blocks.forEach((b) => {
      if (b.kind === "links") [...b.explore, ...b.practise].forEach((l) => assert.ok(linkOk(l.href), l.href));
    }));
  });
  it("written sections have text and something to look at or do", () => {
    ALL_SECTIONS.filter((r) => DONE.includes(r.stage.slug) && r.section.blocks.length).forEach(({ stage, section }) => {
      assert.ok(section.blocks.some((b) => b.kind === "text"), `${stage.slug}/${section.slug} text`);
      assert.ok(section.blocks.some((b) => b.kind !== "text" && b.kind !== "links"), `${stage.slug}/${section.slug} non-text`);
    });
  });
});

/** Every tool of an article-style section's block. */
const toolsOf = (b: ArticleBlock): Record<string, unknown>[] =>
  b.type === "exercise" ? [...(b.tool ? [b.tool] : []), ...(b.beside ? [b.beside] : []), ...(b.parts ?? []).flatMap((p) => (p.tool ? [p.tool] : []))] : b.type === "row" ? b.tools : [];
/** Every line of text in an article-style section's block. */
const textsOf = (b: ArticleBlock): string[] =>
  b.type === "p" || b.type === "care" || b.type === "notice" || b.type === "guide" || b.type === "h2" ? [b.text] : b.type === "list" ? b.items
  : b.type === "exercise" ? [b.title, ...b.lines, ...(b.between ?? []), ...(b.after ?? []), ...(b.parts ?? []).flatMap((p) => [p.title, ...p.lines])] : [];
const articleSections = () => ALL_SECTIONS.flatMap((r) => (r.section.article ? [{ ...r, article: r.section.article }] : []));

describe("course content: sections written as /learn articles", () => {
  it("say when they were written, to the minute, and have no course blocks beside the article", () => {
    articleSections().forEach(({ stage, section, article }) => {
      assert.match(article.updated, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, `${stage.slug}/${section.slug}`);
      assert.equal(section.blocks.length, 0, `${stage.slug}/${section.slug}`);
    });
  });
  it("record the versions they were written to, none newer than the documents", () => {
    articleSections().forEach(({ stage, section, article: { versions: v } }) => {
      assert.ok(v.agents <= DOC_VERSIONS.agents && v.teaching <= DOC_VERSIONS.teaching && v.voice <= ARTICLE_VOICE_VERSION, `${stage.slug}/${section.slug}`);
    });
  });
  it("have text and at least one exercise, every tool accepted by the plan's parser", () => {
    articleSections().forEach(({ stage, section, article }) => {
      assert.ok(article.blocks.some((b) => b.type === "p"), `${stage.slug}/${section.slug} text`);
      assert.ok(article.blocks.some((b) => b.type === "exercise"), `${stage.slug}/${section.slug} exercise`);
      article.blocks.forEach((b) => toolsOf(b).forEach((t) => assert.ok(parseTool(t), `${stage.slug}/${section.slug}: ${JSON.stringify(t)}`)));
    });
  });
  it("link only pages that exist, and write practice, not practise", () => {
    const guides = new Set(ARTICLES.map((a) => a.slug));
    articleSections().forEach(({ stage, section, article }) => article.blocks.forEach((b) => {
      const texts = textsOf(b);
      if (b.type === "guide") assert.ok(guides.has(b.slug), b.slug);
      texts.forEach((t) => {
        assert.doesNotMatch(t, /practis/i, `${stage.slug}/${section.slug}: ${t}`);
        for (const [, href] of t.matchAll(/\]\((.+?)\)/g)) {
          if (href.startsWith("/learn/")) assert.ok(guides.has(href.slice(7)), href);
          else if (href.startsWith("/course/") || href.startsWith("/theory/")) assert.ok(linkOk(href), href);
        }
      });
    }));
  });
});

describe("course content: stage 0", () => {
  it("the 16th section uses the 16th pattern", () => {
    assert.ok(sec("2", "sixteenths").blocks.some((b) => b.kind === "strum" && b.pattern === "sixteenths"));
  });
  it("downstrums go quarter then eighth; island strum is over G C D", () => {
    const d = sec("2", "all-downstrums").blocks.flatMap((b) => (b.kind === "strum" ? [b.pattern] : []));
    assert.deepEqual(d, ["downs-quarter", "downs-eighth"]);
    const i = sec("2", "island-strum").blocks.find((b) => b.kind === "strum");
    assert.ok(i?.kind === "strum" && i.pattern === "island");
    assert.deepEqual(i.chords, ["G", "C", "D"]);
  });
  it("first songs use only the stage 0 chords", () => {
    const allowed = new Set(["Em", "Am", "C", "D", "G", "B7"]);
    const songs = sec("2", "first-songs").blocks.flatMap((b) => (b.kind === "songs" ? b.songs : []));
    assert.ok(songs.length >= 3);
    songs.forEach((s) => s.chords.forEach((c) => assert.ok(allowed.has(c), `${s.title}: ${c}`)));
  });
  it("open chord sections show their chords", () => {
    assert.deepEqual(chordNames(sec("2", "em-and-am")), ["Em", "Am"]);
    assert.deepEqual(chordNames(sec("2", "c-d-g")), ["C", "D", "G"]);
  });
  it("do-re-mi is one octave of G major on a neck with notes to tap, Do up to Do", () => {
    const tools = sec("3", "do-re-mi").article!.blocks.flatMap(toolsOf) as { type: string; scale?: string; key?: string; islands?: { notes: string[]; count?: number } }[];
    assert.ok(tools.length >= 2);
    tools.forEach((t) => {
      assert.deepEqual([t.type, t.scale, t.key], ["scale-neck", "major-ionian", "g"]);
      assert.deepEqual(t.islands, { notes: ["1", "2", "3", "4", "5", "6", "7", "8"], count: 1 });
    });
  });
  it("piano and guitar shows a piano", () => {
    assert.ok(visuals(sec("3", "piano-and-guitar")).some((v) => v.kind === "piano"));
  });
});

/** The fields the stage 5 checks read off an article's tools. */
type Tool = { type: string; chord?: string; scale?: string; key?: string; placement?: { by: string; string?: number }; chords?: string[]; frets?: (string | null)[]; shape?: { chords: { chord: string }[] } };
const articleTools = (stage: string, section: string) => sec(stage, section).article!.blocks.flatMap(toolsOf) as Tool[];
const stage5Tools = (section: string) => articleTools("5", section);

describe("course content: stage 1", () => {
  it("1 → 4 → 5 → 1 strums G C D G, then the same path in E minor with B7 for Bm", () => {
    const tools = sec("5", "one-four-five").article!.blocks.flatMap(toolsOf);
    const strums = tools.filter((t) => t.type === "strum-along").map((t) => t.chords);
    assert.deepEqual(strums, [["G", "C", "D", "G"], ["Em", "Am", "B7", "Em"]]);
    assert.ok(tools.some((t) => t.type === "circle-of-fifths" && t.key === "g"));
  });
  it("arpeggios: Em, Am and G next to the open strings, then picked in time inside the chord shapes", () => {
    const tools = stage5Tools("arpeggios");
    assert.deepEqual(tools.filter((t) => t.type === "arpeggio-neck").map((t) => [t.chord, t.placement?.by]), [["Em", "open"], ["Am", "open"], ["G", "open"]]);
    assert.deepEqual(tools.find((t) => t.type === "guitar-play-along")!.shape!.chords.map((c) => c.chord), ["Em", "Am", "G", "Em"]);
  });
  it("move it: the whole G minor scale, and Gm as the Em shape three frets up", () => {
    const tools = stage5Tools("move-it");
    assert.ok(tools.some((t) => t.type === "scale-neck" && t.scale === "natural-minor-aeolian" && t.key === "g"));
    const shapes = tools.find((t) => t.type === "chord-shapes")!;
    assert.deepEqual(shapes.chords, ["Em", "Gm"]);
    assert.match(shapes.frets![1]!, /^3 5 5 3 3 3 \|/);
  });
  it("E minor pentatonic is drawn in E next to the open strings", () => {
    const tools = stage5Tools("pentatonic");
    assert.ok(tools.some((t) => t.type === "scale-neck" && t.scale === "minor-pentatonic" && t.key === "e" && t.placement?.by === "open"));
  });
  it("position 1 chords are the open chords of the key plus B7", () => {
    const tools = stage5Tools("chords");
    assert.deepEqual(tools.find((t) => t.type === "chord-shapes")!.chords, ["Em", "Am", "C", "D", "G", "B7"]);
  });
});

describe("course content: stage 2", () => {
  // each chord box with its frets as written, low E first
  const boxes = (tools: Tool[]) => tools.filter((t) => t.type === "chord-shapes").flatMap((t) => t.chords!.map((name, i) => ({ name, frets: (t.frets?.[i] ?? "").split("|")[0].trim().split(/\s+/) })));
  it("drop 3 chords keep the low E root and skip the A string, starting with the open Em7; the A-string cousins are four strings in a row (drop 2)", () => {
    const all = boxes(articleTools("6", "drop-3"));
    const six = all.filter((b) => b.frets[0] !== "x"), five = all.filter((b) => b.frets[0] === "x");
    assert.equal(six[0].name, "Em7");
    assert.ok(six.length >= 4);
    six.forEach((b) => assert.deepEqual([b.frets[1], b.frets[5]], ["x", "x"], `${b.name} skips the A string`));
    assert.ok(five.length >= 2);
    five.forEach((b) => assert.ok(b.frets.slice(1, 5).every((f) => f !== "x") && b.frets[5] === "x", `${b.name} is a drop 2`));
  });
  it("lesson text tells the truth about fingerings", () => {
    const article = (st: string, x: string) => sec(st, x).article!.blocks.flatMap(textsOf).join(" ");
    const blocks = (st: string, x: string) => sec(st, x).blocks.flatMap((b) => (b.kind === "text" ? b.paras : [])).join(" ");
    assert.ok(!/partial barre|flat across/.test(article("6", "easier-bm")), "small Bm needs no barre");
    assert.ok(!/top three strings/.test(blocks("4", "melodies")), "both tunes sit on the top two strings");
    assert.ok(!/Am7 (is|are) (a )?drop 3/.test(article("6", "drop-3")), "open Am7 is a drop 2 shape");
  });
  it("the Bm barre is the A shape at the 2nd fret", () => {
    assert.equal(lessonShape("Bm", "barre")!.fret, 2);
    assert.ok(boxes(articleTools("6", "bm-barre")).some((b) => b.name === "Bm" && b.frets.join(" ") === "x 2 4 4 3 2"));
  });
  it("position 2 arpeggios: G from the low E string, Bm from the A string, then picked in time with Em", () => {
    const tools = articleTools("6", "arpeggios");
    assert.deepEqual(tools.filter((t) => t.type === "arpeggio-neck").map((t) => [t.chord, t.placement?.string]), [["G", 6], ["Bm", 5]]);
    assert.deepEqual(tools.find((t) => t.type === "guitar-play-along")!.shape!.chords.map((c) => c.chord), ["Em", "Bm", "G", "Bm"]);
  });
});

describe("course content: stage 3", () => {
  it("every chord box in stage 3 is in position 1", () => {
    ALL_SECTIONS.filter((r) => r.stage.slug === "7").forEach(({ section }) => visuals(section).forEach((v) => {
      if (v.kind === "chords") v.chords.forEach((c) => assert.ok(lessonShape(c.name, c.prefer, c.voicing)!.fret <= 3, c.name));
    }));
  });
  it("every neck in stage 3 stays in position 1", () => {
    ALL_SECTIONS.filter((r) => r.stage.slug === "7").forEach(({ section }) => necks(section).forEach((n) => n.dots.forEach((d) => assert.ok(d.fret <= 3, section.slug))));
  });
  it("6 chords show G6, C6, Em6 and D6, each dot a note of its chord", () => {
    const six: Record<string, number[]> = { G6: [7, 11, 2, 4], C6: [0, 4, 7, 9], Em6: [4, 7, 11, 1], D6: [2, 6, 9, 11] };
    const ns = necks(sec("7", "six-chords"));
    assert.equal(ns.length, 4);
    Object.values(six).forEach((tones, i) => ns[i].dots.forEach((d) => assert.ok(tones.includes(pcAt(d.string, d.fret)))));
  });
  it("colour paths keep the G C D G root path", () => {
    const roots = necks(sec("7", "colour-paths")).flatMap((n) => n.paths ?? []).map((p) => p.points.map((x) => [x.string, x.fret]));
    assert.ok(roots.some((p) => JSON.stringify(p) === JSON.stringify([[0, 3], [1, 3], [2, 0], [3, 0]])));
  });
});

describe("course content: stages 4–6", () => {
  it("one arpeggio through five shapes is all G, B and D, with five paths", () => {
    const s = sec("8", "one-arpeggio");
    pcs(s).forEach((pc) => assert.ok([7, 11, 2].includes(pc), String(pc)));
    assert.equal(necks(s)[0].paths!.length, 5);
    necks(s)[0].paths!.flatMap((p) => p.points).forEach((pt) => assert.ok([7, 11, 2].includes(pcAt(pt.string, pt.fret))));
  });
  it("the D, C and A shape necks hold only G major", () => {
    const g = new Set([7, 9, 11, 0, 2, 4, 6]);
    const ns = necks(sec("8", "d-c-a-shapes"));
    assert.equal(ns.length, 3);
    ns.forEach((n) => n.dots.forEach((d) => assert.ok(g.has(pcAt(d.string, d.fret)))));
  });
  it("E harmonic minor in position 1 includes its raised 7th, D♯", () => {
    const hm = new Set([4, 6, 7, 9, 11, 0, 3]);
    const p = pcs(sec("9", "harmonic-minor"));
    p.forEach((pc) => assert.ok(hm.has(pc), String(pc)));
    assert.ok(p.includes(3));
  });
  it("modes compare Aeolian, Dorian and Phrygian on wheels", () => {
    const w = visuals(sec("9", "modes")).find((v) => v.kind === "wheels");
    assert.ok(w && w.kind === "wheels");
    ["Aeolian", "Dorian", "Phrygian"].forEach((m) => assert.ok(w.wheels.some((x) => x.name === m), m));
  });
  it("the circle map shows the circle", () => {
    assert.ok(visuals(sec("10", "circle-map")).some((v) => v.kind === "circle"));
  });
});
