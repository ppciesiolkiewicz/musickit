import { arpeggiosHref, cagedHref } from "@/lib/chordKit/toolLinks";
import { triadsQuery } from "@/features/aiChat/model/triads";
import { viewHref } from "@/features/aiChat/model/view";
import { scaleHref, keyName, parseKeySlug } from "@/features/theory/keySlug";
import { PENTATONICS, scaleTitle } from "@/features/theory/pentatonics";
import { MODE_PAGES, findModePage } from "@/features/theory/scales";
import { singingQuery } from "@/features/theory/singingLink";
import { DEFAULT_KEY_PC, makeKeyContext, modeAlias } from "@/features/theory/theory";
import type { TriadQuality } from "@/lib/chordKit/triads";
import type { SearchEntry } from "./searchIndex";

/** The scales, arpeggios, chords, triads and CAGED shapes the spotlight offers, in one key or in the pages' default key. */
export interface MusicEntry extends SearchEntry {
  /** what it is without its key, lower case: "minor", "dorian", "minor 7" */
  name: string;
  /** the chord type, for a query typed as a chord symbol ("Am7") */
  chord?: string;
  /** offered only when the query says part of `name`, so "arpeggio" alone doesn't list one for each scale */
  byName?: boolean;
}

const GROUP = "Scales & chords";

/** The chord types: the scale that holds each one, so its arpeggio shows with no note outside the scale where there is one. */
const CHORDS: { id: string; name: string; suffix: string; typed: string[]; scale: string; kind: string; triad?: TriadQuality }[] = [
  { id: "maj", name: "major", suffix: "", typed: ["maj"], scale: "major-ionian", kind: "triad", triad: "maj" },
  { id: "min", name: "minor", suffix: "m", typed: ["m", "min"], scale: "natural-minor-aeolian", kind: "triad", triad: "min" },
  { id: "7", name: "dominant 7", suffix: "7", typed: ["7", "dom7"], scale: "mixolydian", kind: "seventh" },
  { id: "maj7", name: "major 7", suffix: "maj7", typed: ["maj7"], scale: "major-ionian", kind: "seventh" },
  { id: "m7", name: "minor 7", suffix: "m7", typed: ["m7", "min7"], scale: "natural-minor-aeolian", kind: "seventh" },
  { id: "dim", name: "diminished", suffix: "dim", typed: ["dim"], scale: "locrian", kind: "triad", triad: "dim" },
  { id: "aug", name: "augmented", suffix: "aug", typed: ["aug"], scale: "major-ionian", kind: "aug", triad: "aug" },
  { id: "m7b5", name: "minor 7 flat 5", suffix: "m7♭5", typed: ["m7b5", "m7♭5"], scale: "locrian", kind: "seventh" },
  { id: "dim7", name: "diminished 7", suffix: "dim7", typed: ["dim7"], scale: "ultralocrian", kind: "seventh" },
  { id: "mmaj7", name: "minor major 7", suffix: "m(maj7)", typed: ["mmaj7", "m(maj7)"], scale: "harmonic-minor", kind: "seventh" },
];

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The tonic as the scale's own page spells it, so the label and the page agree. */
function tonicIn(scale: string, pc: number): string {
  const m = findModePage(scale);
  return m ? makeKeyContext(pc, m.familyIndex, m.modeIndex).names[0] : keyName(pc);
}

