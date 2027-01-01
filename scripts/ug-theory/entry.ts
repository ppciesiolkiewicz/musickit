/**
 * Music theory for the UG browser extension (../music-theory-for-ultimate-guitar/extension, public on GitHub).
 * Built by `npm run ug-theory` into the extension's theory.js as `window.MusickitTheory`, so the overlay on an
 * Ultimate Guitar page names keys, chord numbers and scales with the same code the app draws with.
 * The extension is plain JavaScript: rebuild after changing this file or the theory code it uses.
 */
import { Chord } from "@tonaljs/tonal";
import { FAMILIES, MAJOR, TRIAD_SUFFIX, degreeLabel, makeKeyContext, shortModeName, spell, type KeyContext } from "../../src/features/theory/theory";
import { MODE_PAGES, findModePage, type ModePage } from "../../src/features/theory/scales";
import { keyName, scaleHref } from "../../src/features/theory/keySlug";
import { INSTRUMENTS, type InstrumentId, type Tuning, type TunerString } from "../../src/features/theory/tunings";
import { hzToNote, nearestString } from "../../src/features/tuner/pitch";
import * as tunerChoice from "../../src/features/tuner/choice";
import { ALL_SHAPES, OPEN_MIDI, OPEN_NOTE, fitsRoot, rootFretFor, shapeDifficulty, shapeFingers, shapeSemitones } from "../../src/lib/chordKit/shapeTools";

const SITE = "https://attunr.app";
const LETTER_PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ascii = (s: string) => s.replace(/♭/g, "b").replace(/♯/g, "#");
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const pretty = (s: string) => s.replace(/#/g, "♯").replace(/(?<=[A-G]b*)b|b(?=\d)/g, "♭");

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
  /** its 3rd is minor: true for a minor key and for a mode like Dorian */
  minor: boolean;
  /** the scale it counts in when that isn't plain major or natural minor: a slug from KEY_SCALES ("dorian") */
  mode?: string;
  /** for a minor key on G♯/A♭ or C♯/D♭: named with the flat, as the tab writes it. Without it, the sharp. */
  flat?: boolean;
}

/** The minor keys players and UG write with a sharp (G♯m, C♯m), where the app's pages say A♭ and D♭: the name and its letter in "CDEFGAB". */
const SHARP_MINORS = new Map([[1, { name: "C♯", letter: 0 }], [8, { name: "G♯", letter: 4 }]]);
const sharpTonic = (k: Key) => (k.minor && !k.flat ? SHARP_MINORS.get(mod12(k.pc)) : undefined);
/** The key's home note, spelled for the key: "G♯" in G♯ minor, "A♭" in A♭ major. */
const homeName = (k: Key): string => sharpTonic(k)?.name ?? keyName(k.pc);

/** The scales a key can be chosen in, grouped for the key picker. "major" and "minor" are the plain keys; the rest are modes. */
export const KEY_SCALES: { group: string; scales: { id: string; name: string }[] }[] = [
  { group: "Major and minor", scales: [{ id: "major", name: "Major" }, { id: "minor", name: "Minor" }] },
  ...[
    { group: "Modes", ids: ["dorian", "phrygian", "lydian", "mixolydian", "locrian"] },
    { group: "Other minor scales", ids: ["harmonic-minor", "melodic-minor", "hungarian-minor"] },
    // the ones with a plain major or minor chord on their home note, so a song can sit in them
    { group: "More scales", ids: ["phrygian-dominant", "lydian-dominant", "mixolydian-flat-6", "dorian-sharp-4", "double-harmonic-major"] },
  ].map(({ group, ids }) => ({ group, scales: ids.map((id) => ({ id, name: findModePage(id)!.name })) })),
];
const MODES = new Map<string, ModePage>(
  KEY_SCALES.slice(1).flatMap((g) => g.scales.map(({ id }) => [id, findModePage(id)!] as const)),
);

