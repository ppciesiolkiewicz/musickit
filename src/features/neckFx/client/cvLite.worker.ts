/// <reference lib="webworker" />
import { loadCvReader, type CvReader } from "./cv";
import type { BoardMarker } from "../model/cvFrets";
import type { Cover } from "../model/layouts";
import type { Pt } from "../model/grid";

/**
 * OpenCV lite's worker: the full OpenCV reader (`client/cv.ts`) on frames sent from the page, off its drawing loop. It
 * answers each frame with what the dot and the cover numbers need.
 */
export interface LiteAsk { frame: ImageBitmap; board: BoardMarker[]; covers: Cover[] }
export type LiteAnswer =
  | { ok: true; markers: number; neck: boolean; coverAt: { fret: number; at: Pt }[]; ms: number }
  /** load: OpenCV.js didn't load (asking again tries again); read: this frame couldn't be read */
  | { ok: false; stage: "load" | "read"; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let reader: Promise<CvReader> | null = null;
let canvas: OffscreenCanvas | null = null;

scope.onmessage = async (e: MessageEvent<LiteAsk>) => {
  const { frame, board, covers } = e.data;
  const fail = (stage: "load" | "read", err: unknown) =>
    scope.postMessage({ ok: false, stage, error: err instanceof Error ? err.message : String(err) } satisfies LiteAnswer);
  let r: CvReader;
  try {
    reader ??= loadCvReader();
    r = await reader;
  } catch (err) {
    reader = null; frame.close(); fail("load", err); return;
  }
  try {
    const w = frame.width, h = frame.height;
    if (!canvas || canvas.width !== w || canvas.height !== h) canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(frame, 0, 0);
    const read = r.read(ctx.getImageData(0, 0, w, h), board, covers, "off");
    scope.postMessage({ ok: true, markers: read.markers.length, neck: !!read.neck, coverAt: read.coverAt, ms: read.ms } satisfies LiteAnswer);
  } catch (err) {
    fail("read", err);
  } finally {
    frame.close();
  }
};
