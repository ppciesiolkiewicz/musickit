/** The names of the notes of a chord counted from its root (R, 3, 5, ♭7, 9), with a line on what each one is. */

const ORD = ["root", "2nd", "3rd", "4th", "5th", "6th", "7th"];
const NUM_ORD = ["", "", "2nd", "3rd", "4th", "5th", "6th", "7th", "", "9th", "", "11th", "", "13th"];
/** semitones above the root of each step (0 = root … 6 = 7th) in a major scale */
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

export interface NotePart { note: string; label: string; tip: string }

/**
 * A note of a chord with its interval from the chord's root: `off` is the scale step above the root (0 root … 6 the 7th),
 * `semis` its distance in semitones, `stacked` a 2nd, 4th or 6th put an octave up (the 9, 11 or 13).
 */
export function notePart(note: string, off: number, semis: number, opts: { root: string; chord?: string; degree?: number; stacked?: boolean }): NotePart {
  const of = opts.chord ? ` of ${opts.chord}` : "";
  const where = opts.degree ? ` It is note ${opts.degree} of the scale.` : "";
  if (off === 0) return { note, label: "R", tip: `${note} is the root${of}, the note the chord is built on.${where}` };
  const acc = ((semis - NATURAL[off] + 18) % 12) - 6;
  const num = off + 1 + (opts.stacked ? 7 : 0);
  const label = (acc < 0 ? "♭".repeat(-acc) : "♯".repeat(acc)) + num;
  const perfect = off === 3 || off === 4;
  const qual = perfect
    ? acc === 0 ? "perfect" : acc < 0 ? "diminished" : "augmented"
    : acc === 0 ? "major" : acc === -1 ? "minor" : acc < -1 ? "diminished" : "augmented";
  const a = /^[aeiou]/.test(qual) ? "an" : "a";
  const up = opts.stacked ? ` It is the ${ORD[off]} put one octave up.` : "";
  return { note, label, tip: `${note} is the ${label}${of}, ${a} ${qual} ${NUM_ORD[num]} above ${opts.root}.${up}${where}` };
}


/** The same from a chord box's role for the note ("R", "♭3", "5", "9", as `intervalLabel` gives it) and its semitones above the root. */
export function rolePart(note: string, role: string, semis: number, opts: { root: string; chord?: string; degree?: number }): NotePart {
  const n = role === "R" ? 1 : Number(role.replace(/[^0-9]/g, "")) || 1;
  return notePart(note, (n - 1) % 7, semis, { ...opts, stacked: n > 7 });
}
