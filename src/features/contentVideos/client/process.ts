"use client";

import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, ConversionCanceledError, Input, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeAudio } from "mediabunny";
import { openCvFrames, type CvSettings } from "@/features/neckFx";
import type { TakeNote } from "@/features/neckFx/model/cvFx";
import type { Burned } from "./burn";

/**
 * A take processed: every frame of it decoded (WebCodecs, through Mediabunny), the OpenCV reader's effects drawn over it on
 * the video's time (`neckFx`'s `openCvFrames`), and encoded again at the same size and frame rate as an MP4 (H.264 and AAC, so
 * it plays in Safari too) with the take's sound. Offline: no screen capture and no animation frames, so it may run slower or
 * faster than the take and keeps going in a background tab. The take's own file is never changed.
 */
export const PROCESS_WORDS = {
  unsupported: "This browser can't process a take. Use Chrome.",
  stopped: "Processing stopped. The take is as it was.",
};

/** Whether this browser can process a take: Chrome (or another Chromium) with WebCodecs. */
export function canProcess(): boolean {
  if (typeof window === "undefined") return false;
  const g = globalThis as unknown as Record<string, unknown>;
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands ?? [];
  return ["VideoDecoder", "VideoEncoder", "AudioDecoder", "AudioEncoder"].every((k) => typeof g[k] === "function")
    && brands.some((b) => /Chromium|Chrome/.test(b.brand));
}

export async function processTake(take: { blob: Blob; seconds: number }, look: {
  markers: string; covers: Parameters<typeof openCvFrames>[0]["covers"]; cv: CvSettings; keyOf?: { tonic: number; scale: string }; notes?: TakeNote[];
}, { onProgress, signal, half = false }: {
  onProgress?: (share: number) => void; signal?: AbortSignal;
  /** Quick process: half the take's frame rate (every second frame), about twice as fast */
  half?: boolean;
} = {}): Promise<Burned> {
  if (!canProcess()) throw new Error(PROCESS_WORDS.unsupported);
  const frames = await openCvFrames(look);
  const input = new Input({ source: new BlobSource(take.blob), formats: ALL_FORMATS });
  try {
    if (signal?.aborted) throw new Error(PROCESS_WORDS.stopped);
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("The take has no picture to process.");
    const width = video.displayWidth, height = video.displayHeight;
    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = width; frameCanvas.height = height;
    const fctx = frameCanvas.getContext("2d")!;
    const outCanvas = document.createElement("canvas");
    outCanvas.width = width; outCanvas.height = height;
    const octx = outCanvas.getContext("2d")!;

    // the take's frame rate, from its first frames (a recorder's WebM says none)
    const rate = half ? (await video.computePacketStats(120)).averagePacketRate : 0;
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const aac = await canEncodeAudio("aac");
    const conversion = await Conversion.init({
      input, output, tracks: "primary", showWarnings: false,
      video: {
        codec: "avc", quality: QUALITY_HIGH, forceTranscode: true, processedWidth: width, processedHeight: height,
        ...(rate > 1 ? { frameRate: Math.round(rate / 2) } : {}),
        process: (sample) => {
          const t = Math.max(0, sample.timestamp);
          sample.draw(fctx, 0, 0, width, height);
          const drawn = frames.frame(frameCanvas, width, height, t);
          octx.drawImage(frameCanvas, 0, 0);
          octx.drawImage(drawn, 0, 0);
          return outCanvas;
        },
      },
      audio: aac ? { codec: "aac" } : {},
    });
    if (!conversion.isValid) {
      const why = conversion.discardedTracks.map((d) => `${d.track.type}: ${d.reason}`).join(", ");
      throw new Error(`The take can't be processed in this browser (${why || "no track it can encode"}).`);
    }
    const length = take.seconds || 1;
    conversion.onProgress = (share, at) => onProgress?.(Math.min(1, Math.max(share, at / length)));
    const stop = () => { void conversion.cancel(); };
    signal?.addEventListener("abort", stop, { once: true });
    try {
      await conversion.execute();
    } catch (e) {
      if (e instanceof ConversionCanceledError || signal?.aborted) throw new Error(PROCESS_WORDS.stopped);
      throw e;
    } finally {
      signal?.removeEventListener("abort", stop);
    }
    if (!target.buffer) throw new Error("Processing gave no file.");
    const type = "video/mp4";
    return { blob: new Blob([target.buffer], { type }), type, width, height, seconds: take.seconds };
  } finally {
    input.dispose?.();
    frames.close();
  }
}
