import { parseChordQuery } from "@/lib/chordKit/chordSearch";
import { CAGED_LETTERS, type CagedLetter } from "@/lib/chordKit/caged";
import { arpTypeOf } from "@/lib/chordKit/arpeggios";
import { degreeOfNumeral, stringGroupOf } from "@/lib/chordKit/scaleChords";
import { parseKeySlug } from "@/features/theory/keySlug";
import { findPentatonic } from "@/features/theory/pentatonics";
import { findModePage } from "@/features/theory/scales";
import { VOICES, type Voice } from "@/features/theory/singing";
import { pickChoices, pickTune, type MelodyPick } from "@/features/theory/melodyPick";
import { BOOK, RUNS, RUN_STAGES, STAGES, type BookTune, type Stage } from "@/features/theory/singingMelodies";
import { isRunId, isTuneId } from "@/features/exercises/basics/choices";
import { INTERVAL_DIRS, type IntervalDir } from "@/features/exercises/basics/interval-singer/asks";
import { STRING_DRILLS, type StringDrill } from "@/features/exercises/basics/string-singer/strings";
import { BREATH_DRILLS, LIMITS as BREATH_LIMITS, type BreathDrill } from "@/features/exercises/basics/breathwork/breaths";
import { HILL_SOUNDS, HILL_WHERE, LIMITS as HILL_LIMITS, type HillSound, type HillWhere } from "@/features/exercises/basics/voice-hill/hill";
import { LIP_ROLL_PLAYS, LIP_ROLL_SHAPES, LIP_ROLL_SPEEDS, LIMITS as LIP_ROLL_LIMITS, type LipRollPlay, type LipRollShape, type LipRollSpeed } from "@/features/exercises/basics/lip-roll/glide";
import { earKindOf, isQuality } from "@/lib/practice/earGame";
import { CHORD_CHANGE_LEVELS, CLAP_ALONG_LEVELS, DOUBLE_STOPS_NECK_LEVELS, FARINELLI_LEVELS, FINGER_PATTERN_LEVELS, INTERVAL_EARS_LEVELS, INTERVAL_SINGER_LEVELS, LEGATO_TRILL_LEVELS, NOTE_FINDER_LEVELS, PICKING_DRILL_LEVELS, STAFF_READING_LEVELS, STRING_SINGER_LEVELS, TOOL_LEVELS, VOWEL_GUIDE_LEVELS, isToolLevel, type ToolLevel } from "@/features/exercises/basics/levels";
import { strumPattern } from "@/features/exercises/basics/strum-along/blocks";
import { MAX_BARS as CLAP_MAX_BARS, MAX_BPM as CLAP_MAX_BPM, MIN_BPM as CLAP_MIN_BPM, PATTERNS as CLAP_PATTERNS, isPatternId } from "@/features/rhythm/patterns";
import { LIMITS as SONG_LIMITS, barChords, chordNumeral, type ChartSection } from "@/features/exercises/basics/song-chart/chart";
import { DYAD_DEFAULT_STRINGS, DYAD_NAMES, LIMITS as DYAD_LIMITS, dyadStrings, isDyadName, type DyadName } from "@/features/exercises/basics/double-stops-neck/walk";
import { READING_CLEFS, READING_SETS, isReadingClef, isReadingSet, type ReadingClef, type ReadingSet } from "@/features/exercises/basics/staff-reading/reading";
import { LIMITS as VOWEL_LIMITS, VOWELS, VOWEL_CLIMBS, isVowel, isVowelClimb, type Vowel, type VowelClimb } from "@/features/exercises/basics/vowel-guide/vowels";
import { COMPONENT_DOCS, shortDoc, type ComponentDoc } from "@/features/exercises/docs";
import type { PlayAlongShape } from "@/features/exercises/play-along/play-along.props";
import { expandShape } from "@/features/exercises/shapes";
import { intervalLine } from "@/features/exercises/shapes/interval";
import { riffLine } from "@/features/exercises/shapes/riff";
import { MAX_BPM as BACKING_MAX_BPM, MIN_BPM as BACKING_MIN_BPM, MAX_NUMERALS, PARTS, PROGRESSIONS, STYLES, TONICS, cleanNumerals, findStyle, numeralOfChord, type Part as BackingPart } from "@/features/backing/model";
import { degreeSemis } from "@/features/exercises/timeline/degrees";
import { isSingingLabels, type SingingLabels } from "@/features/theory/labels";
import type { Degree, Voicing } from "@/features/exercises/timeline/types";
import { layersOf, othersOf, type Others } from "@/features/exercises/cues/visibility";
import { parsePlacement, type Placement } from "@/features/exercises/cues/placement";
import { shapeFromFrets } from "@/features/exercises/cues/voicing";
import { lengthLabel, libraryVideo, publishedVideos } from "@/features/videos/library";
import { sanitiseVideoRef, type VideoRef } from "@/features/videos/ref";
import type { CatalogueEntry } from "./catalogue";
import type { Area } from "./concepts";
import type { Level } from "./types";
import { notePc } from "./noteText";
import { canTranspose } from "./transpose";

/**
 * The one file that says what an exercise is made of. Think of it as an MCP server for the plan: every block and every
 * tool has a name, a description and an input schema. The tools are the learning components of src/features/exercises:
 * their description and props come from `COMPONENT_DOCS` (the components' JSDoc), `TOOLS` only parses. To add a tool:
 * the component with its `@component` doc, its entry in `TOOLS`, a view in ui/Tool.tsx, a test.
 *
 * An exercise is a linear list of sections, shown in order:
 *   heading  a small title            text  a paragraph       list  numbered steps
 *   tool     one of `TOOLS`, set up
 * Links to attunr pages are not sections: they sit in the exercise's two slots, `learnBefore` and `exploreMore` (migrate.ts).
 */

/* ---------------------------------------------------------------- the tools */

export type BandPart = "click" | "drone" | "drums" | "bass";
export const BAND_PARTS: BandPart[] = ["click", "drone", "drums", "bass"];
/** How a band part sits in its tool: "on" starts playing and can be switched off, "off" starts silent and can be switched on, "always" plays and cannot be switched off. A part left out is not offered. */
export type PartMode = "on" | "off" | "always";
export const PART_MODES: PartMode[] = ["on", "off", "always"];
export type BandParts = Partial<Record<BandPart, PartMode>>;
export type BackingParts = Partial<Record<BackingPart, PartMode>>;
/** What a scale-neck can draw: its position boxes and the whole neck. Modes as a band's: "on" shows and can be hidden, "off" starts hidden, "always" can't be hidden. */
export type NeckPart = "positions" | "neck";
export const NECK_PARTS: NeckPart[] = ["positions", "neck"];
export type NeckParts = Partial<Record<NeckPart, PartMode>>;

/** How a choice of options names its chips: "Stage 1" (a ladder, each harder than the last) or "Variant 1" (equals to compare); absent: the chips show the one value they set. */
export type ChoiceLabel = "stage" | "variant";
export const CHOICE_LABELS: ChoiceLabel[] = ["stage", "variant"];
/** The parts a choice can set on the tools under it, and a tool can pin. */
export type PartName = "key" | "scale" | "bpm" | "position" | "level";
/** The parts in the order a chip lists them. */
export const PART_NAMES: PartName[] = ["key", "scale", "bpm", "position", "level"];
/** What one chip (or an open choice) sets on the tools under it: a key (pitch class), a scale slug, a tempo, a position 1-7, a level (an index into `TOOL_LEVELS`). Every option of a choice holds the same parts. */
export interface ChoiceOption { key?: number; scale?: string; bpm?: number; position?: number; level?: number }
/** until choice.ts replaces stepChoice.ts */
export type StepOption = ChoiceOption;
/**
 * A choice, on a block or in a section's header: `options` are 2-4 chips the student picks from (the tools are written in
 * option 1); `open` is one value of each part it holds, any value, drawn as a picker (the note's key bar). A tool under
 * it follows every part it can, unless the part is in its `pinned`.
 */
export type Choice =
  | {
      label?: ChoiceLabel;
      options: ChoiceOption[];
      /** set only when a block is drawn with a player's keys (`withKeys`, model/keys.ts), never parsed or stored: the index where the keys to go back to start */
      back?: number;
    }
  | { open: ChoiceOption };
/** On any tool: the parts that keep the tool's own value under a choice. */
export type Pinned = { pinned?: PartName[] };

type View = "tab" | "notes" | "neck";
type Under = "chords" | "drone" | "none";

/**
 * A tool as stored: `type` names the component (src/features/exercises), the rest are its props, parsed: keys as pitch
 * classes, degrees as semitones above the root (major-relative, not scale-aware) except where the view reads the
 * degree strings itself (`arpeggio-neck` `part`, `guitar-play-along` `enable` and `highlight`). A guitar-play-along keeps its checked shape, never events.
 */
export type PlanTool = PlanToolProps & Pinned;

/** The theory panels as tools: each draws one view of a key (`key` and `scale`, written as on `scale-neck`) and nothing else. */
export const KEY_PANELS = ["relative-modes", "mode-intervals", "key-chords", "triads", "progressions", "circle-of-fifths", "piano-keys", "improvisation", "tunings"] as const;
export type KeyPanelName = (typeof KEY_PANELS)[number];