/** Every entry in the key `key`; null gives the entries without a key in their label, which open in the default key. */
export function musicEntries(key: number | null): MusicEntry[] {
  const pc = key ?? DEFAULT_KEY_PC;
  const scales = [
    ...MODE_PAGES.map((m) => {
      const alias = modeAlias(m.familyIndex, m.modeIndex);
      return { slug: m.slug, label: alias ? `${alias} scale (${m.name})` : m.name, name: (alias ?? m.name).toLowerCase(), also: m.name, mode: true, alias };
    }),
    ...PENTATONICS.map((p) => ({ slug: p.slug, label: p.name, name: p.name.toLowerCase(), also: p.alias, mode: false, alias: undefined })),
  ];
  const keyed = (slug: string) => scaleTitle(slug, pc)!;

  return [
    ...scales.map((s): MusicEntry => ({
      href: scaleHref(s.slug, pc),
      label: key === null ? s.label : `${keyed(s.slug)} scale`,
      desc: s.also && s.also !== s.label ? `Scale · ${s.also}` : "Scale",
      icon: "waves",
      group: GROUP,
      words: "scale mode",
      name: s.name,
      ...(s.alias ? { chord: s.alias === "Major" ? "maj" : "min" } : {}),
    })),
    ...CHORDS.map((c): MusicEntry => ({
      href: arpeggiosHref(pc, c.scale, c.kind),
      label: key === null ? `${capital(c.name)} arpeggio` : `${tonicIn(c.scale, pc)}${c.suffix} arpeggio`,
      desc: key === null ? "Arpeggio on the whole neck" : `${capital(c.name)} arpeggio on the whole neck`,
      icon: "spline",
      group: GROUP,
      name: c.name,
      chord: c.id,
    })),
    // a chord without a root is the Chords page itself
    ...(key === null ? [] : CHORDS).map((c): MusicEntry => {
      const symbol = tonicIn(c.scale, pc) + c.suffix;
      return { href: `/theory/chords?q=${encodeURIComponent(symbol)}`, label: `${symbol} chord`, desc: `${capital(c.name)} chord, every shape`, icon: "grid-3x3", group: GROUP, name: c.name, chord: c.id };
    }),
    ...CHORDS.filter((c) => c.triad).map((c): MusicEntry => ({
      href: viewHref("/theory/triads", triadsQuery({ root: pc, quality: c.triad!, strings: [] })),
      label: key === null ? `${capital(c.name)} triads` : `${keyName(pc)}${c.suffix} triads`,
      desc: `${capital(c.name)} triads on each string set`,
      icon: "triangle",
      group: GROUP,
      words: "triad",
      name: c.name,
      chord: c.id,
    })),
    ...CHORDS.slice(0, 2).map((c): MusicEntry => ({
      href: cagedHref(pc, c.name as "major" | "minor"),
      label: key === null ? `${capital(c.name)} CAGED shapes` : `${tonicIn(c.scale, pc)} ${c.name} CAGED shapes`,
      desc: "One chord, five shapes up the neck",
      icon: "layers",
      group: GROUP,
      name: c.name,
      chord: c.id,
    })),
    // major and minor have their arpeggio above
    ...scales.filter((s) => s.mode && !s.alias).map((s): MusicEntry => ({
      href: arpeggiosHref(pc, s.slug),
      label: key === null ? `${s.label} arpeggios` : `${keyed(s.slug)} arpeggios`,
      desc: "Arpeggios with the scale behind them",
      icon: "spline",
      group: GROUP,
      name: s.name,
      byName: true,
    })),
    ...scales.map((s): MusicEntry => ({
      href: `/theory/singing?${singingQuery({ tonicPc: pc, scale: s.slug, melody: null, full: false })}`,
      label: key !== null ? `Sing ${keyed(s.slug)}` : s.alias || s.name === "in" ? `Sing the ${s.alias ? s.name : s.label} scale` : `Sing ${/pentatonic/.test(s.name) ? s.name : s.label}`,
      desc: "Sing the scale and watch your voice on the staff",
      icon: "mic",
      group: GROUP,
      name: s.name,
      byName: true,
      ...(s.alias ? { chord: s.alias === "Major" ? "maj" : "min" } : {}),
    })),
  ];
}

export interface KeyedQuery {
  pc: number;
  /** a chord symbol typed on the root: "min" for Am */
  chord?: string;
  /** the query without the key */
  rest: string;
}

const chordOf = (typed: string) => CHORDS.find((c) => c.typed.includes(typed))?.id;

/**
 * The key in a lower-case query, first or last: "a minor", "f# dorian", "b flat major", "am7 arpeggio", "dorian in d".
 * Null when it names none ("dorian", "drone").
 */
export function readKey(q: string): KeyedQuery | null {
  const first = /^([a-g])(?:([#♯b♭])| ?(sharp|flat)(?![a-z]))?(\S*)(.*)$/.exec(q);
  if (first) {
    const [, letter, sign, word, suffix, after] = first;
    const pc = parseKeySlug(letter + (sign ?? word ?? ""));
    const chord = suffix ? chordOf(suffix) : undefined;
    if (pc !== null && (!suffix || chord)) return { pc, chord, rest: after.trim() };
  }
  const last = /^(.+?)(?: in)? ([a-g](?:[#♯b♭]| ?(?:sharp|flat))?)$/.exec(q);
  const pc = last && parseKeySlug(last[2]);
  return last && pc !== null ? { pc, rest: last[1] } : null;
}
