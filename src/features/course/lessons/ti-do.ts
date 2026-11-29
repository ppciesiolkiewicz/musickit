import type { CourseArticle } from "../model";

/** Course section `ti-do`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const tiDo: CourseArticle = {
  updated: "2026-11-28T02:30",
  versions: { agents: 3, teaching: 14, voice: 6 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Ti is the 7th note of the scale, a half step under Do. It's the same note as the 7th of a maj7 chord, one fret under the root (see the [Hearing 7th chords](/course/7/hearing-sevenths) section)." },
    { type: "p", text: "Ti is the note that pulls home hardest. Stop on it and you can hear it lean up to Do. That pull is also why the D chord wants to go to the G chord in G major: Ti is inside it." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Play slowly, and let each note ring before the next.",
    ] },

    { type: "exercise", title: "1. Stop on Ti", lines: [
      "The fret diagram below shows the notes of the G major scale. The ringed dots are F♯: Ti.",
      "Start on Do on the D string, 5th fret, and play the dots up to the high e string. Stop on the ringed Ti at its 2nd fret, one fret under the top G.",
      "Let Ti ring and wait a moment. Now play the G above it: Do.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, highlight: ["7"] }, after: [
      "Practice until you can hear Do in your head while Ti is still ringing.",
    ] },

    { type: "exercise", title: "2. Ti inside the D chord", lines: [
      "In G major, Ti is F♯. Press the Intervals button under the D chord box below: the high e string's note is the 3 of the D chord, and that note is F♯.",
      "Play the D chord, then the G chord, on your guitar. Listen to the high e string: F♯ goes up one fret to G, Ti to Do.",
    ], tool: { type: "chord-shapes", chords: ["D", "G"] }, after: [
      "Practice until you can pick out the high e string's note as you change, F♯ and then G.",
    ] },

    { type: "exercise", title: "3. D7: two notes lead home", lines: [
      "D7 adds C, Fa, on the B string's 1st fret. Press each chord box below to hear it, then play D7 and the G chord on your guitar.",
      "Two notes move by one fret. On the high e string F♯ goes up to G, Ti to Do. On the B string C drops to the open B, Fa to Mi.",
    ], tool: { type: "chord-shapes", chords: ["D7", "G"] }, after: [
      "Each of those notes is a half step from where it lands, so D7 pulls home even harder than the D chord. Play the D chord and the G chord, then D7 and the G chord, and listen for the bigger pull.",
    ] },

    { type: "exercise", title: "4. Play Ti over D7", lines: [
      "Press the Play button below to start the backing track: the G, C and D7 chords, then the G chord again, round and round.",
    ], tool: { type: "backing-track", key: "g", numerals: ["I", "IV", "V7", "I"], style: "ballad", bpm: 60, parts: { drums: "on", bass: "off", keys: "always" } }, between: [
      "The fret diagram below shows Do and the ringed Ti. Use the pair on the high e string: Do at the 3rd fret, Ti at the 2nd.",
      "Play Do, one note per beat, over the G and C chords. When D7 comes, step down to Ti, and step back up to Do as the G chord comes round.",
      "If you come in late, wait on Do and catch the next D7.",
    ], beside: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, enable: ["7", "1"], others: "hidden", highlight: ["7"] }, after: [
      "Practice until you step to Ti as D7 arrives, without watching the chord boxes.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Try it in C major, where Ti is B and Fa is F. Play G7, then the C chord, and find the same two one-fret moves.",
      "Play the G major scale up from G and stop on F♯. Wait a moment before you play the last G.",
      "In a song you know in G, listen for the D or D7 chord just before the G chord comes back.",
    ] },
    { type: "p", text: "Soon you'll hear D7 coming home before it gets there. Next, [the same paths with colour](/course/7/colour-paths) follow that C down to B." },
  ],
};