type PlanToolProps =
  | { type: "scale-neck"; scale: string; key: number; boxes?: number[]; /** the views drawn, with the marks on both (index.tsx `Boxes`); absent: the boxes alone, or `neck` / `positions` */ parts?: NeckParts; /** the scales page's guitar section (the studio's Scale widget): the whole neck above the boxes, no marks */ neck?: boolean; /** false: no boxes (the neck alone) */ positions?: boolean; /** pitch classes from outside the scale */ add?: number[]; placement?: Placement; /** degrees of the key (0-based) found as triads in the positions */ chords?: number[]; /** "321", "432", "543", "654"; absent: "321" */ chordStrings?: string; /** a few groups of these degrees (semitones above the key, low to high: the ones before 0 sit under the root; 12 the root an octave up) framed on the neck, every root ringed; `count` 1-4, absent: 3 */ islands?: Islands } & Marks
  | { type: "position-neck"; scale: string; key: number; /** "3nps": the scale's seven 3-notes-per-string positions, one at a time; absent: its own five */ kind?: "3nps"; positions?: number[]; placement?: Placement; /** strings 1-6, 6 = low E */ cross?: { from: number; to: number; string?: number }; add?: number[]; outside?: "muted" | "hidden"; picker?: boolean } & Marks
  | { type: KeyPanelName; key: number; scale: string }
  /** the chord on `degree` (1-7) of the scale, with its sus and extended chords around it */
  | { type: "chord-circle"; key: number; scale: string; degree: number }
  /** the CAGED shapes of the key's major or minor chord: `shapes` stacked in CAGED order; absent: all five on the whole neck */
  | { type: "caged-neck"; key: number; scale: string; shapes?: CagedLetter[]; /** with `shapes`: which of a shape's four diagrams are drawn, in the order written; absent: all four */ panels?: CagedPanel[]; /** on the whole neck: frame each shape's whole chord, all six strings high ("only": frame each shape's island, the other notes faded); the islands' notes ringed; written by a person, never offered to the AI */ islands?: true | "only" }
  /** the key's 3rds or 6ths on one pair of strings (`strings`: guitar numbers, the lower string first), from fret `from` (absent: 0) to fret `to` (absent: the last fret drawn, 17) */
  | { type: "double-stops-neck"; key: number; scale: string; interval: DyadName; strings: string; level?: ToolLevel; from?: number; to?: number }
  | { type: "chord-shapes"; chords: string[]; voicing?: Voicing; /** per chord, exact frets written by a person ("5 7 7 5 x x"); never offered to the AI */ frets?: (string | null)[] }
  | { type: "staff"; scale: string; key: number; voice: Voice; /** semitones above the key: only these are on the staff */ notes?: number[]; /** also the notes under the lowest Do */ under?: boolean; mic?: boolean; /** its own backing, started with the mic */ drone?: boolean; click?: boolean; bpm?: number; labels?: SingingLabels; /** ring the playing chord's notes, in step with the backing track */ follow?: StaffFollow; /** one note a chord, semitones above the key, in order: rung in step with the backing track */ line?: number[] } & Marks
  | { type: "backing-band"; bpm: number; key: number; /** the parts offered and how; never empty */ parts: BandParts }
  | { type: "note-finder"; level?: ToolLevel; query: string }
  | { type: "interval-ears"; query: string; level?: ToolLevel; /** intervals may span more than an octave */ wide?: boolean }
  | { type: "arpeggio-neck"; chord: string; boxes?: number[]; part?: Degree[]; placement?: Placement; /** the arpeggios page's views instead of the box: the whole neck and/or its positions */ show?: NeckPart[]; /** with `show`: the root strings shown, 2-6 (6 = low E); absent: all */ roots?: number[] } & Marks
  | { type: "melody-singer"; tune: number; key: number; voice?: Voice; /** the tune's tempo, kept only when not 90 */ bpm?: number; chords?: false; metronome?: true }
  | { type: "run-singer"; run: number; voice?: Voice; /** the run's tempo, kept only when not 90 */ bpm?: number; chords?: false; metronome?: true; /** "common": up through the common keys, not a semitone each pass (`RunKeys`) */ keys?: "common" }
  | { type: "string-singer"; drill?: StringDrill; level?: ToolLevel; metronome?: false }
  | { type: "breathwork"; drill?: BreathDrill; level?: ToolLevel; from?: number; to?: number; seconds?: number; rounds?: number }
  | { type: "voice-hill"; where?: HillWhere; sound?: HillSound; seconds?: number; reps?: number; voice?: Voice }
  | { type: "lip-roll"; shape?: LipRollShape; /** not for "hold" */ speed?: LipRollSpeed; play?: LipRollPlay; /** "hold" only */ seconds?: number; plays?: number; voice?: Voice }
  /** the vowel guide (`vowel-guide/vowels.ts`): `climb` is how far its notes climb; `vowels` absent: all five; `seconds` absent: 3 */
  | { type: "vowel-guide"; climb: VowelClimb; level?: ToolLevel; vowels?: Vowel[]; seconds?: number; voice?: Voice }
  | { type: "interval-singer"; level?: ToolLevel; /** the Keys switch and key chips on the tool; absent: left out, the exercise sets the keys */ picker?: true; key: number; /** more keys to pick Do from, the first `key`; absent: only `key` */ keys?: number[]; voice?: Voice; /** semitones from Do, 1-12 */ intervals?: number[]; dir?: IntervalDir; /** Do and then the note sound before the student sings; absent: only Do */ play?: "both"; /** the Plays switch on the tool is left out: `play` holds; absent: the student can switch it */ playSwitch?: false; dot?: false }
  | { type: "guitar-play-along"; shape: PlayAlongShape; bpm: number; repeats?: number; view?: View; enable?: Degree[]; highlight?: Degree[]; others?: "muted" | "hidden"; under?: Under }
  | { type: "strum-along"; chords: string[]; bpm: number; per?: "bar" | "beat"; beats?: number; pattern?: string }
  /** the rhythm game (`@/features/rhythm`): `pattern` is a pattern id there; `bars` absent: 4; `input` absent: Space or a tap */
  | { type: "clap-along"; pattern: string; level?: ToolLevel; bpm: number; bars?: number; input?: "mic" }
  /** the staff-reading game (`staff-reading/reading.ts`): `notes` is the set asked; `mic`: the mic answer starts switched on */
  | { type: "staff-reading"; clef: ReadingClef; notes: ReadingSet; level?: ToolLevel; mic?: true }
  /**
   * a published video of the library (`@/features/videos/library`), by its id; or, in a note, `ref`: a teacher's recording
   * kept in their browser, or a placeholder for a video to make later (the AI plan is not offered videos)
   */
  | { type: "video"; video: string; ref?: undefined }
  | { type: "video"; video?: undefined; ref: Exclude<VideoRef, { source: "library" }> }
  | { type: "backing-track"; /** a backing tracks progression id; absent: `numerals` */ progression?: string; /** the lesson's own chords as numerals in `key` (pasted chords are read into numerals at parse) */ numerals?: string[]; key: number; /** a backing tracks style id; none: the progression's own, ballad for numerals */ style?: string; /** none: the style's tempo */ bpm?: number; /** the parts offered and how; absent: drums, bass and keys all "on" */ parts?: BackingParts }
  /**
   * a song's chart played by the backing band: `sections` each written once, a bar one chord or two with a space between
   * ("C G"), as chord names (they move with the key); `form` the section names in playing order (absent: as written);
   * `style` a backing tracks style id; `repeat` absent: round until stopped; `hide`: the chord names start hidden
   */
  | { type: "song-chart"; key: number; sections: ChartSection[]; form?: string[]; style: string; bpm: number; repeat?: number; parts?: BackingParts; hide?: true }
  /* stubs: a placeholder view until the real components exist; strings are numbered 1-6, 6 = low E */
  | { type: "finger-pattern"; fingers: string; level?: ToolLevel; fret: number; strings?: number[]; show?: "finger" | "pick"; bpm: number }
  | { type: "picking-drill"; strokes: string; level?: ToolLevel; notesPerString: number; strings?: number[]; skip?: boolean; bpm: number }
  | { type: "legato-trill"; fingers: string; level?: ToolLevel; string: number; fret: number; bpm: number };

export type ToolName = PlanTool["type"];

/**
 * Which notes may be played (`enable`, absent: all), which of them stand out (`highlight`), which fade or go: semitones
 * above the key root (the chord root on `arpeggio-neck`); `others` is the state of the notes not enabled. See `noteState`.
 */
export interface Marks { enable?: number[]; highlight?: number[]; mute?: number[]; hide?: number[]; others?: Exclude<Others, "normal"> }

/** What a parse says besides the tool: why it gave none (`why`, set by `no`), and what it changed or defaulted (`notes`, "had no key; used A."). Both are written beside the logic that causes them. */
interface Diag { why?: string; notes: string[]; /** a plan this app saved: its lists are read as they are, nothing is noted */ stored?: boolean }

interface ToolSpec {
  /** the input checked: null when the tool can't be shown, with `d.why` set (`no`). Description and schema are the component's doc (`docOf`). */
  parse(t: Record<string, unknown>, d: Diag): PlanTool | null;
}

/** Null, saying why: `return no(d, "no key")`. */
const no = (d: Diag, why: string): null => {
  d.why = why;
  return null;
};
/** A missing or unreadable value, as a reason: `no key`, `unreadable key "x"`. */
const bad = (what: string, v: unknown): string => (v == null || v === "" ? `no ${what}` : `unreadable ${what} ${JSON.stringify(v)?.slice(0, 40)}`);
/** A value the AI left out or got wrong, replaced by `used`: a note, unless it was just left out and `quiet` (an optional prop with a documented default). */
const defaulted = (d: Diag, what: string, v: unknown, range: string, used: string | number, quiet = false) => {
  if (v == null || v === "") { if (!quiet) d.notes.push(`had no ${what}; used ${used}.`); }
  else d.notes.push(`had ${what} ${JSON.stringify(v)?.slice(0, 40)}${range ? ` (${range})` : ""}; used ${used}.`);
};

const int = (v: unknown, lo: number, hi: number): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
};
/** An integer in lo..hi, else `fallback` with a note (`defaulted`). */
const intOr = (d: Diag, what: string, v: unknown, lo: number, hi: number, fallback: number, quiet = false): number => {
  const n = int(v, lo, hi);
  if (n !== null) return n;
  defaulted(d, what, v, `not a whole number ${lo}-${hi}`, fallback, quiet);
  return fallback;
};
const isScale = (slug: unknown): slug is string => typeof slug === "string" && !!(findPentatonic(slug) || findModePage(slug));
const keyOf = (v: unknown): number | null => (typeof v === "string" || typeof v === "number" ? parseKeySlug(String(v)) : null);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** The chords it can read, at most `max`; the unreadable and the extra are named in `d.notes`. */
const chordList = (v: unknown, max: number, d: Diag) => {
  const all = list(v);
  const ok = all.filter((c): c is string => typeof c === "string" && !!parseChordQuery(c));
  if (ok.length < all.length) d.notes.push(`had chords it couldn't read, left out: ${all.filter((c) => !ok.includes(c as string)).map((c) => JSON.stringify(c)?.slice(0, 20)).join(", ")}.`);
  if (ok.length > max) d.notes.push(`had more than ${max} chords; kept the first ${max}.`);
  return ok.slice(0, max);
};
/** Notes the entries of a list prop that `read` gave null for, named (`"highlight" had entries it could not read (9, "x"); left them out.`); duplicates are no loss, and a stored plan is never noted. */
const lost = (d: Diag, what: string, v: unknown, read: (e: unknown) => unknown): void => {
  const bad = d.stored ? [] : list(v).filter((e) => read(e) === null);
  if (bad.length) d.notes.push(`"${what}" had entries it could not read (${bad.slice(0, 5).map((e) => JSON.stringify(e)?.slice(0, 20)).join(", ")}${bad.length > 5 ? ", …" : ""}); left them out.`);
};
const isChord = (v: unknown): v is string => typeof v === "string" && !!parseChordQuery(v);

export { degreeSemis };
/** Degrees as semitones: the AI's strings ("b3"), or numbers 0-11 kept as they are (stored plans already hold semitones). */
const degreeOf = (d: unknown): number | null => (typeof d === "number" ? int(d, 0, 11) : degreeSemis(d));
const degrees = (v: unknown): number[] => [...new Set(list(v).map(degreeOf).filter((n): n is number => n !== null))].sort((a, b) => a - b);
export type StaffFollow = "guide-tones" | "chord" | "root";
const FOLLOWS: StaffFollow[] = ["guide-tones", "chord", "root"];
/** A staff's `line` (in order, repeats kept, at most 16) or else its `follow`. */
function followOf(t: Record<string, unknown>, d: Diag): { line?: number[]; follow?: StaffFollow } {
  const line = list(t.line).map(degreeOf).filter((n): n is number => n !== null).slice(0, 16);
  lost(d, "line", t.line, degreeOf);
  if (line.length) return { line };
  if (t.follow === undefined) return {};
  if (FOLLOWS.includes(t.follow as StaffFollow)) return { follow: t.follow as StaffFollow };
  lost(d, "follow", [t.follow], () => null);
  return {};
}
/** Degree strings the table knows, as written. */
const degreeStrings = (v: unknown): Degree[] => [...new Set(list(v).filter((d): d is string => typeof d === "string" && degreeSemis(d) !== null))];
const voiceOf = (v: unknown): Voice | undefined => (typeof v === "string" && v in VOICES ? (v as Voice) : undefined);
/**
 * Notes to mark, as semitones above `root`: degree strings first ("b3"), else note names as in `add` ("c-sharp"), read
 * against `root`; numbers 0-11 are kept (stored plans hold semitones; pasted numbers are dropped before this).
 */
const markOf = (root: number | null) => (d: unknown): number | null => {
  if (typeof d === "number") return int(d, 0, 11);
  const semi = degreeSemis(d);
  if (semi !== null) return semi;
  const pc = typeof d === "string" && root !== null ? notePc(d) : null;
  return pc === null ? null : (pc - root! + 12) % 12;
};
const marks = (v: unknown, root: number | null): number[] => [...new Set(list(v).map(markOf(root)).filter((n): n is number => n !== null))].sort((a, b) => a - b);
/** Where the box goes; dropped when `boxes` already says (`{ by: "chords" }` is resolved per exercise, `resolveChordPlacement`). */
const placementOf = (t: Record<string, unknown>, boxes: number[]): { placement?: Placement } => {
  const placement = boxes.length ? null : parsePlacement(t.placement);
  return placement ? { placement } : {};
};
/** Two layers: what may be played and what stands out; an older highlight that muted the rest is the enabled set (`layersOf`). */
const layers = <T>(enable: T[], highlight: T[], others: Others | undefined) => {
  const l = layersOf({ enable, highlight, others });
  const rest = l.enable?.length && others !== "normal" ? others : undefined;
  return { ...opt("enable", l.enable ?? []), ...opt("highlight", l.highlight ?? []), ...(rest ? { others: rest } : {}) };
};
const marksOf = (t: Record<string, unknown>, root: number | null, d: Diag): Marks => {
  for (const k of ["enable", "highlight", "mute", "hide"]) lost(d, k, t[k], markOf(root));
  // `others` is the state of what isn't enabled: kept only with an `enable`, so a stored tool reads back the same
  return { ...layers(marks(t.enable, root), marks(t.highlight, root), othersOf(t.others)), ...opt("mute", marks(t.mute, root)), ...opt("hide", marks(t.hide, root)) };
};
const boxOf = (b: unknown) => int(b, 1, 5);
/** Boxes or positions 1-5, as written; the ones it can't read are noted under `what`. */
const boxesOf = (v: unknown, d: Diag, what = "boxes") => {
  lost(d, what, v, boxOf);
  return [...new Set(list(v).map(boxOf).filter((b): b is number => b !== null))].sort((a, b) => a - b);
};
const opt = <K extends string, V>(k: K, v: V[]): { [P in K]?: V[] } => (v.length ? ({ [k]: v } as { [P in K]: V[] }) : {});
const bool = <K extends string>(k: K, v: unknown): { [P in K]?: boolean } => (typeof v === "boolean" ? ({ [k]: v } as { [P in K]: boolean }) : {});
/** A backing band's parts: a map of part to mode, or a list (each "on", as plans wrote it before modes); none: the click alone. */
export function bandParts(v: unknown, d?: Diag): BandParts {
  const out: BandParts = {};
  if (d) lostParts(d, v, BAND_PARTS);
  if (Array.isArray(v)) for (const p of v) if (BAND_PARTS.includes(p as BandPart)) out[p as BandPart] = "on";
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const p of BAND_PARTS) {
      const m = (v as Record<string, unknown>)[p];
      if (PART_MODES.includes(m as PartMode)) out[p] = m as PartMode;
    }
  return Object.keys(out).length ? out : { click: "on" };
}

