import type { CourseArticle } from "../model";

/** Course section `do-mi-sol`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const doMiSol: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Do, Mi and Sol are the three notes of the home chord. In G major they're G, B and D: the notes of the G chord you already play." },
    { type: "p", text: "A tune that skips between them sounds settled, because it never leaves the chord. Lots of tunes start this way, so these skips are worth having in your ear." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Pick one note at a time, and let each ring into the next.",
    ] },

    { type: "exercise", title: "1. Skip through the chord", lines: [
      "The fret diagram below shows the notes of the G major scale. The framed notes are Do, Mi and Sol.",
      "Press the Island 1 button under the fret diagram to hear them, then play them on your guitar: Do, Mi, Sol, and back down through Mi to Do.",
      "Next, leave Mi out: skip straight from Do to Sol and back.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "3", "5"], count: 1 } }, after: [
      "Practice until you can play the three in any order without looking for them.",
    ] },

    { type: "exercise", title: "2. Mi or Sol, by ear", lines: [
      "Press the Start button below to hear two notes. Hear the first one as Do, and pick the name of the second: M3 or P5.",
      "The game writes Do up to Mi as M3, a major 3rd, and Do up to Sol as P5, a 5th. The solfège is under each answer.",
      "If the two sound alike, press the Replay button below and play Do, Mi and Sol on your guitar before you pick.",
    ], tool: { type: "interval-ears", set: [4, 7], dir: "up" }, after: [
      "Practice until you can tell Mi from Sol before the second note stops ringing.",
    ] },

    { type: "exercise", title: "3. A tune that skips", lines: [
      "This tune goes up through the chord and comes back: Do, Mi, Sol, Mi, Do. Press the Play button below to hear it, and play along from the tab.",
      "Once it's in your ear, stop the tune and play it on your own.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 22, key: "g" }, bpm: 50, view: "tab" }, after: [
      "Practice until you can play it with your eyes off the tab.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Strum the G chord once and let it ring. Pick Do, Mi and Sol over it, then in any order you like.",
      "Make up a short tune from Do, Mi and Sol, and end it on Do.",
      "Play Do, Mi, Sol and then the high Do above it: the whole chord, broken up.",
    ] },
    { type: "p", text: "First the skip up to Sol gets easier to land. Then you start to hear Do, Mi and Sol at the start of tunes you know." },
  ],
};
