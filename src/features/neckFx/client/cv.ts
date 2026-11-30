import { axisOf, keepMarkers, meet, readStrip, stringsOf, stripOf, toFrame, withAnchors, STRIP_HALF, type BoardMarker, type Carry, type Neck, type Seen } from "../model/cvFrets";
import { readCovers, tintPicture } from "../model/cvCovers";
import type { See } from "../model/cvFx";
import type { Cover } from "../model/layouts";
import type { Pt } from "../model/grid";

/**
 * The OpenCV neck reader in the browser: OpenCV.js (fetched from jsDelivr on first use, about 10 MB) finds the markers and
 * does the image work; `model/cvFrets.ts` does the maths. One reader per video: it keeps the last frame to follow a marker
 * missed for a few frames.
 */
const CV_URL = "https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js";
/** How many frames a missed marker is followed from where it was. */
const FOLLOW = 8;

// OpenCV.js ships no types for the build loaded here
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Cv = any;
// kept wrapped: the module is a thenable that resolves to itself, so a promise must never resolve to it directly
let loading: Promise<{ cv: Cv }> | null = null;
function loadCv(): Promise<{ cv: Cv }> {
  loading ??= new Promise<{ cv: Cv }>((resolve, reject) => {
    const w = globalThis as unknown as { cv?: Cv };
    const ready = (cv: Cv) => {
      if (cv?.Mat) resolve({ cv });
      else if (typeof cv?.then === "function") cv.then((m: Cv) => resolve({ cv: m }));
      else if (cv) cv.onRuntimeInitialized = () => resolve({ cv });
      else reject(new Error("OpenCV.js loaded without cv"));
    };
    if (w.cv) { ready(w.cv); return; }
    if (typeof document === "undefined") {
      // in a worker (OpenCV lite): fetched and run in the worker's global scope, where its loader puts `cv`
      fetch(CV_URL, { signal: AbortSignal.timeout(60_000) })
        .then((r) => { if (!r.ok) throw new Error("OpenCV.js didn't download"); return r.text(); })
        .then((src) => { (0, eval)(src); ready(w.cv); })
        .catch(() => reject(new Error("OpenCV.js didn't download")));
      return;
    }
    const s = document.createElement("script");
    s.src = CV_URL; s.async = true;
    s.onload = () => ready(w.cv);
    s.onerror = () => reject(new Error("OpenCV.js didn't download"));
    document.head.appendChild(s);
  });
  loading.catch(() => { loading = null; });
  return loading;
}

/** A frame read: the markers seen (and which were followed, not found), the fret covers seen (their frets), and the neck: its
 * wires and strings. */
export interface CvRead {
  markers: Seen[]; followed: number[]; covers: number[];
  /** each cover seen, with its middle on the frame */
  coverAt: { fret: number; at: Pt }[];
  neck: Neck | null; ms: number; view: CvView | null;
}
/** What OpenCV sees, when asked: a picture the size of the frame read, or of the strip (the straightened board), with the
 * board's edges found in it (strip rows at a column: `m·c + q`). */
export interface CvView {
  img: ImageData; at: "frame" | "strip"; edges: [number, number][];
  /** a strip's place on the frame read: strip (col, row) → frame, as `Strip.toFrame` */
  toFrame?: number[];
}
export interface CvReader { read(img: ImageData, board: BoardMarker[], covers?: Cover[], see?: See): CvRead; close(): void }

/** The pixels of a one- or four-channel 8-bit Mat as a picture of their own (the Mat is reused frame to frame). */
function pictureOf(cv: Cv, m: Cv, tmp: Cv): ImageData {
  if (m.channels() === 1) { cv.cvtColor(m, tmp, cv.COLOR_GRAY2RGBA); m = tmp; }
  return new ImageData(new Uint8ClampedArray(m.data), m.cols, m.rows);
}

