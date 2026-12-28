import { parseChordQuery } from "@/lib/chordKit/chordSearch";
import { keySlug, parseKeySlug } from "@/features/theory/keySlug";
import { MAJOR, TONICS, noteInKey } from "@/features/theory/theory";
import { pcName } from "@/lib/practice/noteGame";
import { barChords } from "@/features/exercises/basics/song-chart/chart";
import type { PlanTool } from "./tools";

/**
 * Moving a tool to another key, for a step-choice whose options set a `key` (stepChoice.ts): every tool in the step moves
 * by the same number of semitones (picked key − option 1's key). Degrees (`enable`, `notes`, `{{3}}`) are relative to the key,
 * so they stay; keys, chord names and pitch classes move.
 */

const pc = (n: number) => ((n % 12) + 12) % 12;
const ascii = (n: string) => n.replace("♭", "b").replace("♯", "#");
/** A root as chord names write it ("Bb", "F#"), from the app's key spelling. */
const rootName = (p: number) => ascii(TONICS[pc(p)].name);

/** A note as chord names write it ("C#"), in the major key on `key` when there is one (`noteInKey`), else in the app's key spelling. */
const nameIn = (p: number, key: number | undefined): string => (key === undefined ? rootName(p) : ascii(noteInKey(p, key)));

/**
 * A chord name moved by `by` semitones, its suffix and slash bass kept ("Dm7" +3 → "Fm7", "G/B" +2 → "A/C#"); unreadable:
 * as it was. With `key` (the major key it lands in) its notes are spelled in that key ("Am7" +4 in B → "C#m7").
 */
export function transposeChord(name: string, by: number, key?: number): string {
  const q = parseChordQuery(name);
  const m = /^\s*([A-Ga-g])([#b♯♭]?)(.*?)(?:\/([A-Ga-g][#b♯♭]?))?\s*$/.exec(name);
  if (!q || !m) return name;
  const root = nameIn(q.rootPc + by, key);
  const bass = m[4] ? parseKeySlug(m[4]) : null;
  if (bass === null) return root + m[3];
  // no key: the bass spelled the way the root leans, sharps under A, flats under B♭ or F
  const b = key === undefined || MAJOR.every((st) => pc(key + st) !== pc(bass + by)) ? ascii(pcName(bass + by, root.includes("b") || root === "F")) : nameIn(bass + by, key);
  return `${root}${m[3]}/${b}`;
}

/**
 * Written frets ("x x x 2 1 0 | x x x 2 1 0") moved up by `by`, or an octave under that when they would run past fret 15,
 * as a play-along's grips do. A string that was open is pressed after a move, so written fingers with a 0 are left out
 * (the chord box then looks for its own).
 */
export function moveFrets(frets: string, by: number): string {
  const [f, fingers] = frets.split("|").map((p) => p.trim());
  const at = f.split(/\s+/).map((t) => (/^\d+$/.test(t) ? Number(t) : null));
  const played = at.filter((n): n is number => n !== null);
  const shift = Math.max(...played) + by > 15 && Math.min(...played) + by - 12 > 0 ? by - 12 : by;
  const moved = at.map((n) => (n === null ? "x" : n + shift)).join(" ");
  return fingers && !fingers.split(/\s+/).includes("0") ? `${moved} | ${fingers}` : moved;
}

/** A guitar-play-along shape moved: every `key` slug, `chord` name and `chords` list, at any depth (two-scales' `a` and `b`). */
function transposeShape(v: unknown, by: number, inKey?: number): unknown {
  if (Array.isArray(v)) return v.map((x) => transposeShape(x, by, inKey));
  if (!v || typeof v !== "object") return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    const key = k === "key" ? parseKeySlug(String(x)) : null;
    if (key !== null) out[k] = keySlug(pc(key + by));
    else if (k === "chord" && typeof x === "string") out[k] = transposeChord(x, by, inKey);
    else if (k === "chords" && Array.isArray(x)) out[k] = x.map((c) => (typeof c === "string" ? transposeChord(c, by, inKey) : transposeShape(c, by, inKey)));
    // a grip's fret moves with its notes, an octave down when it would run past fret 15
    else if (k === "fret" && typeof x === "number") out[k] = x + by > 15 ? x + by - 12 : x + by;
    else out[k] = transposeShape(x, by, inKey);
  }
  return out;
}

/**
 * The key a tool is written in, as a pitch class: its own `key`, or a guitar-play-along's shape key (`key`, or the
 * first scale's for two-scales). Null when it has none: a tool with only chord names moves by a distance, not from a key.
 */
export function writtenKeyOf(tool: PlanTool): number | null {
  if ("key" in tool && typeof tool.key === "number") return tool.key;
  if (tool.type !== "guitar-play-along") return null;
  const shape = tool.shape as { key?: unknown; a?: { key?: unknown } };
  const slug = typeof shape.key === "string" ? shape.key : typeof shape.a?.key === "string" ? shape.a.key : null;
  return slug === null ? null : parseKeySlug(slug);
}

/** Whether a tool has a key to move: the ones that don't (a note finder, an ear game, a run over the voice, a rhythm to clap, a note to read from the staff) stay as they are. */
export function canTranspose(tool: PlanTool): boolean {
  return !["note-finder", "interval-ears", "run-singer", "string-singer", "breathwork", "voice-hill", "lip-roll", "vowel-guide", "finger-pattern", "picking-drill", "legato-trill", "clap-along", "staff-reading", "video"].includes(tool.type);
}

/** A tool moved up by `by` semitones (0: the same tool); `key`, the major key it lands in, spells its chord names. */
export function transposeTool(tool: PlanTool, by: number, key?: number): PlanTool {
  const d = pc(by);
  if (!d) return tool;
  switch (tool.type) {
    case "scale-neck":
    case "position-neck":
      return { ...tool, key: pc(tool.key + d), ...(tool.add ? { add: tool.add.map((a) => pc(a + d)) } : {}) };
    case "staff":
    case "relative-modes":
    case "mode-intervals":
    case "key-chords":
    case "triads":
    case "progressions":
    case "circle-of-fifths":
    case "piano-keys":
    case "improvisation":
    case "tunings":
    case "chord-circle":
    case "caged-neck":
    case "double-stops-neck":
    case "backing-band":
    case "backing-track":
    case "melody-singer":
      return { ...tool, key: pc(tool.key + d) };
    case "interval-singer":
      return { ...tool, key: pc(tool.key + d), ...(tool.keys ? { keys: tool.keys.map((k) => pc(k + d)) } : {}) };
    case "chord-shapes":
      return { ...tool, chords: tool.chords.map((c) => transposeChord(c, d, key)), ...(tool.frets ? { frets: tool.frets.map((f) => (f ? moveFrets(f, d) : f)) } : {}) };
    case "strum-along":
      return { ...tool, chords: tool.chords.map((c) => transposeChord(c, d, key)) };
    case "song-chart":
      // the key and every chord of every bar; the section names and the form stay
      return { ...tool, key: pc(tool.key + d), sections: tool.sections.map((s) => ({ ...s, bars: s.bars.map((bar) => barChords(bar).map((c) => transposeChord(c, d, key)).join(" ")) })) };
    case "arpeggio-neck":
      return { ...tool, chord: transposeChord(tool.chord, d, key) };
    case "guitar-play-along":
      return { ...tool, shape: transposeShape(tool.shape, d, key) as typeof tool.shape };
    default:
      return tool;
  }
}


