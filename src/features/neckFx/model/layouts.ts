import type { Filter } from "./fx";

/**
 * Where the stickers go on the test Strat, one layout per set stuck on it: the ArUco markers (what both readers read), the
 * fret covers (the OpenCV reader reads them too) and the colour dots (none read yet). Pure: `ui/LayoutControls.tsx` draws a
 * layout and puts its markers in Markers and Buttons.
 */

/** The sticker colours, as printed by `scripts/neck-dots.mjs`. */
export const STICKER_HEX = {
  Magenta: "#d6007f", Cyan: "#00aeef", Violet: "#7a3fc0", Blue: "#0040ff", Green: "#00a651", White: "#ffffff", Black: "#111111",
} as const;
export type StickerColour = keyof typeof STICKER_HEX;

/** Which edge of the board a sticker is by: the low E string's side or the high E string's. */
export type Edge = "low" | "high";

/**
 * A marker: `fret` is the fret space its centre is in the middle of (0: on the headstock by the nut, `gap` mm past it; null:
 * not level with a fret, a button); `mm` the black square's side, as printed under it; `edge` the board's edge it is by
 * (none: off the board).
 */
export interface LayoutMarker { id: number; mm: number; fret: number | null; gap?: number; edge?: Edge; where: string; filter?: Filter }
/**
 * A fret cover: one sticker filling fret space `fret`, wire to wire and edge to edge, cut into six bands running along the
 * neck, one under each string. `bands` is the order printed on the sheet, the low E side first; `turned` is stuck the other
 * way round (nut end toward the body), so the bands run the other way: every second cover is turned, so two covers side by
 * side never look alike.
 */
export interface Cover { fret: number; bands: StickerColour[]; turned: boolean }
/** A colour dot: in fret space `fret` (0: on the headstock), `across` the board from the low E edge (0) to the high E edge (1). */
export interface Dot { fret: number; across: number; colour: StickerColour; mm: number; where: string }

export type LayoutId = "covers" | "a3";
export interface NeckLayout {
  id: LayoutId;
  name: string;
  /** what is stuck where, in a line */
  about: string;
  /** the sheets it is cut from */
  sheets: { href: string; label: string }[];
  markers: LayoutMarker[];
  covers: Cover[];
  dots: Dot[];
}

/** The order printed on every cover, low E side first: magenta at both edges, no green (for a green background). */
export const COVER_BANDS: StickerColour[] = ["Magenta", "Cyan", "Violet", "Cyan", "Blue", "Magenta"];

/** The bands of a cover as stuck, from the low E side. */
export const bandsFromLowE = (c: Cover): StickerColour[] => (c.turned ? [...c.bands].reverse() : c.bands);

export const LAYOUTS: NeckLayout[] = [
  {
    id: "covers",
    name: "Fret covers",
    about: "Covers on frets 1, 3, 5, 8 and 12, every second one turned round; markers at frets 7 and 9 by the high E edge.",
    sheets: [
      { href: "/riff/neck-markers-frets-a3.pdf", label: "fret markers" },
      { href: "/riff/neck-dots-strat-a3.pdf", label: "Strat dot kit" },
    ],
    markers: [
      { id: 56, mm: 30, fret: 0, gap: 20, where: "headstock, its edge about 20 mm past the nut" },
      { id: 97, mm: 18, fret: 7, edge: "high", where: "fret 7, by the dot, on the high E edge" },
      { id: 107, mm: 16, fret: 9, edge: "high", where: "fret 9, by the dot, on the high E edge" },
      { id: 51, mm: 40, fret: 19, where: "body above the neck, level with fret 19" },
    ],
    covers: [
      { fret: 1, bands: COVER_BANDS, turned: true },
      { fret: 3, bands: COVER_BANDS, turned: false },
      { fret: 5, bands: COVER_BANDS, turned: true },
      { fret: 8, bands: COVER_BANDS, turned: false },
      { fret: 12, bands: COVER_BANDS, turned: true },
    ],
    dots: [
      { fret: 0, across: 0.85, colour: "Magenta", mm: 12, where: "headstock, beside marker 56 on the high E side" },
      { fret: 15, across: 0.5, colour: "Magenta", mm: 15, where: "fret 15, on the dot" },
      { fret: 17, across: 0.5, colour: "Blue", mm: 12, where: "fret 17, on the dot" },
    ],
  },
  {
    id: "a3",
    name: "A3 markers",
    about: "A marker in fret spaces 1, 3, 5, 7 and 9, and two buttons under the picking hand.",
    sheets: [{ href: "/riff/neck-markers-frets-a3.pdf", label: "fret markers" }],
    markers: [
      { id: 56, mm: 30, fret: 0, gap: 8, where: "headstock, its edge about 8 mm past the nut, beyond the truss-rod nut" },
      { id: 62, mm: 24, fret: 1, edge: "high", where: "fret 1" },
      { id: 70, mm: 24, fret: 3, edge: "high", where: "fret 3, by the dot" },
      { id: 87, mm: 20, fret: 5, edge: "high", where: "fret 5, by the dot" },
      { id: 97, mm: 18, fret: 7, edge: "high", where: "fret 7, by the dot" },
      { id: 107, mm: 16, fret: 9, edge: "high", where: "fret 9, by the dot" },
      { id: 51, mm: 40, fret: 19, where: "body above the neck, level with fret 19" },
      { id: 52, mm: 40, fret: null, where: "body, under your picking hand", filter: "mono" },
      { id: 53, mm: 40, fret: null, where: "body, under your picking hand", filter: "neon" },
    ],
    covers: [],
    dots: [],
  },
];

export const layoutOf = (id: LayoutId): NeckLayout => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
export const isLayoutId = (v: unknown): v is LayoutId => LAYOUTS.some((l) => l.id === v);

/** A layout's markers as typed in Markers: `id@fret`, the headstock marker with its size and gap (`56@0/30+20`). */
export const markersOf = (l: NeckLayout) =>
  l.markers.flatMap((m) => (m.fret === null ? [] : [`${m.id}@${m.fret}${m.fret === 0 ? `/${m.mm}${m.gap ? `+${m.gap}` : ""}` : ""}`])).join(", ");
/** A layout's buttons as typed in Buttons: `id=filter`. */
export const buttonsOf = (l: NeckLayout) => l.markers.flatMap((m) => (m.filter ? [`${m.id}=${m.filter}`] : [])).join(", ");

/** Each marker's printed size (mm), by id, from every layout (an id is the same printed marker in each). */
export const MARKER_MM: ReadonlyMap<number, number> = new Map(LAYOUTS.flatMap((l) => l.markers.map((m) => [m.id, m.mm] as const)));
/** Markers level with a fret but not on the board (51, on the body): the OpenCV reader leaves them out. */
export const OFF_BOARD: ReadonlySet<number> = new Set(LAYOUTS.flatMap((l) => l.markers.filter((m) => m.fret !== null && m.fret > 0 && !m.edge).map((m) => m.id)));
