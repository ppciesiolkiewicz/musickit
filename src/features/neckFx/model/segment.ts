/**
 * Segment the guitar: MediaPipe's interactive segmenter cuts out the part under a point. Each part (neck, body, headstock)
 * has its own point, placed by a click on the picture; after each read the point moves to the middle of what was cut out, so
 * it follows the guitar as it moves. Pure: the masks come in as arrays.
 */

export type PartId = "neck" | "body" | "headstock";

export type Part = { id: PartId; label: string; rgb: readonly [number, number, number] };

export const PARTS: readonly Part[] = [
  { id: "neck", label: "Neck", rgb: [56, 189, 248] },
  { id: "body", label: "Body", rgb: [244, 114, 182] },
  { id: "headstock", label: "Headstock", rgb: [250, 204, 21] },
];

/** A part's point on the picture, 0 to 1 across and down. */
export type Seed = { part: PartId; x: number; y: number };

export type SegSettings = {
  /** the points placed, at most one a part */
  seeds: Seed[];
  /** how see-through the masks are drawn: 0 clear to 1 solid */
  opacity: number;
  /** each point follows the middle of its part */
  follow: boolean;
};

export const DEFAULT_SEG: SegSettings = { seeds: [], opacity: 0.45, follow: true };

const isPart = (v: unknown): v is PartId => PARTS.some((p) => p.id === v);
const unit = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);

/** Settings kept in the browser, checked: anything missing or wrong falls back to the default. */
export function readSeg(raw: unknown): SegSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_SEG;
  const r = raw as Record<string, unknown>;
  const seeds: Seed[] = [];
  if (Array.isArray(r.seeds)) {
    for (const s of r.seeds) {
      if (!s || typeof s !== "object") continue;
      const { part, x, y } = s as Record<string, unknown>;
      const ux = unit(x), uy = unit(y);
      if (isPart(part) && ux !== null && uy !== null && !seeds.some((d) => d.part === part)) seeds.push({ part, x: ux, y: uy });
    }
  }
  return {
    seeds,
    opacity: unit(r.opacity) ?? DEFAULT_SEG.opacity,
    follow: typeof r.follow === "boolean" ? r.follow : DEFAULT_SEG.follow,
  };
}

/** The seeds with `seed` placed: it replaces its part's point. */
export function placeSeed(seeds: readonly Seed[], seed: Seed): Seed[] {
  return [...seeds.filter((s) => s.part !== seed.part), seed];
}

/**
 * Whether a mask's values are 0/1 (a category mask) or a confidence: 0 to 1 as floats, or 0 to 255 as bytes. Returns the
 * value a pixel must reach to be in the part.
 */
export function maskCut(values: ArrayLike<number>, float: boolean): number {
  if (float) return 0.5;
  let max = 0;
  for (let i = 0; i < values.length; i++) if (values[i] > max) { max = values[i]; if (max > 1) break; }
  return max > 1 ? 128 : 1;
}

/** What a mask covers: the share of the picture, and its middle (0 to 1). Null when it covers nothing. */
export function maskMiddle(values: ArrayLike<number>, w: number, h: number, cut: number): { share: number; x: number; y: number } | null {
  let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) if (values[row + x] >= cut) { n++; sx += x; sy += y; }
  }
  if (!n) return null;
  return { share: n / (w * h), x: (sx / n + 0.5) / w, y: (sy / n + 0.5) / h };
}

/** How far round its point a part's scribble goes, as a share of the picture's width. */
export const STROKE_R = 0.004;

/**
 * The stroke the segmenter is given for a seed: a small ring of points round it. Magic Touch v2 reads a stroke, and a stroke of
 * one point cuts out nothing (on the test Strat, a few dozen pixels in a corner, wherever the point was). `aspect` is the
 * picture's width over its height, so the ring is round on the picture.
 */
export function strokeAround(seed: Seed, aspect: number): { x: number; y: number }[] {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return { x: clamp01(seed.x + STROKE_R * Math.cos(a)), y: clamp01(seed.y + STROKE_R * aspect * Math.sin(a)) };
  });
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Smallest and largest share of the picture a part can cover and still be the part: less is a miss, more is the room. */
export const MIN_SHARE = 0.002;
export const MAX_SHARE = 0.6;

/**
 * Where a seed goes after a read: to the middle of its mask, when the mask is a believable size and the middle lies inside
 * the mask (a bent shape's middle can fall outside it, and a point off the part would lose it); else it stays.
 */
export function followSeed(seed: Seed, middle: { share: number; x: number; y: number } | null, inMask: (x: number, y: number) => boolean): Seed {
  if (!middle || middle.share < MIN_SHARE || middle.share > MAX_SHARE) return seed;
  if (!inMask(middle.x, middle.y)) return seed;
  return { ...seed, x: middle.x, y: middle.y };
}

/** A point on an element showing a `vw` × `vh` picture with object-fit cover or contain, as 0 to 1 on the picture; null outside it. */
export function pointOnPicture(px: number, py: number, ew: number, eh: number, vw: number, vh: number, fit: "cover" | "contain"): { x: number; y: number } | null {
  if (!ew || !eh || !vw || !vh) return null;
  const s = fit === "cover" ? Math.max(ew / vw, eh / vh) : Math.min(ew / vw, eh / vh);
  const x = (px - (ew - vw * s) / 2) / (vw * s), y = (py - (eh - vh * s) / 2) / (vh * s);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}