/** A scale-neck's parts; null when none is written, or none of them would show anything to start from being offered. */
function neckParts(v: unknown, d: Diag): NeckParts | null {
  if (v == null) return null;
  lostParts(d, v, NECK_PARTS);
  const out: NeckParts = {};
  if (Array.isArray(v)) for (const p of NECK_PARTS) if (v.includes(p)) out[p] = "always";
  if (typeof v === "object" && !Array.isArray(v))
    for (const p of NECK_PARTS) {
      const m = (v as Record<string, unknown>)[p];
      if (PART_MODES.includes(m as PartMode)) out[p] = m as PartMode;
    }
  if (!Object.keys(out).length) return null;
  // nothing to see until a chip is tapped: show the first part offered
  if (NECK_PARTS.every((p) => !out[p] || out[p] === "off")) {
    const first = NECK_PARTS.find((p) => out[p])!;
    out[first] = "on";
    if (!d.stored) d.notes.push(`"parts" had every part "off"; ${first} set to "on".`);
  }
  return out;
}

/** Notes the `parts` entries it can't read: a part it doesn't know, or a mode that isn't on, off or always. */
const lostParts = (d: Diag, v: unknown, known: readonly string[]): void => {
  const bad = Array.isArray(v) ? v.filter((p) => !known.includes(p as string)) : v && typeof v === "object" ? Object.entries(v).filter(([p, m]) => !known.includes(p) || !PART_MODES.includes(m as PartMode)).map(([p, m]) => ({ [p]: m })) : [];
  if (bad.length && !d.stored) d.notes.push(`"parts" had entries it could not read (${bad.slice(0, 5).map((e) => JSON.stringify(e)?.slice(0, 20)).join(", ")}); left them out.`);
};

/**
 * A backing track's parts: a map of part to mode, or, as plans wrote it before modes, `mute` (those "off", the rest "on").
 * Null when every part plays "on", the default, so a plain track stores no `parts`.
 */
export function backingParts(v: unknown, mute?: unknown, d?: Diag): BackingParts | null {
  const out: BackingParts = {};
  if (d) { lostParts(d, v, PARTS); lost(d, "mute", mute, (p) => (PARTS.includes(p as BackingPart) ? p : null)); }
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const p of PARTS) {
      const m = (v as Record<string, unknown>)[p];
      if (PART_MODES.includes(m as PartMode)) out[p] = m as PartMode;
    }
  if (!Object.keys(out).length) for (const p of PARTS) out[p] = list(mute).includes(p) ? "off" : "on";
  return PARTS.every((p) => out[p] === "on") ? null : out;
}

/** The scale and key a neck tool needs; null, saying why. */
const scaleKey = (t: Record<string, unknown>, d: Diag): { scale: string; key: number } | null => {
  const key = keyOf(t.key);
  if (!isScale(t.scale)) return no(d, t.scale == null ? "no scale" : `unknown scale ${JSON.stringify(t.scale)?.slice(0, 40)}`);
  return key === null ? no(d, bad("key", t.key)) : { scale: t.scale, key };
};
/** The notes from outside the scale, at most 4 (more is noted). */
const addOf = (t: Record<string, unknown>, d: Diag): number[] => {
  lost(d, "add", t.add, keyOf);
  const add = [...new Set(list(t.add).map(keyOf).filter((n): n is number => n !== null))];
  if (add.length > 4) d.notes.push(`had ${add.length} add notes; kept the first 4.`);
  return add.slice(0, 4);
};

/** A scale-neck's islands: degrees as written, in order (the ones before the root sit under it), the root added when missing. */
export type Islands = { notes: number[]; count?: number };
/** A diagram of one CAGED shape, as caged-neck's `panels` names them. */
export type CagedPanel = "chord" | "arpeggio" | "pentatonic" | "scale";
const CAGED_PANELS: CagedPanel[] = ["chord", "arpeggio", "pentatonic", "scale"];

/** caged-neck's `panels`: the diagrams to draw for each shape, each once; nothing when it is absent, empty or names all four. */
const cagedPanelsOf = (v: unknown, d: Diag): { panels?: CagedPanel[] } => {
  if (v == null) return {};
  const list = (Array.isArray(v) ? v : [v]) as unknown[];
  const panels = [...new Set(list.filter((x): x is CagedPanel => CAGED_PANELS.includes(x as CagedPanel)))];
  if (panels.length < list.length && !d.stored) d.notes.push("dropped caged-neck panels that are not chord, arpeggio, pentatonic or scale.");
  return panels.length && panels.length < CAGED_PANELS.length ? { panels } : {};
};

const islandsOf = (v: unknown, d: Diag): { islands?: Islands } => {
  if (v == null) return {};
  const o = (v && typeof v === "object" && !Array.isArray(v) ? v : { notes: v }) as Record<string, unknown>;
  // "8" is the root an octave up, for an island of Do and the Do above
  const islandDegree = (x: unknown) => (String(x).trim() === "8" ? 12 : degreeOf(x));
  lost(d, "islands", o.notes, islandDegree);
  const notes = [...new Set(list(o.notes).map(islandDegree).filter((n): n is number => n !== null))];
  if (notes.length < 2) { d.notes.push("dropped islands (it needs the root and at least one more degree)."); return {}; }
  if (!notes.includes(0)) { notes.unshift(0); if (!d.stored) d.notes.push("islands had no \"1\"; put the root first."); }
  const count = o.count == null ? 3 : intOr(d, "islands count", o.count, 1, 4, 3);
  return { islands: { notes, ...(count !== 3 ? { count } : {}) } };
};

const scaleNeck = (t: Record<string, unknown>, d: Diag): PlanTool | null => {
  const sk = scaleKey(t, d);
  if (!sk) return null;
  const { scale, key } = sk;
  const add = addOf(t, d);
  const boxes = boxesOf(t.boxes, d);
  const parts = neckParts(t.parts, d);
  const chords = chordsOf(t, d);
  const chordStrings = typeof t.chordStrings === "string" && stringGroupOf(t.chordStrings) ? t.chordStrings : undefined;
  if (t.chordStrings != null && !chordStrings) d.notes.push(`dropped chordStrings ${JSON.stringify(t.chordStrings)?.slice(0, 20)} (use "321", "432", "543" or "654").`);
  return { type: "scale-neck", scale, key, ...opt("boxes", boxes), ...(parts ? { parts } : { ...(t.neck === true ? { neck: true } : {}), ...(t.positions === false ? { positions: false } : {}) }), ...opt("add", add), ...placementOf(t, boxes), ...marksOf(t, key, d), ...opt("chords", chords), ...(chords.length && chordStrings ? { chordStrings } : {}), ...islandsOf(t.islands, d) };
};

/** A scale-neck's chords: numerals of the key ("iv", "♭VII") as degrees 0-6, each once, in order; ones that aren't numerals are noted. */
const chordsOf = (t: Record<string, unknown>, d: Diag): number[] => {
  // a stored plan holds the degrees themselves
  const read = (v: unknown) => (typeof v === "string" ? degreeOfNumeral(v) : d.stored && typeof v === "number" ? int(v, 0, 6) : null);
  lost(d, "chords", t.chords, read);
  return [...new Set(list(t.chords).map(read).filter((n): n is number => n !== null))];
};

/** Two different positions 1-5 and maybe a string 1-6 to cross on; null when not. */
const crossOf = (v: unknown): { from: number; to: number; string?: number } | null => {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  const from = int(c.from, 1, 5), to = int(c.to, 1, 5), string = int(c.string, 1, 6);
  return from !== null && to !== null && from !== to ? { from, to, ...(string !== null ? { string } : {}) } : null;
};

/** position-neck in 3 notes per string: one position of seven, framed on the whole neck; no crossing, no placement. */
const threeNps = (t: Record<string, unknown>, d: Diag, scale: string, key: number): PlanTool => {
  const asked = list(t.positions);
  if (asked.length > 1) d.notes.push("shows one position at a time in 3nps; kept the first.");
  const at = asked.length ? intOr(d, "positions", asked[0], 1, 7, 1) : 1;
  if (t.cross != null) d.notes.push("dropped cross (3nps shows one position).");
  return { type: "position-neck", scale, key, kind: "3nps", positions: [at], ...opt("add", addOf(t, d)), ...bool("picker", t.picker), ...marksOf(t, key, d) };
};

const positionNeck = (t: Record<string, unknown>, d: Diag): PlanTool | null => {
  const sk = scaleKey(t, d);
  if (!sk) return null;
  const { scale, key } = sk;
  if (t.kind != null && t.kind !== "3nps") d.notes.push(`dropped kind ${JSON.stringify(t.kind)?.slice(0, 20)} (only "3nps").`);
  if (t.kind === "3nps") return threeNps(t, d, scale, key);
  const add = addOf(t, d);
  const cross = crossOf(t.cross);
  const positions = boxesOf(t.positions, d, "positions");
  const outside = t.outside === "muted" || t.outside === "hidden" ? { outside: t.outside as "muted" | "hidden" } : {};
  return {
    type: "position-neck", scale, key, ...opt("positions", positions), ...(cross ? { cross } : placementOf(t, positions)),
    ...opt("add", add), ...outside, ...bool("picker", t.picker), ...marksOf(t, key, d),
  };
};

/** The game's settings, as the query string its view reads; a stored tool keeps its query. */
const query = (t: Record<string, unknown>, keys: string[]): string => {
  if (typeof t.query === "string" && keys.every((k) => t[k] == null)) return t.query;
  const q = new URLSearchParams();
  for (const k of keys) if (t[k] != null) q.set(k, Array.isArray(t[k]) ? (t[k] as unknown[]).join(",") : String(t[k]));
  return q.toString();
};

/** Tools parsed from a `pick` that matched no tune exactly; kept off the tool so it is never stored. */
const INEXACT_PICKS = new WeakSet<object>();
/** Whether a parsed tool's `pick` had to be relaxed to find a tune. */
export const pickWasInexact = (tool: PlanTool): boolean => INEXACT_PICKS.has(tool);

const pickOf = (v: unknown): MelodyPick | null => {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const index = typeof p.index === "number" && Number.isFinite(p.index) ? p.index : undefined;
  return { ...(typeof p.difficulty === "string" ? { difficulty: p.difficulty } : {}), ...(typeof p.stage === "string" ? { stage: p.stage } : {}), ...(index !== undefined ? { index } : {}) };
};

/** A singer tool with the tune given by number, or by a `pick` (resolved here, never stored). A tune needs its key; a run spans the voice, so takes none. */
const singer = (t: Record<string, unknown>, d: Diag, field: "tune" | "run", ok: (n: unknown) => boolean, book: BookTune[]): PlanTool | null => {
  const key = keyOf(t.key);
  if (key === null && field === "tune") return no(d, bad("key", t.key));
  let n = t[field];
  let exact = true;
  const pick = ok(n) ? null : pickOf(t.pick);
  if (pick) {
    const found = pickTune(book, pick);
    if (found) { n = found.n; exact = found.exact; }
  }
  if (!ok(n)) return no(d, pick || t.pick != null ? `no ${field} matched the pick` : n == null ? `no ${field} number or pick` : `unknown ${field} ${JSON.stringify(n)?.slice(0, 20)}`);
  const voice = voiceOf(t.voice);
  // chords are on unless turned off, the metronome off unless turned on, so only the change is kept
  const rest = { ...(voice ? { voice } : {}), ...(t.chords === false ? { chords: false as const } : {}), ...(t.metronome === true ? { metronome: true as const } : {}) };
  // the tempo is kept only when it is not the 90 a tune or a run plays at by itself
  const bpm = t.bpm != null ? intOr(d, "bpm", t.bpm, 40, 120, 90) : 90;
  const tempo = bpm !== 90 ? { bpm } : {};
  const tool: PlanTool = field === "tune" ? { type: "melody-singer", tune: n as number, key: key!, ...tempo, ...rest } : { type: "run-singer", run: n as number, ...tempo, ...rest, ...(t.keys === "common" ? { keys: "common" as const } : {}) };
  if (!exact) INEXACT_PICKS.add(tool);
  return tool;
};

