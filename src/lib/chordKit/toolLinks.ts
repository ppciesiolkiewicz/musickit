import { MODE_PAGES, findModePage, type ModePage } from "@/features/theory/scales";
import { DEFAULT_KEY_PC } from "@/features/theory/theory";
import { keyOr, keySlug } from "@/features/theory/keySlug";
import { ARP_QUALITIES } from "./arpeggios";
import type { CagedQuality } from "./caged";

/** A page's query as Next hands it over. */
export type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** What a link to /theory/arpeggios opens: the key, the scale behind the arpeggio, and how many notes (or which chord type) it has. */
export interface ArpeggiosLink {
  tonicPc: number;
  scale: ModePage;
  /** "triad" | "seventh" | "ninth" for the scale's own chord, or an `ARP_QUALITIES` id */
  kind: string;
}

const KINDS = ["triad", "seventh", "ninth", ...ARP_QUALITIES.map((q) => q.id)];

/** /theory/arpeggios?key=a&scale=dorian&notes=seventh */
export const arpeggiosHref = (pc: number, scaleSlug: string, kind = "triad"): string =>
  `/theory/arpeggios?${new URLSearchParams({ key: keySlug(pc), scale: scaleSlug, notes: kind })}`;

/** The view a query names; anything missing or unreadable falls back to the page's default. */
export function readArpeggiosLink(q: Query): ArpeggiosLink {
  const kind = one(q.notes) ?? "";
  return {
    tonicPc: keyOr(one(q.key), DEFAULT_KEY_PC),
    scale: findModePage(one(q.scale) ?? "") ?? MODE_PAGES[0],
    kind: KINDS.includes(kind) ? kind : "triad",
  };
}

/** /theory/caged?key=a&quality=minor */
export const cagedHref = (pc: number, quality: CagedQuality): string => `/theory/caged?${new URLSearchParams({ key: keySlug(pc), quality })}`;

export const readCagedLink = (q: Query): { rootPc: number; quality: CagedQuality } => ({
  rootPc: keyOr(one(q.key), DEFAULT_KEY_PC),
  quality: one(q.quality) === "minor" ? "minor" : "major",
});
