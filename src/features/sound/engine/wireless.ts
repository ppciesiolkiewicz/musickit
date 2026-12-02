/**
 * Is the sound going to wireless (Bluetooth) headphones or a speaker? They play the sound 150 to 300 ms late, so a singer
 * who follows what they hear sings late against the app's clock. Pure: names and a measured latency in, a guess out.
 */
import { cleanDeviceName, type RawDevice } from "./devices";

/** Bluetooth headphones and speakers by name. "Bluetooth" itself is in some names (Windows, Linux). */
const WIRELESS = /bluetooth|airpods|beats|\bbuds?\b|earbuds|galaxy buds|pixel buds|wh-?1000|wf-?1000|\bwh-?ch|\bbose\b|quietcomfort|soundlink|jabra|jbl|\bsony\b.*\bw[hf]-|sennheiser.*momentum|marshall|anker|soundcore|\bskullcandy|\bplantronics|\bpoly\b.*voyager|\bboom\b|\bue\b|ultimate ears|\bnothing ear|\bair ?\d/i;

/** a measured output this late is late enough to say so, whatever its name */
const LATE_OUTPUT_S = 0.12;
/** what a Bluetooth output adds when the browser does not measure it */
const TYPICAL_WIRELESS_MS = 160;

export const looksWireless = (label: string): boolean => WIRELESS.test(label);

/**
 * The name of the output in use: the chosen output if it is listed, else the one the "default" alias stands for ("Default -
 * AirPods Pro (Bluetooth)" in Chrome). A browser that lists no outputs (Safari) moves the sound with the mic, so the default
 * input's name stands in. Empty when nothing is named (no mic access yet).
 */
export function outputInUse(all: readonly RawDevice[], chosenId: string | null): string {
  const outs = all.filter((d) => d.kind === "audiooutput");
  const chosen = chosenId ? outs.find((d) => d.deviceId === chosenId) : undefined;
  const def = outs.find((d) => d.deviceId === "default") ?? outs[0];
  const pick = chosen ?? def ?? (outs.length ? undefined : all.find((d) => d.kind === "audioinput" && d.deviceId === "default") ?? all.find((d) => d.kind === "audioinput"));
  return (pick?.label ?? "").replace(/^(default|communications)\s*-\s*/i, "");
}

export interface LateOutput {
  /** the device's name, cleaned ("AirPods Pro (Bluetooth)" → "AirPods Pro"); empty when not known */
  name: string;
  /** how late the sound is heard, in ms: measured when the browser knows, else a typical Bluetooth delay */
  lateMs: number;
}

/** The output, when it plays late: a wireless one by name, or one the browser measures as late. Null when it looks in time. */
export function lateOutput(label: string, outputLatencyS = 0): LateOutput | null {
  const measured = Math.round(outputLatencyS * 1000);
  const wireless = looksWireless(label);
  if (!wireless && outputLatencyS < LATE_OUTPUT_S) return null;
  const name = cleanDeviceName(label).replace(/\s*\(bluetooth\)\s*/i, " ").trim();
  return { name, lateMs: wireless ? Math.max(measured, TYPICAL_WIRELESS_MS) : measured };
}

/** The play-ahead that makes up for it: the usual lag plus the output's delay, to 10 ms, no more than `max`. */
export const playAheadFor = (late: LateOutput, usualMs: number, max: number): number => Math.min(max, Math.round((usualMs + late.lateMs) / 10) * 10);