/** 2 to 4 (or exactly `n`) different fingers 1-4, as the AI wrote them: "1324" or 1324. */
const fingersOf = (v: unknown, min: number, max: number): string | null => {
  const f = typeof v === "number" || typeof v === "string" ? String(v) : "";
  return /^[1-4]+$/.test(f) && new Set(f).size === f.length && f.length >= min && f.length <= max ? f : null;
};
/** Strings 1-6, low E first; none left means all. */
const stringsOf = (v: unknown, d: Diag) => {
  const read = (n: unknown) => int(n, 1, 6);
  lost(d, "strings", v, read);
  return opt("strings", [...new Set(list(v).map(read).filter((n): n is number => n !== null))].sort((a, b) => b - a));
};
const stubBpm = (d: Diag, v: unknown) => intOr(d, "bpm", v, 40, 200, 80);

const VIEWS: View[] = ["tab", "notes", "neck"];
const UNDERS: Under[] = ["chords", "drone", "none"];

/** The reason fingers can't be used: what was written and what is allowed. */
const badFingers = (v: unknown, min: number, max: number) => `fingers ${JSON.stringify(v)?.slice(0, 20) ?? "missing"} must be ${min === max ? max : `${min}-${max}`} different fingers from 1 to 4`;
/** The voice, tenor (the prompt's default) when none or an unknown one is written. */
const voiceOrTenor = (d: Diag, v: unknown): Voice => {
  const voice = voiceOf(v);
  if (!voice) defaulted(d, "voice", v, "not a voice", "tenor");
  return voice ?? "tenor";
};

/** A key panel: its scale and key, nothing else. */
const keyPanel = (type: KeyPanelName): ToolSpec => ({ parse: (t, d) => { const sk = scaleKey(t, d); return sk && { type, ...sk }; } });

/** CAGED letters, in CAGED order, each once; unknown ones are noted. */
const shapesOf = (v: unknown, d: Diag): CagedLetter[] => {
  const asked = list(v).map(String);
  const bad = asked.filter((l) => !(CAGED_LETTERS as readonly string[]).includes(l));
  if (bad.length) d.notes.push(`dropped shapes ${JSON.stringify(bad).slice(0, 40)} (use C, A, G, E or D).`);
  return CAGED_LETTERS.filter((l) => asked.includes(l));
};

/** arpeggio-neck's `show` and `roots`: only for a chord the arpeggios page can draw (`arpTypeOf`). */
const arpViews = (t: Record<string, unknown>, chord: string, d: Diag): { show?: NeckPart[]; roots?: number[] } => {
  const show = list(t.show).filter((v): v is NeckPart => NECK_PARTS.includes(v as NeckPart));
  if (!show.length) return {};
  if (!arpTypeOf(chord)) {
    d.notes.push(`dropped show (the arpeggios page has no ${chord} arpeggio); drew the box.`);
    return {};
  }
  const asked = list(t.roots);
  const roots = [...new Set(asked.map((r) => int(r, 2, 6)).filter((r): r is number => r !== null))].sort((a, b) => b - a);
  if (roots.length < asked.length) d.notes.push("dropped roots outside 2-6 (6 is the low E).");
  return { show: NECK_PARTS.filter((p) => show.includes(p)).reverse(), ...opt("roots", roots) };
};

