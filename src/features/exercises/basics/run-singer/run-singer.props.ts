/**
 * A run from the singing page's runs book on a staff, moving up a semitone each pass, across a voice: its last pass tops
 * out on the voice's highest note, so the keys come from the voice, not picked (with `keys` "common": the common keys under that top). Play it, then sing it with the microphone. Pick the run from `runChoices()` (one per stage).
 * @component run-singer basic
 */
export interface RunSingerProps {
  /** the run's number in the runs book (a number, from runChoices); omit it and give `pick` instead */
  run?: number;
  /** choose the run by what it is like instead of by number: difficulty (easy, medium, hard, expert), a stage id and which of the matches (index from 0) */
  pick?: { difficulty?: string; stage?: string; index?: number };
  /** voice range; default "soprano" */
  voice?: "soprano" | "mezzo" | "alto" | "tenor" | "baritone" | "bass";
  /** the run's tempo, 40-120; default 90. 40 to 65 for a warm-up or a new singer, starting at 40: slow leaves time to hear each note and land on it */
  bpm?: number;
  /** the piano's chords under the tune, one a bar, named over the staff; in a run, the two chords in the held-Do bar that announce each new key. Default true; false for the tune alone */
  chords?: boolean;
  /** the metronome heard from the start, on the tune's beats (beat 1 of each bar accented); default false. The student can switch it, the tune and the chords on and off in the player either way */
  metronome?: boolean;
  /** "common": the passes go up through the common keys (C, D, E, F, G and A major) under the top of the voice, not a semitone at a time: for a page anyone reads, such as a /learn article. Omit it for the semitone climb */
  keys?: "common";
}
