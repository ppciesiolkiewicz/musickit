/**
 * Music theory for the UG browser extension (../music-theory-for-ultimate-guitar/extension, public on GitHub).
 * Built by `npm run ug-theory` into the extension's theory.js as `window.MusickitTheory`, so the overlay on an
 * Ultimate Guitar page names keys, chord numbers and scales with the same code the app draws with.
 * The extension is plain JavaScript: rebuild after changing this file or the theory code it uses.
 */
import { Chord } from "@tonaljs/tonal";
import { FAMILIES, degreeLabel, makeKeyContext, shortModeName, type KeyContext } from "../../src/features/theory/theory";
import { MODE_PAGES } from "../../src/features/theory/scales";
import { keyName, scaleHref } from "../../src/features/theory/keySlug";
import { ALL_SHAPES, OPEN_NOTE, fitsRoot, rootFretFor, shapeDifficulty, shapeFingers, shapeSemitones } from "../../src/lib/chordKit/shapeTools";

const SITE = "https://attunr.app";
const LETTER_PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ascii = (s: string) => s.replace(/♭/g, "b").replace(/♯/g, "#");
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const pretty = (s: string) => s.replace(/#/g, "♯").replace(/(?<=[A-G])b|b(?=\d)/g, "♭");

/** Pitch class of a note name: "F#", "Bb", "E". Null if unreadable. */
export function notePc(s: string): number | null {
  const m = ascii(s.trim()).match(/^([a-g])([#b]*)$/i);
  if (!m) return null;
  return mod12(LETTER_PC[m[1].toLowerCase()] + [...m[2]].reduce((n, c) => n + (c === "#" ? 1 : -1), 0));
}

interface ParsedChord {
  sym: string;
  root: number;
  pcs: number[];
  names: string[];
  minor: boolean;
  dim: boolean;
  /** what follows the root in the symbol, without a leading "m" on a minor chord and without the bass: "7sus4", "7" */
  suffix: string;
}

/** A chord symbol as UG writes it: "Am7", "D/F#", "A7sus4". Null for "N.C." and anything tonal can't read. */
export function parseChord(sym: string): ParsedChord | null {
  const [body, bass] = ascii(sym.trim()).split("/");
  const c = Chord.get(body);
  if (c.empty || !c.tonic) return null;
  const root = notePc(c.tonic);
  if (root === null) return null;
  const names = [...c.notes];
  const bassPc = bass ? notePc(bass) : null;
  if (bass && bassPc !== null && !names.some((n) => notePc(n) === bassPc)) names.push(bass);
  const halfDim = c.type === "half-diminished";
  const minor = c.quality === "Minor" || halfDim;
  const dim = c.quality === "Diminished" && !halfDim;
  let suffix = body.slice(c.tonic.length);
  if (c.quality === "Minor") suffix = suffix.replace(/^(m(?!aj)|min|-)/, "");
  if (halfDim) suffix = "ø7";
  if (dim) suffix = suffix.replace(/^(dim|°|o)/, "");
  return { sym, root, pcs: names.map((n) => notePc(n)!).filter((p) => p !== null), names: names.map(pretty), minor, dim, suffix: pretty(suffix) };
}

/** The root's pitch class, for working out how far UG's Transpose moved a chord. */
export const rootPc = (sym: string): number | null => parseChord(sym)?.root ?? null;

// ---------------------------------------------------------------- keys

export interface Key {
  pc: number;
  minor: boolean;
}

const ctxOf = (k: Key): KeyContext => makeKeyContext(k.pc, 0, k.minor ? 5 : 0);
const keyLabel = (k: Key) => `${keyName(k.pc)} ${k.minor ? "minor" : "major"}`;

/** "A♭ major" for a key, as the overlay's panels name it. */
export const keyLabelOf = (k: Key): string => keyLabel(k);

// Spelled the way UG writes chords (ASCII), with flats in the keys that use them.
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const FLAT_MAJORS = new Set([5, 10, 3, 8, 1, 6]); // F B♭ E♭ A♭ D♭ G♭

/**
 * A chord symbol moved by some semitones, spelled for the key it lands in: transposeChord("D/F#", 3, key) → "F/A".
 * The symbol is returned as it was when its root can't be read ("N.C.").
 */
export function transposeChord(sym: string, semis: number, key: Key | null): string {
  if (!mod12(semis)) return sym;
  const flats = key ? FLAT_MAJORS.has(mod12(key.pc + (key.minor ? 3 : 0))) : false;
  const names = flats ? FLAT_NAMES : SHARP_NAMES;
  const move = (note: string) => {
    const pc = notePc(note);
    return pc === null ? note : names[mod12(pc + semis)];
  };
  const m = sym.match(/^([A-G][#b♯♭]?)(.*?)(?:\/([A-G][#b♯♭]?))?$/);
  if (!m) return sym;
  return move(m[1]) + m[2] + (m[3] ? "/" + move(m[3]) : "");
}

/** A MIDI note's name, spelled for the key the way UG writes chords: noteName(70, F major) → "Bb", noteName(66, B minor) → "F#". */
export function noteName(midi: number, key: Key | null): string {
  const flats = key ? FLAT_MAJORS.has(mod12(key.pc + (key.minor ? 3 : 0))) : false;
  return (flats ? FLAT_NAMES : SHARP_NAMES)[mod12(midi)];
}

/** UG's tonality: "F#m", "Bb", "C# minor". */
export function parseKey(s: string | null | undefined): Key | null {
  const m = ascii(String(s ?? "").trim()).match(/^([a-g][#b]?)\s*(m|min|minor|maj|major)?$/i);
  if (!m) return null;
  const pc = notePc(m[1]);
  return pc === null ? null : { pc, minor: !!m[2] && /^m(in(or)?)?$/i.test(m[2]) };
}

/**
 * The notes that make a chord what it is, for fitting it to a key: the root, the 3rd and the 5th (or the 2nd or 4th of
 * a sus chord). A 6th, a 7th, a 9th or a bass note colours the chord without moving it out of the key: the A7 in a blues
 * in A has a G, but it is still the key's home chord.
 */
function core(c: ParsedChord): number[] {
  const iv = c.pcs.map((p) => mod12(p - c.root));
  const third = iv.some((v) => v === 3 || v === 4);
  return c.pcs.filter((_, i) => [0, 3, 4, 6, 7, 8].includes(iv[i]) || (!third && (iv[i] === 2 || iv[i] === 5)));
}

/**
 * How well a run of chords sits in a key: chords inside the scale, the key's own chord (more at the start and the
 * end), and each time the 5th chord, major, goes to it: E to A says A is home far more than how often E is played.
 */
function keyScore(k: Key, chords: ParsedChord[]): number {
  const ctx = ctxOf(k);
  const scale = new Set(ctx.steps.map((s) => mod12(k.pc + s)));
  const isTonic = (c: ParsedChord | undefined) => !!c && c.root === k.pc && c.minor === k.minor && !c.dim;
  const isFifth = (c: ParsedChord) => c.root === mod12(k.pc + 7) && !c.minor && !c.dim;
  let score = chords.filter((c) => core(c).every((p) => scale.has(p))).length;
  score += chords.filter((c) => isTonic(c)).length * 0.5;
  if (isTonic(chords[0])) score += 2;
  if (isTonic(chords[chords.length - 1])) score += 2;
  for (let i = 1; i < chords.length; i++) if (isTonic(chords[i]) && isFifth(chords[i - 1])) score += 1;
  return score;
}

/** How many of the chords have every note in the key's scale. */
function inScale(k: Key, chords: ParsedChord[]): number {
  const ctx = ctxOf(k);
  const scale = new Set(ctx.steps.map((s) => mod12(k.pc + s)));
  return chords.filter((c) => core(c).every((p) => scale.has(p))).length;
}

/**
 * The key the chords fit when the tab's key is likely wrong (a tab of Gm, E♭ and Cm marked G major), else null.
 * Only when clearly better: more chords in its scale, by at least 2 and a fifth of them, and a higher score. Two keys
 * with the same notes (G major and E minor) never count, so it only speaks up when the tab's key leaves chords out.
 */
function likelyKey(given: Key, chords: ParsedChord[]): Key | null {
  const best = guessKey(chords);
  if (!best || (best.pc === given.pc && best.minor === given.minor)) return null;
  const gain = inScale(best, chords) - inScale(given, chords);
  if (gain < Math.max(2, Math.ceil(chords.length / 5))) return null;
  return keyScore(best, chords) > keyScore(given, chords) ? best : null;
}

/** Every key, best fit first. Equal scores keep C first, then up by half steps, major before minor. */
function rankKeys(chords: ParsedChord[]): Key[] {
  const all: { k: Key; s: number }[] = [];
  for (let pc = 0; pc < 12; pc++) for (const minor of [false, true]) all.push({ k: { pc, minor }, s: keyScore({ pc, minor }, chords) });
  return all.sort((a, b) => b.s - a.s).map((x) => x.k); // stable
}

function guessKey(chords: ParsedChord[]): Key | null {
  return chords.length ? rankKeys(chords)[0] : null;
}

// ---------------------------------------------------------------- chord numbers

/** Roman numerals measured from the major scale, the way the app writes them: in E minor, G is ♭III and D is ♭VII. */
const NUMERALS = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];

export interface ChordInKey {
  sym: string;
  count: number;
  /** "♭VII", "iv7", "?" when the symbol can't be read */
  roman: string;
  /** chord notes with their number in the key: [{ name: "C♯", degree: "♯6" }] */
  notes: { name: string; degree: string }[];
  /** chord notes outside the key's scale */
  outside: string[];
}

function chordInKey(c: ParsedChord, k: Key, ctx: KeyContext): Omit<ChordInKey, "count" | "sym"> {
  const num = NUMERALS[mod12(c.root - k.pc)];
  const roman = (c.minor || c.dim ? num.toLowerCase() : num) + (c.dim ? "°" : "") + c.suffix;
  const scale = new Set(ctx.steps.map((s) => mod12(k.pc + s)));
  // degrees from the major scale on the same note, like the numerals: in E minor, G is ♭3
  const major = makeKeyContext(k.pc, 0, 0);
  const notes = c.names.map((name, i) => {
    const d = degreeLabel(c.pcs[i], major);
    return { name, degree: d === "R" ? "1" : d };
  });
  return { roman, notes, outside: c.names.filter((_, i) => !scale.has(c.pcs[i])) };
}

export interface ChordNumber {
  roman: string;
  inKey: boolean;
  /** chord notes with their number in the key, for the reader's chord popover */
  notes: { name: string; degree: string }[];
  outside: string[];
}

/** Number every chord symbol in a key: for the badges in the tab, which may have been transposed on the page. */
export function numberChords(syms: string[], key: Key): Record<string, ChordNumber> {
  const ctx = ctxOf(key);
  const out: Record<string, ChordNumber> = {};
  for (const sym of new Set(syms)) {
    const c = parseChord(sym);
    if (!c) continue;
    const r = chordInKey(c, key, ctx);
    out[sym] = { roman: r.roman, inKey: r.outside.length === 0, notes: r.notes, outside: r.outside };
  }
  return out;
}

// ---------------------------------------------------------------- what a chord's number says

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
/** The major scale's steps, which the numerals count from. */

/** What the part of a symbol after the root adds, for the chord popover. Keys are the suffix as parseChord gives it. */
const SUFFIX_LINES: Record<string, string> = {
  "7": "The 7 adds the ♭7 note.",
  maj7: "The maj7 adds the 7 note, a half step below the root.",
  "6": "The 6 adds the 6th note.",
  "9": "The 9 adds the ♭7 and the 9th, the 2nd note an octave up.",
  add9: "The add9 adds the 9th, the 2nd note an octave up.",
  add2: "The add2 adds the 2nd note.",
  sus4: "The sus4 swaps the 3rd for the 4th note, so the chord is neither major nor minor.",
  sus2: "The sus2 swaps the 3rd for the 2nd note, so the chord is neither major nor minor.",
  sus: "The sus swaps the 3rd for the 4th note, so the chord is neither major nor minor.",
  "7sus4": "The 7sus4 swaps the 3rd for the 4th note and adds the ♭7.",
  "5": "A power chord: only the root and the 5th, with no 3rd, so it is neither major nor minor.",
  "°7": "The 7 on a diminished chord adds a note a half step below the ♭7, so all four notes are the same distance apart.",
  "ø7": "Half-diminished: a diminished chord with the ♭7 added.",
};

export interface ChordStory {
  /** "♭VII", "iv7" */
  roman: string;
  inKey: boolean;
  /** what the number says, a sentence a line: where the chord is built, major or minor, what its suffix adds */
  lines: string[];
  notes: { name: string; degree: string }[];
  outside: string[];
}

/**
 * A chord's number in a key, said in words for the reader's chord popover: which note of the key it is built on, why
 * the numeral is upper or lower case, what a ♭ or ♯ in front means and what the suffix adds.
 */
export function explainChord(sym: string, key: Key): ChordStory | null {
  const c = parseChord(sym);
  if (!c) return null;
  const r = chordInKey(c, key, ctxOf(key));
  const tonic = keyName(key.pc);
  const home = `${tonic}${key.minor ? "m" : ""}`;
  const label = keyLabel(key);
  const step = mod12(c.root - key.pc);
  const rootName = c.names[0];
  const name = pretty(sym.split("/")[0]);
  const sus = /^(7?sus|5$)/.test(c.suffix);
  const has = (semis: number) => c.pcs.some((p) => mod12(p - c.root) === semis);
  const aug = !c.minor && !c.dim && has(8) && !has(7);
  const lines: string[] = [];
  const scale = ctxOf(key).steps.map((st) => mod12(st));
  const at = scale.indexOf(step);
  // a major or 7th chord a 5th above a chord of the key can lead to it, the way the 5th chord leads to the 1st
  const leadsTo = (plain: boolean) => {
    const target = scale.indexOf(mod12(step + 5));
    if (!plain || target < 0) return "";
    const third = mod12(scale[(target + 2) % 7] - scale[target]);
    const fifth = mod12(scale[(target + 4) % 7] - scale[target]);
    if (fifth !== 7) return ""; // not to a diminished chord
    const to = `${keyName(mod12(key.pc + scale[target]))}${third === 3 ? "m" : ""}`;
    return `It could lead to the ${ORDINALS[target]} chord, ${to}, the way the 5th chord leads to the 1st.`;
  };
  if (at >= 0) lines.push(`The ${name} chord is the ${ORDINALS[at]} chord of ${label}, with ${rootName} at its root note.`);
  else {
    lines.push(`The ${name} chord is not in ${label}: ${rootName} is not one of its notes.`);
    // it can be several of these at once: say each
    const plain = !c.minor && !c.dim && !sus && !aug;
    const parallel = { pc: key.pc, minor: !key.minor };
    if (chordInKey(c, parallel, ctxOf(parallel)).outside.length === 0)
      lines.push(`It could be borrowed from ${keyLabel(parallel)}, which sounds ${key.minor ? "brighter" : "darker"}.`);
    const lead = leadsTo(plain);
    if (lead) lines.push(lead);
    if (step === 1 && plain) lines.push(`It could be the chord a half step above the 1st chord, which leads down to ${home}.`);
    const below = scale.indexOf(mod12(step - 1));
    const above = scale.indexOf(mod12(step + 1));
    if (below >= 0 && above >= 0)
      lines.push(`It could be a passing chord between the ${ORDINALS[below]} and ${ORDINALS[above]} chords, a half step from each.`);
    if (lines.length === 1) lines.push("It could be a chord from another key, used for a change of colour.");
  }
  if (aug) lines.push("It's augmented, which means its 5th is a half step higher than in the major chord.");
  // what the chord on this note is with only the key's notes, when the song plays it another way
  let usual = "";
  if (at >= 0 && !sus) {
    const third = mod12(scale[(at + 2) % 7] - step);
    const fifth = mod12(scale[(at + 4) % 7] - step);
    const want = third === 4 ? "" : fifth === 6 ? "dim" : "m";
    const have = c.dim || c.suffix === "ø7" ? "dim" : c.minor ? "m" : "";
    if (!aug && want !== have) usual = `${rootName}${want}`;
  }
  const lead = usual && step !== 7 ? leadsTo(!c.minor && !c.dim && !sus && !aug) : "";
  const pulls = step === 7 && !c.minor && !c.dim && !sus && !aug;
  if (usual && pulls && key.minor)
    lines.push(`In ${label} it's normally ${usual}. Songs make it major so it pulls harder back to the 1st chord, ${home}.`);
  else {
    if (usual) lines.push(`In ${label} it's normally ${usual}.`);
    if (pulls) lines.push(`It pulls back to the 1st chord, ${home}.`);
  }
  if (lead) lines.push(lead);
  const extra = SUFFIX_LINES[c.dim && c.suffix === "7" ? "°7" : c.suffix];
  if (extra) lines.push(extra);
  const bass = sym.split("/")[1];
  if (bass) lines.push(`/${pretty(bass)} puts ${pretty(bass)} at the bottom of the chord.`);
  if (step === 0 && c.minor === key.minor && !c.dim && !sus && !aug) lines.push("It's the home chord, so songs in this key often end on it.");
  return { roman: r.roman, inKey: r.outside.length === 0, lines, notes: r.notes, outside: r.outside };
}

// ---------------------------------------------------------------- chord boxes

export interface ChordBox {
  /** fret on each string, low E first: 0 open, null not played */
  frets: (number | null)[];
  /** finger on each string, low E first: 1 index ... 4 pinky, 0 open or none, null not played */
  fingers: (number | null)[] | null;
}

/**
 * A playable shape for a chord symbol from the app's shape library, for the reader's popover when UG has no box for
 * the chord (the reader transposed it): an open chord when one fits, else the easiest movable shape over the most strings, lowest on the neck.
 * Null when no shape plays exactly the chord's notes, or the bass of a slash chord.
 */
export function chordBox(sym: string): ChordBox | null {
  const c = parseChord(sym.split("/")[0]);
  if (!c) return null;
  const bass = sym.includes("/") ? notePc(ascii(sym.split("/")[1])) : null;
  const want = new Set(c.pcs.map((p) => mod12(p - c.root)));
  const rank = { easy: 0, medium: 1, hard: 2 };
  let best: { box: ChordBox; score: number } | null = null;
  for (const sh of ALL_SHAPES) {
    if (!fitsRoot(sh, c.root)) continue;
    const semis = shapeSemitones(sh);
    const have = new Set(semis.filter((v): v is number => v !== null));
    if (have.size !== want.size || [...have].some((v) => !want.has(v))) continue;
    const rf = rootFretFor(sh, c.root);
    const frets = sh.f.map((v) => (v === null ? null : rf + v));
    if (bass !== null) {
      const low = frets.findIndex((f) => f !== null);
      if (mod12(OPEN_NOTE[low] + frets[low]!) !== bass) continue;
    }
    // a full chord over a few strings of it, and a shape with its fingering over one without
    const unplayed = frets.filter((f) => f === null).length;
    const score = (sh.at !== undefined ? 0 : 100) + rank[shapeDifficulty(sh)] * 10 + rf * 2 + unplayed * 6 + (sh.fg ? 0 : 30);
    if (!best || score < best.score) best = { box: { frets, fingers: shapeFingers(sh, rf) }, score };
  }
  return best?.box ?? null;
}

// ---------------------------------------------------------------- scales

export interface ScaleFit {
  name: string;
  href: string;
  /** chord notes outside it, for the closest fits when nothing holds every chord */
  outside: string[];
}

const modeTitle = (fi: number, k: number) => {
  const n = shortModeName(FAMILIES[fi].names[k]);
  return n === "Ionian" ? "major (Ionian)" : n === "Aeolian" ? "natural minor (Aeolian)" : n;
};

/** Every mode on the key's home note, ranked by how many chord notes fall outside it. */
function scalesFrom(tonic: number, chords: ParsedChord[]): ScaleFit[] {
  const pcs = new Map<number, string>();
  chords.forEach((c) => c.pcs.forEach((p, i) => pcs.has(p) || pcs.set(p, c.names[i])));
  return MODE_PAGES.map((m) => {
    const ctx = makeKeyContext(tonic, m.familyIndex, m.modeIndex);
    const scale = new Set(ctx.steps.map((s) => mod12(tonic + s)));
    return {
      name: `${keyName(tonic)} ${modeTitle(m.familyIndex, m.modeIndex)}`,
      href: SITE + scaleHref(m.slug, tonic),
      outside: [...pcs].filter(([p]) => !scale.has(p)).map(([, n]) => n),
    };
  }).sort((a, b) => a.outside.length - b.outside.length); // stable: the major modes stay first among equals
}

// ---------------------------------------------------------------- the song

export interface SongInput {
  /** UG's tonality_name: the key the song sounds in, with the capo on. Often empty. */
  tonality?: string | null;
  capo?: number;
  /** UG's tuning value, low string first ("Db Ab Db Gb Bb Eb"); absent or empty: standard */
  tuning?: string | null;
  /** every chord in the tab, in order, repeats included */
  chords: string[];
  /** the key you chose for the chord shapes ("A", "C#m"), over the tab's and the guess; absent or unreadable: none */
  key?: string | null;
}

export interface Analysis {
  /** the key the chord shapes are in: what the numbers count from */
  shapes: { name: string; pc: number; minor: boolean } | null;
  /** the key it sounds in with the capo and the tuning; null when the shapes sound as named */
  sounding: { name: string; pc: number; minor: boolean } | null;
  /**
   * semitones the tuning moves every chord from its shape (-1: a half step down); 0 for standard and a drop tuning;
   * null for an open or unusual tuning, where the chord names may be shapes or sounds
   */
  tuningShift: number | null;
  /**
   * "ug": UG gave the key. "ug-shapes": UG's key fits the shapes, not the sound. "guess": from the chords.
   * "user": you chose it (SongInput.key).
   */
  keyFrom: "ug" | "ug-shapes" | "guess" | "user" | "none";
  /** the key the tab gives or the guess, as `shapes` would be with no key chosen, and where it came from */
  auto: { name: string; pc: number; minor: boolean; from: "ug" | "ug-shapes" | "guess" } | null;
  /** the keys the chords fit best, best first (four), in the frame of `shapes`: for the key picker */
  candidates: { name: string; pc: number; minor: boolean }[];
  /** the key the chords fit when the tab's key is likely wrong, in the same frame as `shapes`; else null */
  likely: { name: string; pc: number; minor: boolean } | null;
  chords: ChordInKey[];
  unread: string[];
  /** scales on the home note that hold every chord; empty when none does */
  fits: ScaleFit[];
  /** the nearest ones when none holds every chord */
  closest: ScaleFit[];
  pentatonic: ScaleFit | null;
}

const STANDARD = [4, 9, 2, 7, 11, 4]; // E A D G B E

/**
 * How far a tuning moves every chord from the shape played: the same move on the top five strings of six, so a drop
 * tuning (only the lowest string lower) counts as the strings above it. 0 for standard or none given; null when the
 * strings move by different amounts (open G, DADGAD) or there aren't six.
 */
export function tuningShift(tuning: string | null | undefined): number | null {
  const notes = String(tuning ?? "").trim().split(/\s+/).filter(Boolean);
  if (!notes.length) return 0;
  if (notes.length !== 6) return null;
  const pcs = notes.map(rootPc);
  if (pcs.some((p) => p === null)) return null;
  const moves = new Set(pcs.slice(1).map((p, i) => mod12(p! - STANDARD[i + 1])));
  if (moves.size !== 1) return null;
  const m = [...moves][0];
  return m > 6 ? m - 12 : m; // the nearer way: E♭ standard is -1, not +11
}

export function analyse(input: SongInput): Analysis {
  const capo = Math.max(0, Math.round(input.capo ?? 0));
  const tune = tuningShift(input.tuning);
  const move = capo + (tune ?? 0); // semitones from the shapes to the sound
  const parsed = input.chords.map((s) => ({ s, c: parseChord(s) }));
  const chords = parsed.flatMap((p) => (p.c ? [p.c] : []));
  const unread = [...new Set(parsed.filter((p) => !p.c).map((p) => p.s))];

  const ug = parseKey(input.tonality);
  let shapes: Key | null = null;
  let keyFrom: Analysis["keyFrom"] = "none";
  if (ug) {
    // UG's key is the sounding key. When the chords sit better in it than in the shapes key under the capo and
    // the tuning, whoever typed it gave the shapes key instead.
    const under = { pc: mod12(ug.pc - move), minor: ug.minor };
    if (mod12(move) && chords.length && keyScore(ug, chords) > keyScore(under, chords)) [shapes, keyFrom] = [ug, "ug-shapes"];
    else [shapes, keyFrom] = [under, "ug"];
  } else {
    shapes = guessKey(chords);
    if (shapes) keyFrom = "guess";
  }

  const named = (k: Key) => ({ name: keyLabel(k), pc: k.pc, minor: k.minor });
  const auto = shapes && keyFrom !== "none" ? { ...named(shapes), from: keyFrom as "ug" | "ug-shapes" | "guess" } : null;
  const candidates = chords.length ? rankKeys(chords).slice(0, 4).map(named) : [];
  const chosen = chords.length ? parseKey(input.key) : null;
  if (chosen) [shapes, keyFrom] = [chosen, "user"];
  if (!shapes)
    return { shapes: null, sounding: null, tuningShift: tune, keyFrom, auto, candidates, likely: null, chords: [], unread, fits: [], closest: [], pentatonic: null };
  const likely = keyFrom === "ug" || keyFrom === "ug-shapes" ? likelyKey(shapes, chords) : null;

  const ctx = ctxOf(shapes);
  const counts = new Map<string, number>();
  for (const c of chords) counts.set(c.sym, (counts.get(c.sym) ?? 0) + 1);
  const firsts = [...new Map(chords.map((c) => [c.sym, c])).values()];
  const all = scalesFrom(shapes.pc, firsts);
  const fits = all.filter((s) => !s.outside.length);
  const pent = shapes.minor ? "minor-pentatonic" : "major-pentatonic";

  return {
    shapes: named(shapes),
    sounding: mod12(move) ? named({ pc: mod12(shapes.pc + move), minor: shapes.minor }) : null,
    tuningShift: tune,
    keyFrom,
    auto,
    candidates,
    likely: likely && named(likely),
    chords: firsts.map((c) => ({ sym: c.sym, count: counts.get(c.sym) ?? 0, ...chordInKey(c, shapes!, ctx) })),
    unread,
    fits,
    closest: fits.length ? [] : all.slice(0, 2),
    pentatonic: { name: `${keyName(shapes.pc)} ${shapes.minor ? "minor" : "major"} pentatonic`, href: SITE + scaleHref(pent, shapes.pc), outside: [] },
  };
}

// ---------------------------------------------------------------- UG's Transpose

/**
 * How many semitones UG's Transpose has moved the chords on the page.
 * UG only draws the chords of the lines near the screen, so `shown` is a run from the middle of `written`, not its
 * start: the answer is the shift that makes the shown roots a run of the written ones. `prefer` (the last answer) is
 * tried first, so a short run that fits more than one shift keeps it. Null when no shift fits (UG's Simplify swaps
 * the chords themselves).
 */
export function findShift(written: string[], shown: string[], prefer = 0): number | null {
  const roots = (syms: string[]) => syms.map(rootPc).filter((p): p is number => p !== null);
  const w = roots(written);
  const s = roots(shown);
  if (!s.length) return prefer;
  const fits = (k: number) => {
    const moved = s.map((p) => mod12(p - k));
    for (let i = 0; i + moved.length <= w.length; i++) if (moved.every((p, j) => w[i + j] === p)) return true;
    return false;
  };
  for (const k of [...new Set([mod12(prefer), 0, ...Array.from({ length: 12 }, (_, i) => i)])]) if (fits(k)) return k;
  return null;
}

// ---------------------------------------------------------------- drums

// The Reader view's Metronome can play the app's drum machine and its grooves (one 4/4 bar each): the same sounds,
// built from oscillators and noise, so nothing is downloaded.
export { DRUMS } from "../../src/features/instruments/sequencer/sequencer";
export { GROOVES, DRUM_LANE_IDS } from "../../src/features/instruments/sequencer/grooves";
export { detectPitch, hzToNote, createSmoother } from "../../src/features/tuner/pitch";
export { readHz, resolveChoice, sanitiseChoice, withInstrument, TUNER_INSTRUMENTS, DEFAULT_CHOICE } from "../../src/features/tuner/choice";
