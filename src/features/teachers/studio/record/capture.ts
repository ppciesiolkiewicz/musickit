"use client";

/**
 * Records one element of this tab (Chrome's Element Capture, Region Capture where that is missing) with the tab's sound and the
 * app's chosen input. The element needs `isolate`. What is over it on the page (palette, dialogs) is not in the video.
 */
import { getAudioContext, openRecordInput, wakeAudio, type RecordInput } from "@/features/sound";
import { pickVideoType } from "@/features/videos/recording";

type Track = MediaStreamTrack & { restrictTo?: (t: unknown) => Promise<void>; cropTo?: (t: unknown) => Promise<void> };
type Targets = { RestrictionTarget?: { fromElement: (el: Element) => Promise<unknown> }; CropTarget?: { fromElement: (el: Element) => Promise<unknown> } };

export const CAPTURE_WORDS = {
  unsupported: "This browser can't record the stage. Use Chrome on a computer.",
  otherTab: "Recording needs this tab. Press Record, then pick this tab in the share dialog.",
  cancelled: "Recording didn't start. Press Record, then share this tab.",
  noMic: "The microphone didn't open. Allow it in the browser, or untick Microphone.",
  noTabSound: "Recording without the app's sound. To record it, stop, press Record and leave tab audio on in the share dialog.",
};

export interface Take {
  blob: Blob;
  type: string;
  seconds: number;
}

export interface Recording {
  stop: () => void;
  /** resolves after `stop`, or after Stop sharing in the browser's bar */
  take: Promise<Take>;
  /** false when the share dialog gave no tab sound */
  tabSound: boolean;
}

export async function startRecording(target: HTMLElement, { mic }: { mic: boolean }): Promise<Recording> {
  const w = window as unknown as Targets;
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getDisplayMedia || !(w.RestrictionTarget || w.CropTarget)) {
    throw new Error(CAPTURE_WORDS.unsupported);
  }
  // asked first: the share dialog only opens straight from the click
  let display: MediaStream;
  try {
    display = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30, cursor: "always" },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "exclude", monitorTypeSurfaces: "exclude",
    } as DisplayMediaStreamOptions);
  } catch {
    throw new Error(CAPTURE_WORDS.cancelled);
  }
  let input: RecordInput | null = null;
  let mix: MediaStreamAudioDestinationNode | null = null;
  const sources: MediaStreamAudioSourceNode[] = [];
  const release = () => {
    display.getTracks().forEach((t) => t.stop());
    sources.forEach((s) => s.disconnect());
    mix?.stream.getTracks().forEach((t) => t.stop());
    input?.close();
  };
  try {
    const track = display.getVideoTracks()[0] as Track;
    try {
      if (w.RestrictionTarget && track.restrictTo) await track.restrictTo(await w.RestrictionTarget.fromElement(target));
      else await track.cropTo!(await w.CropTarget!.fromElement(target));
    } catch {
      throw new Error(CAPTURE_WORDS.otherTab);
    }
    if (mic) {
      try {
        input = await openRecordInput();
      } catch {
        throw new Error(CAPTURE_WORDS.noMic);
      }
    }
    const tabAudio = display.getAudioTracks()[0];
    const audio = [tabAudio, input?.track].filter((t): t is MediaStreamTrack => !!t);
    // a recorder takes one sound track, so two are mixed into one
    if (audio.length > 1) {
      const ctx = getAudioContext();
      await wakeAudio();
      mix = ctx.createMediaStreamDestination();
      for (const t of audio) {
        const source = ctx.createMediaStreamSource(new MediaStream([t]));
        source.connect(mix);
        sources.push(source);
      }
    }
    const type = pickVideoType((t) => MediaRecorder.isTypeSupported(t));
    const tracks = [track, ...(mix ? mix.stream.getAudioTracks() : audio)];
    const recorder = new MediaRecorder(new MediaStream(tracks), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const from = performance.now();
    const take = new Promise<Take>((res) => {
      recorder.onstop = () => {
        release();
        const recorded = recorder.mimeType || type || "video/webm";
        res({ blob: new Blob(chunks, { type: recorded }), type: recorded, seconds: (performance.now() - from) / 1000 });
      };
    });
    const stop = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };
    track.addEventListener("ended", stop, { once: true });
    recorder.start(1000);
    return { stop, take, tabSound: !!tabAudio };
  } catch (e) {
    release();
    throw e;
  }
}
