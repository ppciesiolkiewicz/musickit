import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { boardMarkers } from "../model/cvFrets";
import type { CvSettings, TakeNote } from "../model/cvFx";
import { MARKER_MM, OFF_BOARD } from "../model/fx";
import { parsePlaced } from "../model/grid";
import type { Cover } from "../model/layouts";
import { loadCvReader } from "./cv";
import { createCvPaint, wantsHands } from "./cvPaint";
import { newHands } from "./hands";

/** How many times a second of video time a processed take is read (OpenCV, and the hand model when wanted). Every frame is
 * drawn; between reads the neck and fingers ease as they do live, and the effects are tuned to about this rate. */
export const READS_PER_SECOND = 15;

/** The OpenCV reader's drawing for a take processed off screen, frame by frame, on the video's time. */
export interface CvFrames {
  /** The drawing for the frame `src` (`w` × `h`) at `t` seconds into the take, on a canvas the frame's size (clear where
   * nothing is drawn): put it over the frame. The same canvas each call. */
  frame(src: HTMLCanvasElement, w: number, h: number, t: number): HTMLCanvasElement;
  close(): void;
}

/** Load OpenCV (and the hand model when `cv` wants it) and start a take's drawing: the same as Read the neck (OpenCV) draws
 * over the take, with `markers` (the Markers setting), the layout's `covers`, and the take's `notes` at their times. */
export async function openCvFrames({ markers, covers, cv, keyOf, notes }: {
  markers: string; covers: Cover[]; cv: CvSettings; keyOf?: { tonic: number; scale: string }; notes?: TakeNote[];
}): Promise<CvFrames> {
  const list = parsePlaced(markers);
  const placed = boardMarkers(list, (id) => list.find((p) => p.id === id)?.mm ?? MARKER_MM.get(id), OFF_BOARD);
  const reader = await loadCvReader();
  let hand: HandLandmarker | null = null;
  try { if (wantsHands(cv)) hand = await newHands(); } catch (e) { reader.close(); throw new Error(`The hand model didn't load: ${e instanceof Error ? e.message : String(e)}`); }
  const paint = createCvPaint(reader);
  const out = document.createElement("canvas");
  const ctx = out.getContext("2d")!;
  let lastT: number | null = null, readT = -Infinity, handMs = -1;
  return {
    frame(src, w, h, t) {
      if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
      const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
      lastT = t;
      if (t - readT >= 1 / READS_PER_SECOND - 1e-3 || t < readT) {
        readT = t;
        const hm = hand;
        // the hand model wants rising timestamps (ms)
        const ms = Math.max(handMs + 1, Math.round(t * 1000));
        paint.read(src, w, h, {
          now: t, set: cv, placed, covers,
          hands: hm ? () => { handMs = ms; return hm.detectForVideo(src, ms).landmarks; } : null,
        });
      }
      paint.hear({ now: t, noteT: t, onClock: false, set: cv, notes, picked: [] });
      paint.draw(ctx, w, h, { now: t, dt, noteT: t, set: cv, keyOf, notes });
      return out;
    },
    close() { reader.close(); hand?.close(); },
  };
}
