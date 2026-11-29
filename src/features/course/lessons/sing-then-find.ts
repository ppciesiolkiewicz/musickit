import type { CourseArticle } from "../model";

/** Course section `sing-then-find`, written in the /learn articles' style. Guitar only: its slug is from the sung one, now in `singing/`. */
export const singThenFind: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Tab tells you where every note is (see the [Melodies in tab](/course/4/melodies) section). In this section your ear does: listen to a short tune first, then find it on the neck, starting from Do." },
    { type: "p", text: "It's slow at first, and that's the point. Each note you find by ear joins up what you hear with where your fingers go, and that's how a tune in your head becomes a tune you can play." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Listen to each tune a few times before you touch the strings.",
    ] },

    { type: "exercise", title: "1. Three notes home", lines: [
      "Look away from the tab below, then press the Play button to hear the tune. It's three long notes: Mi, Re and Do.",
      "Listen a few times, until you can hear the tune in your head with the sound off.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 3, key: "g" }, bpm: 50, view: "tab" }, between: [
      "Now find it. Every dot on the fret diagram below is a note of G major, and the ringed dots are G, your Do. Play the ringed dot on the D string, at the 5th fret: that's Do.",
      "The tune's first note, Mi, is higher. Try the dots on the G string one at a time until the note you play matches it. Find Re the same way, and come home to Do.",
    ], beside: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, highlight: ["1"] }, after: [
      "Time to check: go back to the tab above, press its Play button and play along.",
      "The tab may play a note on another string than you did. If it sounds the same, you found it.",
    ] },

    { type: "exercise", title: "2. Down from Sol", lines: [
      "This tune starts on Sol and steps down to Do. Look away from the tab below, then press the Play button to hear it.",
      "Listen a few times, until you can hear all five notes in your head.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 16, key: "g" }, bpm: 50, view: "tab" }, between: [
      "Play the ringed dot on the D string for Do. Climb from Do, across the G string and on to the B string, until the note you play is the tune's first note, Sol.",
      "From Sol, find each note on the way down by ear.",
    ], beside: { type: "scale-neck", scale: "major-ionian", key: "g", placement: { by: "open" }, highlight: ["1"] }, after: [
      "Go back to the tab above, press its Play button and play along to check your frets.",
      "Practice until you can find the tune without the tab.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Take a tune from [Step melodies](/course/3/step-melodies), listen once with your eyes off the tab, and find it from the Do on the D string.",
      "Find the same three notes from the G on the low E string, 3rd fret: Re is two frets up the same string, and Mi is on the A string at the 2nd fret.",
      "Think of the start of a song you know, find its last note first, and work out the rest from there.",
    ] },
    { type: "p", text: "First you hunt for every note. Then you start to guess the right fret first time, because your ear already knows how far each step is." },
  ],
};
