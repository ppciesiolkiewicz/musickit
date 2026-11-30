import { bandsFromLowE, type Cover, type StickerColour } from "./layouts";
import { STRIP_HALF, wireMm, type Carry, type Strip } from "./cvFrets";

/**
 * The fret covers in a strip (`model/layouts.ts` `Cover`): runs of columns filled with the covers' colours across the board,
 * each matched to a cover of the layout by where the wires found put it. A cover runs from wire to wire, so its two ends are
 * two more places along the neck for the perspective fit (`anchors`), past the markers; and its bands say which edge the low
 * E string is on, since each cover's order is known and every second one is turned. Pure: `client/cv.ts` warps the colour
 * strip and calls it.
 */

/** A pixel's colour as the covers are read: 0 none, 1 magenta, 2 cyan, 3 dark blue or violet. Magenta stops short of red
 * and wants more colour than the others, so skin (orange to pink, and paler) doesn't pass for it. */
export function tint(r: number, g: number, b: number): 0 | 1 | 2 | 3 {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (mx < 40 || d < 0.3 * mx) return 0;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 290 && h < MAGENTA_TO) return d >= MAGENTA_SAT * mx ? 1 : 0;
  if (h >= 180 && h < 215) return 2;
  if (h >= 215 && h < 290) return 3;
  return 0;
}
/** Where magenta ends toward red (hue, degrees), and how much colour it needs (of the brightest channel). */
const MAGENTA_TO = 350, MAGENTA_SAT = 0.45;
/** A run is a cover only when this much of what is read in it is cyan, blue or violet: every cover has four such bands of
 * six, a hand's pink has none. */
const NOT_MAGENTA = 0.2;
/** The covers' colours as drawn by What OpenCV sees, by `tint`: none, magenta, cyan, dark blue or violet. */
const TINT_RGB: [number, number, number][] = [[0, 0, 0], [255, 40, 220], [40, 230, 255], [90, 70, 255]];
/**
 * A colour picture of what `tint` reads (RGBA, four bytes a pixel): each pixel read as a cover colour drawn in that colour at
 * full strength, the rest as a dim grey of itself, so what counts stands out.
 */
export function tintPicture<T extends Uint8ClampedArray>(rgba: ArrayLike<number>, out: T): T {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2], t = tint(r, g, b);
    if (t) [out[i], out[i + 1], out[i + 2]] = TINT_RGB[t];
    else out[i] = out[i + 1] = out[i + 2] = Math.round((r + g + b) / 3 * 0.35);
    out[i + 3] = 255;
  }
  return out;
}
const CYAN: ReadonlySet<StickerColour> = new Set(["Cyan"]);

/** How far a cover's end is in from its wire's centre (mm): the cover is cut a wire's width short of the space. */
export const COVER_INSET_MM = 1.25;
/** A column counts as covered when this much of the board across it is the covers' colours. */
const FILLED = 0.6;

export interface CoverSeen {
  fret: number;
  /** strip columns, nut end and body end */
  from: number; to: number;
  /** its middle in the strip (column, row), where its fret number is drawn */
  mid: { x: number; y: number };
  /** this cover's vote for the low E edge: + at the strip's bottom rows, − at its top, by how sure */
  vote: number;
}
export interface CoversRead {
  seen: CoverSeen[];
  /** where the low E string is in the strip: its top rows or its bottom ones; null when no cover says */
  lowE: "top" | "bottom" | null;
  /** board mm from the nut → s along the axis, for each end of each cover seen */
  anchors: { x: number; s: number }[];
}

/**
 * The covers in a strip read by `readStrip` (its edges are in `carry`): `rgba` the strip's colour pixels (`st.len` ×
 * 2·STRIP_HALF, four bytes each), `wireCols` the column of each wire found (nut first).
 */
