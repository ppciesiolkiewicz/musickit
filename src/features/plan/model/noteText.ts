import { parseChordQuery } from "@/lib/chordKit/chordSearch";
import { keyName, parseKeySlug } from "@/features/theory/keySlug";
import { solfegeOfSemis, spellAbove } from "@/features/theory/labels";
import { degreeSemis } from "@/features/exercises/timeline/degrees";
import { numeralChord } from "@/features/exercises/shapes/numerals";
import type { PlainCell } from "./tools";

/**
 * Notes written in an exercise's text as `{{3}}` (a degree) or `{{c-sharp}}` (a note name), drawn as the fretboard's dot
 * inline, and chords written as `{{chord:ii7}}` (a Roman numeral in the major key), drawn as the chord's name in the key
 * of the tool after the text, so the name moves with the key. Three tokens say outright what a letter is, so nothing has
 * to be guessed from the words round it: `{{note:A}}` (the same as `{{a}}`), `{{chord:Am7}}` (a chord by its name, for a
 * text whose key is the lesson) and `{{string:G}}` (a guitar string, drawn as "G string" with the glossary's note; several at once are `{{strings:G,B,e}}`, drawn "G, B and high e strings"). Pure: which parts of a text are notes and chords, what
 * root they count from, and what each one is. Also the underlined
 * line: `_Don't reach for high notes._`, a care line the page draws over a low band of colour.
 */

/** A guitar string, by the id of its glossary term. */
export type StringId = "low-e-string" | "a-string" | "d-string" | "g-string" | "b-string" | "high-e-string";

export type TextPart = string | { note: string } | { chord: string } | { named: string } | { string: StringId } | { strings: StringId[] };

const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const SEMI_TEXT = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];
const TOKEN = /\{\{([^{}]{1,40})\}\}/g;
const CHORD = /^chord:\s*(\S+)$/;
const NOTE = /^note:\s*(\S+)$/;
const STRING = /^string:\s*(\S+)$/;
const STRINGS = /^strings:\s*(.+)$/;

/** A `{{string:…}}` name as written: E is the low E string and e the high e string (case tells them apart); "low-e", "high-e" and 6 to 1 work too. */
export function stringId(written: string): StringId | null {
  const w = written.trim();
  const byName: Record<string, StringId> = { E: "low-e-string", A: "a-string", D: "d-string", G: "g-string", B: "b-string", e: "high-e-string", "6": "low-e-string", "5": "a-string", "4": "d-string", "3": "g-string", "2": "b-string", "1": "high-e-string" };
  if (byName[w]) return byName[w];
  const l = w.toLowerCase().replace(/[\s_]+/g, "-");
  if (l === "low-e" || l === "high-e") return `${l}-string`;
  // a lowercase a, d, g or b is still that string; only E and e differ by case
  return w.length === 1 && w !== "e" ? byName[w.toUpperCase()] ?? null : null;
}

/** The strings of a `{{strings:…}}` list as written ("G,B,e", "G, B and e"): two or more, each a string; null when one of them is not. */
export function stringIds(written: string): StringId[] | null {
  const ids = written.split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map((w) => stringId(w));
  return ids.length > 1 && ids.every((id): id is StringId => id !== null) ? ids : null;
}

/** A string's name without the word "string": a token shows it with the word after it ("G string", "G, B and high e strings", `stringText`). */
export const STRING_NAMES: Record<StringId, string> = { "low-e-string": "low E", "a-string": "A", "d-string": "D", "g-string": "G", "b-string": "B", "high-e-string": "high e" };

