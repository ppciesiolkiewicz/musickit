"use client";

import type { Voice } from "@/features/theory/singing";
import type { RunKeys } from "@/features/theory/singingMelodies";
import { SingerView } from "../singer";
import { useVoice } from "../voiceChoice";

/** A run from the runs book on its staff, across the voice through its keys (a semitone up each pass, or the common keys with `keys`), each key change announced by its chords unless turned off, the metronome if asked; play it, then sing it with the mic. */
export function View({ run, voice, bpm, chords, metronome, keys }: { run: number; voice?: Voice; bpm?: number; chords?: boolean; metronome?: boolean; keys?: RunKeys }) {
  return <SingerView n={run} voice={useVoice(voice)} bpm={bpm} chords={chords} metronome={metronome} keys={keys} />;
}