export function readCovers(st: Strip, rgba: ArrayLike<number>, carry: Carry, wireCols: number[], covers: Cover[]): CoversRead {
  const none: CoversRead = { seen: [], lowE: null, anchors: [] };
  const top = carry.top, bottom = carry.bottom;
  if (!covers.length || !top || !bottom || wireCols.length < 2) return none;
  const W = st.len, H = 2 * STRIP_HALF;
  const yTop = (c: number) => top[0] * c + top[1], yBot = (c: number) => bottom[0] * c + bottom[1];
  const tintAt = (r: number, c: number) => {
    if (r < 0 || r >= H || c < 0 || c >= W) return 0;
    const i = 4 * (r * W + c);
    return tint(rgba[i], rgba[i + 1], rgba[i + 2]);
  };
  const lo = Math.max(0, Math.floor(Math.min(...wireCols))), hi = Math.min(W - 1, Math.ceil(Math.max(...wireCols)));
  const filled = new Uint8Array(W), others = new Uint8Array(W), SAMPLES = 16;
  for (let c = lo; c <= hi; c++) {
    let n = 0, o = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const r = Math.round(yTop(c) + (0.1 + (0.8 * i) / (SAMPLES - 1)) * (yBot(c) - yTop(c)));
      const t = tintAt(r, c);
      if (t) n++;
      if (t > 1) o++;
    }
    filled[c] = n >= FILLED * SAMPLES ? 1 : 0;
    others[c] = o;
  }
  // runs of covered columns, bridging a gap of a few (a wire's glint, a string's shine)
  const runs: { from: number; to: number }[] = [];
  for (let c = lo; c <= hi; c++) {
    if (!filled[c]) continue;
    const last = runs.at(-1);
    if (last && c - last.to <= 4) last.to = c; else runs.push({ from: c, to: c });
  }
  const spans = covers.map((cv) => {
    const a = wireCols[cv.fret - 1], b = wireCols[cv.fret];
    return a === undefined || b === undefined ? null : { from: Math.min(a, b), to: Math.max(a, b) };
  });
  // long enough, and not all magenta (a hand)
  const notMagenta = (r: { from: number; to: number }) => {
    let o = 0, n = 0;
    for (let c = r.from; c <= r.to; c++) if (filled[c]) { o += others[c]; n += SAMPLES; }
    return n > 0 && o / n >= NOT_MAGENTA;
  };
  const long = runs.filter((r) => r.to - r.from >= 5 && notMagenta(r));
  const match = matchRuns(long, spans);

  const seen: CoverSeen[] = match.map(([ri, ci]) => {
    const run = long[ri], cover = covers[ci];
    // which way the bands run: in the middle of the run, how much of each sixth across the cover is cyan (the cover's own
    // ends across, the first and last rows in its colours near the board's edges, as the edges found can be a little off)
    const cyan = [0, 0, 0, 0, 0, 0], any = [0, 0, 0, 0, 0, 0];
    const len = run.to - run.from;
    for (let c = Math.round(run.from + 0.2 * len); c <= run.to - 0.2 * len; c += 2) {
      const span = yBot(c) - yTop(c);
      const rows = [];
      for (let r = Math.ceil(yTop(c) - 0.1 * span); r < yBot(c) + 0.1 * span; r++) if (tintAt(r, c)) rows.push(r);
      if (rows.length < 0.6 * span) continue;
      const yt = rows[2], yb = rows[rows.length - 3] + 1;
      for (let r = yt; r < yb; r++) {
        const t = tintAt(r, c);
        if (t < 2) continue;
        const bin = Math.min(5, Math.floor((6 * (r - yt)) / (yb - yt)));
        any[bin]++;
        if (t === 2) cyan[bin]++;
      }
    }
    const obs = [1, 2, 3, 4].map((b) => (any[b] ? cyan[b] / any[b] : 0.5));
    const fromLowE = bandsFromLowE(cover).map((b) => (CYAN.has(b) ? 1 : 0));
    const want = (bands: number[]) => bands.slice(1, 5).reduce((t, v, i) => t + (obs[i] - v) ** 2, 0);
    const mc = (run.from + run.to) / 2;
    return { fret: cover.fret, from: run.from, to: run.to, mid: { x: mc, y: (yTop(mc) + yBot(mc)) / 2 }, vote: want(fromLowE) - want([...fromLowE].reverse()) };
  });
  const total = seen.reduce((t, s) => t + s.vote, 0);
  const lowE = Math.abs(total) < 0.5 ? null : total > 0 ? "bottom" : "top";
  // the nut end of a cover is at the lower column when the wires run up the strip
  const up = wireCols[wireCols.length - 1] > wireCols[0];
  const anchors = seen.flatMap((s) => {
    const nutEnd = up ? s.from : s.to, bodyEnd = up ? s.to : s.from;
    return [
      { x: wireMm(s.fret - 1) + COVER_INSET_MM, s: nutEnd + st.start },
      { x: wireMm(s.fret) - COVER_INSET_MM, s: bodyEnd + st.start },
    ];
  });
  return { seen, lowE, anchors };
}

/**
 * Runs to covers, in order along the neck (no two runs to one cover): the matching that costs least, where a run costs how
 * far its middle is from the cover's and how unlike their lengths are (in the cover's lengths), and a run left out costs 1.
 * A pair costing over 1 is left out. Returns [run, cover] index pairs.
 */
export function matchRuns(runs: { from: number; to: number }[], spans: ({ from: number; to: number } | null)[]): [number, number][] {
  const cost = (r: { from: number; to: number }, s: { from: number; to: number } | null) => {
    if (!s) return Infinity;
    const len = s.to - s.from || 1;
    return Math.abs((r.from + r.to) / 2 - (s.from + s.to) / 2) / len + Math.abs(Math.log((r.to - r.from || 1) / len));
  };
  // spans in order along the strip, so runs (left to right) match them in order
  const order = spans.map((s, i) => ({ s, i })).filter((o) => o.s).sort((a, b) => a.s!.from - b.s!.from);
  const R = runs.length, C = order.length;
  // best[i][j]: least cost of runs i.. with spans j..
  const best = Array.from({ length: R + 1 }, () => new Array<number>(C + 1).fill(0));
  for (let i = R - 1; i >= 0; i--) best[i][C] = best[i + 1][C] + 1;
  for (let i = R - 1; i >= 0; i--) for (let j = C - 1; j >= 0; j--) {
    const c = cost(runs[i], order[j].s);
    best[i][j] = Math.min(best[i + 1][j] + 1, best[i][j + 1], c <= 1 ? c + best[i + 1][j + 1] : Infinity);
  }
  const out: [number, number][] = [];
  for (let i = 0, j = 0; i < R && j < C;) {
    const c = cost(runs[i], order[j].s);
    if (c <= 1 && best[i][j] === c + best[i + 1][j + 1]) { out.push([i, order[j].i]); i++; j++; }
    else if (best[i][j] === best[i][j + 1]) j++;
    else i++;
  }
  return out;
}