/** What a string token says, the word with it: "A string" for one, "G, B and high e strings" for a list. */
export function stringText(ids: StringId[]): string {
  const names = ids.map((id) => STRING_NAMES[id]);
  return names.length === 1 ? `${names[0]} string` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} strings`;
}

/** A `{{chord:…}}` written as a chord's name (A, F♯m, Gm7♭5), as the app writes it; null when it is not one. */
export function namedChord(written: string): string | null {
  if (!/^[A-G]/.test(written) || !parseChordQuery(written.replace("♯", "#").replace("♭", "b"))) return null;
  return written.replace(/^([A-G])#/, "$1♯").replace(/^([A-G])b/, "$1♭").replace(/b(\d)/g, "♭$1");
}

/** A note name token as written: "e-flat" is E♭, never D♯. */
export function writtenName(token: string): string | null {
  const m = /^([a-g])[-_ ]?(sharp|flat|#|♯|♭|b|s)?$/i.exec(token.trim());
  if (!m) return null;
  const acc = !m[2] ? "" : ["sharp", "#", "♯", "s"].includes(m[2].toLowerCase()) ? "♯" : "♭";
  return m[1].toUpperCase() + acc;
}

/** A note name as in `add` ("c-sharp", "b-flat") as a pitch class; a bare number ("9") is never a note. */
export const notePc = (s: string): number | null => (/^\s*\d+\s*$/.test(s) ? null : parseKeySlug(s));

const readable = (token: string) => degreeSemis(token) !== null || notePc(token) !== null;

/** A text as plain runs and its tokens: notes, chords by numeral, chords by name and strings; a token that reads as none of them stays in the text. */
export function splitNotes(text: string): TextPart[] {
  const out: TextPart[] = [];
  let last = 0;
  const push = (s: string) => {
    if (!s) return;
    if (typeof out[out.length - 1] === "string") out[out.length - 1] += s;
    else out.push(s);
  };
  for (const m of text.matchAll(TOKEN)) {
    const raw = m[1].trim();
    const token = NOTE.exec(raw)?.[1] ?? raw;
    const chord = CHORD.exec(token)?.[1];
    const string = STRING.exec(token)?.[1];
    const strings = STRINGS.exec(token)?.[1];
    const part: TextPart | null = strings !== undefined ? (stringIds(strings) ? { strings: stringIds(strings)! } : null)
      : string !== undefined ? (stringId(string) ? { string: stringId(string)! } : null)
      : chord !== undefined ? (numeralChord(chord, 0) !== null ? { chord } : namedChord(chord) ? { named: namedChord(chord)! } : null)
      : readable(token) ? { note: token } : null;
    if (!part) continue;
    push(text.slice(last, m.index));
    out.push(part);
    last = m.index! + m[0].length;
  }
  push(text.slice(last));
  return out.length ? out : [text];
}

/** The pitch class the degrees in a text count from. */
export interface NoteRoot { root: number }

const keyRoot = (k: unknown) => (typeof k === "string" || typeof k === "number" ? parseKeySlug(String(k)) : null);
const chordRoot = (c: unknown) => (typeof c === "string" ? parseChordQuery(c)?.rootPc ?? null : null);

function rootOf(s: PlainCell): number | null {
  if (s.type !== "tool") return null;
  const t = s.tool;
  // any tool that takes a key (piano-keys, triads, key-chords, ...): its key, so a note in the text takes the colour the tool gives it
  const key = "key" in t ? keyRoot(t.key) : null;
  if (key !== null) return key;
  switch (t.type) {
    case "arpeggio-neck":
      return chordRoot(t.chord);
    case "chord-shapes":
      return chordRoot(t.chords[0]);
    case "guitar-play-along": {
      const sh = t.shape as { key?: unknown; chords?: (string | { chord?: string })[] };
      const first = sh.chords?.[0];
      return keyRoot(sh.key) ?? chordRoot(typeof first === "string" ? first : first?.chord);
    }
  }
  return null;
}

/** The root from the first tool after `index` that has one, else the last one before it; none: null. */
export function noteRootFor(sections: PlainCell[], index: number): NoteRoot | null {
  for (let i = index + 1; i < sections.length; i++) {
    const r = rootOf(sections[i]);
    if (r !== null) return { root: r };
  }
  for (let i = index - 1; i >= 0; i--) {
    const r = rootOf(sections[i]);
    if (r !== null) return { root: r };
  }
  return null;
}

/**
 * One inline note: semitones above the root, its name, degree text, 0-based degree (for the colour), a midi to play, and
 * whether it is tied to a key (false: a degree in a text with no key, named by its degree, with no note name to show)
 */
export interface InlineNoteInfo { semi: number; name: string; degreeText: string; degree: number; midi: number; keyed: boolean }

/** A token read against the root: a degree works without one (named by its degree), a note name needs it. */
export function inlineNote(token: string, ctx: NoteRoot | null): InlineNoteInfo | null {
  const asDegree = degreeSemis(token);
  let semi: number;
  let degree: number;
  let spelled: string | null = null;
  const root = ctx?.root ?? 0;
  if (asDegree !== null) {
    semi = asDegree % 12;
    degree = (Number(token.match(/\d+/)?.[0] ?? 1) - 1) % 7;
    // spelled from the key's tonic by letter, as the staff spells it: ♭3 of C is E♭, the 3 of E is G♯
    if (ctx) spelled = spellAbove(keyName(root), degree + 1, (root + semi) % 12);
  } else {
    const pc = notePc(token);
    if (pc === null || !ctx) return null;
    semi = (pc - ctx.root + 12) % 12;
    // the degree it is named as ("♭3" for C over A), so it takes that degree's colour
    degree = Number(SEMI_TEXT[semi].match(/\d/)![0]) - 1;
    spelled = writtenName(token);
  }
  const name = ctx ? spelled ?? SHARP[(root + semi) % 12] : SEMI_TEXT[semi];
  return { semi, name, degreeText: SEMI_TEXT[semi], degree, midi: 48 + root + semi, keyed: ctx !== null };
}

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
const MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11];

/** One chord named in a text: its name in the key, the key, its number in the key and the syllable of its root (movable Do). */
export interface InlineChordInfo { name: string; numeral: string; key: string; number: number; ordinal: string; syllable: string }

/** A `{{chord:…}}` numeral read in the key the text counts from: "ii7" in C is Dm7, built on Re. Null without a key or when unreadable. */
export function inlineChord(numeral: string, ctx: NoteRoot | null): InlineChordInfo | null {
  if (!ctx) return null;
  const raw = numeralChord(numeral, ctx.root);
  const m = /^([b#♭♯]?)([iv]+)/i.exec(numeral);
  if (!raw || !m) return null;
  const deg = ["i", "ii", "iii", "iv", "v", "vi", "vii"].indexOf(m[2].toLowerCase());
  const shift = m[1] === "b" || m[1] === "♭" ? -1 : m[1] ? 1 : 0;
  // the root's accidental drawn as the app writes it (B♭m7), the suffix as written
  const name = raw.replace(/^([A-G])b/, "$1♭").replace(/^([A-G])#/, "$1♯");
  return { name, numeral, key: keyName(ctx.root), number: deg + 1, ordinal: ORDINAL[deg], syllable: solfegeOfSemis(MAJOR_SEMIS[deg] + shift) };
}

/** A stretch of a text's parts: `marked` when it was written between underscores (`_…_`), to be drawn underlined. */
export interface MarkRun<T> { marked: boolean; parts: (string | T)[] }

/**
 * A text's parts (plain strings, and whatever stands between them: notes, explained words) as runs, the ones written
 * `_like this_` marked and their underscores dropped. The underscores pair up across the parts, so a marked line may
 * hold a note or an explained word. An odd number of them is not markup: the text stays as written, in one plain run.
 */
export function markRuns<T extends object>(parts: (string | T)[]): MarkRun<T>[] {
  const count = parts.reduce<number>((n, p) => n + (typeof p === "string" ? p.split("_").length - 1 : 0), 0);
  if (!count || count % 2) return parts.length ? [{ marked: false, parts }] : [];
  const runs: MarkRun<T>[] = [];
  let marked = false;
  const push = (part: string | T) => {
    if (part === "") return;
    const last = runs[runs.length - 1];
    if (last && last.marked === marked) last.parts.push(part);
    else runs.push({ marked, parts: [part] });
  };
  for (const p of parts) {
    if (typeof p !== "string") { push(p); continue; }
    p.split("_").forEach((piece, i) => {
      if (i > 0) marked = !marked;
      push(piece);
    });
  }
  return runs;
}
