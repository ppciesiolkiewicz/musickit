/**
 * Music theory for the UG tabs browser extension (../ug-saved-tabs-export, not in this repo).
 * Built by `npm run ug-theory` into that extension's theory.js as `window.MusickitTheory`, so the overlay on an
 * Ultimate Guitar page names keys, chord numbers and scales with the same code the app draws with.
 * The extension is plain JavaScript: rebuild after changing this file or the theory code it uses.
 */
import { Chord } from "@tonaljs/tonal";
import { FAMILIES, degreeLabel, makeKeyContext, shortModeName, type KeyContext } from "../../src/features/theory/theory";
import { MODE_PAGES } from "../../src/features/theory/scales";
import { keyName, scaleHref } from "../../src/features/theory/keySlug";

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

/** UG's tonality: "F#m", "Bb", "C# minor". */
export function parseKey(s: string | null | undefined): Key | null {
  const m = ascii(String(s ?? "").trim()).match(/^([a-g][#b]?)\s*(m|min|minor|maj|major)?$/i);
  if (!m) return null;
  const pc = notePc(m[1]);
  return pc === null ? null : { pc, minor: !!m[2] && /^m(in(or)?)?$/i.test(m[2]) };
}

/** How well a run of chords sits in a key: chords inside the scale, plus the key's own chord at the start and end. */
function keyScore(k: Key, chords: ParsedChord[]): number {
  const ctx = ctxOf(k);
  const scale = new Set(ctx.steps.map((s) => mod12(k.pc + s)));
  const isTonic = (c: ParsedChord | undefined) => !!c && c.root === k.pc && c.minor === k.minor;
  let score = chords.filter((c) => c.pcs.every((p) => scale.has(p))).length;
  score += chords.filter((c) => isTonic(c)).length * 0.5;
  if (isTonic(chords[0])) score += 2;
  if (isTonic(chords[chords.length - 1])) score += 2;
  return score;
}

function guessKey(chords: ParsedChord[]): Key | null {
  if (!chords.length) return null;
  let best: Key | null = null;
  let bestScore = -1;
  for (let pc = 0; pc < 12; pc++)
    for (const minor of [false, true]) {
      const s = keyScore({ pc, minor }, chords);
      if (s > bestScore) [best, bestScore] = [{ pc, minor }, s];
    }
  return best;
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

/** Number every chord symbol in a key: for the badges in the tab, which may have been transposed on the page. */
export function numberChords(syms: string[], key: Key): Record<string, { roman: string; inKey: boolean }> {
  const ctx = ctxOf(key);
  const out: Record<string, { roman: string; inKey: boolean }> = {};
  for (const sym of new Set(syms)) {
    const c = parseChord(sym);
    if (!c) continue;
    const r = chordInKey(c, key, ctx);
    out[sym] = { roman: r.roman, inKey: r.outside.length === 0 };
  }
  return out;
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
  /** every chord in the tab, in order, repeats included */
  chords: string[];
}

export interface Analysis {
  /** the key the chord shapes are in: what the numbers count from */
  shapes: { name: string; pc: number; minor: boolean } | null;
  /** the key it sounds in with the capo on; null without a capo */
  sounding: { name: string; pc: number; minor: boolean } | null;
  /** "ug": UG gave the key. "ug-shapes": UG's key fits the shapes, not the sound. "guess": from the chords. */
  keyFrom: "ug" | "ug-shapes" | "guess" | "none";
  chords: ChordInKey[];
  unread: string[];
  /** scales on the home note that hold every chord; empty when none does */
  fits: ScaleFit[];
  /** the nearest ones when none holds every chord */
  closest: ScaleFit[];
  pentatonic: ScaleFit | null;
}

export function analyse(input: SongInput): Analysis {
  const capo = Math.max(0, Math.round(input.capo ?? 0));
  const parsed = input.chords.map((s) => ({ s, c: parseChord(s) }));
  const chords = parsed.flatMap((p) => (p.c ? [p.c] : []));
  const unread = [...new Set(parsed.filter((p) => !p.c).map((p) => p.s))];

  const ug = parseKey(input.tonality);
  let shapes: Key | null = null;
  let keyFrom: Analysis["keyFrom"] = "none";
  if (ug) {
    // UG's key is the sounding key. When the chords sit better in it than in the shapes key under the capo,
    // whoever typed it gave the shapes key instead.
    const under = { pc: mod12(ug.pc - capo), minor: ug.minor };
    if (capo && chords.length && keyScore(ug, chords) > keyScore(under, chords)) [shapes, keyFrom] = [ug, "ug-shapes"];
    else [shapes, keyFrom] = [under, "ug"];
  } else {
    shapes = guessKey(chords);
    if (shapes) keyFrom = "guess";
  }

  const named = (k: Key) => ({ name: keyLabel(k), pc: k.pc, minor: k.minor });
  if (!shapes) return { shapes: null, sounding: null, keyFrom, chords: [], unread, fits: [], closest: [], pentatonic: null };

  const ctx = ctxOf(shapes);
  const counts = new Map<string, number>();
  for (const c of chords) counts.set(c.sym, (counts.get(c.sym) ?? 0) + 1);
  const firsts = [...new Map(chords.map((c) => [c.sym, c])).values()];
  const all = scalesFrom(shapes.pc, firsts);
  const fits = all.filter((s) => !s.outside.length);
  const pent = shapes.minor ? "minor-pentatonic" : "major-pentatonic";

  return {
    shapes: named(shapes),
    sounding: capo ? named({ pc: mod12(shapes.pc + capo), minor: shapes.minor }) : null,
    keyFrom,
    chords: firsts.map((c) => ({ sym: c.sym, count: counts.get(c.sym) ?? 0, ...chordInKey(c, shapes!, ctx) })),
    unread,
    fits,
    closest: fits.length ? [] : all.slice(0, 2),
    pentatonic: { name: `${keyName(shapes.pc)} ${shapes.minor ? "minor" : "major"} pentatonic`, href: SITE + scaleHref(pent, shapes.pc), outside: [] },
  };
}