const ctxOf = (k: Key): KeyContext => {
  const m = k.mode ? MODES.get(k.mode) : undefined;
  const ctx = m ? makeKeyContext(k.pc, m.familyIndex, m.modeIndex) : makeKeyContext(k.pc, 0, k.minor ? 5 : 0);
  const sharp = sharpTonic(k);
  if (!sharp) return ctx;
  const names = spell(sharp.letter, mod12(k.pc), ctx.steps);
  return { ...ctx, names, chords: ctx.chords.map((c, d) => ({ ...c, root: names[d] })) };
};
/** A scale's name after its home note: "A harmonic minor", "D Dorian". */
const inName = (name: string) => name.replace(/^(Harmonic|Melodic|Double)/, (w) => w.toLowerCase());
const keyLabel = (k: Key) => `${homeName(k)} ${k.mode && MODES.has(k.mode) ? inName(MODES.get(k.mode)!.name) : k.minor ? "minor" : "major"}`;

/** The key's seven notes, as semitones above its home note. */
export const keySteps = (k: Key): number[] => ctxOf(k).steps;

/** "A♭ major" for a key, as the overlay's panels name it. */
export const keyLabelOf = (k: Key): string => keyLabel(k);

// Spelled the way UG writes chords (ASCII), with flats in the keys that use them.
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const FLAT_MAJORS = new Set([5, 10, 3, 8, 1, 6]); // F B♭ E♭ A♭ D♭ G♭

/** Whether the key writes its notes with flats: by the major key with the same notes, or the nearest to them (D Dorian: C major; A harmonic minor: A minor's). */
function usesFlats(key: Key | null): boolean {
  if (!key) return false;
  const m = key.mode ? MODES.get(key.mode) : undefined;
  const family = m && FAMILIES[m.familyIndex];
  if (!m || !family || family.scales) return FLAT_MAJORS.has(mod12(key.pc + (key.minor ? 3 : 0)));
  const parent = key.pc - family.parent[m.modeIndex];
  return FLAT_MAJORS.has(mod12(parent + (family.id === "major" ? 0 : 3)));
}

/**
 * A chord symbol moved by some semitones, spelled for the key it lands in: transposeChord("D/F#", 3, key) → "F/A".
 * The symbol is returned as it was when its root can't be read ("N.C.").
 */
export function transposeChord(sym: string, semis: number, key: Key | null): string {
  if (!mod12(semis)) return sym;
  const names = usesFlats(key) ? FLAT_NAMES : SHARP_NAMES;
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
  return (usesFlats(key) ? FLAT_NAMES : SHARP_NAMES)[mod12(midi)];
}

