import type { CourseArticle } from "../model";

/** Course section `step-melodies`, written in the /learn articles' style. Guitar only: the sung one is in `singing/`. */
export const stepMelodies: CourseArticle = {
  updated: "2026-11-29T13:57",
  versions: { agents: 3, teaching: 20, voice: 8 },
  labels: "solfege",
  blocks: [
    { type: "p", text: "Most tunes move from one note to the next: a step up, a step down, and home. It's how the scale moves in the section [The major scale as do-re-mi](/course/3/do-re-mi)." },
    { type: "p", text: "Here are the first five notes of G major, Do up to Sol, one step at a time. After them come short tunes made only of those steps, for your ear and your picking hand." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Pick one note at a time, slowly, and let each ring before the next.",
    ] },

    { type: "exercise", title: "1. Do, Re and Mi", lines: [
      "The fret diagram below shows the notes of the G major scale. The framed notes are Do, Re and Mi, starting on the open G string.",
      "Press the Island 1 button under the fret diagram to hear them, then play them on your guitar: Do, Re, Mi, and back down to Do.",
      "Say each note's name as you play it.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "2", "3"], count: 1 } }, after: [
      "Practice until the names come without you thinking.",
    ] },

    { type: "exercise", title: "2. A tune from Mi", lines: [
      "This tune starts on Mi and steps down to Do. Press the Play button below to hear it, and play along from the tab.",
      "If you lose your place, wait for the long Do at the end and start again from there.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 5, key: "g" }, bpm: 50, view: "tab" }, after: [
      "Practice until you can play it with your eyes off the tab.",
    ] },

    { type: "exercise", title: "3. Up to Sol", lines: [
      "Now the framed notes go two steps further: Do, Re, Mi, Fa and Sol. Press the Island 1 button under the fret diagram below to hear them.",
      "Play from Do up to Sol one step at a time, then step back down.",
      "Listen for the step from Mi to Fa: it is smaller than the others, one fret on the B string.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "2", "3", "4", "5"], count: 1 } }, after: [
      "Practice until each step lands without a gap before it.",
    ] },

    { type: "exercise", title: "4. A tune that climbs to Sol", lines: [
      "This tune climbs from Mi to Sol and steps back home. Press the Play button below to hear it, and play along from the tab.",
      "The tab starts on the G string: Mi at the 4th fret and Fa at the 5th are the same notes as the open B string and its 1st fret.",
      "Once it's in your ear, stop the tune and play it on your own.",
    ], tool: { type: "guitar-play-along", shape: { shape: "melody", tune: 20, key: "g" }, bpm: 50, view: "tab" }, after: [
      "Practice until your fingers find the next note before you look for it.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Make up a tune from Do to Sol that moves only by step, and end it on Do.",
      "Play the tune from exercise 2 backwards: start on Do and finish on Mi. Does it still sound finished?",
      "Play Do up to Sol and back with your eyes closed.",
    ] },
    { type: "p", text: "First each step needs a look at the neck. Then the five notes sit under your fingers, and tunes that move by step start to sound easy to follow." },
  ],
};