const PARSERS: { [N in ToolName]: ToolSpec } = {
  ...(Object.fromEntries(KEY_PANELS.map((n) => [n, keyPanel(n)])) as { [N in KeyPanelName]: ToolSpec }),
  "chord-circle": {
    parse(t, d) {
      const sk = scaleKey(t, d);
      return sk && { type: "chord-circle", ...sk, degree: intOr(d, "degree", t.degree, 1, 7, 1, true) };
    },
  },
  "caged-neck": {
    parse(t, d) {
      const sk = scaleKey(t, d);
      return sk && { type: "caged-neck", ...sk, ...opt("shapes", shapesOf(t.shapes, d)), ...(t.islands === true || t.islands === "only" ? { islands: t.islands } : {}), ...cagedPanelsOf(t.panels, d) };
    },
  },
  "double-stops-neck": {
    parse(t, d) {
      // the scale is optional: the major scale
      const sk = scaleKey({ ...t, scale: t.scale ?? "major-ionian" }, d);
      if (!sk) return null;
      const interval = t.interval;
      if (!isDyadName(interval)) return no(d, interval == null ? "no interval" : `${bad("interval", interval)}; it is ${DYAD_NAMES.map((n) => `"${n}"`).join(" or ")}`);
      const fits = dyadStrings(interval);
      const strings = typeof t.strings === "string" && fits.includes(t.strings) ? t.strings : DYAD_DEFAULT_STRINGS[interval];
      if (t.strings != null && strings !== t.strings) d.notes.push(`had strings ${JSON.stringify(t.strings)?.slice(0, 20)} (${interval} sit on ${fits.map((x) => `"${x}"`).join(", ")}); used "${strings}".`);
      const { minFret, maxFret, minSpan } = DYAD_LIMITS;
      let from = t.from == null ? minFret : intOr(d, "from", t.from, minFret, maxFret - minSpan, minFret);
      let to = t.to == null ? maxFret : intOr(d, "to", t.to, minFret + minSpan, maxFret, maxFret);
      if (to - from < minSpan) {
        d.notes.push(`had frets ${from} to ${to} (a double stop needs ${minSpan} frets of room); used the whole neck.`);
        from = minFret;
        to = maxFret;
      }
      return { type: "double-stops-neck", ...sk, interval, strings, ...(from !== minFret ? { from } : {}), ...(to !== maxFret ? { to } : {}) };
    },
  },
  "scale-neck": { parse: scaleNeck },
  "position-neck": { parse: positionNeck },
  "chord-shapes": {
    parse(t, d) {
      const chords = chordList(t.chords, 8, d);
      if (!chords.length) return no(d, "no chord it could read");
      const frets = Array.isArray(t.frets) ? chords.map((c, i) => {
        const f = (t.frets as unknown[])[i];
        if (typeof f !== "string" || !f.trim()) return null;
        if (shapeFromFrets(c, f)) return f.trim();
        d.notes.push(`"frets" ${JSON.stringify(f)} don't play ${c}; used its own shape.`);
        return null;
      }) : [];
      return { type: "chord-shapes", chords, ...(t.voicing === "barre" || t.voicing === "open" ? { voicing: t.voicing } : {}), ...(frets.some(Boolean) ? { frets } : {}) };
    },
  },
  staff: {
    parse(t, d) {
      const sk = scaleKey(t, d);
      if (!sk) return null;
      const { scale, key } = sk;
      const notes = degrees(t.notes);
      lost(d, "notes", t.notes, degreeOf);
      const voice = voiceOrTenor(d, t.voice);
      // the click's tempo is optional (default 60): only a wrong one is noted
      const bpm = t.click === true ? intOr(d, "bpm", t.bpm, 30, 240, 60, true) : 0;
      return { type: "staff", scale, key, voice, ...(notes.length > 1 ? { notes } : {}), ...(t.under === true ? { under: true } : {}), ...marksOf(t, key, d), ...bool("mic", t.mic), ...(t.drone === true ? { drone: true } : {}), ...(t.click === true ? { click: true, bpm } : {}), ...(isSingingLabels(t.labels) ? { labels: t.labels } : {}), ...followOf(t, d) };
    },
  },
  "backing-band": {
    parse(t, d) {
      const bpm = intOr(d, "bpm", t.bpm, 30, 240, 80);
      const key = keyOf(t.key);
      if (key === null) defaulted(d, "key", t.key, "not a key", "A");
      return { type: "backing-band", bpm, key: key ?? 9, parts: bandParts(t.parts, d) };
    },
  },
  "note-finder": { parse: (t) => ({ type: "note-finder", query: query(t, ["mode", "strings", "from", "to", "naturals"]) }) },
  "interval-ears": {
    parse(t, d) {
      const wide = t.wide === true || (typeof t.query === "string" && /(^|&)wide=1/.test(t.query));
      if (t.kind != null && t.kind !== "interval" && t.kind !== "chord" && t.kind !== "change" && !d.stored) d.notes.push(`had kind ${JSON.stringify(t.kind)?.slice(0, 20)} (it is "interval", "chord" or "change"); used "interval".`);
      // the chord kinds to ask: only the ones the game has
      const qualities = t.qualities == null ? undefined : list(t.qualities).filter(isQuality);
      lost(d, "qualities", t.qualities, (e) => (isQuality(e) ? e : null));
      const q = query({ ...t, wide: undefined, qualities: qualities?.length ? qualities : undefined }, ["level", "set", "dir", "kind", "qualities"]);
      const full = wide && !/(^|&)wide=1/.test(q) ? (q ? `${q}&wide=1` : "wide=1") : q;
      return { type: "interval-ears", query: full, ...(wide ? { wide } : {}) };
    },
  },
  "arpeggio-neck": {
    parse(t, d) {
      if (!isChord(t.chord)) return no(d, bad("chord", t.chord));
      const boxes = boxesOf(t.boxes, d).slice(0, 2);
      lost(d, "part", t.part, degreeSemis);
      return { type: "arpeggio-neck", chord: t.chord, ...opt("boxes", boxes), ...opt("part", degreeStrings(t.part)), ...placementOf(t, boxes), ...arpViews(t, t.chord, d), ...marksOf(t, parseChordQuery(t.chord)!.rootPc, d) };
    },
  },
  "melody-singer": { parse: (t, d) => singer(t, d, "tune", isTuneId, BOOK) },
  "run-singer": { parse: (t, d) => singer(t, d, "run", isRunId, RUNS) },
  breathwork: {
    parse(t) {
      // "farinelli" is the default, so only another drill is kept; counts for farinelli, seconds and rounds for the rest
      const drill = BREATH_DRILLS.includes(t.drill as BreathDrill) ? (t.drill as BreathDrill) : "farinelli";
      const [fromLo, fromHi] = BREATH_LIMITS.from;
      if (drill === "farinelli") {
        const from = int(t.from, fromLo, fromHi);
        const to = int(t.to, Math.max(from ?? fromLo, BREATH_LIMITS.to[0]), BREATH_LIMITS.to[1]);
        return { type: "breathwork", ...(from !== null ? { from } : {}), ...(to !== null ? { to } : {}) };
      }
      const seconds = int(t.seconds, ...BREATH_LIMITS.seconds);
      const rounds = int(t.rounds, ...BREATH_LIMITS.rounds);
      return { type: "breathwork", drill, ...(seconds !== null ? { seconds } : {}), ...(rounds !== null ? { rounds } : {}) };
    },
  },
  "voice-hill": {
    parse(t) {
      // "low" and "hum" are the defaults, so only another place or sound is kept
      const where = HILL_WHERE.includes(t.where as HillWhere) && t.where !== "low" ? { where: t.where as HillWhere } : {};
      const sound = HILL_SOUNDS.includes(t.sound as HillSound) && t.sound !== "hum" ? { sound: t.sound as HillSound } : {};
      const seconds = int(t.seconds, ...HILL_LIMITS.seconds);
      const reps = int(t.reps, ...HILL_LIMITS.reps);
      const voice = voiceOf(t.voice);
      return { type: "voice-hill", ...where, ...sound, ...(seconds !== null ? { seconds } : {}), ...(reps !== null ? { reps } : {}), ...(voice ? { voice } : {}) };
    },
  },
  "lip-roll": {
    parse(t) {
      // "down", "medium" and "echo" are the defaults; `speed` only for a slide, `seconds` only for "hold"
      const shape = LIP_ROLL_SHAPES.includes(t.shape as LipRollShape) ? (t.shape as LipRollShape) : "down";
      const seconds = shape === "hold" ? int(t.seconds, ...LIP_ROLL_LIMITS.seconds) : null;
      const plays = int(t.plays, ...LIP_ROLL_LIMITS.plays);
      const voice = voiceOf(t.voice);
      const speed = shape !== "hold" && LIP_ROLL_SPEEDS.includes(t.speed as LipRollSpeed) && t.speed !== "medium" ? { speed: t.speed as LipRollSpeed } : {};
      const play = LIP_ROLL_PLAYS.includes(t.play as LipRollPlay) && t.play !== "echo" ? { play: t.play as LipRollPlay } : {};
      return { type: "lip-roll", ...(shape !== "down" ? { shape } : {}), ...speed, ...play, ...(seconds !== null ? { seconds } : {}), ...(plays !== null ? { plays } : {}), ...(voice ? { voice } : {}) };
    },
  },
  "vowel-guide": {
    parse(t, d) {
      // the climb is optional (one easy note): only a wrong one is noted; a vowel it can't read is left out and said
      const climb = isVowelClimb(t.climb) ? t.climb : "one-note";
      if (climb !== t.climb) defaulted(d, "climb", t.climb, `it is ${VOWEL_CLIMBS.map((c) => `"${c}"`).join(", ")}`, "one-note", true);
      lost(d, "vowels", t.vowels, (e) => (isVowel(e) ? e : null));
      const vowels = t.vowels == null ? [] : list(t.vowels).filter(isVowel).filter((v, i, all) => all.indexOf(v) === i);
      const seconds = int(t.seconds, ...VOWEL_LIMITS.seconds);
      const voice = voiceOf(t.voice);
      // all five in their own order is the default, so only another set is kept
      const own = vowels.length && vowels.join() !== VOWELS.join() ? { vowels } : {};
      return { type: "vowel-guide", climb, ...own, ...(seconds !== null ? { seconds } : {}), ...(voice ? { voice } : {}) };
    },
  },
  "string-singer": {
    parse(t) {
      // "strings" is the default, so only another drill is kept
      const drill = STRING_DRILLS.includes(t.drill as StringDrill) && t.drill !== "strings" ? { drill: t.drill as StringDrill } : {};
      // the metronome is on unless turned off
      return { type: "string-singer", ...drill, ...(t.metronome === false ? { metronome: false as const } : {}) };
    },
  },
  "interval-singer": {
    parse(t, d) {
      const voice = voiceOf(t.voice);
      lost(d, "intervals", t.intervals, (v) => int(v, 1, 12));
      lost(d, "keys", t.keys, keyOf);
      const intervals = [...new Set(list(t.intervals).map((v) => int(v, 1, 12)).filter((n): n is number => n !== null))].sort((a, b) => a - b).slice(0, 12);
      const dir = INTERVAL_DIRS.includes(t.dir as IntervalDir) && t.dir !== "up" ? { dir: t.dir as IntervalDir } : {};
      // the dot shows unless turned off
      // "random" (as key or keys) is all twelve; a list of keys keeps its first as the key
      const all = t.key === "random" || t.keys === "random";
      const listed = all ? Array.from({ length: 12 }, (_, k) => k) : list(t.keys).map(keyOf).filter((n): n is number => n !== null);
      // with all twelve, a key written beside them is the first Do
      const key = (t.key === "random" ? null : keyOf(t.key)) ?? (all ? 0 : listed[0]) ?? 0;
      // the key is optional (default C): only a wrong one is noted
      if (!all && keyOf(t.key) === null) defaulted(d, "key", t.key, "not a key", TONICS[key], true);
      const keys = [...new Set([key, ...listed])];
      return { type: "interval-singer", key, ...(keys.length > 1 ? { keys } : {}), ...(voice ? { voice } : {}), ...opt("intervals", intervals), ...dir, ...(t.play === "both" ? { play: "both" as const } : {}), ...(t.playSwitch === false ? { playSwitch: false as const } : {}), ...(t.dot === false ? { dot: false as const } : {}), ...(t.picker === true ? { picker: true as const } : {}) };
    },
  },
  "guitar-play-along": {
    parse(t, d) {
      if (!t.shape || typeof t.shape !== "object") return no(d, "no shape");
      for (const k of ["enable", "highlight"]) lost(d, k, t[k], degreeSemis);
      const shape = { ...(t.shape as Record<string, unknown>) };
      // bpm and repeats belong on the guitar-play-along; inside the shape they are a fallback
      const own = int(t.bpm, 30, 240) ?? int(shape.bpm, 30, 240);
      if (own === null) defaulted(d, "bpm", t.bpm ?? shape.bpm, "not a whole number 30-240", 80);
      const bpm = own ?? 80;
      const repeats = int(t.repeats, 1, 50) ?? int(shape.repeats, 1, 50);
      if (repeats === null && t.repeats != null) d.notes.push(`had repeats ${JSON.stringify(t.repeats)?.slice(0, 20)} (not a whole number 1-50); left it out.`);
      delete shape.bpm;
      delete shape.repeats;
      // an interval shape says what is wrong with it: strings that don't hold the interval, no place for the key note
      const line = shape.shape === "interval" ? intervalLine(shape) : null;
      if (line && "error" in line) return no(d, `its interval shape can't be played: ${line.error}`);
      const written = shape.shape === "riff" ? riffLine(shape) : null;
      if (written && "error" in written) return no(d, `its riff can't be read: ${written.error}`);
      if (!expandShape({ ...shape, bpm, ...(repeats !== null ? { repeats } : {}) })) return no(d, `its shape ${JSON.stringify(shape.shape) ?? "(no shape field)"} does not expand (a field is missing or out of range)`);
      return {
        type: "guitar-play-along", bpm, shape: shape as unknown as PlayAlongShape,
        ...(repeats !== null ? { repeats } : {}),
        ...(VIEWS.includes(t.view as View) ? { view: t.view as View } : {}),
        ...layers(degreeStrings(t.enable), degreeStrings(t.highlight), othersOf(t.others)),
        ...(UNDERS.includes(t.under as Under) ? { under: t.under as Under } : {}),
      };
    },
  },
  "backing-track": {
    parse(t, d) {
      const progression = typeof t.progression === "string" ? t.progression.trim().toLowerCase() : "";
      const curated = PROGRESSIONS.some((p) => p.id === progression);
      const chords = curated ? [] : chordList(t.chords, MAX_NUMERALS, d);
      const key = keyOf(t.key) ?? (chords.length ? parseChordQuery(chords[0])!.rootPc : null);
      if (key === null) return no(d, "no key, and no chord to read it from");
      // the lesson's own chords are kept as numerals in the key, so moving the key moves them
      const numerals = curated ? null : chords.length ? cleanNumerals(chords.map((c) => numeralOfChord(c, TONICS[key]))) : cleanNumerals(t.numerals);
      if (!curated && !numerals) return no(d, progression ? `unknown progression ${JSON.stringify(progression)} and no chord it could read` : "no known progression and no chord it could read");
      const style = typeof t.style === "string" && STYLES.some((x) => x.id === t.style) ? t.style : null;
      if (t.style != null && !style) d.notes.push(`had an unknown style ${JSON.stringify(t.style)?.slice(0, 20)}; used the progression's own.`);
      const n = Number(t.bpm);
      const bpm = t.bpm !== undefined && Number.isFinite(n) ? Math.min(BACKING_MAX_BPM, Math.max(BACKING_MIN_BPM, Math.round(n))) : null;
      if (bpm !== null && bpm !== n) defaulted(d, "bpm", t.bpm, `${BACKING_MIN_BPM}-${BACKING_MAX_BPM}`, bpm);
      else if (bpm === null && t.bpm != null) d.notes.push(`had bpm ${JSON.stringify(t.bpm)?.slice(0, 20)}, not a number; used the style's tempo.`);
      const parts = backingParts(t.parts, t.mute, d);
      return {
        type: "backing-track", ...(curated ? { progression } : { numerals: numerals! }), key,
        ...(style ? { style } : {}), ...(bpm !== null ? { bpm } : {}), ...(parts ? { parts } : {}),
      };
    },
  },
  "song-chart": {
    parse(t, d) {
      const raw = list(t.sections).filter((s): s is Record<string, unknown> => !!s && typeof s === "object" && !Array.isArray(s));
      if (!raw.length) return no(d, "no sections");
      if (raw.length > SONG_LIMITS.sections) d.notes.push(`had more than ${SONG_LIMITS.sections} sections; kept the first ${SONG_LIMITS.sections}.`);
      const sections: ChartSection[] = [];
      for (const [i, s] of raw.slice(0, SONG_LIMITS.sections).entries()) {
        const name = typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, SONG_LIMITS.name) : `Part ${i + 1}`;
        if (name !== s.name) defaulted(d, `name for section ${i + 1}`, s.name, `a name of up to ${SONG_LIMITS.name} letters`, JSON.stringify(name));
        const bars = list(s.bars);
        if (!bars.length) return no(d, `section ${JSON.stringify(name)} has no bars`);
        if (bars.length > SONG_LIMITS.bars) return no(d, `section ${JSON.stringify(name)} has ${bars.length} bars (${SONG_LIMITS.bars} at most: split it in two sections)`);
        const read: string[] = [];
        // a bar it can't read would move every bar after it off its bar line, so the chart is refused, never shortened
        for (const [j, bar] of bars.entries()) {
          const chords = typeof bar === "string" ? barChords(bar) : [];
          if (!chords.length || chords.length > SONG_LIMITS.chords || !chords.every(isChord)) return no(d, `bar ${j + 1} of ${JSON.stringify(name)} is ${JSON.stringify(bar)?.slice(0, 30)}: a bar is one chord ("G"), or two with a space between ("C G")`);
          read.push(chords.join(" "));
        }
        sections.push({ name, bars: read });
      }
      // the form: section names in playing order; a name no section has is said and left out
      const asked = list(t.form).map((n) => (typeof n === "string" ? n.trim() : n));
      const form = asked.filter((n): n is string => typeof n === "string" && sections.some((s) => s.name === n)).slice(0, SONG_LIMITS.form);
      lost(d, "form", asked.slice(0, SONG_LIMITS.form), (n) => (form.includes(n as string) ? n : null));
      if (asked.length > SONG_LIMITS.form) d.notes.push(`had more than ${SONG_LIMITS.form} sections in its form; kept the first ${SONG_LIMITS.form}.`);
      const played = form.length ? form.map((n) => sections.find((s) => s.name === n)!) : sections;
      const total = played.reduce((n, s) => n + s.bars.length, 0);
      if (total > SONG_LIMITS.total) return no(d, `its form is ${total} bars long (${SONG_LIMITS.total} at most)`);
      const first = barChords(played[0].bars[0])[0];
      const key = keyOf(t.key) ?? parseChordQuery(first)!.rootPc;
      if (t.key != null && keyOf(t.key) === null) defaulted(d, "key", t.key, "not a key", `the first chord's root, ${TONICS[key]}`);
      // a chord the band has no voicing for stays on the chart: the band rests in its bar, and the tool says which
      const unvoiced = [...new Set(played.flatMap((s) => s.bars.flatMap(barChords)))].filter((c) => !chordNumeral(c, TONICS[key]));
      if (unvoiced.length && !d.stored) d.notes.push(`has chords the backing track can't voice (${unvoiced.slice(0, 5).join(", ")}${unvoiced.length > 5 ? ", …" : ""}); they stay on the chart, marked, and the backing track rests in their bars.`);
      const style = typeof t.style === "string" && STYLES.some((x) => x.id === t.style) ? t.style : "pop";
      if (t.style != null && style !== t.style) defaulted(d, "style", t.style, `it is ${STYLES.map((x) => `"${x.id}"`).join(", ")}`, `"pop"`);
      const n = Number(t.bpm);
      const bpm = t.bpm != null && Number.isFinite(n) ? Math.min(BACKING_MAX_BPM, Math.max(BACKING_MIN_BPM, Math.round(n))) : findStyle(style).bpm;
      if (t.bpm != null && bpm !== t.bpm) defaulted(d, "bpm", t.bpm, `a number ${BACKING_MIN_BPM}-${BACKING_MAX_BPM}`, bpm);
      const [lo, hi] = SONG_LIMITS.repeat;
      const repeat = t.repeat == null ? null : int(t.repeat, lo, hi);
      if (t.repeat != null && repeat === null) d.notes.push(`had repeat ${JSON.stringify(t.repeat)?.slice(0, 20)} (not a whole number ${lo}-${hi}); left it out, so the form goes round until stopped.`);
      const parts = backingParts(t.parts, undefined, d);
      return {
        type: "song-chart", key, sections, ...(form.length ? { form } : {}), style, bpm,
        ...(repeat !== null ? { repeat } : {}), ...(parts ? { parts } : {}), ...(t.hide === true ? { hide: true as const } : {}),
      };
    },
  },
  "strum-along": {
    parse(t, d) {
      const chords = chordList(t.chords, 16, d);
      if (!chords.length) return no(d, "no chord it could read");
      const beats = int(t.beats, 2, 6);
      const strokes = typeof t.pattern === "string" && t.pattern.trim() ? strumPattern(t.pattern, beats ?? 4) : null;
      if (typeof t.pattern === "string" && t.pattern.trim() && !strokes) d.notes.push(`had a pattern that doesn't fill the bar evenly; left it out.`);
      return {
        type: "strum-along", chords, bpm: intOr(d, "bpm", t.bpm, 30, 240, 80),
        ...(t.per === "bar" || t.per === "beat" ? { per: t.per } : {}),
        ...(beats !== null && beats !== 4 ? { beats } : {}),
        ...(strokes ? { pattern: strokes.map((b) => b.join(" ")).join(" | ") } : {}),
      };
    },
  },
  "clap-along": {
    parse(t, d) {
      // the rhythm is optional (default quarters): only a wrong one is noted
      const pattern = isPatternId(t.pattern) ? t.pattern : "quarters";
      if (pattern !== t.pattern) defaulted(d, "pattern", t.pattern, `it is ${CLAP_PATTERNS.map((p) => `"${p.id}"`).join(", ")}`, "quarters", true);
      const bars = t.bars == null ? 4 : intOr(d, "bars", t.bars, 1, CLAP_MAX_BARS, 4);
      if (t.input != null && t.input !== "keys" && t.input !== "mic") d.notes.push(`had input ${JSON.stringify(t.input)?.slice(0, 20)} (it is "keys" or "mic"); left it out.`);
      return { type: "clap-along", pattern, bpm: intOr(d, "bpm", t.bpm, CLAP_MIN_BPM, CLAP_MAX_BPM, 80, true), ...(bars !== 4 ? { bars } : {}), ...(t.input === "mic" ? { input: "mic" as const } : {}) };
    },
  },
  "staff-reading": {
    parse(t, d) {
      // both are optional (the treble clef's lines): only a wrong one is noted
      const clef = isReadingClef(t.clef) ? t.clef : "treble";
      if (clef !== t.clef) defaulted(d, "clef", t.clef, `it is ${READING_CLEFS.map((c) => `"${c}"`).join(" or ")}`, "treble", true);
      const notes = isReadingSet(t.notes) ? t.notes : "lines";
      if (notes !== t.notes) defaulted(d, "notes", t.notes, `it is ${READING_SETS.map((c) => `"${c}"`).join(", ")}`, "lines", true);
      return { type: "staff-reading", clef, notes, ...(t.mic === true ? { mic: true as const } : {}) };
    },
  },
  video: {
    parse(t, d) {
      if (t.ref !== undefined) {
        const ref = sanitiseVideoRef(t.ref);
        if (!ref || ref.source === "library") return no(d, `an unreadable video ref ${JSON.stringify(t.ref)?.slice(0, 40)}`);
        return { type: "video", ref };
      }
      const v = typeof t.video === "string" ? libraryVideo(t.video) : null;
      if (!v) return no(d, `${bad("video", t.video)} (an id from the video list)`);
      // a stored plan keeps a video whose file went offline; the player says it can't be loaded
      if (!v.published.length && !d.stored) return no(d, `video "${v.id}" is not published yet`);
      return { type: "video", video: v.id };
    },
  },
  "finger-pattern": {
    parse: (t, d) => {
      const fingers = fingersOf(t.fingers, 2, 4);
      if (!fingers) return no(d, badFingers(t.fingers, 2, 4));
      return { type: "finger-pattern", fingers, fret: intOr(d, "fret", t.fret, 1, 12, 1, true), ...stringsOf(t.strings, d), ...(t.show === "finger" || t.show === "pick" ? { show: t.show } : {}), bpm: stubBpm(d, t.bpm) };
    },
  },
  "picking-drill": {
    parse: (t, d) => {
      const strokes = typeof t.strokes === "string" && /^[du]{1,8}$/i.test(t.strokes) ? t.strokes.toUpperCase() : null;
      if (!strokes) return no(d, `strokes ${JSON.stringify(t.strokes)?.slice(0, 20) ?? "missing"} must be 1-8 letters, each d or u`);
      return { type: "picking-drill", strokes, notesPerString: intOr(d, "notesPerString", t.notesPerString, 1, 4, 4, true), ...stringsOf(t.strings, d), ...bool("skip", t.skip), bpm: stubBpm(d, t.bpm) };
    },
  },
  "legato-trill": {
    parse: (t, d) => {
      const fingers = fingersOf(t.fingers, 2, 2), string = int(t.string, 1, 6), fret = int(t.fret, 1, 12);
      if (!fingers) return no(d, badFingers(t.fingers, 2, 2));
      if (string === null) return no(d, `${bad("string", t.string)} (1-6)`);
      if (fret === null) return no(d, `${bad("fret", t.fret)} (1-12)`);
      return { type: "legato-trill", fingers, string, fret, bpm: stubBpm(d, t.bpm) };
    },
  },
};