export async function loadCvReader(): Promise<CvReader> {
  const { cv } = await loadCv();
  const p = new cv.aruco_DetectorParameters();
  // several threshold sizes for small markers; strings across a marker are blurred away before this, and a few wrong bits
  // are corrected
  Object.assign(p, {
    adaptiveThreshWinSizeMin: 5, adaptiveThreshWinSizeMax: 35, adaptiveThreshWinSizeStep: 10, minMarkerPerimeterRate: 0.03,
    polygonalApproxAccuracyRate: 0.05, perspectiveRemovePixelPerCell: 8, perspectiveRemoveIgnoredMarginPerCell: 0.25,
    maxErroneousBitsInBorderRate: 0.5, errorCorrectionRate: 0.6, cornerRefinementMethod: cv.CORNER_REFINE_SUBPIX,
  });
  const det = new cv.aruco_ArucoDetector(cv.getPredefinedDictionary(cv.DICT_ARUCO_MIP_36h12), p, new cv.aruco_RefineParameters(10, 3, true));
  const rgba = new cv.Mat(), gray = new cv.Mat(), prev = new cv.Mat(), med = new cv.Mat(), ids = new cv.Mat();
  const corners = new cv.MatVector(), rejected = new cv.MatVector();
  const strip = new cv.Mat(), stripRgba = new cv.Mat(), blur = new cv.Mat(), blurF = new cv.Mat(), gy = new cv.Mat(), valid = new cv.Mat();
  const shown = new cv.Mat(), shownRgba = new cv.Mat();
  const kernel = cv.Mat.ones(9, 9, cv.CV_8U);
  const crit = new cv.TermCriteria(cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 30, 0.01);
  let last = new Map<number, { corners: Pt[]; age: number }>();
  const carry: Carry = {};
  let hasPrev = false;

  /** Follow a marker's corners from the last frame to this one; null unless every corner comes back to where it was. */
  const follow = (pts: Pt[]): Pt[] | null => {
    const from = cv.matFromArray(4, 1, cv.CV_32FC2, pts.flatMap((q) => [q.x, q.y]));
    const to = new cv.Mat(), back = new cv.Mat(), st = new cv.Mat(), st2 = new cv.Mat(), err = new cv.Mat();
    try {
      cv.calcOpticalFlowPyrLK(prev, gray, from, to, st, err, new cv.Size(21, 21), 3, crit);
      cv.calcOpticalFlowPyrLK(gray, prev, to, back, st2, err, new cv.Size(21, 21), 3, crit);
      for (let i = 0; i < 4; i++) {
        if (!st.data[i] || !st2.data[i]) return null;
        if (Math.hypot(back.data32F[2 * i] - pts[i].x, back.data32F[2 * i + 1] - pts[i].y) > 1) return null;
      }
      return [0, 1, 2, 3].map((i) => ({ x: to.data32F[2 * i], y: to.data32F[2 * i + 1] }));
    } finally { for (const m of [from, to, back, st, st2, err]) m.delete(); }
  };

  return {
    read(img, board, covers = [], see = "off") {
      const t0 = performance.now();
      const fresh = cv.matFromImageData(img);
      fresh.copyTo(rgba); fresh.delete();
      cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
      // the median blur wipes the strings off the markers
      cv.medianBlur(gray, med, 5);
      det.detectMarkers(med, corners, ids, rejected);
      let view: CvView | null = null;
      // the detector thresholds at several window sizes; the middle one shows what it looks in
      if (see === "markers") {
        cv.adaptiveThreshold(med, shown, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY, 15, 7);
        view = { img: pictureOf(cv, shown, shownRgba), at: "frame", edges: [] };
      }
      const raw: Seen[] = [];
      for (let i = 0; i < ids.rows; i++) {
        const one = corners.get(i), c = one.data32F;
        raw.push({ id: ids.data32S[i], corners: [0, 1, 2, 3].map((k) => ({ x: c[2 * k], y: c[2 * k + 1] })) });
        one.delete();
      }
      const wanted = new Set(board.map((b) => b.id));
      const found = keepMarkers(raw, img.width * 0.012).filter((m) => wanted.has(m.id));
      const next = new Map(found.map((m) => [m.id, { corners: m.corners, age: 0 }]));
      const followed: number[] = [];
      if (hasPrev) for (const [id, l] of last) {
        if (next.has(id) || l.age >= FOLLOW) continue;
        const moved = follow(l.corners);
        if (moved) { next.set(id, { corners: moved, age: l.age + 1 }); followed.push(id); }
      }
      last = next;
      gray.copyTo(prev); hasPrev = true;
      const markers = [...next].map(([id, l]) => ({ id, corners: l.corners }));

      let neck: Neck | null = null;
      const coverFrets: number[] = [];
      const coverAt: { fret: number; at: Pt }[] = [];
      const ax = axisOf(markers, board), st = ax && stripOf(ax);
      if (ax && st) {
        const size = new cv.Size(st.len, 2 * STRIP_HALF);
        const M = cv.matFromArray(2, 3, cv.CV_64F, st.toFrame);
        cv.warpAffine(gray, strip, M, size, cv.INTER_LINEAR | cv.WARP_INVERSE_MAP, cv.BORDER_REPLICATE, new cv.Scalar());
        // where the strip is off the frame: no edges there
        const full = new cv.Mat(gray.rows, gray.cols, cv.CV_8U, new cv.Scalar(255));
        cv.warpAffine(full, valid, M, size, cv.INTER_NEAREST | cv.WARP_INVERSE_MAP, cv.BORDER_CONSTANT, new cv.Scalar(0));
        full.delete();
        cv.erode(valid, valid, kernel);
        cv.GaussianBlur(strip, blur, new cv.Size(0, 0), 2);
        blur.convertTo(blurF, cv.CV_32F);
        cv.Sobel(blurF, gy, cv.CV_32F, 0, 1, 5);
        const g = gy.data32F as Float32Array, v = valid.data as Uint8Array;
        for (let i = 0; i < g.length; i++) if (!v[i]) g[i] = 0;
        let read = readStrip(ax, st, strip.data as Uint8Array, g, carry);
        // the fret covers: their ends are more places along the neck, so the wires are read again with them, and their bands
        // say which edge the low E string is on
        let lowE: "top" | "bottom" | null = null;
        const coverCols: [number, number][] = [];
        if ((read && covers.length) || see === "colours") {
          cv.warpAffine(rgba, stripRgba, M, size, cv.INTER_LINEAR | cv.WARP_INVERSE_MAP, cv.BORDER_CONSTANT, new cv.Scalar());
          if (see === "colours") view = { img: new ImageData(tintPicture(stripRgba.data as Uint8Array, new Uint8ClampedArray(stripRgba.data.length)), st.len, 2 * STRIP_HALF), at: "strip", edges: [] };
        }
        if (read && covers.length) {
          const rgb = stripRgba.data as Uint8Array, colsOf = (w: { top: Pt; bottom: Pt }[]) => w.map((x) => (x.top.x + x.bottom.x) / 2);
          let found = readCovers(st, rgb, carry, colsOf(read), covers);
          if (found.anchors.length >= 2) {
            const again = readStrip(withAnchors(ax, found.anchors), st, strip.data as Uint8Array, g, carry);
            if (again) { read = again; found = readCovers(st, rgb, carry, colsOf(again), covers); }
          }
          lowE = found.lowE;
          for (const c of found.seen) { coverCols.push([c.from, c.to]); coverFrets.push(c.fret); coverAt.push({ fret: c.fret, at: toFrame(st, c.mid) }); }
        }
        M.delete();
        if (see === "strip") view = { img: pictureOf(cv, strip, shownRgba), at: "strip", edges: [] };
        if (see === "edges") {
          // scaled so the edges stronger than 98% of a sample are white
          const mags = Float32Array.from({ length: Math.ceil(g.length / 16) }, (_, i) => Math.abs(g[16 * i])).sort(), peak = mags[Math.floor(mags.length * 0.98)] || 1;
          cv.convertScaleAbs(gy, shown, 255 / peak);
          view = { img: pictureOf(cv, shown, shownRgba), at: "strip", edges: [] };
        }
        if (view?.at === "strip") view.toFrame = st.toFrame;
        if (view?.at === "strip" && read && carry.top && carry.bottom) view.edges = [carry.top, carry.bottom];
        if (read) {
          const nearMark = (c: number) => ax.marks.some((m) => Math.abs(c + st.start - m.s) < m.half + 4) || coverCols.some(([a, b]) => c >= a - 3 && c <= b + 3);
          const lines = stringsOf(st, strip.data as Uint8Array, read, carry, nearMark);
          const first = read[0], last = read[read.length - 1];
          const strings = lines.map(([m, q]) => {
            const on = (w: { top: Pt; bottom: Pt }) => meet({ x: 0, y: q }, { x: 1, y: m + q }, w.top, w.bottom) ?? w.top;
            return { a: toFrame(st, on(first)), b: toFrame(st, on(last)) };
          });
          // low E first: where the covers' bands put it, else the string higher on the screen (a right-handed player, filmed
          // from the front)
          const y = (l: { a: Pt; b: Pt }) => l.a.y + l.b.y;
          if (strings.length === 6 && (lowE ? lowE === "bottom" : y(strings[0]) > y(strings[5]))) strings.reverse();
          neck = { wires: read.map((w) => ({ top: toFrame(st, w.top), bottom: toFrame(st, w.bottom) })), strings };
        }
      }
      return { markers, followed, covers: coverFrets, coverAt, neck, ms: performance.now() - t0, view };
    },
    close() {
      for (const m of [rgba, gray, prev, med, ids, corners, rejected, strip, stripRgba, blur, blurF, gy, valid, shown, shownRgba, kernel, det, p]) m.delete();
    },
  };
}
