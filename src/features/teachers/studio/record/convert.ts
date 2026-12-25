"use client";

/** Rewriting recorded clips with Mediabunny: a seekable file after recording, and the trimmed MP4 on download. */
import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH, WebMOutputFormat, canEncodeAudio } from "mediabunny";
import type { Trim } from "./trim";

const open = (blob: Blob) => new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });

/**
 * A recorder's file has no length and no seek points, so it can't be scrubbed. This writes it again without re-encoding.
 * When that fails the recording is kept as it came, with the clock's length.
 */
export async function makeSeekable(take: { blob: Blob; type: string; seconds: number }): Promise<{ blob: Blob; type: string; seconds: number }> {
  const input = open(take.blob);
  try {
    const mp4 = take.type.startsWith("video/mp4");
    const target = new BufferTarget();
    const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target });
    const conversion = await Conversion.init({ input, output, showWarnings: false });
    if (!conversion.isValid || conversion.discardedTracks.length) return take;
    await conversion.execute();
    if (!target.buffer) return take;
    const blob = new Blob([target.buffer], { type: take.type });
    const written = open(blob);
    try {
      return { blob, type: take.type, seconds: await written.computeDuration() };
    } finally {
      written.dispose?.();
    }
  } catch {
    return take;
  } finally {
    input.dispose?.();
  }
}

/** The kept part of a clip as an MP4 (H.264, AAC). Re-encoded, so the cut lands where it was set and not on the nearest key frame. */
export async function trimToMp4(blob: Blob, trim: Trim, onProgress: (share: number) => void): Promise<Blob> {
  const input = open(blob);
  try {
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const aac = await canEncodeAudio("aac");
    const conversion = await Conversion.init({
      input, output, showWarnings: false, trim,
      video: { codec: "avc", quality: QUALITY_HIGH, forceTranscode: true },
      audio: aac ? { codec: "aac" } : {},
    });
    if (!conversion.isValid || conversion.discardedTracks.length) throw new Error("this browser can't encode it");
    conversion.onProgress = (share) => onProgress(share);
    await conversion.execute();
    if (!target.buffer) throw new Error("no file was written");
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    input.dispose?.();
  }
}