/** The tools that take a `level`: a short way to write the settings in `levels.ts` (exercises). */
const LEVELED = ["interval-singer", "interval-ears", "note-finder", "string-singer", "breathwork", "finger-pattern", "picking-drill", "legato-trill", "clap-along", "double-stops-neck", "staff-reading", "vowel-guide"] as const;
type LeveledName = (typeof LEVELED)[number];
/** Whether a tool can be set to a level (`setLevel`). */
export const hasLevel = (tool: PlanTool): tool is Extract<PlanTool, { type: LeveledName }> => (LEVELED as readonly string[]).includes(tool.type);

/** What a level stands for on a tool, as the props the AI would write. A breathwork drill other than farinelli has none. */
function levelProps(type: LeveledName, level: ToolLevel, t: Record<string, unknown>): Record<string, unknown> {
  switch (type) {
    case "interval-singer": {
      const l = INTERVAL_SINGER_LEVELS[level];
      return { intervals: l.intervals, dir: l.dir, ...(l.random ? { keys: "random" } : {}) };
    }
    // a chord-change game has its own levels; the kind is the tool's prop, or in a stored game's query
    case "interval-ears": return { level: (t.kind === "change" || (typeof t.query === "string" && earKindOf(t.query) === "change") ? CHORD_CHANGE_LEVELS : INTERVAL_EARS_LEVELS)[level] };
    case "note-finder": {
      const l = NOTE_FINDER_LEVELS[level];
      return { strings: l.strings, from: l.from, to: l.to, naturals: l.naturals ? 1 : 0 };
    }
    case "string-singer": return { drill: STRING_SINGER_LEVELS[level] };
    case "breathwork": return t.drill == null || t.drill === "farinelli" ? { ...FARINELLI_LEVELS[level] } : {};
    case "finger-pattern": return { ...FINGER_PATTERN_LEVELS[level] };
    case "picking-drill": return { ...PICKING_DRILL_LEVELS[level] };
    case "legato-trill": return { fingers: LEGATO_TRILL_LEVELS[level] };
    case "clap-along": return { pattern: CLAP_ALONG_LEVELS[level] };
    case "double-stops-neck": return { ...DOUBLE_STOPS_NECK_LEVELS[level] };
    case "staff-reading": return { notes: STAFF_READING_LEVELS[level] };
    case "vowel-guide": return { climb: VOWEL_GUIDE_LEVELS[level] };
  }
}

// a level fills in what the tool leaves out: what the AI wrote beside it wins. The tool keeps its level, so a step-choice can move it.
for (const type of LEVELED) {
  const inner = PARSERS[type].parse;
  PARSERS[type].parse = (t, d) => {
    if (!isToolLevel(t.level)) {
      // interval-ears also takes the game's own level, a number
      if (t.level != null && !(type === "interval-ears" && typeof t.level === "number") && !d.stored) d.notes.push(`had level ${JSON.stringify(t.level)?.slice(0, 20)} (it is ${TOOL_LEVELS.map((l) => `"${l}"`).join(", ")}); left it out.`);
      return inner(type === "interval-ears" ? t : { ...t, level: undefined }, d);
    }
    const written = Object.fromEntries(Object.entries(t).filter(([k, v]) => v != null && k !== "level"));
    // a stored game keeps its query, which already holds the level's settings
    const tool = typeof t.query === "string" ? inner(written, d) : inner({ ...levelProps(type, t.level, t), ...written }, d);
    return tool && ({ ...tool, level: t.level } as PlanTool);
  };
}

/**
 * A tool moved to a level: the settings the level stands for replace the tool's own (a step-choice with levels does this,
 * `stepChoice.ts`). A tool that takes no level comes back as it is.
 */
export function setLevel(tool: PlanTool, level: ToolLevel): PlanTool {
  if (!hasLevel(tool)) return tool;
  const props = levelProps(tool.type, level, tool);
  if (tool.type === "interval-ears" || tool.type === "note-finder") {
    const q = new URLSearchParams(tool.query);
    for (const [k, v] of Object.entries(props)) q.set(k, String(v));
    if (tool.type === "interval-ears") q.delete("set");
    return { ...tool, query: q.toString(), level };
  }
  // what a level may switch off again: all twelve keys, the skipped string
  const base: Record<string, unknown> = { ...tool };
  if (tool.type === "interval-singer" && tool.keys?.length === 12) delete base.keys;
  const next = PARSERS[tool.type].parse({ ...base, ...props, level: undefined }, { notes: [], stored: true });
  return next ? ({ ...next, level } as PlanTool) : tool;
}

/** The tools' parsers; the diagnosis is optional for callers that only want the tool (`parseToolDiag` wants it). */
export const TOOLS = Object.fromEntries(Object.entries(PARSERS).map(([k, p]) => [k, { parse: (t: Record<string, unknown>, d: Diag = { notes: [] }) => p.parse(t, d) }])) as { [N in ToolName]: { parse(t: Record<string, unknown>, d?: Diag): PlanTool | null } };

/** Degree lists that a stored plan may hold as semitone numbers. */
const DEGREE_LISTS = ["enable", "highlight", "mute", "hide", "notes"] as const;

/** A tool parsed, with what the parse had to say (`parseToolDiag`): `dropped` names what was left out and why, `notes` what was changed or defaulted. */
export interface ToolParse { tool: PlanTool | null; dropped?: string; notes: string[] }

/**
 * `parseTool` with its diagnosis. When the tool can't be shown `dropped` reads "a scale-neck (unknown scale "x")" or
 * "a tool of unknown type "y""; `notes` are things the parse changed ("backing-band had no key; used A."), each starting with the tool's type.
 */
export function parseToolDiag(raw: unknown, opts: { stored?: boolean } = {}): ToolParse {
  if (!raw || typeof raw !== "object") return { tool: null, dropped: "a tool that isn't an object", notes: [] };
  const t = { ...(raw as Record<string, unknown>) };
  const numbers: string[] = [];
  if (!opts.stored)
    for (const k of DEGREE_LISTS)
      if (Array.isArray(t[k])) {
        const nums = (t[k] as unknown[]).filter((d) => typeof d === "number");
        if (nums.length) numbers.push(`"${k}" had numbers (${nums.slice(0, 5).join(", ")}${nums.length > 5 ? ", …" : ""}); write degrees as strings ("3", "b7"); left them out.`);
        t[k] = (t[k] as unknown[]).filter((d) => typeof d !== "number");
      }
  const spec = typeof t.type === "string" && Object.hasOwn(PARSERS, t.type) ? PARSERS[t.type as ToolName] : null;
  if (!spec) return { tool: null, dropped: t.type == null ? "a tool with no type" : `a tool of unknown type ${JSON.stringify(t.type)?.slice(0, 40)}`, notes: [] };
  const d: Diag = { notes: [...numbers], ...(opts.stored ? { stored: true } : {}) };
  const parsed = spec.parse(t, d);
  const tool = parsed && pinnedOn(parsed, t.pinned, d);
  const notes = d.notes.map((n) => `${t.type} ${n}`);
  return tool ? { tool, notes } : { tool, dropped: `${/^[aeiou]/.test(t.type as string) ? "an" : "a"} ${t.type} (${d.why ?? "it can't be shown"})`, notes };
}

/** Whether a choice's part can move this tool: it has a key to transpose, a scale, a tempo, one position, or a level. */
export function canFollowPart(tool: PlanTool, part: PartName): boolean {
  switch (part) {
    case "key": return canTranspose(tool);
    case "scale": return "scale" in tool && typeof tool.scale === "string";
    case "bpm": return tool.type === "staff" ? tool.click === true : ["backing-band", "backing-track", "song-chart", "guitar-play-along", "strum-along", "finger-pattern", "picking-drill", "legato-trill", "clap-along", "melody-singer", "run-singer"].includes(tool.type);
    case "position": return tool.type === "scale-neck" || (tool.type === "position-neck" && !tool.cross);
    case "level": return hasLevel(tool);
  }
}

