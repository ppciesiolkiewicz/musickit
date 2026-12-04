import type { CourseArticle } from "../model";

/** Course section `do-re-mi`, written in the /learn articles' style. */
export const doReMi: CourseArticle = {
  updated: "2026-12-04T12:19",
  versions: { agents: 3, teaching: 23, voice: 9 },
  model: "claude-fable-5-2",
  labels: "solfege",
  blocks: [
    { type: "p", text: "The major scale is the notes of a key in order, from Do up to the next Do. Most tunes you know are made from it." },
    { type: "p", text: "Each note has a name you can say as you play it: Do Re Mi Fa Sol La Ti Do. Here it is in G major, low on the neck, where every note is an open string or one of the first three frets." },

    { type: "h2", text: "Before you start" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Pick one note at a time, slowly, and let each ring before the next.",
    ] },

    { type: "exercise", title: "1. Do up to Do", lines: [
      "The neck diagram below shows the notes of the G major scale. The framed notes are one octave of it, from Do on the open G string up to the Do on the high e string.",
      "Tap each framed note to hear it, from the lowest to the highest. Next, press the Island 1 button under the neck diagram to hear all eight in a row.",
      "Now play them on your guitar, up and back down. Say each note's name as you play it.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "2", "3", "4", "5", "6", "7", "8"], count: 1 } }, after: [
      "Practice until the names come as easily on the way down as on the way up.",
    ] },

    { type: "exercise", title: "2. The two half steps", lines: [
      "On the neck diagram below, Re, Sol and La are faded. That leaves Do and two pairs of notes: Mi and Fa on the B string, and Ti and Do on the high e string.",
      "Tap Mi, then Fa. They are one fret apart: a half step. Ti and Do are a half step apart too.",
      "Play the whole scale on your guitar again and listen for the two half steps. Every other step is two frets, or the same distance across to the next string.",
    ], tool: { type: "scale-neck", scale: "major-ionian", key: "g", islands: { notes: ["1", "2", "3", "4", "5", "6", "7", "8"], count: 1 }, enable: ["1", "3", "4", "7"] }, after: [
      "Practice until you can hear each half step coming before you play it.",
    ] },

    { type: "h2", text: "Make it your own" },
    { type: "list", items: [
      "Start on the G on the low E string, at the 3rd fret, and climb to the open G string, saying the names. The faded notes on the first neck diagram show the way.",
      "Play the scale from the top Do down, and say the names backwards.",
      "Close your eyes and say each name before you play its note.",
    ] },
    { type: "p", text: "First you read each name off the neck diagram. Then the names come with the notes, and you hear the two half steps without looking for them." },
  ],
};
