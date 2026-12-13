import type { TourStep } from "../tour";

/** The triads page tour. */
export const TRIADS_TOUR: TourStep[] = [
  {
    target: "lesson",
    title: "Why it matters",
    text: "What triads are for, one thing to try, and the course lesson about them.",
  },
  {
    target: "settings",
    title: "Key",
    text: "Pick the key here. The triad is built on its 1st note, and the IV and V chords come from the same key.",
  },
  {
    target: "scale-criteria",
    title: "Triad",
    text: "Pick major, minor or another type.",
  },
  {
    target: "triads-strings",
    title: "Strings",
    text: "Pick the sets of three strings to show the triad on.",
    minLevel: "standard",
  },
  {
    target: "triads-essential",
    title: "Essential triads",
    text: "Shapes you know from open chords, each with the IV and V chords under the same hand. Press a box to hear the chord. Tap a note to hear it alone.",
  },
  {
    target: "triads-group",
    title: "Every shape",
    text: "Each string group in all three inversions. Each inversion says which note of the chord is lowest.",
  },
];