/** The tool with its `pinned` parts: the ones it can follow, in `PART_NAMES` order; the rest are noted and left out. None: no `pinned` key at all. */
function pinnedOn(tool: PlanTool, raw: unknown, d: Diag): PlanTool {
  if (!Array.isArray(raw)) return tool;
  const asked = [...new Set(raw.map(String))];
  const kept = PART_NAMES.filter((p) => asked.includes(p) && canFollowPart(tool, p));
  const lost = asked.filter((p) => !kept.includes(p as PartName));
  if (lost.length && !d.stored) d.notes.push(`"pinned" had parts it cannot follow (${tool.type}: ${lost.join(", ")}); left them out.`);
  return kept.length ? { ...tool, pinned: kept } : tool;
}

/**
 * One tool from the AI's JSON or a stored plan (old names migrated first), checked: null when it can't be shown (`parseToolDiag` says why).
 * Numbers in degree lists (`enable`, `highlight`, `notes`) are semitones only with `stored` (a plan this app saved, or an old
 * `sing`); from pasted input they are dropped, since the AI writing `3` means the 3rd, not 3 semitones.
 */
export const parseTool = (raw: unknown, opts: { stored?: boolean } = {}): PlanTool | null => parseToolDiag(raw, opts).tool;

/* ---------------------------------------------------------------- the cells */

/** A cell of a block: a paragraph, numbered steps, a notice, a tool set up, or a section framing cells of its own (one level: a section holds no section). */
export type Cell =
  | { type: "text"; text: string; id?: string }
  | { type: "list"; items: string[]; id?: string }
  | { type: "notice"; notice: "headphones"; id?: string }
  | { type: "tool"; tool: PlanTool; id?: string }
  | SectionCell;
/** A step of an exercise: a heading, minutes when it is a timed block, a choice that sets its tools, its cells. `id`: an editor's handle on the cell, kept through edits. */
export interface SectionCell { type: "section"; heading: string; minutes?: number; choice?: Choice; cells: Exclude<Cell, SectionCell>[]; id?: string }

/** A cell that is not a section: what a section holds. */
export type PlainCell = Exclude<Cell, SectionCell>;

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The longest a heading, a text and a list item may be, and the most items in a list: cut beyond (`parseCellDiag` says so), and told to the AI by the schemas below. */
export const MAX_HEADING = 100, MAX_TEXT = 700, MAX_ITEM = 240, MAX_ITEMS = 8;
/** The most cells a block may hold, sections' cells counted. */
export const MAX_CELLS = 24;
const strMax = (maxLength: number) => ({ type: "string", maxLength });
const NOTICES = ["headphones"] as const;
const CELLS = (): { type: Cell["type"]; description: string; properties: Record<string, unknown>; required: string[] }[] => [
  { type: "text", description: "A paragraph of plain instructions.", properties: { text: strMax(MAX_TEXT) }, required: ["text"] },
  { type: "list", description: "Numbered steps the student follows.", properties: { items: { type: "array", items: strMax(MAX_ITEM), minItems: 1, maxItems: MAX_ITEMS } }, required: ["items"] },
  { type: "notice", description: "A fixed notice: \"headphones\" asks the student to use headphones, for a block that listens with the microphone while it plays.", properties: { notice: { type: "string", enum: [...NOTICES] } }, required: ["notice"] },
  { type: "tool", description: "One of the tools below, shown here, in order, already set up. A tool shows what the text just before it talks about.", properties: { tool: { type: "object", description: "{\"type\": <tool name>, …input}" } }, required: ["tool"] },
  { type: "section", description: "One step of the exercise: a heading, its minutes when it is a timed block, a choice that sets its tools, and its own cells (any kind but section).", properties: { heading: strMax(MAX_HEADING), minutes: { type: "integer", minimum: 1, maximum: 60, description: "a timed block of this many minutes" }, choice: choiceSchema(), cells: { type: "array", items: { type: "object", description: "a text, list, notice or tool cell" }, minItems: 1 } }, required: ["heading", "cells"] },
];

/** Every tool cell of a block, sections' cells inline, in order. */
export const toolsOf = (cells: Cell[]): PlanTool[] => cellsOf(cells).flatMap((c) => (c.type === "tool" ? [c.tool] : []));
/** The block's cells flattened: a section's cells stand where the section was, so no section cell remains. */
export const cellsOf = (cells: Cell[]): PlainCell[] => cells.flatMap((c) => (c.type === "section" ? c.cells : [c]));

/** Exercise tags the AI may set; the page shows them as chips. "multi-octave" is also added by a wide ears tool. */
export const EXERCISE_TAGS: Record<string, string> = {
  "multi-octave": "intervals or melodies that span more than an octave",
  ear: "mostly listening",
  sing: "mostly singing",
  rhythm: "mostly timing",
  technique: "mostly hands",
  theory: "mostly knowing",
  improv: "mostly making it up",
  song: "mostly a piece of music",
};

/** The most kind tags the AI may set on an exercise (the prompt says 1 to 3). */
export const MAX_TAGS = 3;

/** The kind tags the AI wrote that we know (each once, in order) and the ones it wrote that we don't. */
export function askedTags(raw: unknown): { known: string[]; unknown: string[] } {
  const all = [...new Set(list(raw).filter((t): t is string => typeof t === "string"))];
  return { known: all.filter((t) => Object.hasOwn(EXERCISE_TAGS, t)), unknown: all.filter((t) => !Object.hasOwn(EXERCISE_TAGS, t)) };
}

/** The tags an exercise gets: the first 3 of what the AI set that we know, plus the ones its tools imply (added after the cut, so an implied tag is never the one dropped). */
export function exerciseTags(raw: unknown, cells: Cell[]): string[] {
  const tags = new Set(askedTags(raw).known.slice(0, MAX_TAGS));
  for (const t of toolsOf(cells)) if (t.type === "interval-ears" && t.wide) tags.add("multi-octave");
  return [...tags];
}

/** The level and area tags every exercise carries (the page shows them as chips before the kind tags). */
export const EXERCISE_LEVELS: Level[] = ["new", "beginner", "intermediate", "advanced"];
export const EXERCISE_AREAS: Area[] = ["guitar", "voice", "theory"];

/** The exercise's level and area as the AI set them; an unknown one is left out. */
export function exerciseLevelArea(e: { level?: unknown; area?: unknown }): { level?: Level; area?: Area } {
  const level = EXERCISE_LEVELS.find((l) => l === e.level);
  const area = EXERCISE_AREAS.find((a) => a === e.area);
  return { ...(level ? { level } : {}), ...(area ? { area } : {}) };
}

/**
 * `{ by: "chords" }` placements, resolved from the exercise's first chord tool (a chord-shapes or strum-along, else a
 * guitar-play-along with chords): open voicing → next to the open chords; barre → near the first chord's root on the low E string. No chord
 * tool: the placement goes.
 */
export function resolveChordPlacement<T extends Cell>(cells: T[]): T[] {
  const chordTool = toolsOf(cells).map((t) => {
    if (t.type === "chord-shapes") return { chords: t.chords, voicing: t.voicing };
    if (t.type === "strum-along") return { chords: t.chords, voicing: undefined };
    if (t.type !== "guitar-play-along") return null;
    const sh = t.shape as { chords?: (string | { chord?: string })[]; voicing?: Voicing };
    const chords = (sh.chords ?? []).map((c) => (typeof c === "string" ? c : c.chord)).filter((c): c is string => !!c && !!parseChordQuery(c));
    return chords.length ? { chords, voicing: sh.voicing } : null;
  }).find((c) => c !== null);
  const resolved: Placement | null = !chordTool ? null
    : chordTool.voicing === "barre" ? { by: "fret", fret: (parseChordQuery(chordTool.chords[0])!.rootPc - 4 + 12) % 12 }
    : { by: "open" };
  const place = <C extends Cell>(s: C): C => {
    if (s.type === "section") return { ...s, cells: s.cells.map(place) };
    if (s.type !== "tool" || (s.tool.type !== "scale-neck" && s.tool.type !== "arpeggio-neck" && s.tool.type !== "position-neck") || s.tool.placement?.by !== "chords") return s;
    const tool = { ...s.tool };
    if (resolved) tool.placement = resolved;
    else delete tool.placement;
    return { type: "tool", tool } as C;
  };
  return cells.map(place);
}

/* ---------------------------------------------------------------- the choice */

/** The most positions a choice may name (the 3-notes-per-string positions go to 7). */
const MAX_POSITION = 7;
const PARTS_WORDS = PART_NAMES.join(", ");

/** One option of a choice: the parts it can read (a key, a scale slug, a tempo clamped to 30-240, a position 1-7, a level); null for a part it holds but can't read. */
function choiceOption(v: unknown, d: Diag): ChoiceOption | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out: ChoiceOption = {};
  const unknown = Object.keys(o).filter((k) => !(PART_NAMES as string[]).includes(k));
  if (unknown.length && !d.stored) d.notes.push(`an option had ${unknown.slice(0, 4).map((k) => JSON.stringify(k)).join(", ")}, which it can't set; an option sets ${PARTS_WORDS}. Left it out.`);
  if (o.key != null) {
    const key = keyOf(o.key);
    if (key === null) return null;
    out.key = key;
  }
  if (o.scale != null) {
    const scale = typeof o.scale === "string" && (findPentatonic(o.scale) || findModePage(o.scale)) ? o.scale : null;
    if (scale === null) {
      if (!d.stored) d.notes.push(`had a scale it does not know (${JSON.stringify(o.scale)?.slice(0, 30)}).`);
      return null;
    }
    out.scale = scale;
  }
  if (o.bpm != null) {
    const n = Number(o.bpm);
    if (!Number.isFinite(n)) return null;
    out.bpm = Math.min(240, Math.max(30, Math.round(n)));
    if (out.bpm !== n && !d.stored) defaulted(d, "bpm", o.bpm, "30-240", out.bpm);
  }
  if (o.position != null) {
    const position = int(o.position, 1, MAX_POSITION);
    if (position === null) return null;
    out.position = position;
  }
  if (o.level != null) {
    // a stored option holds the level as its index
    const at = isToolLevel(o.level) ? TOOL_LEVELS.indexOf(o.level) : int(o.level, 0, TOOL_LEVELS.length - 1);
    if (at === null) return null;
    out.level = at;
  }
  return out;
}

/** A choice parsed, with why it gave none. */
export interface ChoiceParse { choice: Choice | null; dropped?: string }

/**
 * A choice from the AI's JSON or a stored block. With `options`: 2 to 4 different options that hold the same parts
 * (option 1's), in order; what it leaves out is noted; without a label the chips show the one value they set, so options
 * with more than one part are named "variant". Without `options`: an open choice, the parts themselves, at least one.
 * `d.notes` are worded as a tool's are ("choice …" is prefixed by the caller).
 */
export function parseChoiceDiag(raw: unknown, d: Diag): ChoiceParse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { choice: null, dropped: "a choice that isn't an object" };
  const t = raw as Record<string, unknown>;
  const note = (n: string) => { if (!d.stored) d.notes.push(n); };
  if (t.options === undefined) {
    const open = choiceOption(t.open !== undefined ? t.open : t, d);
    return open && Object.keys(open).length ? { choice: { open } } : { choice: null, dropped: "a choice with no part it could read" };
  }
  const rawOptions = list(t.options);
  const read = rawOptions.map((o) => choiceOption(o, d));
  const first = read.find((o) => o && Object.keys(o).length);
  const parts = first ? Object.keys(first).sort() : [];
  const options: ChoiceOption[] = [];
  const left: unknown[] = [];
  let repeats = 0;
  read.forEach((o, i) => {
    const same = o && parts.length > 0 && Object.keys(o).sort().join() === parts.join();
    if (!same) left.push(rawOptions[i]);
    else if (options.some((x) => JSON.stringify(x) === JSON.stringify({ ...x, ...o }))) repeats++;
    else options.push(o);
  });
  if (repeats) note(`left out ${repeats === 1 ? "an option" : `${repeats} options`} the same as an earlier one; the chips after it are numbered one lower, so check the text's "Stage" or "Variant" numbers.`);
  if (left.length) note(`left out options it could not use (${left.slice(0, 4).map((o) => JSON.stringify(o)?.slice(0, 40)).join(", ")}): every option needs the same parts (${PARTS_WORDS}), each readable.`);
  if (options.length > 4) note("had more than 4 options; a choice takes at most 4 options, kept the first 4.");
  const kept = options.slice(0, 4);
  if (kept.length < 2) return { choice: null, dropped: "a choice that needs 2 to 4 different options" };
  const known = CHOICE_LABELS.includes(t.label as ChoiceLabel) ? (t.label as ChoiceLabel) : null;
  if (t.label != null && !known) note(`had label ${JSON.stringify(t.label)?.slice(0, 20)} (it is "stage" or "variant"); left it out.`);
  // levels are a ladder, so their chips are stages
  const label = known ?? (parts.includes("level") ? "stage" : parts.length > 1 ? "variant" : null);
  if (!known && label && !parts.includes("level")) note('sets more than one part without a label; used "variant" (write "label": "stage" or "variant").');
  return { choice: { ...(label ? { label } : {}), options: kept } };
}

