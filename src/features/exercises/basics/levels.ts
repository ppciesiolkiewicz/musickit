/**
 * What a `level` means on each tool that takes one: the settings it stands for, easiest first. Pure data, no React.
 * A level is a short way to write those settings: the plan's parser fills them in (`src/features/plan/model/tools.ts`),
 * and a choice with levels moves a tool from one to the next (`setLevel` there). The views never see a level.
 * The ladder each tool's `level` prop describes in its `*.props.ts` is this table in words, and the plan prompt reads
 * those props: change both together.
 */
export type ToolLevel = "new" | "beginner" | "intermediate" | "advanced";
export const TOOL_LEVELS: ToolLevel[] = ["new", "beginner", "intermediate", "advanced"];
export const isToolLevel = (v: unknown): v is ToolLevel => TOOL_LEVELS.includes(v as ToolLevel);

type Ladder<T> = Record<ToolLevel, T>;

/**
 * interval-singer: the intervals asked (semitones from Do), the direction, and whether Do moves through all twelve keys.
 * The home chord first, then the leaps of the major scale, then the leaps that are hard to hear (all but the major 7th are outside the major scale), down as well as up.
 */
export const INTERVAL_SINGER_LEVELS: Ladder<{ intervals: number[]; dir: "up" | "both"; random: boolean }> = {
  new: { intervals: [4, 7], dir: "up", random: false },
  beginner: { intervals: [4, 7, 12], dir: "up", random: false },
  intermediate: { intervals: [5, 7, 9, 12], dir: "up", random: false },
  advanced: { intervals: [3, 6, 8, 10, 11], dir: "both", random: true },
};

/** interval-ears: the game's own level 1-6 (`EAR_LEVELS`, each adds intervals to the ones before). */
export const INTERVAL_EARS_LEVELS: Ladder<number> = { new: 1, beginner: 2, intermediate: 4, advanced: 6 };

/** interval-ears with kind "change": the game's own chord-change level 1-5 (`CHANGE_LEVELS`, each adds chords to the ones before): IV and V, with vi, then every chord of the key. */
export const CHORD_CHANGE_LEVELS: Ladder<number> = { new: 1, beginner: 1, intermediate: 2, advanced: 5 };

/** note-finder: the strings (as the game's letters, low E first), the frets, and whether only natural notes are asked. */
export const NOTE_FINDER_LEVELS: Ladder<{ strings: string; from: number; to: number; naturals: boolean }> = {
  new: { strings: "E,A", from: 0, to: 5, naturals: true },
  beginner: { strings: "E,A", from: 0, to: 12, naturals: true },
  intermediate: { strings: "E,A,D,G,B,e", from: 0, to: 12, naturals: false },
  advanced: { strings: "E,A,D,G,B,e", from: 0, to: 15, naturals: false },
};

/** string-singer: the drill. */
export const STRING_SINGER_LEVELS: Ladder<"strings" | "pairs" | "fifth-fret"> = { new: "strings", beginner: "strings", intermediate: "pairs", advanced: "fifth-fret" };

/** breathwork, farinelli only: the first and last count. */
export const FARINELLI_LEVELS: Ladder<{ from: number; to: number }> = {
  new: { from: 2, to: 5 },
  beginner: { from: 3, to: 8 },
  intermediate: { from: 4, to: 10 },
  advanced: { from: 4, to: 20 },
};

/**
 * finger-pattern: the order of the fingers, and the fret under finger 1 (the frets are closer together higher up). The
 * spider is 1 2 3 4 at every level: another order is no harder (user, 2026-12-12), so intermediate and advanced play the
 * beginner's spider, and a faster `bpm` is the next step.
 */
export const FINGER_PATTERN_LEVELS: Ladder<{ fingers: string; fret: number }> = {
  new: { fingers: "1234", fret: 5 },
  beginner: { fingers: "1234", fret: 1 },
  intermediate: { fingers: "1234", fret: 1 },
  advanced: { fingers: "1234", fret: 1 },
};

/** picking-drill: the strokes, the notes on each string (fewer: more string changes) and whether a string is skipped. */
export const PICKING_DRILL_LEVELS: Ladder<{ strokes: string; notesPerString: number; skip: boolean }> = {
  new: { strokes: "D", notesPerString: 4, skip: false },
  beginner: { strokes: "DU", notesPerString: 4, skip: false },
  intermediate: { strokes: "DU", notesPerString: 3, skip: false },
  advanced: { strokes: "DU", notesPerString: 2, skip: true },
};

/** clap-along: the one-bar rhythm, a pattern id of `src/features/rhythm/patterns.ts` (a test holds each to a pattern there). The beat, two hits a beat, four a beat, then hits off the beat. */
export const CLAP_ALONG_LEVELS: Ladder<string> = { new: "quarters", beginner: "eighths", intermediate: "sixteenths", advanced: "push" };

/**
 * double-stops-neck: how far up the neck the walk runs, as its first and last fret. Low on the neck, then one octave up
 * the two strings, then as far as the neck is drawn. The interval and the string pair are the tool's own, not the level's.
 */
export const DOUBLE_STOPS_NECK_LEVELS: Ladder<{ from: number; to: number }> = {
  new: { from: 0, to: 7 },
  beginner: { from: 0, to: 7 },
  intermediate: { from: 0, to: 12 },
  advanced: { from: 0, to: 17 },
};

/** staff-reading: the set of notes asked, a `ReadingSet` of `staff-reading/reading.ts` (a test holds each to a set there). The lines, the spaces, the notes outside the staff, then all of them. */
export const STAFF_READING_LEVELS: Ladder<"lines" | "spaces" | "ledger" | "all"> = { new: "lines", beginner: "spaces", intermediate: "ledger", advanced: "all" };

/**
 * vowel-guide: how far its notes climb, a `VowelClimb` of `vowel-guide/vowels.ts` (a test holds each to one there). One
 * easy note low in the voice, then from it up to the first break, then from the first break up to the second. A new or
 * beginner singer stays on the one easy note.
 */
export const VOWEL_GUIDE_LEVELS: Ladder<"one-note" | "to-break" | "across-break"> = { new: "one-note", beginner: "one-note", intermediate: "to-break", advanced: "across-break" };

/** legato-trill: the two fingers, the strong pair first and the weak pair last. */
export const LEGATO_TRILL_LEVELS: Ladder<string> = { new: "12", beginner: "13", intermediate: "23", advanced: "34" };
