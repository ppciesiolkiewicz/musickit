/**
 * The pure parts of recording the tours' narration yourself (/admin/content/tour-voice): where the speech starts and ends in a
 * take, the cue times from the taps made while speaking (the rest spread by character position), and whether a voice covers a
 * whole tour. No React, no browser.
 */
import type { IntroScene, IntroScript, VoiceManifest } from "./timeline";

/** A sample louder than this counts as speech. */
export const SPEECH_LEVEL = 0.02;
/** Kept before the first sound and after the last, so a soft first consonant and the last breath aren't cut. */
export const SPEECH_PAD = 0.12;

/** Seconds into a take where the speech starts and ends: the first and last loud sample, padded; the whole take when it is silent. */
export function speechBounds(samples: ArrayLike<number>, rate: number): { start: number; end: number } {
  const total = samples.length / rate;
  let first = -1;
  let last = -1;
  for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i]) > SPEECH_LEVEL) { first = i; break; }
  for (let i = samples.length - 1; i >= 0; i--) if (Math.abs(samples[i]) > SPEECH_LEVEL) { last = i; break; }
  if (first < 0) return { start: 0, end: total };
  return { start: Math.max(0, first / rate - SPEECH_PAD), end: Math.min(total, last / rate + SPEECH_PAD) };
}

/** A scene's cue names in the order their phrases come in the text: the order they are tapped in. */
export function cueOrder(scene: Pick<IntroScene, "text" | "cues">): string[] {
  return Object.entries(scene.cues)
    .map(([name, phrase]) => [name, scene.text.indexOf(phrase)] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([name]) => name);
}

const round = (s: number) => Math.round(s * 100) / 100;

/**
 * Every cue's time in seconds into the speech. A tapped cue keeps its tap; one not tapped (or tapped out of order) sits where its
 * phrase falls by character position between the times known around it: the start, the taps, the end of the speech.
 * `estimated` when any cue was placed that way.
 */
export function fillCues(scene: Pick<IntroScene, "text" | "cues">, taps: Record<string, number>, speech: number): { cues: Record<string, number>; estimated: boolean } {
  const known: [number, number][] = [[0, 0]];
  for (const name of cueOrder(scene)) {
    const t = taps[name];
    const i = scene.text.indexOf(scene.cues[name]);
    const [pi, pt] = known[known.length - 1];
    if (t !== undefined && i > pi && t > pt && t < speech) known.push([i, t]);
  }
  known.push([scene.text.length, speech]);
  const kept = new Set(known.map(([i]) => i));
  const cues: Record<string, number> = {};
  let estimated = false;
  for (const [name, phrase] of Object.entries(scene.cues)) {
    const i = scene.text.indexOf(phrase);
    if (kept.has(i) && taps[name] !== undefined) {
      cues[name] = round(taps[name]);
      continue;
    }
    estimated = true;
    const k = Math.max(1, known.findIndex(([ki]) => ki >= i));
    const [i0, t0] = known[k - 1];
    const [i1, t1] = known[k];
    cues[name] = round(t0 + ((i - i0) / Math.max(1, i1 - i0)) * (t1 - t0));
  }
  return { cues, estimated };
}

/** True when the voice has a take of the current text for every scene of the tour. */
export const coversTour = (script: IntroScript, voice: VoiceManifest): boolean =>
  script.scenes.every((s) => voice.scenes[s.id]?.text === s.text && voice.scenes[s.id].duration > 0);

/** The file a scene's own take is saved as, under /public. */
export const ownTakeFile = (id: string, ext: string, version: number) => `/intro/own/${id}.${ext}?v=${version}`;