/** The choice's JSON schema for the prompt: the two shapes. */
export function choiceSchema(): object {
  const option = {
    type: "object",
    properties: {
      key: { type: "string", description: "a key, \"a\" or \"f-sharp\"" },
      scale: { type: "string", description: "a scale slug, as scale-neck takes it" },
      bpm: { type: "integer", minimum: 30, maximum: 240 },
      position: { type: "integer", minimum: 1, maximum: MAX_POSITION },
      level: { type: "string", enum: TOOL_LEVELS },
    },
  };
  return {
    oneOf: [
      { type: "object", description: "2 to 4 chips the student picks from; every option holds the same parts, and the tools under the choice are written in option 1", properties: { label: { type: "string", enum: CHOICE_LABELS, description: "\"stage\" when each option is harder than the last, \"variant\" for equals to compare; absent: the chips show the one value they set" }, options: { type: "array", items: option, minItems: 2, maxItems: 4 } }, required: ["options"] },
      { ...option, description: "an open choice: the key, scale, tempo, position or level every tool under it follows (a tool lists a part in \"pinned\" to keep its own)" },
    ],
  };
}

/** A cell parsed, with what the parse had to say: `dropped` names what was left out and why, `notes` what was cut or changed (a section's notes name the cells inside it). */
export interface CellParse { cell: Cell | null; dropped?: string; notes: string[] }

/** `str`, noting a cut ("a text was cut at 700 characters.") in `notes`. */
const strNoted = (v: unknown, max: number, what: string, notes: string[]): string => {
  const out = str(v, max);
  if (typeof v === "string" && v.trim().length > max) notes.push(`${what} was cut at ${max} characters.`);
  return out;
};

/**
 * One cell from the AI's JSON or a stored block, checked, with its diagnosis: what was cut, and why a cell was left out.
 * `inSection`: the cell sits in a section, so a section is left out ("a section inside a section"). A section's own cells
 * are parsed the same way; what they drop is noted on the section ("left out a text (it was empty)"), and a section left
 * with no cell is dropped. `stored`: a plan this app saved, read again (its tools parsed as stored: nothing is noted).
 */
export function parseCellDiag(raw: unknown, opts: { inSection?: boolean; draft?: boolean; stored?: boolean } = {}): CellParse {
  const s = (raw ?? {}) as Record<string, unknown>;
  const notes: string[] = [];
  // an editor's id rides along: a short plain string
  const id = typeof s.id === "string" && CELL_ID.test(s.id) ? { id: s.id } : {};
  const out = (cell: Cell): CellParse => ({ cell: { ...cell, ...id }, notes });
  const empty = (what: string): CellParse => ({ cell: null, dropped: `${what} (it was empty)`, notes });
  switch (s.type) {
    case "text": {
      const text = strNoted(s.text, MAX_TEXT, "a text", notes);
      // a note being written keeps an empty text box
      return text ? out({ type: "text", text }) : opts.draft ? out({ type: "text", text: "" }) : empty("a text");
    }
    case "list": {
      const asked = list(s.items);
      const items = asked.map((i) => strNoted(i, MAX_ITEM, "a list item", notes)).filter(Boolean);
      if (items.length > MAX_ITEMS) notes.push(`a list was cut at ${MAX_ITEMS} items.`);
      return items.length ? out({ type: "list", items: items.slice(0, MAX_ITEMS) }) : empty("a list");
    }
    case "notice": {
      const notice = NOTICES.find((n) => n === s.notice);
      return notice ? out({ type: "notice", notice }) : { cell: null, dropped: `a notice of unknown kind ${JSON.stringify(s.notice)?.slice(0, 30)}`, notes };
    }
    case "tool": {
      const p = parseToolDiag(s.tool, { stored: opts.stored });
      notes.push(...p.notes);
      return p.tool ? out({ type: "tool", tool: p.tool }) : { cell: null, dropped: p.dropped, notes };
    }
    case "section": {
      if (opts.inSection) return { cell: null, dropped: "a section inside a section", notes };
      const heading = strNoted(s.heading, MAX_HEADING, "a heading", notes);
      if (!heading && !opts.draft) return { cell: null, dropped: "a section with no heading", notes };
      const m = Math.round(Number(s.minutes));
      const d: Diag = { notes: [] };
      const choice = s.choice === undefined ? null : parseChoiceDiag(s.choice, d);
      notes.push(...d.notes.map((n) => `the choice of "${heading}" ${n}`));
      if (choice?.dropped) notes.push(`"${heading}": left out ${choice.dropped}.`);
      const cells: PlainCell[] = [];
      for (const c of list(s.cells)) {
        const p = parseCellDiag(c, { inSection: true, draft: opts.draft, stored: opts.stored });
        notes.push(...p.notes);
        if (p.dropped) notes.push(`"${heading}": left out ${p.dropped}.`);
        if (p.cell && p.cell.type !== "section") cells.push(p.cell);
      }
      if (!cells.length && !opts.draft) return { cell: null, dropped: `the section "${heading}" (no cell in it could be shown)`, notes };
      return out({ type: "section", heading, ...(s.minutes != null && Number.isFinite(m) ? { minutes: Math.min(60, Math.max(1, m)) } : {}), ...(choice?.choice ? { choice: choice.choice } : {}), cells });
    }
    case "heading":
      return { cell: null, dropped: 'a cell of type "heading" (write a section instead)', notes };
  }
  return { cell: null, dropped: s.type == null ? "a cell with no type" : `a cell of unknown type ${JSON.stringify(s.type)?.slice(0, 40)}`, notes };
}

/** One cell from the AI's JSON, checked; null when empty or not showable. */
const CELL_ID = /^[A-Za-z0-9_-]{1,24}$/;

export const parseCell = (raw: unknown): Cell | null => parseCellDiag(raw).cell;

/* ---------------------------------------------------------------- what the prompt says */

const schema = (properties: Record<string, unknown>, required: string[] = []) => JSON.stringify({ type: "object", properties, ...(required.length ? { required } : {}) });

/** The blocks an exercise is made of, as the prompt lists them: name, what it is, input schema. */
export function cellInterface(): string[] {
  return CELLS().map((s) => `- ${s.type} : ${s.description}\n  inputSchema: ${schema({ type: { const: s.type }, ...s.properties }, ["type", ...s.required])}`);
}

const pickLine = (what: string, stages: Stage[]) => `${what} is chosen with pick {difficulty?, stage?, index?} (index from 0, wraps; no tune number). ${pickChoices(stages)}`;
/** A tool's description, with the singer tools' choices spliced in. */
function describe(d: ComponentDoc): string {
  const text = d.description.replace(/\s+/g, " ");
  if (d.name === "melody-singer") return `${text} ${pickLine("Tune", STAGES)}`;
  if (d.name === "run-singer") return `${text} ${pickLine("Run", RUN_STAGES)}`;
  if (d.name === "video") return `${text} ${videoLine()}`;
  return text;
}
/** The published videos, for the AI to pick one from: id, title, what is in it, length. */
const videoLine = () =>
  `Videos: ${publishedVideos().map((v) => `"${v.id}" (${v.title}, ${v.area}, ${lengthLabel(v.seconds)}: ${v.about})`).join("; ")}.`;
const propLine = (indent: string) => (p: OfferedParam) => `${indent}${p.name}${p.required ? "" : "?"}: ${p.type}${p.description ? ` (${p.description})` : ""}`;
// the video tool is offered only while the library has a video to watch
/** Tools the parser reads but the AI plan is not offered (the user, 2026-11-13: no videos in the plan for now). */
export const PROMPT_HIDDEN: ToolName[] = ["video"];
/** Props the parser reads but the AI plan is not offered: frets and islands are written by a person, never the AI (`exercises/CLAUDE.md`). */
export const PROMPT_HIDDEN_PROPS: Partial<Record<ToolName, string[]>> = { "chord-shapes": ["frets"], "caged-neck": ["islands"] };
const TOOL_DOCS = () => COMPONENT_DOCS.filter((d) => d.kind !== "shape" && Object.hasOwn(PARSERS, d.name) && !PROMPT_HIDDEN.includes(d.name as ToolName))
  .map((d) => ({ ...d, props: d.props.filter((p) => !PROMPT_HIDDEN_PROPS[d.name as ToolName]?.includes(p.name)) }));
/** Shapes the parser reads but the AI plan is not offered: a riff is written by hand in the riff maker, and a block that plays one comes from the library. */
export const PROMPT_HIDDEN_SHAPES = ["riff"];
const SHAPE_DOCS = () => COMPONENT_DOCS.filter((d) => d.kind === "shape" && !PROMPT_HIDDEN_SHAPES.includes(d.name));

/** The tools, as an MCP server would list them: name, description, props; guitar-play-along's shapes listed under it. */
export function toolInterface(): string[] {
  return TOOL_DOCS().map((d) => {
    const lines = [`- ${d.name} : ${describe(d)}`, "  props:", ...d.props.map(propLine("    "))];
    if (d.name === "guitar-play-along") {
      lines.push("  shapes (the \"shape\" object; its \"shape\" field names it):");
      for (const s of SHAPE_DOCS()) lines.push(`    * ${s.name} : ${describe(s)}`, ...s.props.map(propLine("        ")));
    }
    return lines.join("\n");
  });
}

export interface OfferedParam { name: string; type: string; required: boolean; description: string }
export interface OfferedItem { name: string; description: string; short: string; params: OfferedParam[] }

const offered = (d: ComponentDoc): OfferedItem => ({ name: d.name, description: describe(d), short: shortDoc(d), params: d.props });
const sectionParams = (properties: Record<string, unknown>, required: string[]): OfferedParam[] =>
  Object.entries(properties).map(([name, raw]) => {
    const p = raw as { type?: string; items?: { type?: string }; description?: string };
    return { name, type: p.type === "array" ? `${p.items?.type ?? "any"}[]` : p.type ?? "any", required: required.includes(name), description: p.description ?? "" };
  });

/** What the prompt offers the AI, for the debug view: the same `COMPONENT_DOCS` the prompt renders. */
export function offeredInterface(entries: CatalogueEntry[]): { cells: OfferedItem[]; tools: OfferedItem[]; shapes: OfferedItem[]; links: string[] } {
  return {
    cells: CELLS().map((s) => ({ name: s.type, description: s.description, short: `${s.type}: ${s.description}`, params: sectionParams(s.properties, s.required) })),
    tools: TOOL_DOCS().map(offered),
    shapes: SHAPE_DOCS().map(offered),
    links: linkResources(entries).map((l) => l.replace(/^- /, "")),
  };
}

/**
 * The pages a link (in `learnBefore` / `exploreMore`) may go to, as resources: URI templates with their values, not one line per page. The page list
 * comes from the catalogue, so a new page or scale shows up here without touching the prompt.
 */
export function linkResources(entries: CatalogueEntry[]): string[] {
  const scales = entries.filter((e) => e.href.startsWith("/theory/scales/"));
  const course = entries.filter((e) => e.href.startsWith("/course/"));
  const pages = entries.filter((e) => !scales.includes(e) && !course.includes(e) && e.href !== "/course");
  const stages = new Map<string, { label: string; sections: string[] }>();
  for (const c of course) {
    const [, , stage, section] = c.href.split("/");
    const at = stages.get(stage) ?? { label: c.desc.replace(/^Course /, ""), sections: [] };
    at.sections.push(section);
    stages.set(stage, at);
  }
  return [
    `- pages : ${pages.map((p) => `${p.href} (${p.label.toLowerCase()})`).join(", ")}`,
    `- /theory/scales/{scale}/{key} : scale ∈ ${scales.map((s) => s.href.split("/")[3]).join(", ")}; key is a note (a, f-sharp, b-flat)`,
    ...[...stages].map(([n, s]) => `- /course/${n}/{section} : ${s.label}; section ∈ ${s.sections.join(", ")}`),
  ];
}