/** UG's tonality ("F#m", "Bb", "C# minor") or a key you chose, which can also name a scale from KEY_SCALES: "D dorian". */
export function parseKey(s: string | null | undefined): Key | null {
  const [, note, scale] = ascii(String(s ?? "").trim()).match(/^([a-g][#b]?)\s+(\S+)$/i) ?? [];
  const mode = scale?.toLowerCase();
  if (mode && MODES.has(mode)) {
    const pc = notePc(note)!;
    return withFlat(note, { pc, minor: ctxOf({ pc, minor: false, mode }).steps[2] === 3, mode });
  }
  const m = ascii(String(s ?? "").trim()).match(/^([a-g][#b]?)\s*(m|min|minor|maj|major)?$/i);
  if (!m) return null;
  const pc = notePc(m[1]);
  return pc === null ? null : withFlat(m[1], { pc, minor: !!m[2] && /^m(in(or)?)?$/i.test(m[2]) });
}
/** A minor key written "Abm" or "Dbm" keeps its flat. */
const withFlat = (note: string, k: Key): Key => (k.minor && SHARP_MINORS.has(k.pc) && /b$/.test(note) ? { ...k, flat: true } : k);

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

/**
 * A major key whose chords use the ♭7 (D, C and G at home on D) as Mixolydian, else the key as it is. The ♭7 has to
 * show up in at least as many chords as the major 7th does, so one ♭VII among many V chords leaves the key major.
 * Like `core`, it goes by the triads: the A7 in a blues in A doesn't count.
 */
function withFlat7(k: Key, chords: ParsedChord[]): Key {
  if (k.minor || k.mode) return k;
  const mixolydian: Key = { ...k, mode: "mixolydian" };
  const flat7 = chords.some((c) => core(c).includes(mod12(k.pc + 10)) && inScale(mixolydian, [c]));
  return flat7 && inScale(mixolydian, chords) >= inScale(k, chords) ? mixolydian : k;
}

/**
 * Every key, best fit first, a major one as Mixolydian when its chords use the ♭7. The home note is chosen first, by
 * the plain keys. Equal scores keep C first, then up by half steps, major before minor.
 */
function rankKeys(chords: ParsedChord[]): Key[] {
  const all: { k: Key; s: number }[] = [];
  for (let pc = 0; pc < 12; pc++) for (const minor of [false, true]) all.push({ k: { pc, minor }, s: keyScore({ pc, minor }, chords) });
  const [best, ...rest] = all.sort((a, b) => b.s - a.s).map((x) => x.k); // stable
  const home = withFlat7(best, chords);
  // the plain major key stays next to its Mixolydian, one click away in the key picker
  return [home, ...(home.mode ? [best] : []), ...rest.map((k) => withFlat7(k, chords))];
}

function guessKey(chords: ParsedChord[]): Key | null {
  return chords.length ? rankKeys(chords)[0] : null;
}

// ---------------------------------------------------------------- chord numbers

/** Roman numerals measured from the major scale, the way the app writes them: in E minor, G is ♭III and D is ♭VII. */
const NUMERALS = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];

/** The number of a step of the key's own scale, from the major scale: "♯4" in Lydian, "♭5" in Locrian. Null for a step outside it. */
function ownDegree(step: number, ctx: KeyContext): string | null {
  const d = ctx.steps.indexOf(step);
  if (d < 0) return null;
  const by = step - MAJOR[d];
  return (by < 0 ? "♭".repeat(-by) : "♯".repeat(by)) + (d + 1);
}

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
  const own = ownDegree(mod12(c.root - k.pc), ctx);
  const num = own ? own.replace(/\d/, (d) => ["I", "II", "III", "IV", "V", "VI", "VII"][Number(d) - 1]) : NUMERALS[mod12(c.root - k.pc)];
  const roman = (c.minor || c.dim ? num.toLowerCase() : num) + (c.dim ? "°" : "") + c.suffix;
  const scale = new Set(ctx.steps.map((s) => mod12(k.pc + s)));
  // degrees from the major scale on the same note, like the numerals: in E minor, G is ♭3
  const major = makeKeyContext(k.pc, 0, 0);
  const notes = c.names.map((name, i) => {
    const d = ownDegree(mod12(c.pcs[i] - k.pc), ctx) ?? degreeLabel(c.pcs[i], major);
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

/**
 * What the part of a symbol after the root does to the chord, naming the notes: `n(10)` is the chord's note 10
 * semitones above its root. Keys are the suffix as parseChord gives it.
 */
const SUFFIX_LINES: Record<string, (n: (semis: number) => string) => string> = {
  "7": (n) => `The 7 adds the ${n(10)} note.`,
  maj7: (n) => `The maj7 adds the ${n(11)} note.`,
  "6": (n) => `The 6 adds the ${n(9)} note.`,
  "9": (n) => `The 9 adds the ${n(10)} and ${n(2)} notes.`,
  add9: (n) => `The add9 adds the ${n(2)} note.`,
  add2: (n) => `The add2 adds the ${n(2)} note.`,
  sus4: (n) => `The ${n(5)} note replaces the 3rd, so the chord is neither major nor minor.`,
  sus2: (n) => `The ${n(2)} note replaces the 3rd, so the chord is neither major nor minor.`,
  sus: (n) => `The ${n(5)} note replaces the 3rd, so the chord is neither major nor minor.`,
  "7sus4": (n) => `The ${n(5)} note replaces the 3rd, so the chord is neither major nor minor. The 7 adds the ${n(10)} note.`,
  "5": () => "It's a power chord: only the root and the 5th, so it is neither major nor minor.",
  "°7": (n) => `The 7 adds the ${n(9)} note.`,
  "ø7": (n) => `It's a diminished chord with the ${n(10)} note added.`,
};

export interface ChordStory {
  /** "♭VII", "iv7" */
  roman: string;
  inKey: boolean;
  /** what the chord does in the key, a line each: its place, where it can lead or come from, what its suffix adds */
  lines: string[];
  notes: { name: string; degree: string }[];
  outside: string[];
}

/** Spellings few players know by sight: a chord on one is named the way UG writes it (E, not F♭), and a note gets its plain name beside it. */
const ODD_NAME = /^(E♯|B♯|C♭|F♭)$|♯♯|♭♭/;

/**
 * What a chord does in a key, for the chord popover: its place in the key or why it can be there from outside, where it
 * leads, and what its suffix adds. The popover's heading already gives the chord, its numeral and the key, so nothing
 * here explains the numeral.
 */
export function explainChord(sym: string, key: Key): ChordStory | null {
  const c = parseChord(sym);
  if (!c) return null;
  const ctx = ctxOf(key);
  const r = chordInKey(c, key, ctx);
  const label = keyLabel(key);
  const step = mod12(c.root - key.pc);
  const scale = ctx.steps;
  const at = scale.indexOf(step);
  const sus = /^(7?sus|5$)/.test(c.suffix);
  const noteAt = (semis: number) => {
    const name = c.names[c.pcs.findIndex((p) => mod12(p - c.root) === semis)];
    return name && ODD_NAME.test(name) ? `${name} (${keyName(notePc(name)!)})` : name; // "B♭♭ (A)"
  };
  const aug = !c.minor && !c.dim && !!noteAt(8) && !noteAt(7);
  const plain = !c.minor && !c.dim && !sus && !aug;
  const lines: string[] = [];

  // the key's own chord on one of its notes: "Am", "Bdim"; null for the unnamed ones some scales make
  const own = (d: number): string | null => {
    const { tri, root } = ctx.chords[d];
    return tri === "other" ? null : (ODD_NAME.test(root) ? keyName(mod12(key.pc + scale[d])) : root) + TRIAD_SUFFIX[tri];
  };
  const home = own(0) ?? homeName(key);
  // a major or 7th chord a 5th above a chord of the key can lead to it, the way the 5th chord leads to the 1st
  const target = scale.indexOf(mod12(step + 5));
  const leads = plain && step !== 7 && target >= 0 && ["maj", "min"].includes(ctx.chords[target].tri);
  const lead = target === 0 ? "" : `It can lead to the ${ORDINALS[target]} chord, ${target >= 0 ? own(target) : ""}.`;
  // the same home note's minor or major key, when it has this chord
  const parallels: Key[] = [{ pc: key.pc, minor: key.minor }, { pc: key.pc, minor: !key.minor }].slice(key.mode ? 0 : 1);
  const from = parallels.find((k) => !chordInKey(c, k, ctxOf(k)).outside.length);
  const borrowed = from && `It's a chord of ${keyLabel(from)}${from.minor === key.minor ? "" : `, which sounds ${key.minor ? "brighter" : "darker"}`}.`;

  if (at >= 0) {
    // what the key makes of this note, when the song plays it another way
    const { tri } = ctx.chords[at];
    const have = c.dim || c.suffix === "ø7" ? "dim" : c.minor ? "min" : "maj";
    const usual = !sus && !aug && tri !== "other" && tri !== have;
    if (usual) lines.push(`In ${label} the ${ORDINALS[at]} chord is normally ${c.names[0]}${TRIAD_SUFFIX[tri]}.`);
    else if (at === 0 && !sus && !aug) lines.push(`This is the 1st chord of ${label}, the home chord that songs in this key often end on.`);
    else lines.push(`This is the ${ORDINALS[at]} chord of ${label}.`);
    if (ctx.names[at] !== c.names[0]) lines.push(`The key's ${ORDINALS[at]} note is ${ctx.names[at]}, the same note as ${c.names[0]}.`);
    if (step === 7 && plain) lines.push(usual ? `Played major, it pulls harder back to the home chord, ${home}.` : `It pulls back to the home chord, ${home}.`);
    else if (usual) {
      if (borrowed) lines.push(borrowed);
      if (leads && lead) lines.push(lead);
    }
  } else {
    lines.push(`This chord is from outside ${label}.`);
    if (borrowed) lines.push(borrowed);
    if (leads && lead) lines.push(lead);
    if (step === 1 && plain) lines.push(`It can move down a half step to the home chord, ${home}.`);
    // with nothing better to say: it sits between two chords of the key
    const [below, above] = [scale.indexOf(mod12(step - 1)), scale.indexOf(mod12(step + 1))];
    if (lines.length === 1 && below >= 0 && above >= 0 && own(below) && own(above))
      lines.push(`It can be a passing chord between ${own(below)} and ${own(above)}.`);
  }
  if (aug) lines.push(`Its 5th, ${noteAt(8)}, is a half step higher than in the major chord.`);
  const extra = SUFFIX_LINES[c.dim && c.suffix === "7" ? "°7" : c.suffix];
  if (extra) lines.push(extra(noteAt));
  const bass = sym.split("/")[1];
  if (bass) lines.push(`Play ${pretty(bass)} as the lowest note.`);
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
 * Every playable shape for a chord symbol from the app's shape library, for the reader's popover: the only shapes a chord
 * has when UG has no box for it (the reader transposed it). Open chords first, then the easiest movable shapes over the
 * most strings, lowest on the neck. A slash chord takes the shapes with its bass note at the bottom and ones made by
 * adding it. Empty when no shape plays exactly the chord's notes.
 */
export function chordBoxes(sym: string): ChordBox[] {
  const c = parseChord(sym.split("/")[0]);
  if (!c) return [];
  const bass = sym.includes("/") ? notePc(sym.split("/")[1]) : null;
  const want = new Set(c.pcs.map((p) => mod12(p - c.root)));
  const rank = { easy: 0, medium: 1, hard: 2 };
  const found: { box: ChordBox; score: number }[] = [];
  for (const sh of ALL_SHAPES) {
    if (!fitsRoot(sh, c.root)) continue;
    const have = new Set(shapeSemitones(sh).filter((v): v is number => v !== null));
    if (have.size !== want.size || [...have].some((v) => !want.has(v))) continue;
    const rf = rootFretFor(sh, c.root);
    const frets = sh.f.map((v) => (v === null ? null : rf + v));
    // a full chord over a few strings of it, and a shape with its fingering over one without
    const unplayed = frets.filter((f) => f === null).length;
    const score = (sh.at !== undefined ? 0 : 100) + rank[shapeDifficulty(sh)] * 10 + rf * 2 + unplayed * 6 + (sh.fg ? 0 : 30);
    const low = frets.findIndex((f) => f !== null);
    if (bass === null || mod12(OPEN_NOTE[low] + frets[low]!) === bass) found.push({ box: { frets, fingers: shapeFingers(sh, rf) }, score });
    else for (const box of withBass(frets, bass, new Set(c.pcs))) found.push({ box, score: score + 20 });
  }
  const seen = new Set<string>();
  return found
    .sort((a, b) => a.score - b.score) // stable
    .map((x) => x.box)
    .filter((b) => !seen.has(b.frets.join()) && !!seen.add(b.frets.join()));
}

/**
 * A shape with another note at the bottom (D → D/F♯, 2 x 0 2 3 2): the bass goes on one of the low strings, near the
 * other fingers, and the strings under it stay quiet. Only shapes that keep every chord note and that four fingers can
 * hold within four frets. No fingering: the library has none for these.
 */
function withBass(frets: (number | null)[], bass: number, chord: Set<number>): ChordBox[] {
  const out: ChordBox[] = [];
  for (let s = 0; s < 3; s++) {
    const first = mod12(bass - OPEN_NOTE[s]);
    for (const f of [first, first + 12]) {
      const next = frets.map((v, i) => (i < s ? null : i === s ? f : v));
      const pcs = new Set(next.flatMap((v, i) => (v === null ? [] : [mod12(OPEN_NOTE[i] + v)])));
      if ([...chord].some((p) => !pcs.has(p))) continue;
      if (next.some((v, i) => i > s && v !== null && OPEN_MIDI[i] + v <= OPEN_MIDI[s] + f)) continue;
      const held = next.filter((v): v is number => !!v);
      const low = Math.min(...held);
      if (held.length && Math.max(...held) - low > 3) continue;
      // with no open string, finger 1 can hold every string at the lowest fret
      const barre = next.includes(0) ? 0 : held.filter((v) => v === low).length - 1;
      if (held.length - barre > 4) continue;
      out.push({ frets: next, fingers: null });
    }
  }
  return out;
}

/** The first of the app's shapes for a chord symbol, or null when it has none. */
export const chordBox = (sym: string): ChordBox | null => chordBoxes(sym)[0] ?? null;

// ---------------------------------------------------------------- scales

export interface ScaleFit {
  name: string;
  href: string;
  /** chord notes outside it, for the closest fits when nothing holds every chord */
  outside: string[];
}

const modeTitle = (fi: number, k: number) => {
  const n = shortModeName(FAMILIES[fi].names[k]);
  return n === "Ionian" ? "major (Ionian)" : n === "Aeolian" ? "natural minor (Aeolian)" : inName(n);
};

/** Every mode on the key's home note, ranked by how many chord notes fall outside it; the scale you chose first among equals. */
function scalesFrom(key: Key, chords: ParsedChord[]): ScaleFit[] {
  const { pc: tonic, mode } = key;
  const pcs = new Map<number, string>();
  chords.forEach((c) => c.pcs.forEach((p, i) => pcs.has(p) || pcs.set(p, c.names[i])));
  return [...MODE_PAGES].sort((a, b) => Number(b.slug === mode) - Number(a.slug === mode)).map((m) => {
    const ctx = makeKeyContext(tonic, m.familyIndex, m.modeIndex);
    const scale = new Set(ctx.steps.map((s) => mod12(tonic + s)));
    return {
      name: `${homeName(key)} ${modeTitle(m.familyIndex, m.modeIndex)}`,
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
  /** the key you chose for the chord shapes ("A", "C#m", "D dorian"), over the tab's and the guess; absent or unreadable: none */
  key?: string | null;
}

export type NamedKey = Key & { name: string };

export interface Analysis {
  /** the key the chord shapes are in: what the numbers count from */
  shapes: NamedKey | null;
  /** the key it sounds in with the capo and the tuning; null when the shapes sound as named */
  sounding: NamedKey | null;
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
  auto: (NamedKey & { from: "ug" | "ug-shapes" | "guess" }) | null;
  /** the keys the chords fit best, best first (four), in the frame of `shapes`: for the key picker */
  candidates: NamedKey[];
  /** the key the chords fit when the tab's key is likely wrong, in the same frame as `shapes`; else null */
  likely: NamedKey | null;
  chords: ChordInKey[];
  unread: string[];
  /** scales on the home note that hold every chord; empty when none does */
  fits: ScaleFit[];
  /** the nearest ones when none holds every chord */
  closest: ScaleFit[];
  /** the scale to start a solo with: the pentatonic on the home note, or the key's own scale when the pentatonic has notes outside it */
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

  // A♭ minor or G♯ minor: whichever the tab's chords write, else its key, else the sharp.
  const written = (re: RegExp) => chords.filter((c) => re.test(ascii(c.sym))).length;
  const [flats, sharps] = [written(/^[AD]b/), written(/^[GC]#/)];
  const flat = flats === sharps ? !!parseKey(input.tonality)?.flat : flats > sharps;
  const named = (k: Key, asWritten = true) => {
    const { flat: _, ...plain } = k;
    const key: Key = asWritten && flat && k.minor && SHARP_MINORS.has(mod12(k.pc)) ? { ...plain, flat } : plain;
    return { ...key, name: keyLabel(key) };
  };
  const auto = shapes && keyFrom !== "none" ? { ...named(shapes), from: keyFrom as "ug" | "ug-shapes" | "guess" } : null;
  const candidates = chords.length ? rankKeys(chords).slice(0, 4).map((k) => named(k)) : [];
  const chosen = chords.length ? parseKey(input.key) : null;
  if (chosen) [shapes, keyFrom] = [chosen, "user"];
  if (!shapes)
    return { shapes: null, sounding: null, tuningShift: tune, keyFrom, auto, candidates, likely: null, chords: [], unread, fits: [], closest: [], pentatonic: null };
  const likely = keyFrom === "ug" || keyFrom === "ug-shapes" ? likelyKey(shapes, chords) : null;

  shapes = named(shapes);
  const ctx = ctxOf(shapes);
  const counts = new Map<string, number>();
  for (const c of chords) counts.set(c.sym, (counts.get(c.sym) ?? 0) + 1);
  const firsts = [...new Map(chords.map((c) => [c.sym, c])).values()];
  const all = scalesFrom(shapes, firsts);
  const fits = all.filter((s) => !s.outside.length);
  const pent = shapes.minor ? "minor" : "major";
  const pentFits = (shapes.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).every((s) => ctx.steps.includes(s));

  return {
    shapes: named(shapes),
    sounding: mod12(move) ? named({ ...shapes, pc: mod12(shapes.pc + move) }, false) : null,
    tuningShift: tune,
    keyFrom,
    auto,
    candidates,
    likely: likely && named(likely),
    chords: firsts.map((c) => ({ sym: c.sym, count: counts.get(c.sym) ?? 0, ...chordInKey(c, shapes!, ctx) })),
    unread,
    fits,
    closest: fits.length ? [] : all.slice(0, 2),
    pentatonic: pentFits
      ? { name: `${homeName(shapes)} ${pent} pentatonic`, href: SITE + scaleHref(`${pent}-pentatonic`, shapes.pc), outside: [] }
      : { name: keyLabel(shapes), href: SITE + scaleHref(shapes.mode!, shapes.pc), outside: [] },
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

// ---------------------------------------------------------------- metronome and recorder

// The metronome of Reader view and of the toolbar popover: the app's click, or its drum machine and grooves in 4/4 and 3/4. The
// sounds are built from oscillators and noise, so nothing is downloaded.
export { Metro, METRO_CSS, METRO_MIN_BPM, METRO_MAX_BPM, barBeatsFor, mountMetroPanel, metroDots, lightDots } from "./metro";
// Reader view's recorder.
export { Recorder, isSilent, wavOf } from "./recorder";
export { detectPitch, hzToNote, createSmoother } from "../../src/features/tuner/pitch";
export { sanitiseChoice, withInstrument, TUNER_INSTRUMENTS, DEFAULT_CHOICE } from "../../src/features/tuner/choice";

// ---------------------------------------------------------------- the song's tuning

/** One string of the song's tuning beside the same string in standard tuning. */
export interface SongString {
  /** 1 is the thinnest string, as players count them */
  number: number;
  /** as the tab spells it: "E♭" */
  note: string;
  standard: string;
  /** semitones from standard: -4 is four semitones lower */
  move: number;
}

export interface SongTuning {
  /** "C standard", or the tab's own name when attunr has no preset with these notes */
  name: string;
  /** "C F A♯ D♯ G C", low string first, spelled as the tab does */
  notes: string;
  /** the tab doesn't give one, so this is standard tuning */
  assumed: boolean;
  /** what the tuner is set to; null when the notes can't be read or aren't on an instrument it knows */
  instrument: InstrumentId | null;
  tuning: Tuning | null;
  /** low string first; empty with no tuning */
  strings: SongString[];
}

// Standard tunings to count from, low string first, by how many strings the tab names. The tab gives no octaves.
const STANDARDS: { id: InstrumentId; midi: number[] }[] = [
  { id: "guitar", midi: [40, 45, 50, 55, 59, 64] },
  { id: "guitar", midi: [35, 40, 45, 50, 55, 59, 64] },
  { id: "bass", midi: [28, 33, 38, 43] },
  { id: "bass", midi: [23, 28, 33, 38, 43] },
  { id: "ukulele", midi: [67, 60, 64, 69] },
];

// A string is tuned down further than up, so a note reads as up to 8 semitones below its standard note or 3 above.
const moveFrom = (midi: number, pc: number) => ((mod12(pc - midi) + 8) % 12) - 8;
const stringOf = (midi: number): TunerString => ({ name: SHARP_NAMES[mod12(midi)], octave: Math.floor(midi / 12) - 1, midi });

/**
 * The tuning a tab gives ("C F A# D# G C"), matched with the tuner's presets by its notes, not its name, and each
 * string beside standard tuning. With none given it's standard tuning for the tab's instrument, marked as assumed.
 * `type` is UG's kind of tab ("Chords", "Ukulele Chords", "Bass Tabs").
 */
export function songTuning(given: { name?: string | null; value?: string | null } | null | undefined, type = ""): SongTuning {
  const kind: InstrumentId = /ukulele/i.test(type) ? "ukulele" : /bass/i.test(type) ? "bass" : "guitar";
  const value = String(given?.value ?? "").trim();
  const words = value ? value.split(/[\s,-]+/) : STANDARDS.find((x) => x.id === kind)!.midi.map((m) => SHARP_NAMES[mod12(m)]);
  const notes = words.map((w) => pretty(w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  const pcs = words.map(notePc);
  const own = String(given?.name ?? "").trim();
  const spelled = (x: string) => ascii(x).toLowerCase().replace(/[^a-g#]/g, "");
  // UG often names a tuning by its notes: that says nothing the notes don't.
  const fallback = own && spelled(own) !== spelled(value) && !/^custom$/i.test(own) ? own : "Custom tuning";
  const fits = STANDARDS.filter((x) => x.midi.length === words.length && (words.length !== 4 || kind === "guitar" || x.id === kind));
  if (!fits.length || pcs.some((p) => p === null)) return { name: fallback, notes, assumed: false, instrument: null, tuning: null, strings: [] };
  // Four strings on a tab that doesn't say its instrument: the one the notes sit closest to.
  const far = (x: { midi: number[] }) => x.midi.reduce((n, m, i) => n + Math.abs(moveFrom(m, pcs[i]!)), 0);
  const std = [...fits].sort((x, y) => far(x) - far(y))[0];
  const instrument = INSTRUMENTS.find((i) => i.id === std.id)!;
  const preset = instrument.tunings.find((t) => t.strings.length === pcs.length && t.strings.every((x, i) => mod12(x.midi) === pcs[i]));
  const midi = std.midi.map((m, i) => preset?.strings[i].midi ?? m + moveFrom(m, pcs[i]!));
  const plain = midi.every((m, i) => m === std.midi[i]);
  return {
    name: preset ? preset.name.replace(/ \(.*\)$/, "") : plain ? "Standard" : fallback,
    notes,
    assumed: !value,
    instrument: std.id,
    tuning: preset ?? { id: "song", name: fallback, strings: midi.map(stringOf) },
    strings: midi.map((m, i) => ({ number: midi.length - i, note: notes.split(" ")[i], standard: SHARP_NAMES[mod12(std.midi[i])], move: m - std.midi[i] })),
  };
}

/** The tuner's choice, or the song's own strings while it's set to the song. Those are never saved: sanitiseChoice drops them. */
export interface SongChoice extends tunerChoice.TunerChoice {
  song?: Tuning;
}

export function resolveChoice(c: SongChoice): ReturnType<typeof tunerChoice.resolveChoice> {
  const r = tunerChoice.resolveChoice(c);
  return c.song ? { ...r, tuning: c.song } : r;
}

export function readHz(hz: number, c: SongChoice): tunerChoice.TunerRead {
  if (!c.song) return tunerChoice.readHz(hz, c);
  const near = nearestString(hz, c.a4, c.song.strings);
  const s = c.song.strings[near.index];
  return { name: s.name, octave: s.octave, cents: near.cents, heard: hzToNote(hz, c.a4), string: near.index };
}
