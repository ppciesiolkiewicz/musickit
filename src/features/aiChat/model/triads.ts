import { INVERSIONS, STRING_GROUPS, TRIAD_QUALITIES, triadVoicings, type TriadQuality } from "@/lib/chordKit/triads";
import { DEFAULT_KEY_PC, TONICS } from "@/features/theory/theory";
import { keySlug, parseKeySlug } from "@/features/theory/keySlug";
import { toneLabel } from "@/features/theory/labels";
import type { PageView } from "./view";

/** What /theory/triads shows: the chord's root, its kind, and the string groups drawn (low to high, as `STRING_GROUPS`). */
export interface TriadsView {
  root: number;
  quality: TriadQuality;
  strings: string[];
}

const ALL_GROUPS = STRING_GROUPS.map((g) => g.id);
export const TRIADS_DEFAULT: TriadsView = { root: DEFAULT_KEY_PC, quality: "maj", strings: ALL_GROUPS };
const QUALITY_IDS = TRIAD_QUALITIES.map((q) => q.id);

/** The parts of a query that name a triads view; a part it can't read is left out (and listed in `ignored`). */
export function readTriadsQuery(get: (name: string) => string | null): { view: Partial<TriadsView>; ignored: string[] } {
  const view: Partial<TriadsView> = {};
  const ignored: string[] = [];
  const root = get("root");
  if (root != null) {
    const pc = parseKeySlug(root);
    if (pc == null) ignored.push(`root "${root}"`);
    else view.root = pc;
  }
  const quality = get("quality");
  if (quality != null) {
    const q = quality.trim().toLowerCase() as TriadQuality;
    if (QUALITY_IDS.includes(q)) view.quality = q;
    else ignored.push(`quality "${quality}"`);
  }
  const strings = get("strings");
  if (strings != null) {
    const wanted = strings.split(",").map((s) => s.trim().replace(/-/g, ""));
    const ok = ALL_GROUPS.filter((g) => wanted.includes(g));
    const bad = wanted.filter((s) => s && !ALL_GROUPS.includes(s));
    if (bad.length) ignored.push(`strings "${bad.join(",")}"`);
    if (ok.length) view.strings = ok;
  }
  return { view, ignored };
}

/** The query for a view: only what differs from the page's defaults, so the default view is the bare path. */
export function triadsQuery(v: TriadsView): Record<string, string> {
  const q: Record<string, string> = {};
  if (v.root !== TRIADS_DEFAULT.root) q.root = keySlug(v.root);
  if (v.quality !== TRIADS_DEFAULT.quality) q.quality = v.quality;
  const strings = ALL_GROUPS.filter((g) => v.strings.includes(g));
  if (strings.length && strings.length < ALL_GROUPS.length) q.strings = strings.join(",");
  return q;
}

/** "Gm", "F♯dim": the chord as the page heads it. */
export const triadName = (v: TriadsView): string => TONICS[v.root].name + TRIAD_QUALITIES.find((q) => q.id === v.quality)!.symbol;

/** What the page says about itself and the view on the screen, with every shape's frets from the app's own code. */
export function triadsPageView(v: TriadsView): PageView {
  const q = TRIAD_QUALITIES.find((x) => x.id === v.quality)!;
  const name = triadName(v);
  const noteOf = (tone: number) => toneLabel("note", { rootPc: v.root, rootName: TONICS[v.root].name, semi: q.semis[tone], role: q.labels[tone] });
  const notes = [0, 1, 2].map(noteOf);
  const facts = [`The chord: ${name} (${q.label.toLowerCase()}), notes ${notes.join(" ")} (root, 3rd, 5th).`];
  for (const g of STRING_GROUPS.filter((x) => v.strings.includes(x.id))) {
    for (const inv of INVERSIONS) {
      const shapes = triadVoicings(v.root, v.quality, inv.id, g).map((s) => `${s.frets.join("-")} (${s.tones.map(noteOf).join(" ")})`);
      facts.push(`${g.label}, ${inv.label.toLowerCase()}: ${shapes.length ? `frets ${shapes.join(", ")}` : "no closed shape"}.`);
    }
  }
  facts.push("Frets are written from the lowest string of the group to the highest; 0 is an open string.");
  return {
    title: "Triads by string group",
    about: "It shows one triad in every closed shape on each set of three neighbouring strings, and next to each shape the two chords that go with it in most songs (the chords on the 4th and 5th notes of the key) under the same hand.",
    path: "/theory/triads",
    query: triadsQuery(v),
    params: [
      { name: "root", meaning: "the note the chord is built on", values: "c, d-flat, d, e-flat, e, f, f-sharp, g, a-flat, a, b-flat, b (default e)" },
      { name: "quality", meaning: "the kind of triad", values: "maj, min, dim, aug (default maj)" },
      { name: "strings", meaning: "the string groups drawn, comma-separated, by string number from low to high", values: "654, 543, 432, 321 (default all four)" },
    ],
    facts,
    examples: [
      { query: { root: "a", quality: "min", strings: "321" }, shows: "A minor on the top three strings" },
      { query: { root: "g", strings: "432,321" }, shows: "G major on strings 4-3-2 and 3-2-1" },
    ],
  };
}
