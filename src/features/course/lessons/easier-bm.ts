import type { CourseArticle } from "../model";

/** Frets and fingers of the four chord boxes: the Bm barre, the same shape without the A string (the small Bm chord, one finger to a string), Bm7 and B7. */
const BM_BARRE = "x 2 4 4 3 2 | x 1 3 4 2 1";
const BM_SMALL = "x x 4 4 3 2 | x x 3 4 2 1";
const BM7 = "x 2 0 2 0 2 | x 1 0 2 0 3";
const B7 = "x 2 1 2 0 2 | x 2 1 3 0 4";

/** One beat of the small Bm chord, struck on the top four strings. */
const small = { grip: ["5", "1", "b3", "5"], strings: "4321", fret: 3 };

/**
 * Course section `easier-bm` of stage 6 (Position 2), written in the /learn articles' style: three chords that stand in for the
 * Bm barre (Bm7, B7 and the Bm chord on four strings), each heard beside the chord it replaces, then all three in one loop
 * over a backing track.
 */
export const easierBm: CourseArticle = {
  updated: "2026-11-29T15:04",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "You don't have to wait for the barre to play a song with the Bm chord in it. Three chords can stand in for it, and none of them needs a barre." },
    { type: "p", text: "They don't sound the same, and that's the useful part. One is softer, one pulls harder towards the Em chord, and one is the Bm chord itself with a string left out." },
    { type: "p", text: "Tune your guitar first — [tuner](/tuner). These shapes are light on the hand, so press only as hard as the strings need to ring." },

    { type: "exercise", title: "1. Bm7: two open strings", lines: [
      "The chord boxes below show the Bm chord with its barre, and the Bm7 chord. Press a chord box to hear it.",
      "Play the Bm7 chord on your guitar: three fingers on fret 2, with two open strings ringing between them.",
      "The low E string stays out of it, as in the barre.",
    ], tool: { type: "chord-shapes", chords: ["Bm", "Bm7"], frets: [BM_BARRE, BM7] }, after: [
      "Press the Intervals button under the Bm7 chord box. One label is new: ♭7, on the G string. It's A, the one note of this chord that isn't in the Bm chord.",
      "That added note makes Bm7 softer than the Bm chord, so try it in the song before you keep it.",
    ] },

    { type: "exercise", title: "2. B7: one note away", lines: [
      "B7 is the chord that took this place all through stage 5. The chord boxes below show it next to Bm7: press each chord box to hear it.",
      "Only one note is different: the open D string of Bm7 is fret 1 in B7. Press the Intervals button under each chord box to see that note's label change from ♭3 to 3.",
    ], tool: { type: "chord-shapes", chords: ["Bm7", "B7"], frets: [BM7, B7] }, between: [
      "Now the two of them in turn, each going back to the Em chord. Press the Play button below to start the metronome at 60 bpm, and strum down on every beat. The lit chord box shows the chord to play.",
    ], beside: { type: "strum-along", chords: ["Em", "Bm7", "Em", "B7"], bpm: 60, pattern: "D D D D" }, after: [
      "Listen for the bar before each return to the Em chord, and for which of the two chords leans towards it harder.",
      "B7 is the one to use where the next chord is Em. Anywhere else it can sound bluesy.",
    ] },

    { type: "exercise", title: "3. The small Bm chord", lines: [
      "The chord boxes below show the Bm chord with its barre, then the same shape without the A string: the small Bm chord. Press each chord box to hear the difference.",
      "Each finger has a string of its own, so there's no barre: finger 1 presses only the high e string, with its tip.",
      "Nothing is added, so it fits almost anywhere the barre does. Its lowest note is now the 5th of the chord, on the D string, and not the root.",
    ], tool: { type: "chord-shapes", chords: ["Bm", "Bm"], frets: [BM_BARRE, BM_SMALL] }, between: [
      "Press the Play button below to hear the Em chord and the small Bm chord with the metronome, a bar each, strummed on every beat. Follow the tab and play along.",
      "In the bar of the Bm chord, start your strum on the D string.",
    ], beside: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [{ chord: "Em", steps: ["strum", "strum", "strum", "strum"] }, { chord: "Bm", steps: [small, small, small, small] }] }, bpm: 60, view: "tab" }, after: [
      "If a low string rings in the bar of the Bm chord, the strum started too early: aim your pick at the D string.",
      "Practice until your strum starts on the D string without a look at your picking hand.",
    ] },

    { type: "exercise", title: "4. Three rounds, three chords", lines: [
      "Press the Play button below to start the backing track: drums and bass for twelve bars, with the chord boxes lighting as the bars go by. You're the only one playing the chords, so strum down on every beat.",
      "The loop comes round three times, and its third bar changes each time: Bm7 in the first round, B7 in the second, and Bm in the third. Play the small Bm chord when the Bm chord box is lit.",
      "If a change comes late, keep your strumming hand going and catch the next beat 1.",
    ], tool: { type: "backing-track", chords: ["Em", "Am", "Bm7", "Em", "Em", "Am", "B7", "Em", "Em", "Am", "Bm", "Em"], key: "e", style: "pop", bpm: 62, parts: { drums: "always", bass: "on" } }, after: [
      "Listen for the third bar of each round, the one that leads back to the Em chord, and pick the chord you like best there.",
      "Under the small Bm chord the bass plays the root your chord left out.",
    ] },

    { type: "h2", text: "Your ear picks" },
    { type: "list", items: [
      "Take a loop from the [Chords](/course/5/chords) section and play the small Bm chord where B7 was.",
      "Slide the small Bm chord up one fret. It has no open strings, so it's a movable shape, and at that fret it's the Cm chord.",
      "In a song, try all three stand-ins before you settle on one. What suits a gentle song may not suit a loud one.",
    ] },
    { type: "guide", slug: "barre-chord-alternatives", text: "Stuck on another barre chord? This guide has easier chords for F, B and the minor barres, and a search box to look up your own." },
    { type: "p", text: "The small Bm chord is the barre with one string left out, so every bar you play it is practice for the [Bm barre](/course/6/bm-barre) too." },
  ],
};
